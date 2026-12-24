"""The coach: reads habits, writes comments and builds roadmaps.

Works on the context made by analysis.prepare(). Comments are plain rules on
the numbers. Roadmap odds come from the trained model in model.py.
"""
from __future__ import annotations

import math
import time
from collections import Counter
from statistics import mean
from typing import Any

from . import analysis, model

DAY = 86400
WEEK = 7 * DAY
WEEKS_PER_MONTH = 4.345
GOALS = ("weak", "strong", "rank", "speed", "warmup")
BLOCKERS = ("ideas", "bugs", "slow", "topics", "habit")
SESSION_GAP = 90 * 60        # a longer pause starts a new session
SESSION_LEAD = 25 * 60       # thinking time before a session's first submission

TIPS = {
    "dp": "Write the state in words before any code: what does dp[i] mean, and which smaller states does it need?",
    "greedy": "Try to break your greedy with a small counterexample, then find the exchange argument that saves it.",
    "math": "Work out small cases by hand and look for the pattern before you prove it.",
    "graphs": "Say what the nodes and edges are first. Most of these problems are about finding the graph.",
    "dfs and similar": "Practise DFS and BFS until you can write both without looking, then add components and cycles.",
    "trees": "Root the tree and ask what each subtree should return to its parent.",
    "data structures": "Decide which operations you need and how often. That picks the structure for you.",
    "binary search": "Look for a yes/no question about the answer that flips exactly once.",
    "number theory": "Get fluent with gcd, primes, divisors and modular inverses. Most tasks combine two of them.",
    "combinatorics": "Count a tiny case by brute force and compare it with your formula.",
    "constructive algorithms": "Look at what a valid answer must satisfy, then build the simplest one that does.",
    "implementation": "Plan the code in steps on paper. Aim for a clean first submission, not a fast one.",
    "brute force": "Compare the number of operations with the limits. If it fits, simple is right.",
    "two pointers": "Check that moving one end never makes the other end move back.",
    "strings": "Learn prefix function and hashing. Together they cover most string tasks.",
    "bitmasks": "Treat each bit on its own first and see if the problem splits.",
    "sortings": "Ask what order would make the problem easy, then check why you may sort.",
    "geometry": "Use integers and cross products. Avoid division and floating point where you can.",
    "games": "Mark winning and losing positions for small sizes and look for the pattern.",
}
DEFAULT_TIP = "Read one good tutorial on it first, then solve without looking at the editorial for 45 minutes."


