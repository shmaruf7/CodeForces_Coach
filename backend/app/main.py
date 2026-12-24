"""CF Coach API.

Run locally:  uvicorn app.main:app --reload --port 8000   (from the backend folder)
"""
from __future__ import annotations

import os
import re
import time
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from . import analysis, coaching, demo, platforms
from .cf_client import CFClient, CodeforcesError, HandleNotFound

HANDLE_RE = re.compile(r"^[A-Za-z0-9_.\-]{2,24}$")
REFRESH_COOLDOWN = 60  # seconds between forced refreshes of the same handle

client = CFClient()
_last_refresh: dict[str, float] = {}


@asynccontextmanager
async def lifespan(_: FastAPI):
    yield
    await client.close()


app = FastAPI(title="CF Coach API", version="1.0.0", lifespan=lifespan)

# Only needed when the frontend is hosted on a different domain from the API.
origins = [o.strip() for o in os.getenv("CORS_ORIGINS", "").split(",") if o.strip()]
if origins:
    app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["GET"], allow_headers=["*"])


def _check_handle(handle: str) -> str:
    handle = handle.strip()
    if not HANDLE_RE.match(handle):
        raise HTTPException(400, "That doesn't look like a Codeforces handle. Use letters, digits, _ . or -.")
    return handle


async def _fetch_all(handle: str):
    try:
        info = await client.user_info(handle)
        rating = await client.user_rating(handle)
        submissions = await client.user_status(handle)
        problemset = await client.problemset()
    except HandleNotFound:
        raise HTTPException(404, f"No Codeforces user called {handle}. Check the spelling and try again.")
    except CodeforcesError as exc:
        raise HTTPException(502, f"Codeforces didn't answer: {exc} Try again in a minute.")
    return info, rating, submissions, problemset


@app.get("/api/health")
async def health():
    return {"ok": True}


@app.get("/api/analyze/{handle}")
async def analyze(
    handle: str,
    focus: str | None = Query(None, max_length=40),
    refresh: bool = False,
    goal: Literal["weak", "strong", "rank", "speed", "warmup"] = "weak",
    blocker: Literal["ideas", "bugs", "slow", "topics", "habit"] | None = None,
    page: int = Query(0, ge=0, le=20),
):
    options = {"focus": focus, "goal": goal, "blocker": blocker, "page": page}
    if handle.lower() == "demo":
        info, rating, submissions, problemset = demo.build()
        return coaching.report(info, rating, submissions, problemset, demo=True, **options)

    handle = _check_handle(handle)
    if refresh:
        last = _last_refresh.get(handle.lower(), 0)
        if time.time() - last > REFRESH_COOLDOWN:
            client.forget_user(handle)
            _last_refresh[handle.lower()] = time.time()

    info, rating, submissions, problemset = await _fetch_all(handle)
    return coaching.report(info, rating, submissions, problemset, **options)


@app.get("/api/roadmap/{handle}")
async def roadmap(
    handle: str,
    months: int = Query(4, ge=1, le=12),
    goal: Literal["weak", "strong", "rank"] = "rank",
    hours: float | None = Query(None, ge=1, le=60),
):
    """A dated practice plan towards the next rank."""
    is_demo = handle.lower() == "demo"
    data = demo.build() if is_demo else await _fetch_all(_check_handle(handle))
    return coaching.roadmap(*data, months=months, goal=goal, hours=hours, demo=is_demo)


@app.get("/api/platform/{platform}/{handle}")
async def platform_profile(platform: Literal["codechef", "atcoder"], handle: str):
    if not platforms.HANDLE_RE.match(handle):
        raise HTTPException(400, "That handle has characters this site does not allow.")
    try:
        return await platforms.fetch(platform, handle)
    except platforms.PlatformError as exc:
        raise HTTPException(502, str(exc))


@app.get("/api/solved/{handle}")
async def solved(handle: str):
    """Keys of every problem the user has solved, for syncing the practice list."""
    if handle.lower() == "demo":
        _, _, submissions, _ = demo.build()
    else:
        handle = _check_handle(handle)
        client.forget_user(handle)
        try:
            submissions = await client.user_status(handle)
        except HandleNotFound:
            raise HTTPException(404, f"No Codeforces user called {handle}.")
        except CodeforcesError as exc:
            raise HTTPException(502, f"Codeforces didn't answer: {exc}")
    _, solved_at, _ = analysis.read_submissions(submissions)
    return {"solved": sorted(solved_at)}


# In production the built React app is served from here, so one server does everything.
STATIC_DIR = Path(os.getenv("STATIC_DIR", Path(__file__).resolve().parents[2] / "frontend" / "dist"))
if STATIC_DIR.is_dir():
    app.mount("/", StaticFiles(directory=STATIC_DIR, html=True), name="site")
