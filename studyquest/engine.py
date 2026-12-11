"""Regras de gamificação do Scriba Quest.

Este módulo é o "espelho" de ``web/js/engine.js``: as duas implementações
seguem exatamente as mesmas fórmulas e são comparadas nos testes por meio de
``tests/fixtures/parity.json``. Se mudar uma regra aqui, mude lá também
(e rode ``python scripts/gen_parity_fixtures.py`` para regenerar o fixture).

Convenções:
* datas são strings ``"YYYY-MM-DD"`` (fuso local do estudante);
* tempo é medido em segundos;
* os dicionários devolvidos usam camelCase para casar com o JSON do app.
"""
from __future__ import annotations

import json
import math
from datetime import date, timedelta
from pathlib import Path

RULES_PATH = Path(__file__).resolve().parent.parent / "web" / "rules.json"

# Pesos do índice de desempenho (somam 100 quando há tarefas relevantes).
WEIGHTS = {"consistency": 40, "goal": 40, "tasks": 20}


def load_rules() -> dict:
    """Lê ``web/rules.json`` (fonte única de temas, prêmios e títulos)."""
    return json.loads(RULES_PATH.read_text(encoding="utf-8"))


# ---------------------------------------------------------------- datas
def add_days(day: str, n: int) -> str:
    return (date.fromisoformat(day) + timedelta(days=n)).isoformat()


def totals_by_date(sessions: list[dict]) -> dict[str, int]:
    """Soma os segundos estudados por dia."""
    out: dict[str, int] = {}
    for s in sessions:
        out[s["date"]] = out.get(s["date"], 0) + int(s["sec"])
    return out


# ---------------------------------------------------------------- níveis
def sec_needed(level: int, step_hours: float = 0.5) -> int:
    """Segundos acumulados necessários para *alcançar* o nível ``level``.

    Fórmula: ``passo × 3600 × (N−1)^1,5`` (arredondada ao segundo). Cresce mais
    devagar que a antiga fórmula triangular: com o passo padrão de 0,5 h o
    nível 10 chega em ~13,5 h e o 50 em ~171 h. ``n·√n`` usa só operações
    exatas do IEEE, então o resultado é idêntico ao do JavaScript.
    """
    n = max(0, level - 1)
    return math.floor(step_hours * 3600 * n * math.sqrt(n) + 0.5)


def level_info(total_sec: float, step_hours: float = 0.5, max_level: int = 50) -> dict:
    level = 1
    while level < max_level and total_sec >= sec_needed(level + 1, step_hours):
        level += 1
    current = sec_needed(level, step_hours)
    nxt = sec_needed(level + 1, step_hours) if level < max_level else None
    progress = 1 if nxt is None else (total_sec - current) / (nxt - current)
    return {
        "level": level,
        "hours": total_sec / 3600,
        "progress": progress,
        "hoursToNext": 0 if nxt is None else (nxt - total_sec) / 3600,
        "nextAtHours": None if nxt is None else nxt / 3600,
        "maxed": nxt is None,
    }


def level_title(level: int, titles: list[dict]) -> str:
    name = titles[0]["name"]
    for t in titles:
        if level >= t["fromLevel"]:
            name = t["name"]
    return name


# ---------------------------------------------------------------- ofensivas
def streaks(totals: dict[str, int], min_sec: int, today: str) -> dict:
    """Ofensiva atual e melhor ofensiva.

    Um dia conta quando o estudo chega a ``min_sec``. Se hoje ainda não
    bateu a meta mínima, a ofensiva atual continua contando até ontem
    (o dia de hoje ainda não acabou, então não "quebra" a sequência).
    """
    min_sec = max(1, min_sec)

    def ok(d: str) -> bool:
        return totals.get(d, 0) >= min_sec

    current = 0
    d = today if ok(today) else add_days(today, -1)
    while ok(d) and current < 36500:
        current += 1
        d = add_days(d, -1)

    best = run = 0
    prev = None
    for day in sorted(k for k in totals if ok(k)):
        run = run + 1 if prev is not None and add_days(prev, 1) == day else 1
        best = max(best, run)
        prev = day
    return {"current": current, "best": max(best, current)}