def habits(submissions, solved_at, rating_changes, now: float) -> dict[str, Any]:
    """How much someone really practises, read from the last eight weeks."""
    since = now - 8 * WEEK
    times = sorted(s["creationTimeSeconds"] for s in submissions if s.get("creationTimeSeconds", 0) >= since)
    active = len({int((now - t) // WEEK) for t in times})
    seconds, last = 0.0, None
    for t in times:
        seconds += SESSION_LEAD if last is None or t - last > SESSION_GAP else t - last
        last = t
    contests = sum(1 for c in rating_changes if c.get("ratingUpdateTimeSeconds", 0) >= now - 90 * DAY)
    return {
        "solvesPerWeek": round(sum(1 for t in solved_at.values() if t >= since) / 8, 1),
        "hoursPerWeek": round(seconds / 3600 / 8, 1),
        "activeWeeks": active,
        "contestsPerMonth": round(contests / 3, 1),
        "known": active >= 4,       # enough to plan with, so we don't ask
    }


def contest_chance(rating, problem) -> float | None:
    """Codeforces' own definition: at the problem's rating, half the people solve it in a contest."""
    if not rating or not problem.get("rating"):
        return None
    return round(1 / (1 + 10 ** ((problem["rating"] - rating) / 400)), 2)


def next_rank(rating: int | None) -> tuple[int, str] | None:
    return next(((floor, name) for floor, name in analysis.RANKS if floor > (rating or 0)), None)


def comments(ctx, rating_changes, submissions, habit, blocker, now) -> dict[str, Any]:
    """A headline plus the few remarks that matter most, each with a next step."""
    rows, rating, solved_at, attempted = ctx["rows"], ctx["rating"], ctx["solved_at"], ctx["attempted"]
    out: list[tuple[int, dict[str, Any]]] = []

    def say(priority, tone, title, body, label=None, **action):
        item = {"tone": tone, "title": title, "body": body}
        if label:
            item["action"] = {"label": label, **action}
        out.append((priority, item))

    if not solved_at:
        return {"headline": "Your first solves will tell me a lot. Start with the 800-rated problems below.",
                "comments": [{"tone": "plain", "title": "Start small",
                              "body": "Solve about 20 easy problems. After that I can compare topics and give you real advice.",
                              "action": {"label": "Show starter problems", "goal": "warmup"}}]}

    # Contest trend
    trend = None
    if len(rating_changes) >= 6:
        trend = rating_changes[-1]["newRating"] - rating_changes[-6]["newRating"]
        if trend <= -60:
            say(9, "bad", f"Your rating fell {-trend} over the last five contests",
                "Take a week for upsolving before the next one. The problems you just missed are the best lesson you have.",
                "Practise near your level", goal="speed")
        elif trend >= 60:
            say(5, "good", f"Your rating rose {trend} over the last five contests",
                "What you are doing works. Keep the routine and raise the difficulty a little.",
                "Aim for the next rank", goal="rank")
    if rating_changes:
        idle = int((now - rating_changes[-1]["ratingUpdateTimeSeconds"]) / DAY)
        if idle > 45:
            say(7, "warn", f"Your last rated contest was {idle} days ago",
                "Rating only moves in contests. One round every week or two is enough to see whether practice is working.",
                "Get contest-ready", goal="speed")

    # Practice volume and difficulty
    last30 = sum(1 for t in solved_at.values() if t >= now - 30 * DAY)
    if last30 == 0:
        say(10, "bad", "No new solves in the last 30 days",
            "Don't aim for a big comeback. Two easy problems today, then two more in two days.", "Show easy problems", goal="warmup")
    elif habit["activeWeeks"] <= 4 or blocker == "habit":
        say(9 if blocker == "habit" else 6, "warn", f"You practised in {habit['activeWeeks']} of the last 8 weeks",
            "Short, regular sessions beat one long one. Pick three fixed days and solve one problem on each.",
            "Show a quick problem", goal="warmup")
    else:
        say(3, "good", f"You practised in {habit['activeWeeks']} of the last 8 weeks",
            f"That is about {habit['solvesPerWeek']:g} solved problems a week. This rhythm is worth protecting.")

    recent = sorted(solved_at.items(), key=lambda kv: kv[1])[-30:]
    ratings = [attempted[k]["rating"] for k, _ in recent if attempted[k].get("rating")]
    if rating and len(ratings) >= 10:
        gap = round(mean(ratings) - rating)
        if gap < -150:
            say(8, "warn", "Your practice is too easy",
                f"Your last {len(ratings)} rated solves average {round(mean(ratings))}, which is {-gap} below your rating. "
                "You learn most from problems you can almost solve.", "Show harder problems", goal="rank")
        elif gap > 250:
            say(5, "warn", "You practise well above your rating",
                f"Your recent solves average {gap} above it. That builds knowledge, but contests also need speed on easier problems.",
                "Train speed", goal="speed")

    # Topics
    if rows:
        # Rows are sorted by weakness. Skip topics that hardly appear at this level.
        common = analysis.tag_importance(ctx["problemset"], ctx["band"]["low"], ctx["band"]["high"])
        w = next((r for r in rows if common.get(r["tag"], 0) >= 0.05), rows[0])
        say(9 if blocker == "topics" else 7, "warn", f"{w['tag'].capitalize()} is your weakest topic at this level",
            f"{analysis.reason_for(w)} {TIPS.get(w['tag'], DEFAULT_TIP)}", f"Practise {w['tag']}", tag=w["tag"])
    strong = analysis.strong_tags(rows)
    if strong:
        s = strong[0]
        say(4, "good", f"{s['tag'].capitalize()} is a real strength",
            f"{analysis.reason_for(s)} In contests, look for these problems first.", "Push strengths further", goal="strong")

    # Accuracy
    judged = sum(n for v, n in ctx["verdicts"].items() if v != "COMPILATION_ERROR")
    if judged >= 30:
        wrong = ctx["verdicts"]["WRONG_ANSWER"] / judged
        slow = ctx["verdicts"]["TIME_LIMIT_EXCEEDED"] / judged
        if wrong > 0.4 or blocker == "bugs":
            say(9 if blocker == "bugs" else 6, "warn", f"{round(wrong * 100)}% of your submissions are wrong answers",
                "Before you submit, test the smallest input, the largest input and one case you made up. "
                "Each wrong try costs points in a contest.", "Train clean solves", goal="warmup")
        if slow > 0.12:
            say(5, "warn", f"{round(slow * 100)}% of your submissions hit the time limit",
                "Work out the number of operations before coding. Around 10^8 simple steps per second is the limit in C++.")
    if blocker == "ideas":
        say(9, "plain", "When no idea comes",
            "Give a problem 45 honest minutes, then read only the first hint of the editorial. "
            "Write down the one observation you missed and redo the problem two days later.", "Show problems in reach", goal="speed")
    if blocker == "slow":
        say(9, "plain", "To get faster in contests",
            "Solve problems at or just below your level with a 40-minute timer, and play one virtual contest a week.",
            "Train speed", goal="speed")

    unsolved = len(attempted) - len(solved_at)
    if unsolved >= 5:
        say(6, "warn", f"{unsolved} problems you tried are still open",
            "Finish one a week. You already did half of the work on them.", "See open problems", scroll="upsolve")

    # Headline
    step = next_rank(rating)
    if rating is None:
        headline = f"You have {len(solved_at)} solves and no rating yet. Join a Div. 3 or Div. 4 round to get a starting point."
    elif step is None:
        headline = "You are at the top rank. At this level, pick the topics you enjoy least."
    else:
        away = step[0] - rating
        mood = "" if trend is None else (" and climbing" if trend >= 60 else " but slipping lately" if trend <= -60 else " and holding steady")
        headline = f"You are {away} points from {step[1]}{mood}."
    out.sort(key=lambda x: -x[0])
    chosen = [c for _, c in out[:6]]
    good = next((c for _, c in out if c["tone"] == "good"), None)
    if good and good not in chosen:     # always say one thing that goes well
        chosen[-1] = good
    return {"headline": headline, "comments": chosen}


def report(info, rating_changes, submissions, problemset_raw, focus=None, goal="weak", page=0, blocker=None, now=None, demo=False):
    """The dashboard report with the coach's part added."""
    now = now or time.time()
    ctx = analysis.prepare(info, submissions, problemset_raw)
    data = analysis.analyze(info, rating_changes, submissions, problemset_raw, focus=focus, now=now, demo=demo,
                            goal=goal, page=page, ctx=ctx)
    for p in data["recommendations"]:
        p["chance"] = contest_chance(ctx["rating"], p)
    habit = habits(submissions, ctx["solved_at"], rating_changes, now)
    data["habits"] = habit
    data["coach"] = comments(ctx, rating_changes, submissions, habit, blocker, now)
    return data


# ---------- Roadmap ----------

def reach_chance(rating, target, months, solves, contests, trend, peak, played, recent_avg) -> float | None:
    p = model.predict("reach", model.reach_features(rating, target, months, solves, contests, trend, peak, played, recent_avg))
    return None if p is None else round(p, 2)


def plan_topics(ctx, goal: str, target: int, blocks: int) -> list[dict[str, Any]]:
    """Choose a topic for each block: weak and common at the target level first."""
    importance = analysis.tag_importance(ctx["problemset"], max(800, target - 300), max(1000, target + 100))
    rows = [r for r in ctx["rows"] if importance.get(r["tag"], 0) >= 0.04] or ctx["rows"]

    needs = analysis.relative_need(rows)

    def value(r):
        need = 1 - r["weakness"] if goal == "strong" and r["solved"] >= 3 else needs[r["tag"]]
        return need * math.sqrt(importance.get(r["tag"], 0.01))

    ranked = sorted(rows, key=lambda r: (-value(r), r["tag"]))
    # At most half as many topics as blocks once there is time to return to each.
    unique = blocks if blocks <= 5 else max(5, math.ceil(blocks / 2))
    chosen = ranked[:unique]
    return [chosen[i % len(chosen)] for i in range(blocks)] if chosen else []


def roadmap(info, rating_changes, submissions, problemset_raw, months: int, goal="rank", hours=None, now=None, demo=False):
    now = now or time.time()
    ctx = analysis.prepare(info, submissions, problemset_raw)
    habit = habits(submissions, ctx["solved_at"], rating_changes, now)
    rating = ctx["rating"]
    level = rating or 800
    target, target_name = next_rank(rating) or (level + 100, "a new personal best")

    # Weekly amount: from the handle, unless the person gave their hours.
    source = "handle"
    per_week = max(1, round(habit["solvesPerWeek"]))
    if hours is not None:
        source = "answer"
        # Own pace when it is known, otherwise a common pace for the level.
        if habit["known"] and habit["hoursPerWeek"] >= 1 and habit["solvesPerWeek"] >= 1:
            pace = model.clip(habit["solvesPerWeek"] / habit["hoursPerWeek"], 0.5, 2.5)
        else:
            pace = 1.2 if level < 1400 else 0.9 if level < 1900 else 0.6
        per_week = max(1, round(hours * pace))
    per_week = min(per_week, 40)

    weeks = round(months * WEEKS_PER_MONTH)
    length = 2 if months <= 4 else 3 if months <= 8 else 4
    count = max(1, math.ceil(weeks / length))
    topics = plan_topics(ctx, goal, target, count)
    solved, used = set(ctx["solved_at"]), set()
    contest_ids = sorted(p["contestId"] for p in ctx["problemset"].values())
    recent_from = contest_ids[len(contest_ids) // 2] if contest_ids else 0

    start = max(800, round(level / 100) * 100)
    finish = max(start + 100, math.ceil(target / 100) * 100 + 100)
    blocks = []
    for i, row in enumerate(topics):
        share = i / max(1, count - 1)
        low = int(round((start + (finish - start) * share) / 100) * 100)
        first, last = i * length + 1, min(weeks, (i + 1) * length)
        n = per_week * (last - first + 1)
        # Half of the time on the topic, the rest on contests and mixed practice.
        topic_n = max(1, round(n * 0.5))
        pool = [p for p in ctx["problemset"].values()
                if p["rating"] and low <= p["rating"] <= low + 100 and row["tag"] in p["tags"]
                and p["key"] not in solved and p["key"] not in used]
        pool.sort(key=lambda p: (p["contestId"] < recent_from, -p["solvedCount"], p["key"]))
        picks = sorted(pool[:min(topic_n, 8)], key=lambda p: (p["rating"], p["key"]))
        used |= {p["key"] for p in picks}
        phase = "Foundations" if share < 1 / 3 else "Stretch" if share < 2 / 3 else "Target level"
        blocks.append({
            "phase": phase, "fromWeek": first, "toWeek": last, "topic": row["tag"], "low": low, "high": low + 100,
            "topicProblems": topic_n, "mixedProblems": max(0, n - topic_n),
            "why": analysis.reason_for(row), "tip": TIPS.get(row["tag"], DEFAULT_TIP),
            "problems": [{**{k: p[k] for k in ("key", "contestId", "index", "name", "rating", "tags", "solvedCount")},
                          "url": None if demo else analysis.problem_url(p), "focusTag": row["tag"], "chance": contest_chance(rating, p)}
                         for p in picks],
        })

    # Odds. The first few Codeforces ratings are not settled, so stay quiet until then.
    odds = None
    if rating is not None and len(rating_changes) >= 6 and next_rank(rating) and model.load():
        old = [c["newRating"] for c in rating_changes if c["ratingUpdateTimeSeconds"] <= now - 180 * DAY]
        trend = rating - (old[-1] if old else rating_changes[5]["newRating"])
        recent = [ctx["attempted"][k].get("rating") for k, t in ctx["solved_at"].items() if t >= now - 90 * DAY]
        recent = [r for r in recent if r]
        avg = mean(recent) if recent else rating
        contests = max(1.0, habit["contestsPerMonth"])

        def ask(m=months, solves=per_week, c=contests):
            return reach_chance(rating, target, m, solves, c, trend, info.get("maxRating") or rating, len(rating_changes), avg)

        odds = {
            "chance": ask(), "contestsPerMonth": round(contests, 1),
            "byMonths": [{"months": m, "chance": ask(m=m)} for m in (2, 4, 6, 9, 12)],
            "whatIf": [{"label": f"Solve {per_week * 2} problems a week instead of {per_week}", "chance": ask(solves=per_week * 2)}]
            + ([{"label": "Play four rated contests a month", "chance": ask(c=4)}] if contests < 3.5 else []),
        }

    return {
        "demo": demo, "handle": info.get("handle", ""), "createdAt": int(now), "goal": goal, "months": months, "weeks": weeks,
        "rating": rating, "rank": analysis.rank_for(rating), "target": target, "targetName": target_name,
        "habits": habit, "problemsPerWeek": per_week, "paceSource": source, "odds": odds, "blocks": blocks,
        "weekly": [
            "Topic problems first, while you are fresh.",
            "One rated or virtual contest, played to the end.",
            "Finish the first problem you missed in that contest before starting new ones.",
            "Mixed problems without looking at the tags, so you learn to recognise the topic yourself.",
        ],
    }
