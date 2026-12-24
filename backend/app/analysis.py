"""Turns raw Codeforces data into a coaching report.

The method (also shown on the site's Method page):

1. Group submissions by problem. Solved = at least one Accepted verdict.
2. For every common tag, compute a weakness score between 0 and 1:
       0.40 x (1 - smoothed success rate)
     + 0.35 x how far your solved problems in the tag sit below your rating
     + 0.25 x how much you avoid the tag compared with the whole problemset
3. Pick a target range: 100 to 300 above your level.
4. Rank unsolved problems in that range that carry your weakest tags.
"""
from __future__ import annotations

import math
import time
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from statistics import mean, median
from typing import Any

GYM_CUTOFF = 100_000          # contest ids at or above this are gym contests
MIN_TAG_SHARE = 0.02          # ignore tags on fewer than 2% of problems
IGNORED_TAGS = {"*special"}
W_FAIL, W_GAP, W_AVOID = 0.40, 0.35, 0.25
BEGINNER_SOLVES = 20
MAX_PER_TAG = 3               # diversity: at most 3 recommendations per tag

RANKS = [
    (0, "Newbie"),
    (1200, "Pupil"),
    (1400, "Specialist"),
    (1600, "Expert"),
    (1900, "Candidate master"),
    (2100, "Master"),
    (2300, "International master"),
    (2400, "Grandmaster"),
    (2600, "International grandmaster"),
    (3000, "Legendary grandmaster"),
]

VERDICT_GROUPS = [
    ("Accepted", {"OK"}),
    ("Wrong answer", {"WRONG_ANSWER"}),
    ("Time limit", {"TIME_LIMIT_EXCEEDED", "IDLENESS_LIMIT_EXCEEDED"}),
    ("Runtime error", {"RUNTIME_ERROR"}),
]


def rank_for(rating: int | None) -> str:
    if rating is None:
        return "Unrated"
    name = RANKS[0][1]
    for floor, label in RANKS:
        if rating >= floor:
            name = label
    return name


def problem_key(problem: dict[str, Any]) -> str:
    return f"{problem['contestId']}{problem['index']}"


def problem_url(problem: dict[str, Any]) -> str:
    return f"https://codeforces.com/problemset/problem/{problem['contestId']}/{problem['index']}"


def _clean_tags(tags: list[str] | None) -> list[str]:
    return [t for t in (tags or []) if t not in IGNORED_TAGS]


def _clip(value: float, low: float = 0.0, high: float = 1.0) -> float:
    return max(low, min(high, value))


def index_problemset(result: dict[str, Any]) -> dict[str, dict[str, Any]]:
    solved_counts = {
        problem_key(s): s.get("solvedCount", 0)
        for s in result.get("problemStatistics", [])
        if "contestId" in s
    }
    problems: dict[str, dict[str, Any]] = {}
    for p in result.get("problems", []):
        cid = p.get("contestId")
        if cid is None or cid >= GYM_CUTOFF or "index" not in p:
            continue
        key = problem_key(p)
        problems[key] = {
            "key": key,
            "contestId": cid,
            "index": p["index"],
            "name": p.get("name", key),
            "rating": p.get("rating"),
            "tags": _clean_tags(p.get("tags")),
            "solvedCount": solved_counts.get(key, 0),
        }
    return problems


def read_submissions(submissions: list[dict[str, Any]]):
    """Return (attempted problems, first-accepted time per problem, verdict counts)."""
    attempted: dict[str, dict[str, Any]] = {}
    solved_at: dict[str, int] = {}
    verdicts: Counter[str] = Counter()
    for s in submissions:
        p = s.get("problem") or {}
        cid = p.get("contestId")
        verdict = s.get("verdict")
        if cid is None or cid >= GYM_CUTOFF or "index" not in p:
            continue
        if verdict is None or verdict == "TESTING":
            continue
        key = problem_key(p)
        attempted.setdefault(key, {
            "key": key,
            "contestId": cid,
            "index": p["index"],
            "name": p.get("name", key),
            "rating": p.get("rating"),
            "tags": _clean_tags(p.get("tags")),
        })
        verdicts[verdict] += 1
        if verdict == "OK":
            t = int(s.get("creationTimeSeconds", 0))
            if key not in solved_at or t < solved_at[key]:
                solved_at[key] = t
    return attempted, solved_at, verdicts


