"""Testes da sincronização e da API."""
import pytest
from fastapi.testclient import TestClient

from studyquest.api import create_app
from studyquest.store import empty_state, merge_states, sanitize_state

DEFAULT_PASSWORD = "senha-forte-1"


def session(sid, date="2026-12-07", sec=1800, **kw):
    return {"id": sid, "date": date, "sec": sec, "start": 1000, "end": 2000, **kw}


def task(tid, updated, title="t", **kw):
    return {"id": tid, "title": title, "updatedAt": updated, "createdDate": "2026-12-01", **kw}


@pytest.fixture()
def client(tmp_path):
    """Cliente já logado como a conta padrão ``ana-id`` (simula o aparelho dela)."""
    app = create_app(db_path=tmp_path / "t.db", web_dir=tmp_path / "nao-existe")
    with TestClient(app) as c:
        r = c.post("/api/auth/signup", json={"memberId": "ana-id", "password": DEFAULT_PASSWORD})
        assert r.status_code == 200, r.text
        c.headers["Authorization"] = f"Bearer {r.json()['token']}"
        yield c


def login_headers(client, member, password=DEFAULT_PASSWORD):
    """Cria (ou loga) outra conta e devolve o cabeçalho de autenticação dela,
    pra simular uma segunda pessoa usando o mesmo servidor."""
    r = client.post("/api/auth/signup", json={"memberId": member, "password": password})
    if r.status_code == 409:
        r = client.post("/api/auth/login", json={"memberId": member, "password": password})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['token']}"}


# ---------------------------------------------------------------- mesclagem
def test_merge_unions_sessions_from_two_devices():
    a = sanitize_state({"sessions": [session("pc-1")]})
    b = sanitize_state({"sessions": [session("cel-1"), session("pc-1")]})
    merged = merge_states(a, b)
    assert sorted(s["id"] for s in merged["sessions"]) == ["cel-1", "pc-1"]


def test_merge_task_newest_wins_and_deletion_propagates():
    a = sanitize_state({"tasks": [task("1", 100, "antigo"), task("2", 100)]})
    b = sanitize_state({"tasks": [task("1", 200, "novo"), task("2", 300, deleted=True)]})
    merged = merge_states(a, b)
    by_id = {t["id"]: t for t in merged["tasks"]}
    assert by_id["1"]["title"] == "novo"
    assert by_id["2"]["deleted"] is True
    # versão mais antiga não sobrescreve a mais nova
    again = merge_states(merged, a)
    assert {t["id"]: t["title"] for t in again["tasks"]}["1"] == "novo"


def test_empty_new_device_never_overwrites_existing_profile():
    stored = sanitize_state({"profile": {"name": "Isac", "updatedAt": 500}})
    merged = merge_states(stored, empty_state())
    assert merged["profile"]["name"] == "Isac"


def test_profile_latest_edit_wins():
    a = sanitize_state({"profile": {"name": "A", "updatedAt": 100}})
    b = sanitize_state({"profile": {"name": "B", "updatedAt": 200}})
    assert merge_states(a, b)["profile"]["name"] == "B"
    assert merge_states(b, a)["profile"]["name"] == "B"


def test_sanitize_drops_garbage():
    state = sanitize_state({
        "sessions": [session("ok"), {"id": "x"}, "lixo", session("neg", sec=-5),
                     session("data-ruim", date="ontem")],
        "tasks": [task("1", 1, priority="urgente"), {"title": "sem id"}, 42],
        "profile": {"dailyGoalMin": 99999, "name": "x" * 500, "timer": {"status": "running"}},
        "timer": {"status": "running"},
    })
    assert [s["id"] for s in state["sessions"]] == ["ok"]
    assert [t["priority"] for t in state["tasks"]] == ["media"]
    assert state["profile"]["dailyGoalMin"] == 1440
    assert len(state["profile"]["name"]) == 40
    assert "timer" not in state and "timer" not in state["profile"]


# ---------------------------------------------------------------- contas (login)
def test_health_reports_invite_requirement_but_needs_no_login(tmp_path):
    app = create_app(db_path=tmp_path / "t.db", web_dir=tmp_path / "x")
    with TestClient(app) as c:
        r = c.get("/api/health")
        assert r.status_code == 200 and r.json()["ok"] is True and r.json()["signupInviteRequired"] is False


def test_signup_requires_strong_enough_password_and_valid_member_id(client):
    assert client.post("/api/auth/signup", json={"memberId": "ab", "password": DEFAULT_PASSWORD}).status_code == 422
    assert client.post("/api/auth/signup", json={"memberId": "fulano", "password": "123"}).status_code == 422
    assert client.post("/api/auth/signup", json={"memberId": "com espaço", "password": DEFAULT_PASSWORD}).status_code == 422


