"""M3 Newsstand: a small feed fetcher for the M3 RetroBoot Newsstand app.

Browsers won't let a dashboard read Google News or most RSS feeds directly (CORS), so the
Newsstand app asks Home Assistant to fetch them instead:

    GET /api/m3_newsstand/feed?url=https://example.com/feed.xml

Safety:
- Only signed-in Home Assistant users can call it.
- Only public http(s) addresses: every address a host name resolves to is checked, and the
  download connects to exactly those checked addresses (no DNS rebinding), on every redirect
  hop (at most 5). Your local network is never reached.
- 15-second timeout, 3 MB per feed, at most 30 new fetches per minute per user.
- Feeds are cached in memory for 5 minutes, 20 MB in total. Nothing is stored on disk.

Developer notes
How it loads: a custom integration in /config/custom_components/m3_newsstand, added once under
Settings > Devices & services ("M3 Newsstand", config_flow.py). Changes to this file need a
Home Assistant restart.

Code map:
  async_setup_entry / async_unload_entry - register / remove the FeedView HTTP endpoint.
  FeedError         - an error with a user-facing message and an HTTP status.
  _is_public        - True only for public internet addresses (not LAN, loopback, link-local...).
  PublicResolver    - DNS resolver that refuses any non-public address, so the connection can
                      only go where the check said it could (blocks DNS rebinding).
  _check_url        - rejects non-http(s) URLs and local host names before any lookup.
  FeedView.get      - the /api/m3_newsstand/feed endpoint: auth, rate limit, cache, then _fetch.
  FeedView._fetch   - downloads the feed (manual redirects, size and time limits).
  _cache_* / _rate_ok - the in-memory cache (OrderedDict, 20 MB) and per-user rate limit.

Debugging:
  Settings > System > Logs (search "m3_newsstand"). In the browser console on the dashboard:
  document.querySelector("home-assistant").hass.callApi("GET",
    "m3_newsstand/feed?url=" + encodeURIComponent("https://www.home-assistant.io/atom.xml"))
"""
from __future__ import annotations

import asyncio
import ipaddress
import socket
import time
from collections import OrderedDict, deque
from typing import Any
from urllib.parse import urljoin, urlsplit

from aiohttp import (
    ClientError,
    ClientSession,
    ClientTimeout,
    TCPConnector,
    ThreadedResolver,
    web,
)
from aiohttp.abc import AbstractResolver

from homeassistant.components.http import HomeAssistantView
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import EVENT_HOMEASSISTANT_CLOSE
from homeassistant.core import HomeAssistant
from homeassistant.util.ssl import get_default_context

DOMAIN = "m3_newsstand"
MAX_BYTES = 3_000_000
CACHE_SECONDS = 300
CACHE_MAX_BYTES = 20_000_000
MAX_REDIRECTS = 5
RATE_LIMIT = 30  # new (uncached) fetches per user
RATE_WINDOW = 60  # seconds
TIMEOUT = ClientTimeout(total=15)
HEADERS = {
    "User-Agent": "Mozilla/5.0 (Home Assistant; M3 Newsstand)",
    "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.5",
}


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Register the feed view (once per Home Assistant run)."""
    if not hass.data.get(DOMAIN):
        view = FeedView(hass)
        hass.http.register_view(view)
        hass.data[DOMAIN] = view

        async def _close(_event: Any) -> None:
            await view.async_close()

        hass.bus.async_listen_once(EVENT_HOMEASSISTANT_CLOSE, _close)
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Nothing to tear down (the view stays registered until Home Assistant restarts)."""
    return True


class FeedError(Exception):
    """A feed could not be fetched; the message is shown to the user."""


def _is_public(address: str) -> bool:
    try:
        return ipaddress.ip_address(address).is_global
    except ValueError:
        return False


class PublicResolver(AbstractResolver):
    """Resolve host names, refusing any that point at a non-public address.

    aiohttp connects to the addresses this returns, so the check and the connection use
    the same lookup.
    """

    def __init__(self) -> None:
        self._resolver = ThreadedResolver()

    async def resolve(self, host: str, port: int = 0, family: socket.AddressFamily = socket.AF_INET) -> list[dict[str, Any]]:
        infos = await self._resolver.resolve(host, port, family)
        if not infos or not all(_is_public(info["host"]) for info in infos):
            raise OSError(f"{host} is not a public address")
        return infos

    async def close(self) -> None:
        await self._resolver.close()


