"""The trained model behind the roadmap odds.

A logistic regression trained by ml/train.py on public Codeforces histories. It
estimates the chance that a rating touches a target within some months.
Training needs scikit-learn. Using it does not: the learned numbers sit in
model.json and the prediction is a few lines of arithmetic.

The feature function lives here so training and the live site always agree.
"""
from __future__ import annotations

import json
import math
from functools import lru_cache
from pathlib import Path

MODEL_PATH = Path(__file__).with_name("model.json")


def clip(x: float, low: float, high: float) -> float:
    return max(low, min(high, x))


def reach_features(rating, target, months, solves_per_week, contests_per_month,
                   trend, peak, contests, recent_avg) -> dict[str, float]:
    """trend: rating change over the last 180 days. recent_avg: mean rating of recent solves."""
    need = clip((target - rating) / 100, 0, 8)
    return {
        "need": need,
        "log_months": math.log(months),
        "need_per_month": need / math.sqrt(months),
        "practice": math.log1p(clip(solves_per_week, 0, 40)),
        "contests_planned": math.log1p(clip(contests_per_month, 0, 12)),
        "trend": clip(trend / 100, -4, 4),
        "peak": clip((peak - target) / 100, -8, 4),
        "contests_so_far": math.log1p(contests),
        "difficulty": clip((recent_avg - rating) / 100, -6, 6),
        "rating": rating / 1000,
    }


@lru_cache(maxsize=1)
def _read(_modified: float) -> dict:
    return json.loads(MODEL_PATH.read_text(encoding="utf-8"))


def load() -> dict | None:
    """The trained numbers, read again after a retrain. None when there is no model."""
    try:
        return _read(MODEL_PATH.stat().st_mtime)
    except (OSError, ValueError):
        return None

def predict(name: str, features: dict[str, float]) -> float | None:
    model = load()
    if not model:
        return None
    m = model[name]
    z = m["intercept"] + sum(w * features[f] for f, w in m["weights"].items())
    return 1 / (1 + math.exp(-clip(z, -30, 30)))