def test_cannot_signup_twice_and_login_checks_password(tmp_path):
    app = create_app(db_path=tmp_path / "t.db", web_dir=tmp_path / "nao")
    with TestClient(app) as c:
        assert c.post("/api/auth/signup", json={"memberId": "ana-id", "password": DEFAULT_PASSWORD}).status_code == 200
        assert c.post("/api/auth/signup", json={"memberId": "ana-id", "password": "outra-senha-1"}).status_code == 409
        assert c.post("/api/auth/login", json={"memberId": "ana-id", "password": "errada-123"}).status_code == 401
        assert c.post("/api/auth/login", json={"memberId": "ana-id", "password": DEFAULT_PASSWORD}).status_code == 200


def test_signup_invite_token_gates_signup_not_login_or_data(tmp_path):
    app = create_app(db_path=tmp_path / "t.db", web_dir=tmp_path / "x", token="segredo")
    with TestClient(app) as c:
        assert c.get("/api/health").json()["signupInviteRequired"] is True
        # sem login, dados são protegidos
        assert c.get("/api/state").status_code == 401
        assert c.post("/api/sync", json={"state": {}}).status_code == 401
        # convite ausente/errado bloqueia o cadastro
        assert c.post("/api/auth/signup", json={"memberId": "ana-id", "password": DEFAULT_PASSWORD}).status_code == 401
        bad = c.post("/api/auth/signup", json={"memberId": "ana-id", "password": DEFAULT_PASSWORD}, headers={"X-Token": "errado"})
        assert bad.status_code == 401
        # com o convite certo, cadastra normalmente
        r = c.post("/api/auth/signup", json={"memberId": "ana-id", "password": DEFAULT_PASSWORD}, headers={"X-Token": "segredo"})
        assert r.status_code == 200
        hdrs = {"Authorization": f"Bearer {r.json()['token']}"}
        assert c.get("/api/state", headers=hdrs).status_code == 200
        # login de quem já tem conta não precisa mais do convite
        assert c.post("/api/auth/login", json={"memberId": "ana-id", "password": DEFAULT_PASSWORD}).status_code == 200


def test_each_account_only_sees_its_own_state(tmp_path):
    app = create_app(db_path=tmp_path / "t.db", web_dir=tmp_path / "nao")
    with TestClient(app) as c:
        ana = c.post("/api/auth/signup", json={"memberId": "ana-id", "password": DEFAULT_PASSWORD}).json()
        beto = c.post("/api/auth/signup", json={"memberId": "beto-id", "password": DEFAULT_PASSWORD}).json()
        ana_hdrs = {"Authorization": f"Bearer {ana['token']}"}
        beto_hdrs = {"Authorization": f"Bearer {beto['token']}"}
        c.post("/api/sync", json={"state": {"tasks": [task("a", 1, "da Ana")]}}, headers=ana_hdrs)
        c.post("/api/sync", json={"state": {"tasks": [task("b", 1, "do Beto")]}}, headers=beto_hdrs)
        assert [t["id"] for t in c.get("/api/state", headers=ana_hdrs).json()["tasks"]] == ["a"]
        assert [t["id"] for t in c.get("/api/state", headers=beto_hdrs).json()["tasks"]] == ["b"]


# ---------------------------------------------------------------- API
def test_health(client):
    r = client.get("/api/health")
    assert r.status_code == 200 and r.json()["ok"] is True


def test_sync_roundtrip_between_two_devices(client):
    """"pc" e "phone" são dois aparelhos da MESMA conta (mesmo login nos dois)."""
    pc = {"state": {"updatedAt": 10, "sessions": [session("pc-1", sec=600)],
                    "tasks": [task("a", 10, "do PC")]}}
    assert client.post("/api/sync", json=pc).status_code == 200

    phone = {"state": {"updatedAt": 20, "sessions": [session("cel-1", sec=900)],
                       "tasks": [task("b", 20, "do celular")]}}
    merged = client.post("/api/sync", json=phone).json()
    assert {s["id"] for s in merged["sessions"]} == {"pc-1", "cel-1"}
    assert {t["id"] for t in merged["tasks"]} == {"a", "b"}
    assert client.get("/api/state").json() == merged


def test_sync_is_idempotent(client):
    payload = {"state": {"sessions": [session("1")], "tasks": [task("a", 5)]}}
    first = client.post("/api/sync", json=payload).json()
    second = client.post("/api/sync", json=payload).json()
    assert first == second and len(second["sessions"]) == 1


def test_report_endpoint(client):
    client.post("/api/sync", json={"state": {"sessions": [session("1", sec=3600)]}})
    r = client.get("/api/report", params={"today": "2026-12-07"})
    assert r.status_code == 200
    body = r.json()
    assert body["totalHours"] == 1.0 and body["level"]["level"] == 2
    assert client.get("/api/report", params={"today": "amanhã"}).status_code == 422


def test_serves_the_web_app(tmp_path):
    web = tmp_path / "web"
    web.mkdir()
    (web / "index.html").write_text("<h1>oi</h1>", encoding="utf-8")
    with TestClient(create_app(db_path=tmp_path / "t.db", web_dir=web)) as c:
        assert "<h1>oi</h1>" in c.get("/").text
        assert c.get("/api/health").status_code == 200


# ---------------------------------------------------------------- modo cooperativo
WEEK = "2026-12-07"  # segunda-feira


