"""Gera tests/fixtures/parity.json com casos aleatórios (semente fixa).

Os resultados esperados vêm de studyquest/engine.py; o teste em JavaScript
(tests/engine.test.mjs) confere que web/js/engine.js chega nos mesmos números.
Rode de novo sempre que alterar uma regra:

    python scripts/gen_parity_fixtures.py
"""
import json
import random
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from studyquest import engine  # noqa: E402

TODAY = "2026-12-07"


def make_case(rng: random.Random, i: int) -> dict:
    totals = {}
    for back in range(0, rng.randint(5, 60)):
        if rng.random() < 0.7:
            totals[engine.add_days(TODAY, -back)] = rng.randint(60, 4 * 3600)
    tasks = []
    for n in range(rng.randint(0, 8)):
        created = engine.add_days(TODAY, -rng.randint(0, 20))
        done = engine.add_days(created, rng.randint(0, 10)) if rng.random() < 0.5 else None
        tasks.append({
            "id": f"t{i}-{n}",
            "createdDate": created,
            "due": engine.add_days(created, rng.randint(0, 9)) if rng.random() < 0.7 else None,
            "doneDate": done,
            "deleted": rng.random() < 0.1,
        })
    min_sec = rng.choice([60, 600, 900, 1800])
    goal_sec = rng.choice([1800, 3600, 7200, 3 * 3600])
    step = rng.choice([0.25, 0.5, 0.5, 1])
    total_sec = sum(totals.values()) + rng.choice([0, 0, 3600 * rng.randint(0, 400)])
    return {
        "name": f"caso-{i}",
        "today": TODAY,
        "totals": totals,
        "tasks": tasks,
        "minSec": min_sec,
        "goalSec": goal_sec,
        "step": step,
        "totalSec": total_sec,
        "expected": {
            "level": engine.level_info(total_sec, step, 50),
            "streak": engine.streaks(totals, min_sec, TODAY),
            "index": engine.performance_index(totals, tasks, min_sec, goal_sec, TODAY),
            "indexPrev": engine.performance_index(totals, tasks, min_sec, goal_sec,
                                                  engine.add_days(TODAY, -7)),
        },
    }


def main() -> None:
    rng = random.Random(20261207)
    cases = [make_case(rng, i) for i in range(40)]
    # Casos de borda fixos: sem dados e nível máximo.
    cases.append({
        "name": "vazio", "today": TODAY, "totals": {}, "tasks": [], "minSec": 900,
        "goalSec": 7200, "step": 1, "totalSec": 0,
        "expected": {
            "level": engine.level_info(0, 1, 50),
            "streak": engine.streaks({}, 900, TODAY),
            "index": engine.performance_index({}, [], 900, 7200, TODAY),
            "indexPrev": engine.performance_index({}, [], 900, 7200, engine.add_days(TODAY, -7)),
        },
    })
    cases.append({
        "name": "nivel-maximo", "today": TODAY, "totals": {TODAY: 3600}, "tasks": [],
        "minSec": 900, "goalSec": 3600, "step": 1, "totalSec": 1300 * 3600,
        "expected": {
            "level": engine.level_info(1300 * 3600, 1, 50),
            "streak": engine.streaks({TODAY: 3600}, 900, TODAY),
            "index": engine.performance_index({TODAY: 3600}, [], 900, 3600, TODAY),
            "indexPrev": engine.performance_index({TODAY: 3600}, [], 900, 3600,
                                                  engine.add_days(TODAY, -7)),
        },
    })
    out = ROOT / "tests" / "fixtures" / "parity.json"
    out.write_text(json.dumps(cases, ensure_ascii=False, indent=1, sort_keys=True), encoding="utf-8")
    print(f"{len(cases)} casos gravados em {out.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
