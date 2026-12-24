"""Collect public Codeforces histories to train the roadmap model.

    python ml/collect.py --out C:/somewhere/histories.jsonl --users 700

Takes about five seconds per user, because Codeforces allows one request every
two seconds. It can be stopped and started again: finished users are kept.
Handles are not written to the file, only a salted hash used to resume.
Keep the output out of git; train.py turns it into the small model file.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import random
import time
from pathlib import Path

import httpx

API = "https://codeforces.com/api/"
GYM_CUTOFF = 100_000
_last = 0.0


def call(http: httpx.Client, method: str, **params):
    global _last
    for attempt in range(4):
        time.sleep(max(0.0, _last + 2.2 - time.monotonic()))
        try:
            data = http.get(API + method, params=params).json()
        except (httpx.HTTPError, ValueError):
            data = {}
        _last = time.monotonic()
        if data.get("status") == "OK":
            return data["result"]
        time.sleep(3 * (attempt + 1))
    return None


def compact(changes, submissions):
    """One row per problem: first try, rating, tags, tries before solving, solve time."""
    problems: dict[str, list] = {}
    for s in sorted(submissions, key=lambda s: s["creationTimeSeconds"]):
        p, verdict = s.get("problem", {}), s.get("verdict")
        cid = p.get("contestId")
        if not cid or cid >= GYM_CUTOFF or not p.get("rating") or verdict in (None, "TESTING", "COMPILATION_ERROR"):
            continue
        key = f"{cid}{p['index']}"
        row = problems.setdefault(key, [s["creationTimeSeconds"], p["rating"], p.get("tags", []), 0, None])
        if row[4] is None:
            row[3] += 1
            if verdict == "OK":
                row[4] = s["creationTimeSeconds"]
    return {
        "contests": [[c["ratingUpdateTimeSeconds"], c["oldRating"], c["newRating"]] for c in changes],
        "problems": list(problems.values()),
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--users", type=int, default=700)
    args = ap.parse_args()

    done = set()
    if args.out.exists():
        done = {json.loads(line)["id"] for line in args.out.open(encoding="utf-8")}

    with httpx.Client(timeout=120, headers={"User-Agent": "cf-coach/1.0 (personal practice tool)"}) as http:
        # Everyone rated, not only currently active users: sampling just the
        # active ones would hide people who stalled and make forecasts too rosy.
        rated = call(http, "user.ratedList", activeOnly="false", includeRetired="false")
        if not rated:
            raise SystemExit("Could not read the rated list.")
        recent = time.time() - 550 * 86400
        bands: dict[int, list[str]] = {}
        for u in rated:
            if 600 <= u.get("rating", 0) < 2300 and u.get("lastOnlineTimeSeconds", 0) > recent:
                bands.setdefault(u["rating"] // 200, []).append(u["handle"])
        rng = random.Random(41)
        for handles in bands.values():
            handles.sort()
            rng.shuffle(handles)
        # Take users from the rating bands in turn, so every level is covered.
        order = [h for group in zip(*bands.values()) for h in group]
        print(f"{len(rated)} rated users, {len(order)} in the sampling order", flush=True)

        with args.out.open("a", encoding="utf-8") as f:
            for handle in order:
                if len(done) >= args.users:
                    break
                uid = hashlib.sha256(("cf-coach:" + handle).encode()).hexdigest()[:12]
                if uid in done:
                    continue
                changes = call(http, "user.rating", handle=handle)
                if not changes or len(changes) < 8:
                    continue
                submissions = call(http, "user.status", handle=handle)
                if submissions is None:
                    continue
                f.write(json.dumps({"id": uid, **compact(changes, submissions)}) + "\n")
                f.flush()
                done.add(uid)
                if len(done) % 25 == 0:
                    print(f"{len(done)} users", flush=True)


if __name__ == "__main__":
    main()
