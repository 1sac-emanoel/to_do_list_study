"""Testes das regras. Os valores esperados foram calculados à mão."""
import pytest

from studyquest import engine

TODAY = "2026-12-07"  # segunda-feira
H = 3600


def d(n: int) -> str:
    return engine.add_days(TODAY, n)


# ---------------------------------------------------------------- níveis
@pytest.mark.parametrize("hours,level", [
    (0, 1), (0.99, 1), (1, 2), (2.99, 2), (3, 3), (5.99, 3), (6, 4), (10, 5), (45, 10),
    (1225, 50), (5000, 50),
])
def test_level_thresholds_one_hour_step(hours, level):
    assert engine.level_info(hours * H, 1, 50)["level"] == level


def test_level_step_scales_thresholds():
    # com passo de 2 h o nível 2 exige 2 h e o 3 exige 6 h
    assert engine.level_info(1.9 * H, 2)["level"] == 1
    assert engine.level_info(2 * H, 2)["level"] == 2
    assert engine.level_info(6 * H, 2)["level"] == 3


def test_level_progress_and_hours_to_next():
    info = engine.level_info(2 * H, 1)  # nível 2 (1h) -> nível 3 (3h): metade do caminho
    assert info["level"] == 2
    assert info["progress"] == pytest.approx(0.5)
    assert info["hoursToNext"] == pytest.approx(1.0)
    assert info["nextAtHours"] == pytest.approx(3.0)


def test_max_level_is_capped():
    info = engine.level_info(10_000 * H, 1, 50)
    assert info["level"] == 50 and info["maxed"] and info["progress"] == 1


def test_titles():
    titles = engine.load_rules()["titles"]
    assert engine.level_title(1, titles) == "Viajante"
    assert engine.level_title(4, titles) == "Arqueiro"
    assert engine.level_title(50, titles) == "Lenda Viva"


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
    assert r["level"]["level"] == 3  # 3,5 h acumuladas: nível 3 começa em 3 h
    assert r["streak"] == {"current": 2, "best": 2}
    assert r["minutesByTheme"] == {"matematica": 60, "programacao": 30}
    assert [x["minutes"] for x in r["minutesByDay"]] == [0, 0, 0, 0, 0, 30, 60]
    assert r["trend"] == r["index"]["index"] - r["previousIndex"]