def tag_profile(attempted, solved_at, problemset, rating: int | None) -> list[dict[str, Any]]:
    total_solved = len(solved_at)
    total_problems = len(problemset)
    tag_freq = Counter(t for p in problemset.values() for t in p["tags"])

    per_tag: dict[str, dict[str, Any]] = defaultdict(lambda: {"attempted": 0, "solved": 0, "ratings": []})
    for key, p in attempted.items():
        for t in p["tags"]:
            per_tag[t]["attempted"] += 1
            if key in solved_at:
                per_tag[t]["solved"] += 1
                if p.get("rating"):
                    per_tag[t]["ratings"].append(p["rating"])

    if total_problems:
        tags = {t for t, c in tag_freq.items() if c / total_problems >= MIN_TAG_SHARE}
    else:
        tags = set(per_tag)

    solved_ratings = [attempted[k]["rating"] for k in solved_at if attempted[k].get("rating")]
    level = rating or (int(median(solved_ratings)) if solved_ratings else 800)

    rows = []
    for t in tags:
        d = per_tag.get(t, {"attempted": 0, "solved": 0, "ratings": []})
        tried, solved, ratings = d["attempted"], d["solved"], d["ratings"]
        smoothed = (solved + 1) / (tried + 2)
        avg_solved = mean(ratings) if ratings else None
        gap = 1.0 if avg_solved is None else _clip((level - avg_solved) / 400)
        share = tag_freq[t] / total_problems if total_problems else None
        if not total_solved:
            avoid = 1.0
        elif share:
            avoid = _clip(1 - (solved / total_solved) / share)
        else:
            avoid = 0.0
        weakness = W_FAIL * (1 - smoothed) + W_GAP * gap + W_AVOID * avoid
        rows.append({
            "tag": t,
            "attempted": tried,
            "solved": solved,
            "successRate": round(solved / tried, 3) if tried else None,
            "avgSolvedRating": round(avg_solved) if avg_solved else None,
            "maxSolvedRating": max(ratings) if ratings else None,
            "share": round(share, 4) if share is not None else None,
            "weakness": round(weakness, 3),
            "level": "weak" if weakness >= 0.6 else "steady" if weakness >= 0.42 else "strong",
        })
    rows.sort(key=lambda r: (-r["weakness"], r["tag"]))
    return rows


def target_band(attempted, solved_at, rating: int | None) -> dict[str, Any]:
    if len(solved_at) < BEGINNER_SOLVES:
        return {"low": 800, "high": 1000, "beginner": True}
    recent = sorted(solved_at.items(), key=lambda kv: kv[1])[-30:]
    recent_ratings = [attempted[k]["rating"] for k, _ in recent if attempted[k].get("rating")]
    base = max(rating or 0, mean(recent_ratings) if recent_ratings else 0)
    base = int(round(base / 100.0)) * 100
    low = min(max(base + 100, 800), 3300)
    return {"low": low, "high": low + 200, "beginner": False}


def reason_for(row: dict[str, Any]) -> str:
    tag, tried, solved = row["tag"], row["attempted"], row["solved"]
    if tried == 0:
        return f"You haven't tried any {tag} problems yet."
    if solved == 0:
        plural = "problem" if tried == 1 else "problems"
        return f"You've tried {tried} {tag} {plural} and haven't solved one yet."
    hardest = row.get("maxSolvedRating")
    tail = f"; your hardest solve is rated {hardest}" if hardest else ""
    return f"You've solved {solved} of {tried} {tag} problems{tail}."


def strong_tags(tag_rows, count=5) -> list[dict[str, Any]]:
    """The tags with real evidence of strength, strongest first."""
    proven = [r for r in tag_rows if r["solved"] >= 3 and r["attempted"] >= 5]
    return sorted(proven, key=lambda r: (r["weakness"], r["tag"]))[:count]


def goal_band(band: dict[str, Any], goal: str) -> dict[str, Any]:
    """Shift the practice range to suit what the programmer asked for."""
    shift = {"strong": 100, "speed": -200, "warmup": -400}.get(goal, 0)
    low = min(max(band["low"] + shift, 800), 3300)
    return {**band, "low": low, "high": low + 200}


