"""Public profile summaries from CodeChef and AtCoder.

Neither site offers an official profile API. AtCoder serves contest history as
JSON. CodeChef only has the public profile page, so its numbers are read from
the page and may stop working if CodeChef redesigns it. Results are cached for
an hour and a failure never affects the Codeforces report.
"""
from __future__ import annotations

import json
import re
import time
from datetime import datetime, timezone
from typing import Any

import httpx

from .cache import TTLCache

TTL = 60 * 60
HANDLE_RE = re.compile(r"^[A-Za-z0-9_.]{2,30}$")
cache = TTLCache()


class PlatformError(Exception):
    """The profile could not be read; the message is safe to show."""


def _summary(platform, handle, url, history, solved, badge, now=None) -> dict[str, Any]:
    now = now or time.time()
    rating = history[-1][1] if history else None
    recent = [h for h in history if h[0] >= now - 90 * 86400]
    change = history[-1][1] - history[-6][1] if len(history) >= 6 else None
    if not history:
        comment = f"No rated {platform} contests yet."
    elif not recent:
        comment = f"No rated {platform} contest in the last 90 days, so this rating may be out of date."
    elif change is None:
        comment = f"{len(recent)} rated contests in the last 90 days. A few more will show a clear trend."
    elif change > 0:
        comment = f"Up {change} over the last five contests, with {len(recent)} in the last 90 days."
    elif change < 0:
        comment = f"Down {-change} over the last five contests. Upsolve the problems you missed there too."
    else:
        comment = f"Level over the last five contests, with {len(recent)} in the last 90 days."
    return {
        "platform": platform, "handle": handle, "url": url, "rating": rating,
        "maxRating": max(h[1] for h in history) if history else None,
        "badge": badge, "contests": len(history), "contestsLast90": len(recent),
        "solved": solved, "comment": comment,
    }


def parse_codechef(html: str, handle: str, now=None) -> dict[str, Any]:
    start = html.find('"date_versus_rating":')
    if start < 0:
        raise PlatformError("CodeChef's page has changed, so its rating can't be read right now.")
    try:
        data, _ = json.JSONDecoder().raw_decode(html, start + len('"date_versus_rating":'))
        history = [
            (datetime.strptime(c["end_date"], "%Y-%m-%d %H:%M:%S").replace(tzinfo=timezone.utc).timestamp(), int(c["rating"]))
            for c in data["all"]
        ]
    except (ValueError, KeyError, TypeError):
        raise PlatformError("CodeChef's page has changed, so its rating can't be read right now.")
    solved = re.search(r"Total Problems Solved:\s*(\d+)", html)
    stars = re.search(r'class="rating-star">(.*?)</div>', html, re.S)
    count = len(re.findall(r"&#9733;|★", stars.group(1))) if stars else 0
    history.sort()
    return _summary("CodeChef", handle, f"https://www.codechef.com/users/{handle}", history,
                    int(solved.group(1)) if solved else None, f"{count}★" if count and history else None, now)


def parse_atcoder(rows: list[dict[str, Any]], handle: str, solved: int | None, now=None) -> dict[str, Any]:
    history = sorted((datetime.fromisoformat(r["EndTime"]).timestamp(), r["NewRating"]) for r in rows if r.get("IsRated"))
    badge = None
    if history:
        colours = ["Grey", "Brown", "Green", "Cyan", "Blue", "Yellow", "Orange", "Red"]
        badge = colours[min(history[-1][1] // 400, 7)]
    return _summary("AtCoder", handle, f"https://atcoder.jp/users/{handle}", history, solved, badge, now)


async def _codechef(http: httpx.AsyncClient, handle: str):
    r = await http.get(f"https://www.codechef.com/users/{handle}")
    if r.is_redirect or r.status_code == 404:   # unknown users are sent to the home page
        raise PlatformError(f"No CodeChef user called {handle}.")
    r.raise_for_status()
    return parse_codechef(r.text, handle)


async def _atcoder(http: httpx.AsyncClient, handle: str):
    r = await http.get(f"https://atcoder.jp/users/{handle}/history/json")
    r.raise_for_status()
    solved = None
    try:
        # AtCoder Problems, a community site, keeps the solve counts.
        s = await http.get("https://kenkoooo.com/atcoder/atcoder-api/v3/user/ac_rank", params={"user": handle})
        solved = s.json().get("count") if s.status_code == 200 else None
    except (httpx.HTTPError, ValueError):
        pass
    if not r.json() and solved is None:
        raise PlatformError(f"No rated contests or solved problems found on AtCoder for {handle}.")
    return parse_atcoder(r.json(), handle, solved)


async def fetch(platform: str, handle: str) -> dict[str, Any]:
    key = f"{platform}:{handle.lower()}"
    hit = cache.get(key)
    if hit is None:
        reader = {"codechef": _codechef, "atcoder": _atcoder}[platform]
        try:
            async with httpx.AsyncClient(timeout=20, headers={"User-Agent": "cf-coach/1.0 (personal practice tool)"}) as http:
                hit = await reader(http, handle)
        except (httpx.HTTPError, ValueError):
            hit = cache.get_stale(key)
            if hit is None:
                raise PlatformError("The site didn't answer. Try again later.")
        cache.set(key, hit, TTL)
    return hit
