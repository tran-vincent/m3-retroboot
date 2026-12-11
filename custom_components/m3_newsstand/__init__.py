"""M3 Newsstand: a small feed fetcher for the M3 RetroBoot Newsstand app.

Browsers won't let a dashboard read Google News or most RSS feeds directly (CORS), so the
Newsstand app asks Home Assistant to fetch them instead:

    GET /api/m3_newsstand/feed?url=https://example.com/feed.xml

Only signed-in Home Assistant users can call it. It only fetches public http(s) addresses
(never your local network), follows at most 5 redirects, gives up after 15 seconds, reads at
most 3 MB, and caches each feed for 5 minutes. Nothing is stored on disk.
"""
from __future__ import annotations

import asyncio
import ipaddress
import socket
import time
from typing import Any
from urllib.parse import urljoin, urlsplit

from aiohttp import ClientError, ClientTimeout, web

from homeassistant.components.http import HomeAssistantView
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.aiohttp_client import async_get_clientsession

DOMAIN = "m3_newsstand"
MAX_BYTES = 3_000_000
CACHE_SECONDS = 300
CACHE_MAX = 200
MAX_REDIRECTS = 5
TIMEOUT = ClientTimeout(total=15)
HEADERS = {
    "User-Agent": "Mozilla/5.0 (Home Assistant; M3 Newsstand)",
    "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.5",
}


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Register the feed view (once per Home Assistant run)."""
    if not hass.data.get(DOMAIN):
        hass.http.register_view(FeedView(hass))
        hass.data[DOMAIN] = True
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Nothing to tear down (views stay registered until Home Assistant restarts)."""
    return True


class FeedError(Exception):
    """A feed could not be fetched; the message is shown to the user."""


async def _check_public(url: str) -> None:
    """Refuse anything that isn't a public http(s) address."""
    parts = urlsplit(url)
    if parts.scheme not in ("http", "https") or not parts.hostname:
        raise FeedError("Only http and https feed addresses are supported.")
    port = parts.port or (443 if parts.scheme == "https" else 80)
    loop = asyncio.get_running_loop()
    try:
        infos = await loop.getaddrinfo(parts.hostname, port, type=socket.SOCK_STREAM)
    except OSError as err:
        raise FeedError(f"Couldn't find {parts.hostname}.") from err
    for info in infos:
        address = ipaddress.ip_address(info[4][0])
        if not address.is_global:
            raise FeedError("Feeds on your local network aren't allowed.")


class FeedView(HomeAssistantView):
    """GET /api/m3_newsstand/feed?url=… → {"url", "status", "content_type", "text"}."""

    url = "/api/m3_newsstand/feed"
    name = "api:m3_newsstand:feed"
    requires_auth = True

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self._cache: dict[str, tuple[float, dict[str, Any]]] = {}

    async def get(self, request: web.Request) -> web.Response:
        url = request.query.get("url", "").strip()
        if not url or len(url) > 2048:
            return self.json({"error": "Missing or too long url."}, status_code=400)
        now = time.monotonic()
        hit = self._cache.get(url)
        if hit and now - hit[0] < CACHE_SECONDS:
            return self.json(hit[1])
        try:
            result = await self._fetch(url)
        except FeedError as err:
            return self.json({"error": str(err)}, status_code=502)
        if len(self._cache) >= CACHE_MAX:
            self._cache.pop(next(iter(self._cache)))
        self._cache[url] = (now, result)
        return self.json(result)

    async def _fetch(self, url: str) -> dict[str, Any]:
        session = async_get_clientsession(self.hass)
        current = url
        for _ in range(MAX_REDIRECTS + 1):
            await _check_public(current)
            try:
                async with session.get(current, headers=HEADERS, timeout=TIMEOUT, allow_redirects=False) as resp:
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
                    body = bytes(body)
                    charset = resp.charset or "utf-8"
                    try:
                        text = body.decode(charset, errors="replace")
                    except LookupError:
                        text = body.decode("utf-8", errors="replace")
                    return {"url": current, "status": resp.status, "content_type": resp.content_type, "text": text}
            except asyncio.TimeoutError as err:
                raise FeedError("The feed took too long to answer.") from err
            except ClientError as err:
                raise FeedError("Couldn't reach the feed.") from err
        raise FeedError("Too many redirects.")
