from app import analysis, demo


def sub(cid, index, verdict, tags, rating=1200, t=1_700_000_000):
    return {
        "problem": {"contestId": cid, "index": index, "name": f"P{cid}{index}", "rating": rating, "tags": tags},
        "verdict": verdict,
        "creationTimeSeconds": t,
    }


def test_solved_and_gym_handling():
    subs = [
        sub(1, "A", "WRONG_ANSWER", ["dp"]),
        sub(1, "A", "OK", ["dp"]),
        sub(2, "B", "WRONG_ANSWER", ["graphs"]),
        sub(100500, "A", "OK", ["dp"]),  # gym, ignored
    ]
    attempted, solved_at, verdicts = analysis.read_submissions(subs)
    assert set(attempted) == {"1A", "2B"}
    assert set(solved_at) == {"1A"}
    assert verdicts["OK"] == 1 and verdicts["WRONG_ANSWER"] == 2


def test_rank_names():
    assert analysis.rank_for(None) == "Unrated"
    assert analysis.rank_for(1199) == "Newbie"
    assert analysis.rank_for(1344) == "Pupil"
    assert analysis.rank_for(1900) == "Candidate master"


def test_beginner_band():
    band = analysis.target_band({}, {}, None)
    assert band == {"low": 800, "high": 1000, "beginner": True}


def test_demo_report_finds_planted_weak_tags():
    info, rating, subs, problemset = demo.build(now=1_800_000_000)
    report = analysis.analyze(info, rating, subs, problemset, now=1_800_000_000, demo=True)

    weakest = [r["tag"] for r in report["tags"][:6]]
    strongest = [r["tag"] for r in report["tags"][-4:]]
    assert {"dp", "graphs", "trees"} & set(weakest)
    assert {"implementation", "brute force", "math", "strings", "sortings"} & set(strongest)
    assert "implementation" not in weakest

    recs = report["recommendations"]
    assert len(recs) == 10
    band = report["band"]
    assert all(band["low"] <= r["rating"] <= band["high"] for r in recs)
    _, solved_at, _ = analysis.read_submissions(subs)
    assert not any(r["key"] in solved_at for r in recs)
    assert all(r["url"] is None for r in recs)  # demo links are disabled


def test_focus_tag_limits_recommendations():
    info, rating, subs, problemset = demo.build(now=1_800_000_000)
    report = analysis.analyze(info, rating, subs, problemset, focus="dp", now=1_800_000_000)
    assert report["focus"] == "dp"
    assert report["recommendations"]
    assert all("dp" in r["tags"] for r in report["recommendations"])