def _check_url(url: str) -> None:
    """Refuse non-http(s) addresses and literal non-public IP addresses up front."""
    parts = urlsplit(url)
    if parts.scheme not in ("http", "https") or not parts.hostname:
        raise FeedError("Only http and https feed addresses are supported.")
    host = parts.hostname
    try:
        literal = ipaddress.ip_address(host)
    except ValueError:
        literal = None
    if literal is not None and not literal.is_global:
        raise FeedError("Feeds on your local network aren't allowed.")
    if host == "localhost" or host.endswith((".local", ".localhost", ".internal", ".lan", ".home.arpa")):
        raise FeedError("Feeds on your local network aren't allowed.")


class FeedView(HomeAssistantView):
    """GET /api/m3_newsstand/feed?url=… → {"url", "status", "content_type", "text"}."""

    url = "/api/m3_newsstand/feed"
    name = "api:m3_newsstand:feed"
    requires_auth = True

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self._session: ClientSession | None = None
        self._cache: OrderedDict[str, tuple[float, int, dict[str, Any]]] = OrderedDict()
        self._cache_bytes = 0
        self._recent: dict[str, deque[float]] = {}

    async def async_close(self) -> None:
        if self._session is not None:
            await self._session.close()
            self._session = None

    def _get_session(self) -> ClientSession:
        if self._session is None or self._session.closed:
            connector = TCPConnector(resolver=PublicResolver(), ssl=get_default_context(), limit=10)
            self._session = ClientSession(connector=connector, timeout=TIMEOUT)
        return self._session

    def _cache_get(self, url: str, now: float) -> dict[str, Any] | None:
        hit = self._cache.get(url)
        if not hit:
            return None
        if now - hit[0] >= CACHE_SECONDS:
            self._cache_drop(url)
            return None
        return hit[2]

    def _cache_drop(self, url: str) -> None:
        old = self._cache.pop(url, None)
        if old:
            self._cache_bytes -= old[1]

    def _cache_put(self, url: str, now: float, result: dict[str, Any]) -> None:
        size = len(result["text"].encode("utf-8", errors="ignore"))
        self._cache_drop(url)
        while self._cache and self._cache_bytes + size > CACHE_MAX_BYTES:
            self._cache_drop(next(iter(self._cache)))
        self._cache[url] = (now, size, result)
        self._cache_bytes += size

    def _rate_ok(self, user_id: str, now: float) -> bool:
        times = self._recent.setdefault(user_id, deque())
        while times and now - times[0] > RATE_WINDOW:
            times.popleft()
        if len(times) >= RATE_LIMIT:
            return False
        times.append(now)
        return True

    async def get(self, request: web.Request) -> web.Response:
        url = request.query.get("url", "").strip()
        if not url or len(url) > 2048:
            return self.json({"error": "Missing or too long url."}, status_code=400)
        now = time.monotonic()
        cached = self._cache_get(url, now)
        if cached is not None:
            return self.json(cached)
        user = request.get("hass_user")
        if not self._rate_ok(user.id if user else "?", now):
            return self.json({"error": "Too many feeds at once. Try again in a minute."}, status_code=429)
        try:
            result = await self._fetch(url)
        except FeedError as err:
            return self.json({"error": str(err)}, status_code=502)
        self._cache_put(url, now, result)
        return self.json(result)

    async def _fetch(self, url: str) -> dict[str, Any]:
        session = self._get_session()
        current = url
        for _ in range(MAX_REDIRECTS + 1):
            _check_url(current)
            try:
                async with session.get(current, headers=HEADERS, allow_redirects=False) as resp:
                    if resp.status in (301, 302, 303, 307, 308) and resp.headers.get("Location"):
                        current = urljoin(current, resp.headers["Location"])
                        continue
                    if resp.status >= 400:
                        raise FeedError(f"The feed answered with error {resp.status}.")
                    body = bytearray()
                    async for chunk in resp.content.iter_chunked(65536):
                        body.extend(chunk)
                        if len(body) > MAX_BYTES:
                            raise FeedError("The feed is too large.")
                    charset = resp.charset or "utf-8"
                    try:
                        text = bytes(body).decode(charset, errors="replace")
                    except LookupError:
                        text = bytes(body).decode("utf-8", errors="replace")
                    return {"url": current, "status": resp.status, "content_type": resp.content_type, "text": text}
            except asyncio.TimeoutError as err:
                raise FeedError("The feed took too long to answer.") from err
            except ClientError as err:
                if "not a public address" in str(err):
                    raise FeedError("Feeds on your local network aren't allowed.") from err
                raise FeedError("Couldn't reach the feed.") from err
        raise FeedError("Too many redirects.")