# ---------------------------------------------------------------- desempenho
def index_label(index: int) -> str:
    if index < 30:
        return "Aquecendo"
    if index < 50:
        return "Em ritmo"
    if index < 70:
        return "Consistente"
    if index < 85:
        return "Focado"
    return "Imparável"


def performance_index(totals: dict[str, int], tasks: list[dict],
                      min_sec: int, goal_sec: int, end: str) -> dict:
    """Índice de desempenho (0–100) da janela de 7 dias que termina em ``end``.

    * Constância (peso 40): dias com estudo >= mínimo / 7.
    * Meta diária (peso 40): média de min(1, estudado / meta) nos 7 dias.
    * Tarefas (peso 20): concluídas na janela / (concluídas + vencidas em
      aberto). Sem tarefas relevantes, o peso é redistribuído entre os dois
      primeiros critérios — quem não usa tarefas não é punido.
    """
    min_sec = max(1, min_sec)
    goal_sec = max(1, goal_sec)
    start = add_days(end, -6)

    days = 0
    goal_sum = 0.0
    for i in range(7):
        sec = totals.get(add_days(start, i), 0)
        if sec >= min_sec:
            days += 1
        goal_sum += min(1, sec / goal_sec)
    consistency = days / 7
    goal = goal_sum / 7

    done = due = 0
    for t in tasks:
        if t.get("deleted"):
            continue
        done_date = t.get("doneDate")
        if done_date and start <= done_date <= end:
            done += 1
        elif ((t.get("createdDate") or "") <= end and t.get("due")
              and t["due"] <= end and (not done_date or done_date > end)):
            due += 1
    relevant = done + due
    tasks_score = done / relevant if relevant > 0 else None

    num = WEIGHTS["consistency"] * consistency + WEIGHTS["goal"] * goal
    den = WEIGHTS["consistency"] + WEIGHTS["goal"]
    if tasks_score is not None:
        num += WEIGHTS["tasks"] * tasks_score
        den += WEIGHTS["tasks"]
    index = math.floor(100 * num / den + 0.5)
    return {
        "index": index,
        "label": index_label(index),
        "parts": {"consistency": consistency, "goal": goal, "tasks": tasks_score},
    }


# ---------------------------------------------------------------- relatório
def report(state: dict, today: str, rules: dict | None = None) -> dict:
    """Relatório semanal usado pelo ``/api/report`` e pela CLI."""
    rules = rules or load_rules()
    profile = state.get("profile", {})
    sessions = state.get("sessions", [])
    tasks = state.get("tasks", [])
    totals = totals_by_date(sessions)
    total_sec = sum(totals.values())
    min_sec = int(profile.get("minStreakMin", rules["defaults"]["minStreakMin"])) * 60
    goal_sec = int(profile.get("dailyGoalMin", rules["defaults"]["dailyGoalMin"])) * 60
    step = profile.get("hoursPerLevel", rules["defaults"]["hoursPerLevel"])

    lvl = level_info(total_sec, step, rules["maxLevel"])
    now = performance_index(totals, tasks, min_sec, goal_sec, today)
    before = performance_index(totals, tasks, min_sec, goal_sec, add_days(today, -7))

    week_start = add_days(today, -6)
    by_theme: dict[str, int] = {}
    for s in sessions:
        if week_start <= s["date"] <= today:
            key = s.get("themeId") or "sem-tema"
            by_theme[key] = by_theme.get(key, 0) + int(s["sec"])
    by_day = [
        {"date": add_days(week_start, i),
         "minutes": totals.get(add_days(week_start, i), 0) // 60}
        for i in range(7)
    ]
    return {
        "today": today,
        "totalHours": round(total_sec / 3600, 2),
        "level": lvl,
        "title": level_title(lvl["level"], rules["titles"]),
        "streak": streaks(totals, min_sec, today),
        "index": now,
        "previousIndex": before["index"],
        "trend": now["index"] - before["index"],
        "minutesByTheme": {k: v // 60 for k, v in sorted(by_theme.items())},
        "minutesByDay": by_day,
    }
