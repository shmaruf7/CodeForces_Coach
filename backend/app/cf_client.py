"""Polite client for the public Codeforces API.

Codeforces allows about one request every two seconds, so every call goes
through one lock and waits its turn. Results are cached:
  - user data for 10 minutes
  - the full problemset for 24 hours
"""
from __future__ import annotations

import asyncio
import time
from typing import Any

import httpx

from .cache import TTLCache

BASE_URL = "https://codeforces.com/api/"
USER_TTL = 10 * 60
PROBLEMSET_TTL = 24 * 60 * 60


class CodeforcesError(Exception):
    """Codeforces failed or could not be reached."""


class HandleNotFound(CodeforcesError):
    """No Codeforces user with that handle."""


class CFClient:
    def __init__(self, min_interval: float = 2.1) -> None:
        self.min_interval = min_interval
        self.cache = TTLCache()
        self._lock = asyncio.Lock()
        self._last_call = 0.0
        self._http = httpx.AsyncClient(
            timeout=httpx.Timeout(45.0, connect=10.0),
            headers={"User-Agent": "cf-coach/1.0 (personal practice tool)"},
        )

    async def close(self) -> None:
        await self._http.aclose()

    async def _call(self, method: str, params: dict[str, Any], ttl: float) -> Any:
        key = method + "?" + "&".join(f"{k}={params[k]}" for k in sorted(params))
        cached = self.cache.get(key)
        if cached is not None:
            return cached

        async with self._lock:
            cached = self.cache.get(key)  # another request may have filled it while we waited
            if cached is not None:
                return cached

            last_error = "Codeforces did not respond."
            for attempt in range(3):
                wait = self._last_call + self.min_interval - time.monotonic()
                if wait > 0:
                    await asyncio.sleep(wait)
                try:
                    response = await self._http.get(BASE_URL + method, params=params)
                except httpx.HTTPError as exc:
                    self._last_call = time.monotonic()
                    last_error = f"Could not reach Codeforces ({exc.__class__.__name__})."
                    await asyncio.sleep(1 + attempt)
                    continue
                self._last_call = time.monotonic()

                try:
                    data = response.json()
                except ValueError:
                    last_error = f"Codeforces returned an unexpected response (HTTP {response.status_code})."
                    await asyncio.sleep(1 + attempt)
                    continue

                if data.get("status") == "OK":
                    self.cache.set(key, data["result"], ttl)
                    return data["result"]

                comment = str(data.get("comment", ""))
                if "not found" in comment.lower():
                    raise HandleNotFound(comment)
                if "limit exceeded" in comment.lower():
                    last_error = "Codeforces is rate limiting requests."
                    await asyncio.sleep(2 + attempt)
                    continue
                raise CodeforcesError(comment or f"Codeforces returned HTTP {response.status_code}.")

        stale = self.cache.get_stale(key)
        if stale is not None:
            return stale
        raise CodeforcesError(last_error)

    def forget_user(self, handle: str) -> None:
        handle = handle.lower()
        for method in ("user.info?handles=", "user.rating?handle=", "user.status?handle="):
            self.cache.delete_prefix(method + handle)

    async def user_info(self, handle: str) -> dict[str, Any]:
        result = await self._call("user.info", {"handles": handle.lower()}, USER_TTL)
        return result[0]

    async def user_rating(self, handle: str) -> list[dict[str, Any]]:
        return await self._call("user.rating", {"handle": handle.lower()}, USER_TTL)

    async def user_status(self, handle: str) -> list[dict[str, Any]]:
        return await self._call("user.status", {"handle": handle.lower()}, USER_TTL)

    async def problemset(self) -> dict[str, Any]:
        return await self._call("problemset.problems", {}, PROBLEMSET_TTL)
