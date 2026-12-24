import pytest
from fastapi.testclient import TestClient

from app import analysis, coaching, demo, platforms
from app.main import app

NOW = 1_800_000_000
DAY = 86400


@pytest.fixture(scope="module")
def data():
    return demo.build(now=NOW)


@pytest.mark.parametrize("goal", coaching.GOALS)
def test_every_goal_gives_unsolved_problems_in_its_range(data, goal):
    report = coaching.report(*data, goal=goal, now=NOW)
    _, solved_at, _ = analysis.read_submissions(data[2])
    band = report["recBand"]
    assert report["recommendations"]
    for p in report["recommendations"]:
        assert band["low"] <= p["rating"] <= band["high"]
        assert p["key"] not in solved_at
        assert 0 <= p["chance"] <= 1


def test_strong_goal_targets_strong_tags(data):
    report = coaching.report(*data, goal="strong", now=NOW)
    strong = {r["tag"] for r in analysis.strong_tags(report["tags"])}
    assert {p["focusTag"] for p in report["recommendations"]} <= strong


def test_pages_do_not_repeat_problems(data):
    pages = [{p["key"] for p in coaching.report(*data, page=n, now=NOW)["recommendations"]} for n in range(3)]
    assert all(pages)
    assert not pages[0] & pages[1] and not pages[1] & pages[2] and not pages[0] & pages[2]


def test_blocker_changes_the_comments(data):
    titles = [c["title"] for c in coaching.report(*data, blocker="ideas", now=NOW)["coach"]["comments"]]
    assert "When no idea comes" in titles
    assert len(titles) <= 6


def test_someone_without_submissions_gets_a_start(data):
    info = {"handle": "new_user"}
    report = coaching.report(info, [], [], data[3], now=NOW)
    assert report["coach"]["comments"]
    assert not report["habits"]["known"]
    plan = coaching.roadmap(info, [], [], data[3], months=4, hours=3, now=NOW)
    assert plan["odds"] is None and plan["targetName"] == "Pupil"
    assert plan["blocks"][0]["low"] == 800


def test_habits_are_read_from_submissions():
    subs, solved = [], {}
    for week in range(8):
        t = NOW - week * 7 * DAY - DAY
        subs += [{"creationTimeSeconds": t}, {"creationTimeSeconds": t + 1800}]
        solved[f"{week}A"] = t + 1800
    h = coaching.habits(subs, solved, [], NOW)
    assert h["known"] and h["activeWeeks"] == 8 and h["solvesPerWeek"] == 1
    assert h["hoursPerWeek"] == pytest.approx(55 / 60, abs=0.06)


@pytest.mark.parametrize("months", [1, 2, 4, 6, 12])
def test_roadmap_covers_every_week_once(data, months):
    plan = coaching.roadmap(*data, months=months, now=NOW)
    weeks = [w for b in plan["blocks"] for w in range(b["fromWeek"], b["toWeek"] + 1)]
    assert weeks == list(range(1, plan["weeks"] + 1))
    keys = [p["key"] for b in plan["blocks"] for p in b["problems"]]
    _, solved_at, _ = analysis.read_submissions(data[2])
    assert len(keys) == len(set(keys)) and not set(keys) & set(solved_at)
    lows = [b["low"] for b in plan["blocks"]]
    assert lows == sorted(lows)


def test_stated_hours_replace_the_measured_pace(data):
    few = coaching.roadmap(*data, months=4, hours=3, now=NOW)
    many = coaching.roadmap(*data, months=4, hours=20, now=NOW)
    assert few["paceSource"] == "answer"
    assert few["problemsPerWeek"] < many["problemsPerWeek"]


def test_model_moves_in_sensible_directions(data):
    def reach(target=1400, months=4, solves=5):
        return coaching.reach_chance(1300, target, months, solves, 2, 0, 1350, 30, 1300)

    assert reach(months=2) < reach(months=6) < reach(months=12)
    assert reach(target=1600) < reach()
    assert reach(solves=2) < reach(solves=10)


def test_contest_chance_is_half_at_the_problem_rating():
    assert coaching.contest_chance(1500, {"rating": 1500}) == 0.5
    assert coaching.contest_chance(1300, {"rating": 1700}) == 0.09
    assert coaching.contest_chance(None, {"rating": 1700}) is None


def test_codechef_page_is_read():
    row = '{"code":"X","rating":"%d","end_date":"2026-0%d-01 15:00:00","reason":null}'
    html = ('<div class="rating-star"><span>&#9733;</span><span>&#9733;</span></div>'
            '<h3>Total Problems Solved: 41</h3>'
            '<script>{"date_versus_rating":{"all":[' + ",".join(row % (1400 + i * 10, i + 1) for i in range(6)) + '],"x":[]}}</script>')
    p = platforms.parse_codechef(html, "someone", now=1_783_000_000)
    assert (p["rating"], p["maxRating"], p["solved"], p["badge"], p["contests"]) == (1450, 1450, 41, "2★", 6)
    assert p["comment"].startswith("Up 50")
    with pytest.raises(platforms.PlatformError):
        platforms.parse_codechef("<html>redesigned</html>", "someone")


def test_atcoder_history_is_read():
    rows = [{"IsRated": True, "NewRating": 850, "EndTime": "2026-06-01T22:40:00+09:00"},
            {"IsRated": False, "NewRating": 0, "EndTime": "2026-06-08T22:40:00+09:00"}]
    p = platforms.parse_atcoder(rows, "someone", 12, now=1_783_000_000)
    assert (p["rating"], p["badge"], p["contests"], p["solved"]) == (850, "Green", 1, 12)


def test_endpoints():
    with TestClient(app) as http:
        assert http.get("/api/analyze/demo?goal=speed&blocker=slow&page=1").json()["goal"] == "speed"
        assert http.get("/api/roadmap/demo?months=6").json()["months"] == 6
        assert http.get("/api/roadmap/demo?months=40").status_code == 422
        assert http.get("/api/analyze/demo?goal=nonsense").status_code == 422
        assert http.get("/api/platform/codechef/a%20b").status_code == 400
