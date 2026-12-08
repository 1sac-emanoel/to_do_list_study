"""Testes das regras. Os valores esperados foram calculados à mão."""
import pytest

from studyquest import engine

TODAY = "2026-12-07"  # segunda-feira
H = 3600


def d(n: int) -> str:
    return engine.add_days(TODAY, n)


# ---------------------------------------------------------------- níveis
@pytest.mark.parametrize("hours,level", [
    # passo padrão de 0,5 h: nível N exige 0,5 × (N−1)^1,5 horas
    (0, 1), (0.49, 1), (0.5, 2), (1.41, 2), (1.42, 3), (2.59, 3), (2.6, 4),
    (13.49, 9), (13.5, 10), (171.4, 49), (171.5, 50), (5000, 50),
])
def test_level_thresholds_default_step(hours, level):
    assert engine.level_info(hours * H, 0.5, 50)["level"] == level


def test_level_curve_is_gentler_than_the_old_triangular_one():
    # antes: nível 50 = 1225 h com passo de 1 h; agora, ~343 h com o mesmo passo
    assert engine.sec_needed(50, 1) / H < 400
    assert engine.sec_needed(50, 0.5) / H == pytest.approx(171.5, abs=0.1)
    assert engine.sec_needed(50, 0.25) / H == pytest.approx(85.8, abs=0.1)


def test_sec_needed_is_exact_integer_seconds():
    assert engine.sec_needed(1) == 0
    assert engine.sec_needed(2, 1) == 3600
    assert engine.sec_needed(5, 1) == 8 * 3600
    assert isinstance(engine.sec_needed(17, 0.5), int)


def test_level_step_scales_thresholds():
    # com passo de 1 h o nível 2 exige 1 h e o 5 exige 8 h
    assert engine.level_info(0.9 * H, 1)["level"] == 1
    assert engine.level_info(1 * H, 1)["level"] == 2
    assert engine.level_info(8 * H, 1)["level"] == 5


def test_level_progress_and_hours_to_next():
    info = engine.level_info(1 * H, 1)  # nível 2 (1h) -> nível 3 (2,83h)
    assert info["level"] == 2
    assert info["progress"] == pytest.approx((1 * H - 3600) / (engine.sec_needed(3, 1) - 3600))
    assert info["hoursToNext"] == pytest.approx(engine.sec_needed(3, 1) / H - 1)
    assert info["nextAtHours"] == pytest.approx(engine.sec_needed(3, 1) / H)


def test_max_level_is_capped():
    info = engine.level_info(10_000 * H, 0.5, 50)
    assert info["level"] == 50 and info["maxed"] and info["progress"] == 1


def test_titles():
    titles = engine.load_rules()["titles"]
    assert engine.level_title(1, titles) == "Aprendiz"
    assert engine.level_title(5, titles) == "Explorador"
    assert engine.level_title(50, titles) == "Lenda Viva"


def test_rules_shape():
    rules = engine.load_rules()
    assert rules["maxLevel"] == 50 and len(rules["zones"]) == 10
    assert [p["step"] for p in rules["paces"]] == [0.25, 0.5, 1]
    assert rules["defaults"]["hoursPerLevel"] in [p["step"] for p in rules["paces"]]
    assert rules["coop"]["minLevel"] < 15  # liberado cedo, não no fim da trilha


# ---------------------------------------------------------------- ofensivas
def test_streak_counts_consecutive_days():
    totals = {d(0): 1000, d(-1): 1000, d(-2): 1000, d(-4): 1000}
    assert engine.streaks(totals, 900, TODAY) == {"current": 3, "best": 3}


def test_streak_survives_until_today_is_over():
    # hoje ainda sem estudo: a sequência de ontem continua valendo
    totals = {d(-1): 1000, d(-2): 1000}
    assert engine.streaks(totals, 900, TODAY)["current"] == 2


def test_streak_breaks_after_a_missed_day():
    totals = {d(-2): 1000, d(-3): 1000}
    assert engine.streaks(totals, 900, TODAY)["current"] == 0


def test_streak_ignores_days_below_minimum():
    totals = {d(0): 800, d(-1): 1000}
    assert engine.streaks(totals, 900, TODAY)["current"] == 1


def test_best_streak_can_be_in_the_past():
    totals = {d(-10): 1000, d(-9): 1000, d(-8): 1000, d(-7): 1000, d(0): 1000}
    assert engine.streaks(totals, 900, TODAY) == {"current": 1, "best": 4}