def relative_need(tag_rows) -> dict[str, float]:
    """Weakness compared with the person's own best tags, so gaps stand out at any level."""
    best = min((r["weakness"] for r in tag_rows), default=0)
    return {r["tag"]: max(0.01, r["weakness"] - 0.9 * best) for r in tag_rows}


def tag_importance(problemset, low: int, high: int) -> dict[str, float]:
    """Share of the problems in a rating range that carry each tag."""
    pool = [p for p in problemset.values() if p["rating"] and low <= p["rating"] <= high]
    counts = Counter(t for p in pool for t in p["tags"])
    return {t: c / len(pool) for t, c in counts.items()} if pool else {}


def goal_weights(goal: str, tag_rows, importance: dict[str, float]) -> dict[str, float]:
    """Which tags to practise for a goal, and how much each one counts."""
    if goal == "strong":
        strong = strong_tags(tag_rows)
        if strong:
            return {r["tag"]: 1 - r["weakness"] for r in strong}
    if goal == "rank":
        # Weak tags that also come up often at this level pay off soonest.
        need = relative_need(tag_rows)
        scored = {r["tag"]: need[r["tag"]] * math.sqrt(importance[r["tag"]])
                  for r in tag_rows if importance.get(r["tag"], 0) >= 0.05}
        return dict(sorted(scored.items(), key=lambda kv: (-kv[1], kv[0]))[:6])
    if goal in ("speed", "warmup"):
        return {r["tag"]: 0.3 + importance.get(r["tag"], 0) for r in tag_rows}
    return {r["tag"]: r["weakness"] for r in tag_rows[:5]}


def goal_reason(goal: str, row: dict[str, Any], problem: dict[str, Any]) -> str:
    if goal == "speed":
        return "Close to your level. Set a 40-minute timer and submit only when you are sure."
    if goal == "warmup":
        return "Below your level on purpose. Aim for a first-try Accepted in 20 minutes."
    if goal == "strong":
        return f"{reason_for(row)} This one pushes a strength further."
    return reason_for(row)


def recommend(problemset, solved_keys, attempted_keys, tag_rows, band, count=10, focus=None, goal="weak", page=0):
    by_tag = {r["tag"]: r for r in tag_rows}
    if focus in by_tag:
        weights = {focus: by_tag[focus]["weakness"]}
    else:
        weights = goal_weights(goal, tag_rows, tag_importance(problemset, band["low"], band["high"]))
    if not weights:
        return []

    pool = [
        p for p in problemset.values()
        if p["rating"] and band["low"] <= p["rating"] <= band["high"]
        and p["key"] not in solved_keys
        and weights.keys() & set(p["tags"])
    ]
    if not pool:
        return []

    contest_ids = sorted(p["contestId"] for p in problemset.values())
    recent_cutoff = contest_ids[int(len(contest_ids) * 0.75)]
    max_log = math.log1p(max(p["solvedCount"] for p in pool)) or 1.0

    def score(p):
        tag_part = sum(weights[t] for t in p["tags"] if t in weights)
        popularity = 0.2 * math.log1p(p["solvedCount"]) / max_log
        recency = 0.1 if p["contestId"] >= recent_cutoff else 0.0
        return tag_part + popularity + recency

    pool.sort(key=lambda p: (-score(p), p["key"]))
    limit = count if focus in by_tag else MAX_PER_TAG
    # Each page is picked the same way from what earlier pages left over.
    for _ in range(page):
        shown = {p["key"] for p, _ in _diverse(pool, weights, count, limit)}
        pool = [p for p in pool if p["key"] not in shown]
    return [
        {
            **{k: p[k] for k in ("key", "contestId", "index", "name", "rating", "tags", "solvedCount")},
            "url": problem_url(p),
            "focusTag": primary,
            "reason": goal_reason("weak" if focus in by_tag else goal, by_tag[primary], p),
            "attempted": p["key"] in attempted_keys,
        }
        for p, primary in _diverse(pool, weights, count, limit)
    ]


def _diverse(pool, weights, count, limit):
    """Take the best problems in order, but at most `limit` per tag."""
    picked, per_tag = [], Counter()
    for p in pool:
        primary = max((t for t in p["tags"] if t in weights), key=lambda t: weights[t])
        if per_tag[primary] >= limit:
            continue
        per_tag[primary] += 1
        picked.append((p, primary))
        if len(picked) == count:
            break
    return picked


