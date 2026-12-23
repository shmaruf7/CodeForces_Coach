"""A tiny in-memory cache with expiry times.

Good enough for a single free-tier server. Entries that have expired are kept
around so they can be served as a fallback when Codeforces is down.
"""
from __future__ import annotations

import time
from collections import OrderedDict
from typing import Any


class TTLCache:
    def __init__(self, max_items: int = 256) -> None:
        self._items: OrderedDict[str, tuple[Any, float]] = OrderedDict()
        self._max_items = max_items

    def get(self, key: str) -> Any | None:
        """Return a fresh value, or None if missing or expired."""
        entry = self._items.get(key)
        if entry is None:
            return None
        value, expires_at = entry
        if expires_at < time.time():
            return None
        self._items.move_to_end(key)
        return value

    def get_stale(self, key: str) -> Any | None:
        """Return a value even if it has expired (used when Codeforces fails)."""
        entry = self._items.get(key)
        return entry[0] if entry else None

    def set(self, key: str, value: Any, ttl_seconds: float) -> None:
        self._items[key] = (value, time.time() + ttl_seconds)
        self._items.move_to_end(key)
        while len(self._items) > self._max_items:
            self._items.popitem(last=False)

    def delete_prefix(self, prefix: str) -> None:
        for key in [k for k in self._items if k.startswith(prefix)]:
            del self._items[key]