def test_streak_handles_month_and_year_boundaries():
    totals = {"2026-12-31": 1000, "2027-01-01": 1000, "2027-01-02": 1000}
    assert engine.streaks(totals, 900, "2027-01-02") == {"current": 3, "best": 3}


# ---------------------------------------------------------------- desempenho
def test_index_zero_without_activity():
    r = engine.performance_index({}, [], 900, 7200, TODAY)
    assert r["index"] == 0 and r["label"] == "Aquecendo"
    assert r["parts"]["tasks"] is None


def test_index_perfect_week():
    totals = {d(-i): 7200 for i in range(7)}
    tasks = [{"id": "a", "createdDate": d(-5), "due": d(-1), "doneDate": d(-2)}]
    r = engine.performance_index(totals, tasks, 900, 7200, TODAY)
    assert r["index"] == 100 and r["label"] == "Imparável"


def test_index_half_goal_every_day():
    # constância 7/7 = 1; meta 0.5 -> (40*1 + 40*0.5)/80 = 75
    totals = {d(-i): 3600 for i in range(7)}
    r = engine.performance_index(totals, [], 900, 7200, TODAY)
    assert r["index"] == 75 and r["label"] == "Focado"


def test_index_with_tasks_weight():
    # 7 dias na meta (40+40) + 1 tarefa concluída e 1 vencida em aberto (0.5 * 20 = 10) => 90
    totals = {d(-i): 7200 for i in range(7)}
    tasks = [
        {"id": "done", "createdDate": d(-3), "due": d(-1), "doneDate": d(-1)},
        {"id": "late", "createdDate": d(-6), "due": d(-2), "doneDate": None},
    ]
    r = engine.performance_index(totals, tasks, 900, 7200, TODAY)
    assert r["parts"]["tasks"] == 0.5
    assert r["index"] == 90


def test_deleted_and_future_tasks_do_not_count():
    totals = {d(-i): 7200 for i in range(7)}
    tasks = [
        {"id": "gone", "createdDate": d(-6), "due": d(-2), "doneDate": None, "deleted": True},
        {"id": "future", "createdDate": d(-1), "due": d(5), "doneDate": None},
    ]
    r = engine.performance_index(totals, tasks, 900, 7200, TODAY)
    assert r["parts"]["tasks"] is None and r["index"] == 100


def test_index_window_is_exactly_seven_days():
    totals = {d(-7): 7200}  # fora da janela que termina hoje
    assert engine.performance_index(totals, [], 900, 7200, TODAY)["index"] == 0
    totals = {d(-6): 7200}  # primeiro dia da janela
    # constância 1/7, meta 1/7 => 14,28 -> 14
    assert engine.performance_index(totals, [], 900, 7200, TODAY)["index"] == 14


def test_index_rounds_half_up():
    # constância 1/7 e meta 0.5/7: (40/7 + 20/7)/80*100 = 10.714 -> 11
    totals = {TODAY: 3600}
    assert engine.performance_index(totals, [], 900, 7200, TODAY)["index"] == 11


@pytest.mark.parametrize("index,label", [
    (0, "Aquecendo"), (29, "Aquecendo"), (30, "Em ritmo"), (49, "Em ritmo"),
    (50, "Consistente"), (69, "Consistente"), (70, "Focado"), (84, "Focado"),
    (85, "Imparável"), (100, "Imparável"),
])
def test_index_labels(index, label):
    assert engine.index_label(index) == label


# ---------------------------------------------------------------- relatório
def test_report_summary():
    sessions = [
        {"id": "1", "date": d(0), "sec": 3600, "themeId": "matematica"},
        {"id": "2", "date": d(-1), "sec": 1800, "themeId": "programacao"},
        {"id": "3", "date": d(-20), "sec": 7200, "themeId": "matematica"},
    ]
    state = {"profile": {"dailyGoalMin": 60, "minStreakMin": 15}, "sessions": sessions, "tasks": []}
    r = engine.report(state, TODAY)
    assert r["totalHours"] == 3.5
    assert r["level"]["level"] == 4  # 3,5 h: o nível 4 começa em ~2,6 h e o 5, em 4 h (passo de 0,5 h)
    assert r["streak"] == {"current": 2, "best": 2}
    assert r["minutesByTheme"] == {"matematica": 60, "programacao": 30}
    assert [x["minutes"] for x in r["minutesByDay"]] == [0, 0, 0, 0, 0, 30, 60]
    assert r["trend"] == r["index"]["index"] - r["previousIndex"]
