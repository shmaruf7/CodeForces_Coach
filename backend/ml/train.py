"""Train the roadmap model and write app/model.json.

    pip install -r requirements-train.txt
    python ml/train.py --data C:/somewhere/histories.jsonl

People are split into train and test groups, so every score below is measured
on programmers the model has never seen.
"""
from __future__ import annotations

import argparse
import json
import random
import sys
from datetime import date
from pathlib import Path

import numpy as np
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import brier_score_loss, roc_auc_score
from sklearn.model_selection import GroupShuffleSplit
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app import analysis, model  # noqa: E402

DAY = 86400
MONTH = 30.44 * DAY
MIN_CONTESTS = 6           # the first few ratings on Codeforces are not settled
HORIZONS = [2, 4, 6, 9, 12]
FLOORS = [f for f, _ in analysis.RANKS][1:]


def reach_rows(user, data_end, rng):
    """Stand at past moments, then look at whether the next ranks were touched."""
    contests = sorted(user["contests"])
    solves = sorted((p[4], p[1]) for p in user["problems"] if p[4] is not None)
    if len(contests) <= MIN_CONTESTS:
        return
    start, step = contests[MIN_CONTESTS - 1][0] + 1, 90 * DAY
    t = start + rng.random() * step
    while t < data_end - 2 * MONTH:
        past = [c for c in contests if c[0] <= t]
        rating = past[-1][2]
        before = [c[2] for c in past if c[0] <= t - 180 * DAY]
        trend = rating - (before[-1] if before else past[MIN_CONTESTS - 1][2])
        peak = max(c[2] for c in past)
        recent = [r for s, r in solves if t - 90 * DAY <= s <= t]
        avg = sum(recent) / len(recent) if recent else rating
        targets = [f for f in FLOORS if f > rating][:2]
        for months in HORIZONS:
            end = t + months * MONTH
            if end > data_end:
                break
            future = [c for c in contests if t < c[0] <= end]
            if not future:
                continue   # the question is about people who keep competing
            weekly = sum(1 for s, _ in solves if t < s <= end) / (months * 4.345)
            best = max(c[2] for c in future)
            for target in targets:
                yield model.reach_features(rating, target, months, weekly, len(future) / months,
                                           trend, peak, len(past), avg), int(best >= target)
        t += step


def fit(rows, groups, name):
    names = list(rows[0][0])
    X = np.array([[r[0][n] for n in names] for r in rows])
    y = np.array([r[1] for r in rows])
    groups = np.array(groups)
    # Weight people equally, so a few very active accounts don't dominate.
    counts = np.bincount(groups)
    w = 1 / counts[groups]
    w *= len(w) / w.sum()
    tr, te = next(GroupShuffleSplit(1, test_size=0.25, random_state=41).split(X, y, groups))

    def pipe():
        return make_pipeline(StandardScaler(), LogisticRegression(alpha=3.0, max_iter=2000))

    linear = pipe().fit(X[tr], y[tr], logisticregression__sample_weight=w[tr])
    p = linear.predict_proba(X[te])[:, 1]
    trees = HistGradientBoostingClassifier(max_depth=4, learning_rate=0.05, max_iter=200, min_samples_leaf=100)
    q = trees.fit(X[tr], y[tr], sample_weight=w[tr]).predict_proba(X[te])[:, 1]
    base = np.average(y[tr], weights=w[tr])

    def scores(pred):
        return {"auc": round(float(roc_auc_score(y[te], pred, sample_weight=w[te])), 3),
                "brier": round(float(brier_score_loss(y[te], pred, sample_weight=w[te])), 4)}

    calibration = []
    for lo in np.arange(0, 1, 0.1):
        m = (p >= lo) & (p < lo + 0.1)
        if m.sum() >= 30:
            calibration.append({"said": round(float(np.average(p[m], weights=w[te][m])), 2),
                                "happened": round(float(np.average(y[te][m], weights=w[te][m])), 2), "n": int(m.sum())})
    final = pipe().fit(X, y, logisticregression__sample_weight=w)
    sc, lr = final[0], final[1]
    coef = lr.coef_[0] / sc.scale_
    report = {
        "people": int(len(set(groups))), "rows": len(rows), "testPeople": int(len(set(groups[te]))),
        "baseRate": round(float(base), 3), "logistic": scores(p), "boostedTrees": scores(q),
        "alwaysBaseRate": {"brier": round(float(brier_score_loss(y[te], np.full(len(te), base), sample_weight=w[te])), 4)},
        "calibration": calibration,
    }
    print(name, json.dumps(report, indent=1))
    print({n: round(float(c), 3) for n, c in zip(names, lr.coef_[0])})
    return {
        "weights": {n: round(float(c), 5) for n, c in zip(names, coef)},
        "intercept": round(float(lr.intercept_[0] - (coef * sc.mean_).sum()), 5),
        "test": report,
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", type=Path, required=True)
    args = ap.parse_args()
    users = [json.loads(line) for line in args.data.open(encoding="utf-8")]
    data_end = max(c[0] for u in users for c in u["contests"])
    rng = random.Random(41)
    r_rows, r_groups = [], []
    for g, u in enumerate(users):
        rows = list(reach_rows(u, data_end, rng))
        r_rows += rows
        r_groups += [g] * len(rows)
    result = {"trained": date.today().isoformat(), "reach": fit(r_rows, r_groups, "reach")}
    model.MODEL_PATH.write_text(json.dumps(result, indent=1), encoding="utf-8")
    print("wrote", model.MODEL_PATH)


if __name__ == "__main__":
    main()
