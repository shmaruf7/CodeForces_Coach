"""Generated demo data, so the site works without calling Codeforces.

Open /#/u/demo to see it. Nothing here is a real user or a real problem.
"""
from __future__ import annotations

import math
import random
import time
from functools import lru_cache

TAG_FREQ = {
    "implementation": 0.30, "math": 0.28, "greedy": 0.27, "dp": 0.20,
    "brute force": 0.15, "constructive algorithms": 0.15, "data structures": 0.15,
    "sortings": 0.10, "binary search": 0.10, "number theory": 0.09, "strings": 0.08,
    "graphs": 0.08, "dfs and similar": 0.07, "trees": 0.06, "two pointers": 0.06,
    "combinatorics": 0.05, "bitmasks": 0.05, "games": 0.03, "geometry": 0.03,
}

# How the demo user does on each tag, relative to their base level.
SKILL = {
    "implementation": 260, "brute force": 220, "sortings": 200, "math": 140, "greedy": 150,
    "strings": 90, "two pointers": 40, "constructive algorithms": 0, "binary search": -40,
    "data structures": -150, "number theory": -200, "bitmasks": -180, "games": -100,
    "geometry": -220, "combinatorics": -260, "dfs and similar": -240, "graphs": -300,
    "dp": -320, "trees": -340,
}

INDEX_RATING = {"A": (800, 1000), "B": (1000, 1300), "C": (1300, 1700), "D": (1600, 2000), "E": (2000, 2400), "F": (2300, 2800)}


@lru_cache(maxsize=1)
def _base():
    rng = random.Random(41)
    problems, stats = [], []
    for cid in range(1500, 2000):
        for index, (lo, hi) in INDEX_RATING.items():
            rating = rng.randrange(lo, hi + 1, 100)
            tags = []
            names, weights = list(TAG_FREQ), list(TAG_FREQ.values())
            for _ in range(rng.choice([1, 2, 2, 3])):
                t = rng.choices(names, weights)[0]
                if t not in tags:
                    tags.append(t)
            problems.append({"contestId": cid, "index": index, "name": f"Demo problem {cid}{index}", "rating": rating, "tags": tags})
            solved = int(32000 * math.exp(-(rating - 800) / 380) * rng.uniform(0.5, 1.5))
            stats.append({"contestId": cid, "index": index, "solvedCount": solved})

    # Rating history: 48 contests drifting up from about 950.
    changes, rating = [], 0
    for n in range(48):
        old = rating
        target = 950 + n * 7
        rating = max(400, int(target + rng.gauss(0, 70))) if n else 950
        changes.append({"contestId": 1500 + n * 10, "contestName": f"Demo Round {n + 1} (Div. 2)", "oldRating": old, "newRating": rating, "offset_days": 700 - n * 14})

    # Submissions: attempt problems near the user's level, avoiding weak tags a bit.
    subs, sub_id = [], 1
    level = 1240
    for p in problems:
        skills = [SKILL[t] for t in p["tags"]]
        tag_skill = 0.7 * min(skills) + 0.3 * sum(skills) / len(skills)
        closeness = math.exp(-((p["rating"] - level) / 330) ** 2)
        avoidance = 0.45 if tag_skill < -150 else 1.0
        if rng.random() > 0.55 * closeness * avoidance:
            continue
        p_solve = 1 / (1 + math.exp(-((level + tag_skill) - p["rating"]) / 140))
        solved = rng.random() < p_solve
        days_ago = int(700 * (rng.random() ** 1.6))
        wrong = rng.randint(0, 2) if solved else rng.randint(1, 3)
        for k in range(wrong + (1 if solved else 0)):
            is_last = k == wrong
            verdict = "OK" if (solved and is_last) else rng.choice(
                ["WRONG_ANSWER"] * 6 + ["TIME_LIMIT_EXCEEDED"] * 2 + ["RUNTIME_ERROR", "MEMORY_LIMIT_EXCEEDED", "COMPILATION_ERROR"])
            subs.append({"id": sub_id, "problem": p, "verdict": verdict, "offset_seconds": days_ago * 86400 - k * 900 + rng.randint(0, 80000)})
            sub_id += 1
    return problems, stats, changes, subs


def build(now: float | None = None):
    """Return (info, rating_changes, submissions, problemset) shaped like the real API."""
    now = now or time.time()
    problems, stats, changes, subs = _base()
    rating_changes = [
        {**{k: v for k, v in c.items() if k != "offset_days"}, "ratingUpdateTimeSeconds": int(now - c["offset_days"] * 86400)}
        for c in changes
    ]
    submissions = [
        {"id": s["id"], "problem": s["problem"], "verdict": s["verdict"], "creationTimeSeconds": int(now - s["offset_seconds"])}
        for s in subs
    ]
    ratings = [c["newRating"] for c in rating_changes]
    info = {"handle": "demo_user", "rating": ratings[-1], "maxRating": max(ratings)}
    return info, rating_changes, submissions, {"problems": problems, "problemStatistics": stats}