def upsolve_list(attempted, solved_at, limit=8):
    open_problems = [p for k, p in attempted.items() if k not in solved_at]
    open_problems.sort(key=lambda p: (p.get("rating") or 9999, p["key"]))
    return [{**p, "url": problem_url(p)} for p in open_problems[:limit]]


def activity(solved_at, now: float, days: int = 365):
    today = datetime.fromtimestamp(now, tz=timezone.utc).date()
    start = today - timedelta(days=days - 1)
    counts = Counter()
    for t in solved_at.values():
        d = datetime.fromtimestamp(t, tz=timezone.utc).date()
        if d >= start:
            counts[d] += 1
    return [
        {"date": (start + timedelta(days=i)).isoformat(), "count": counts.get(start + timedelta(days=i), 0)}
        for i in range(days)
    ]


def verdict_summary(verdicts: Counter) -> list[dict[str, Any]]:
    rows, used = [], set()
    for label, codes in VERDICT_GROUPS:
        rows.append({"label": label, "count": sum(verdicts[c] for c in codes)})
        used |= codes
    rows.append({"label": "Other", "count": sum(n for v, n in verdicts.items() if v not in used)})
    return rows


def prepare(info, submissions, problemset_raw) -> dict[str, Any]:
    """The shared groundwork: problems, solves, tag scores and practice range."""
    problemset = index_problemset(problemset_raw)
    attempted, solved_at, verdicts = read_submissions(submissions)

    # Prefer the problemset's tags and ratings: they are updated after contests.
    for key, p in attempted.items():
        if key in problemset:
            p["tags"] = problemset[key]["tags"]
            p["rating"] = problemset[key]["rating"] or p.get("rating")

    rating = info.get("rating")
    return {
        "problemset": problemset,
        "attempted": attempted,
        "solved_at": solved_at,
        "verdicts": verdicts,
        "rating": rating,
        "rows": tag_profile(attempted, solved_at, problemset, rating),
        "band": target_band(attempted, solved_at, rating),
    }


def analyze(info, rating_changes, submissions, problemset_raw, focus=None, now=None, demo=False,
            goal="weak", page=0, ctx=None):
    now = now or time.time()
    ctx = ctx or prepare(info, submissions, problemset_raw)
    problemset, attempted, solved_at = ctx["problemset"], ctx["attempted"], ctx["solved_at"]
    verdicts, rating, rows, band = ctx["verdicts"], ctx["rating"], ctx["rows"], ctx["band"]
    focus = focus if focus in {r["tag"] for r in rows} else None
    rec_band = band if focus else goal_band(band, goal)
    recs = recommend(problemset, set(solved_at), set(attempted), rows, rec_band, focus=focus, goal=goal, page=page)

    day = 24 * 3600
    solved_last_30 = sum(1 for t in solved_at.values() if t >= now - 30 * day)
    solved_prev_30 = sum(1 for t in solved_at.values() if now - 60 * day <= t < now - 30 * day)

    history = [
        {
            "contest": c.get("contestName", ""),
            "contestId": c.get("contestId"),
            "rating": c["newRating"],
            "delta": c["newRating"] - c.get("oldRating", c["newRating"]),
            "time": c.get("ratingUpdateTimeSeconds", 0),
        }
        for c in rating_changes
    ]

    if demo:
        for item in recs:
            item["url"] = None

    upsolve = upsolve_list(attempted, solved_at)
    if demo:
        for item in upsolve:
            item["url"] = None

    return {
        "demo": demo,
        "generatedAt": int(now),
        "profile": {
            "handle": info.get("handle", ""),
            "rating": rating,
            "maxRating": info.get("maxRating"),
            "rank": rank_for(rating),
            "maxRank": rank_for(info.get("maxRating")),
            "contests": len(rating_changes),
        },
        "stats": {
            "solved": len(solved_at),
            "attempted": len(attempted),
            "submissions": sum(verdicts.values()),
            "solvedLast30": solved_last_30,
            "solvedPrev30": solved_prev_30,
        },
        "band": band,
        "recBand": rec_band,
        "goal": goal,
        "page": page,
        "focus": focus,
        "tags": rows,
        "recommendations": recs,
        "upsolve": upsolve,
        "ratingHistory": history,
        "activity": activity(solved_at, now),
        "verdicts": verdict_summary(verdicts),
    }