def new_group(client, goal=10, nick="Ana"):
    """Cria um grupo como a conta autenticada do ``client`` (padrão: ana-id)."""
    r = client.post("/api/group", json={"nickname": nick, "goalHours": goal, "worldId": "alice", "name": "Turma", "kind": "boss"})
    assert r.status_code == 200, r.text
    return r.json()


def test_group_create_join_and_sum_the_week(client):
    g = new_group(client)
    code = g["code"]
    assert len(code) == 6 and g["goalHours"] == 10 and g["worldId"] == "alice" and g["kind"] == "boss"
    assert [m["nickname"] for m in g["members"]] == ["Ana"]

    beto = login_headers(client, "beto-id")
    r = client.post(f"/api/group/{code}/join", json={"nickname": "Beto"}, headers=beto)
    assert r.status_code == 200
    client.post(f"/api/group/{code}/report", json={"week": WEEK, "weekSec": 4 * 3600})
    snap = client.post(f"/api/group/{code}/report", json={"week": WEEK, "weekSec": 7 * 3600}, headers=beto).json()
    assert snap["totalSec"] == 11 * 3600 and snap["done"] is True
    assert snap["members"][0]["nickname"] == "Beto"  # quem mais contribuiu aparece primeiro

    # a mesma pessoa mandando de dois aparelhos nunca diminui as horas da semana
    again = client.post(f"/api/group/{code}/report", json={"week": WEEK, "weekSec": 3600}, headers=beto).json()
    assert again["totalSec"] == 11 * 3600


def test_group_ignores_a_forged_member_id_in_the_payload(client):
    code = new_group(client)["code"]
    beto = login_headers(client, "beto-id")
    client.post(f"/api/group/{code}/join", json={"nickname": "Beto", "memberId": "ana-id"}, headers=beto)
    g = client.get(f"/api/group/{code}").json()
    # mesmo mandando memberId="ana-id" no corpo, vale a identidade autenticada (beto-id)
    assert sorted(m["nickname"] for m in g["members"]) == ["Ana", "Beto"]


def test_group_new_week_starts_from_zero(client):
    code = new_group(client)["code"]
    client.post(f"/api/group/{code}/report", json={"week": WEEK, "weekSec": 3600})
    nxt = client.get(f"/api/group/{code}", params={"week": "2026-12-14"}).json()
    assert nxt["totalSec"] == 0 and nxt["done"] is False
    assert client.get(f"/api/group/{code}", params={"week": WEEK}).json()["totalSec"] == 3600


def test_group_rules_and_errors(client):
    r = client.post("/api/group", json={"nickname": "Ana", "goalHours": 7})
    assert r.status_code == 422  # meta fora das opções
    assert client.post("/api/group", json={"nickname": "A", "goalHours": 10}).status_code == 422
    assert client.get("/api/group/ZZZZZZ").status_code == 404
    assert client.get("/api/group/abc").status_code == 422
    code = new_group(client)["code"]
    intruso = login_headers(client, "intruso-id")
    assert client.post(f"/api/group/{code}/report", json={"week": WEEK, "weekSec": 5}, headers=intruso).status_code == 404
    assert client.post(f"/api/group/{code}/report", json={"week": "ontem", "weekSec": 5}).status_code == 422
    # valores absurdos são limitados a uma semana
    snap = client.post(f"/api/group/{code}/report", json={"week": WEEK, "weekSec": 10**9}).json()
    assert snap["totalSec"] == 7 * 86_400


def test_group_is_limited_to_eight_members_and_empties_out(client):
    code = new_group(client)["code"]  # ana-id já é o 1º membro
    members = [login_headers(client, f"mem{i}") for i in range(7)]
    for i, hdrs in enumerate(members):
        assert client.post(f"/api/group/{code}/join", json={"nickname": f"Pessoa {i}"}, headers=hdrs).status_code == 200
    extra = login_headers(client, "extra-id")
    assert client.post(f"/api/group/{code}/join", json={"nickname": "Extra"}, headers=extra).status_code == 409
    # quem já está no grupo pode entrar de novo (outro aparelho) sem ocupar vaga
    assert client.post(f"/api/group/{code}/join", json={"nickname": "Pessoa 3b"}, headers=members[3]).status_code == 200
    assert client.post(f"/api/group/{code}/leave", json={}).status_code == 200  # ana-id
    for hdrs in members:
        assert client.post(f"/api/group/{code}/leave", json={}, headers=hdrs).status_code == 200
    assert client.get(f"/api/group/{code}").status_code == 404


def test_group_endpoints_need_login(tmp_path):
    app = create_app(db_path=tmp_path / "t.db", web_dir=tmp_path / "nao")
    with TestClient(app) as c:
        assert c.post("/api/group", json={"nickname": "Ana", "goalHours": 10}).status_code == 401
        r = c.post("/api/auth/signup", json={"memberId": "ana-id", "password": DEFAULT_PASSWORD})
        hdrs = {"Authorization": f"Bearer {r.json()['token']}"}
        ok = c.post("/api/group", json={"nickname": "Ana", "goalHours": 10}, headers=hdrs)
        assert ok.status_code == 200
