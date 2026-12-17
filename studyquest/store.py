"""Armazenamento (SQLite ou Postgres) e mesclagem do estado entre dispositivos.

O app funciona 100% offline: cada aparelho guarda o próprio estado. Quando há
um servidor por perto (ou hospedado), os aparelhos *mesclam* seus dados com o
dele, sempre dentro da conta de uma pessoa (ver ``accounts``/``sessions``):

* sessões de estudo: união por ``id`` (nunca se perde um estudo);
* tarefas: vence a versão com ``updatedAt`` maior (exclusão = ``deleted``);
* perfil: vence o ``profile.updatedAt`` mais recente.

O cronômetro (``timer``) e as configurações de sincronização ficam só no
aparelho e nunca chegam aqui.

O banco é escolhido pela própria string de conexão: ``postgres://...`` ou
``postgresql://...`` usa Postgres (via ``psycopg``, para hospedagem
multiusuário); qualquer outro caminho usa SQLite (uso local/testes).
"""
from __future__ import annotations

import hashlib
import hmac
import json
import re
import secrets
import sqlite3
import threading
import time
from pathlib import Path

DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
PRIORITIES = {"baixa", "media", "alta"}
MAX_SESSIONS = 100_000
MAX_TASKS = 20_000


def _str(value, limit: int, default: str = "") -> str:
    return value[:limit] if isinstance(value, str) else default


def _int(value, lo: int, hi: int, default: int = 0) -> int:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return default
    return max(lo, min(hi, int(value)))


def _date(value) -> str | None:
    return value if isinstance(value, str) and DATE_RE.match(value) else None


def _opt_id(value) -> str | None:
    return value[:64] if isinstance(value, str) and value else None


def clean_session(raw) -> dict | None:
    if not isinstance(raw, dict):
        return None
    sid, day = _opt_id(raw.get("id")), _date(raw.get("date"))
    sec = _int(raw.get("sec"), 0, 86_400)
    if not sid or not day or sec <= 0:
        return None
    return {
        "id": sid,
        "date": day,
        "sec": sec,
        "start": _int(raw.get("start"), 0, 10**14),
        "end": _int(raw.get("end"), 0, 10**14),
        "taskId": _opt_id(raw.get("taskId")),
        "partId": _opt_id(raw.get("partId")),
        "themeId": _opt_id(raw.get("themeId")),
    }


MAX_PARTS = 3


def clean_parts(raw) -> list[dict]:
    """Um tópico tem no máximo 3 partes (id, título e se está feita)."""
    out = []
    for p in (raw if isinstance(raw, list) else [])[:MAX_PARTS]:
        pid = _opt_id(p.get("id")) if isinstance(p, dict) else None
        title = _str(p.get("title"), 120).strip() if isinstance(p, dict) else ""
        if pid and title:
            out.append({"id": pid, "title": title, "done": bool(p.get("done"))})
    return out


def clean_task(raw) -> dict | None:
    if not isinstance(raw, dict):
        return None
    tid = _opt_id(raw.get("id"))
    if not tid:
        return None
    priority = raw.get("priority")
    return {
        "id": tid,
        "title": _str(raw.get("title"), 200),
        "desc": _str(raw.get("desc"), 2000),
        "parts": clean_parts(raw.get("parts")),
        "themeId": _opt_id(raw.get("themeId")),
        "priority": priority if priority in PRIORITIES else "media",
        "due": _date(raw.get("due")),
        "createdDate": _date(raw.get("createdDate")),
        "doneDate": _date(raw.get("doneDate")),
        "deleted": bool(raw.get("deleted")),
        "updatedAt": _int(raw.get("updatedAt"), 0, 10**14),
    }


def _hours_per_level(value) -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return 0.5
    return max(0.25, min(10, value))


EMAIL_RE = re.compile(r"^[^@\s]{1,64}@[^@\s]{1,255}\.[^@\s]{2,}$")


def _email(value) -> str:
    value = _str(value, 120).strip()
    return value if EMAIL_RE.match(value) else ""


def _phone(value) -> str:
    digits = re.sub(r"\D", "", _str(value, 30))
    return digits if 8 <= len(digits) <= 15 else ""


def _avatar(raw) -> dict:
    raw = raw if isinstance(raw, dict) else {}
    return {
        "skin": _int(raw.get("skin"), 0, 11, 1),
        "hair": _int(raw.get("hair"), 0, 11, 0),
        "style": _int(raw.get("style"), 0, 5, 0),
    }


def _str_list(raw, item_max, list_max) -> list:
    if not isinstance(raw, list):
        return []
    seen = []
    for v in raw:
        if isinstance(v, str) and v and v not in seen:
            seen.append(v[:item_max])
        if len(seen) >= list_max:
            break
    return seen


def _str_map(raw, max_entries) -> dict:
    if not isinstance(raw, dict):
        return {}
    out = {}
    for k, v in raw.items():
        if isinstance(k, str) and isinstance(v, str):
            out[k[:40]] = v[:40]
        if len(out) >= max_entries:
            break
    return out


def _pos_map(raw, max_entries) -> dict:
    """{ itemId: {x, y} } com x/y em % (0 a 100) — onde cada móvel está no cômodo."""
    if not isinstance(raw, dict):
        return {}
    out = {}
    for k, v in raw.items():
        if not (isinstance(k, str) and k and isinstance(v, dict)):
            continue
        out[k[:40]] = {"x": _int(v.get("x"), 0, 100, 50), "y": _int(v.get("y"), 0, 100, 50)}
        if len(out) >= max_entries:
            break
    return out


def clean_profile(raw) -> dict:
    raw = raw if isinstance(raw, dict) else {}
    equipped = raw.get("equipped") if isinstance(raw.get("equipped"), dict) else {}
    themes = raw.get("themes") if isinstance(raw.get("themes"), list) else []
    group_codes = raw.get("groupCodes") if isinstance(raw.get("groupCodes"), list) else []
    return {
        "name": _str(raw.get("name"), 40),
        "email": _email(raw.get("email")),
        "phone": _phone(raw.get("phone")),
        "worldId": _str(raw.get("worldId"), 30),
        "avatar": _avatar(raw.get("avatar")),
        "memberId": _str(raw.get("memberId"), 40),
        # Uma pessoa pode fazer parte de vários grupos ao mesmo tempo (antes era um código só).
        "groupCodes": list(dict.fromkeys(
            _str(c, 12).upper() for c in group_codes if isinstance(c, str) and c
        ))[:8],
        "rulesV": _int(raw.get("rulesV"), 0, 99, 0),
        "themes": [t[:40] for t in themes if isinstance(t, str)][:16],
        "dailyGoalMin": _int(raw.get("dailyGoalMin"), 5, 1440, 120),
        "minStreakMin": _int(raw.get("minStreakMin"), 1, 600, 15),
        "hoursPerLevel": _hours_per_level(raw.get("hoursPerLevel")),
        "equipped": {k[:20]: v[:40] for k, v in equipped.items()
                     if isinstance(k, str) and isinstance(v, str)},
        "onboarded": bool(raw.get("onboarded")),
        # Economia da casa: moedas e o que já foi comprado.
        "coins": _int(raw.get("coins"), 0, 999999, 0),
        "ownedItems": _str_list(raw.get("ownedItems"), 40, 200),
        "ownedVariants": _str_list(raw.get("ownedVariants"), 60, 200),
        "activeVariants": _str_map(raw.get("activeVariants"), 200),
        "itemPos": _pos_map(raw.get("itemPos"), 200),
        "ownedCast": _str_list(raw.get("ownedCast"), 60, 200),
        "surprisesUnlocked": _str_list(raw.get("surprisesUnlocked"), 40, 50),
        "updatedAt": _int(raw.get("updatedAt"), 0, 10**14),
    }


def sanitize_state(raw) -> dict:
    """Aceita só o que o app sabe usar; descarta o resto."""
    raw = raw if isinstance(raw, dict) else {}
    sessions = [s for s in map(clean_session, (raw.get("sessions") or [])[:MAX_SESSIONS]) if s]
    tasks = [t for t in map(clean_task, (raw.get("tasks") or [])[:MAX_TASKS]) if t]
    return {
        "v": 1,
        "updatedAt": _int(raw.get("updatedAt"), 0, 10**14),
        "profile": clean_profile(raw.get("profile")),
        "tasks": tasks,
        "sessions": sessions,
    }


def empty_state() -> dict:
    return sanitize_state({})


def merge_states(stored: dict, incoming: dict) -> dict:
    """Mescla dois estados já sanitizados (função pura)."""
    sessions = {s["id"]: s for s in stored["sessions"]}
    for s in incoming["sessions"]:
        sessions.setdefault(s["id"], s)

    tasks = {t["id"]: t for t in stored["tasks"]}
    for t in incoming["tasks"]:
        old = tasks.get(t["id"])
        if old is None or t["updatedAt"] > old["updatedAt"]:
            tasks[t["id"]] = t

    # Perfil: só vale o que foi realmente editado em algum aparelho. O perfil
    # "vazio" de um aparelho novo (updatedAt 0) nunca sobrescreve um existente.
    a, b = stored["profile"], incoming["profile"]
    profile = b if b["updatedAt"] > a["updatedAt"] else a

    ordered_sessions = sorted(sessions.values(), key=lambda s: (s["date"], s["start"], s["id"]))
    ordered_tasks = sorted(tasks.values(), key=lambda t: (t["createdDate"] or "", t["id"]))
    return {
        "v": 1,
        "updatedAt": max(stored["updatedAt"], incoming["updatedAt"]),
        "profile": profile,
        "tasks": ordered_tasks,
        "sessions": ordered_sessions,
    }


# ---------------------------------------------------------------- grupos (modo cooperativo assíncrono)
GOAL_OPTIONS = (10, 20, 30, 50)
MAX_MEMBERS = 8
CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # sem 0/O/1/I para não confundir ao digitar
CODE_RE = re.compile(r"^[A-Z2-9]{6}$")
WEEK_SEC_MAX = 7 * 86_400


class GroupError(Exception):
    """Erro de regra do grupo; ``status`` é o código HTTP sugerido."""

    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status = status
        self.message = message


def clean_code(value) -> str:
    code = _str(value, 12).strip().upper()
    if not CODE_RE.match(code):
        raise GroupError(422, "Código de grupo inválido")
    return code


def _member_id(value) -> str:
    mid = _str(value, 40).strip()
    if not mid:
        raise GroupError(422, "memberId obrigatório")
    return mid


def _nick(value) -> str:
    nick = _str(value, 24).strip()
    if len(nick) < 2:
        raise GroupError(422, "Apelido com pelo menos 2 letras")
    return nick


def _week(value) -> str:
    day = _date(value)
    if not day:
        raise GroupError(422, "week deve ser YYYY-MM-DD (segunda-feira da semana)")
    return day


# ---------------------------------------------------------------- contas (login por memberId + senha)
class AuthError(Exception):
    """Erro de cadastro/login; ``status`` é o código HTTP sugerido."""

    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status = status
        self.message = message


MEMBER_ID_RE = re.compile(r"^[a-zA-Z0-9_.-]{3,40}$")
MIN_PASSWORD = 8
PBKDF2_ITERS = 260_000


def clean_member_id(value) -> str:
    mid = _str(value, 40).strip()
    if not MEMBER_ID_RE.match(mid):
        raise AuthError(422, "Usuário deve ter 3–40 letras, números, '.', '_' ou '-' (sem espaço)")
    return mid


def _check_password(password) -> str:
    if not isinstance(password, str) or len(password) < MIN_PASSWORD:
        raise AuthError(422, f"Senha deve ter pelo menos {MIN_PASSWORD} caracteres")
    return password


def _hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), bytes.fromhex(salt), PBKDF2_ITERS)
    return f"pbkdf2${PBKDF2_ITERS}${salt}${dk.hex()}"


def _verify_password(password: str, stored: str) -> bool:
    try:
        _algo, iters, salt, hex_hash = stored.split("$")
        dk = hashlib.pbkdf2_hmac("sha256", (password or "").encode("utf-8"), bytes.fromhex(salt), int(iters))
        return hmac.compare_digest(dk.hex(), hex_hash)
    except Exception:
        return False


def _token_hash(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


class Store:
    """Guarda o estado de cada conta (SQLite local ou Postgres hospedado)."""

    def __init__(self, path: str | Path):
        self.path = str(path)
        self.is_pg = self.path.startswith("postgres://") or self.path.startswith("postgresql://")
        self._lock = threading.Lock()
        if self.is_pg:
            import psycopg  # import tardio: só exigido quando de fato se usa Postgres

            self._db = psycopg.connect(self.path)
        else:
            if self.path != ":memory:":
                Path(self.path).parent.mkdir(parents=True, exist_ok=True)
            self._db = sqlite3.connect(self.path, check_same_thread=False)
        self._exec(
            "CREATE TABLE IF NOT EXISTS kv (member_id TEXT NOT NULL, key TEXT NOT NULL, "
            "value TEXT NOT NULL, PRIMARY KEY (member_id, key))"
        )
        self._exec(
            "CREATE TABLE IF NOT EXISTS accounts (member_id TEXT PRIMARY KEY, "
            "password_hash TEXT NOT NULL, created INTEGER NOT NULL)"
        )
        self._exec(
            "CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, "
            "member_id TEXT NOT NULL, created INTEGER NOT NULL)"
        )
        self._exec(
            "CREATE TABLE IF NOT EXISTS groups (code TEXT PRIMARY KEY, name TEXT NOT NULL, "
            "goal_hours INTEGER NOT NULL, world TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'bridge', created INTEGER NOT NULL)"
        )
        self._exec(
            "CREATE TABLE IF NOT EXISTS group_members (code TEXT NOT NULL, member_id TEXT NOT NULL, "
            "nickname TEXT NOT NULL, week TEXT NOT NULL DEFAULT '', week_sec INTEGER NOT NULL DEFAULT 0, "
            "updated INTEGER NOT NULL, PRIMARY KEY (code, member_id))"
        )
        self._db.commit()

    def _exec(self, sql: str, params=()):
        if self.is_pg:
            sql = sql.replace("?", "%s")
        cur = self._db.cursor()
        cur.execute(sql, params)
        return cur

    def ping(self) -> None:
        """Toca o banco (usado por /api/health para evitar hibernação do Postgres free)."""
        with self._lock:
            self._exec("SELECT 1").fetchone()

    # ----- cadastro/login
    def signup(self, member_id_raw, password_raw) -> dict:
        mid = clean_member_id(member_id_raw)
        password = _check_password(password_raw)
        with self._lock:
            if self._exec("SELECT 1 FROM accounts WHERE member_id = ?", (mid,)).fetchone():
                raise AuthError(409, "Esse usuário já tem conta — faça login")
            self._exec(
                "INSERT INTO accounts (member_id, password_hash, created) VALUES (?, ?, ?)",
                (mid, _hash_password(password), int(time.time())),
            )
            self._db.commit()
            return self._new_session(mid)

    def login(self, member_id_raw, password_raw) -> dict:
        mid = clean_member_id(member_id_raw)
        with self._lock:
            row = self._exec("SELECT password_hash FROM accounts WHERE member_id = ?", (mid,)).fetchone()
            if not row or not _verify_password(password_raw, row[0]):
                raise AuthError(401, "Usuário ou senha incorretos")
            return self._new_session(mid)

    def _new_session(self, member_id: str) -> dict:
        token = secrets.token_urlsafe(32)
        self._exec(
            "INSERT INTO sessions (token_hash, member_id, created) VALUES (?, ?, ?)",
            (_token_hash(token), member_id, int(time.time())),
        )
        self._db.commit()
        return {"token": token, "memberId": member_id}

    def member_for_token(self, token: str | None) -> str | None:
        if not token:
            return None
        with self._lock:
            row = self._exec(
                "SELECT member_id FROM sessions WHERE token_hash = ?", (_token_hash(token),)
            ).fetchone()
            return row[0] if row else None

    def load(self, member_id: str) -> dict:
        with self._lock:
            return self._load(member_id)

    def _load(self, member_id: str) -> dict:
        row = self._exec(
            "SELECT value FROM kv WHERE member_id = ? AND key = 'state'", (member_id,)
        ).fetchone()
        return sanitize_state(json.loads(row[0])) if row else empty_state()

    def merge(self, member_id: str, incoming_raw) -> dict:
        incoming = sanitize_state(incoming_raw)
        with self._lock:
            merged = merge_states(self._load(member_id), incoming)
            self._exec(
                "INSERT INTO kv (member_id, key, value) VALUES (?, 'state', ?) "
                "ON CONFLICT(member_id, key) DO UPDATE SET value = excluded.value",
                (member_id, json.dumps(merged, ensure_ascii=False)),
            )
            self._db.commit()
            return merged

    # ----- grupos: cada pessoa soma as horas da semana; juntas, cumprem a meta coletiva
    def _group_row(self, code: str):
        row = self._exec(
            "SELECT code, name, goal_hours, world, created, kind FROM groups WHERE code = ?", (code,)
        ).fetchone()
        if not row:
            raise GroupError(404, "Grupo não encontrado")
        return row

    def _snapshot(self, code: str, week: str | None) -> dict:
        _, name, goal, world, created, kind = self._group_row(code)
        members = self._exec(
            "SELECT member_id, nickname, week, week_sec FROM group_members WHERE code = ? ORDER BY nickname COLLATE NOCASE",
            (code,),
        ).fetchall()
        out = [
            {"memberId": m[0], "nickname": m[1], "weekSec": m[3] if week and m[2] == week else 0}
            for m in members
        ]
        total = sum(m["weekSec"] for m in out)
        return {
            "code": code, "name": name, "goalHours": goal, "worldId": world, "kind": kind, "week": week or "",
            "members": sorted(out, key=lambda m: (-m["weekSec"], m["nickname"].lower())),
            "totalSec": total, "done": total >= goal * 3600, "maxMembers": MAX_MEMBERS,
            "createdAt": created,
        }

    def group_create(self, raw: dict) -> dict:
        mid, nick = _member_id(raw.get("memberId")), _nick(raw.get("nickname"))
        goal = _int(raw.get("goalHours"), 0, 1000, 0)
        if goal not in GOAL_OPTIONS:
            raise GroupError(422, f"Meta deve ser uma de {', '.join(map(str, GOAL_OPTIONS))} horas")
        name = _str(raw.get("name"), 40).strip() or "Grupo de estudo"
        world = _str(raw.get("worldId"), 30)
        kind = raw.get("kind") if raw.get("kind") in ("bridge", "boss") else "bridge"
        with self._lock:
            for _ in range(20):
                code = "".join(secrets.choice(CODE_ALPHABET) for _ in range(6))
                if not self._exec("SELECT 1 FROM groups WHERE code = ?", (code,)).fetchone():
                    break
            else:  # praticamente impossível
                raise GroupError(503, "Não foi possível gerar um código agora")
            self._exec("INSERT INTO groups VALUES (?, ?, ?, ?, ?, ?)", (code, name, goal, world, kind, int(time.time())))
            self._exec(
                "INSERT INTO group_members VALUES (?, ?, ?, '', 0, ?)", (code, mid, nick, int(time.time()))
            )
            self._db.commit()
            return self._snapshot(code, None)

    def group_join(self, code: str, raw: dict) -> dict:
        code, mid, nick = clean_code(code), _member_id(raw.get("memberId")), _nick(raw.get("nickname"))
        with self._lock:
            self._group_row(code)
            known = self._exec(
                "SELECT 1 FROM group_members WHERE code = ? AND member_id = ?", (code, mid)
            ).fetchone()
            count = self._exec("SELECT COUNT(*) FROM group_members WHERE code = ?", (code,)).fetchone()[0]
            if not known and count >= MAX_MEMBERS:
                raise GroupError(409, f"Grupo cheio (máximo de {MAX_MEMBERS} pessoas)")
            self._exec(
                "INSERT INTO group_members VALUES (?, ?, ?, '', 0, ?) "
                "ON CONFLICT(code, member_id) DO UPDATE SET nickname = excluded.nickname, updated = excluded.updated",
                (code, mid, nick, int(time.time())),
            )
            self._db.commit()
            return self._snapshot(code, _date(raw.get("week")))

    def group_report(self, code: str, raw: dict) -> dict:
        code, mid = clean_code(code), _member_id(raw.get("memberId"))
        week = _week(raw.get("week"))
        sec = _int(raw.get("weekSec"), 0, WEEK_SEC_MAX, 0)
        with self._lock:
            self._group_row(code)
            member = self._exec(
                "SELECT week, week_sec FROM group_members WHERE code = ? AND member_id = ?", (code, mid)
            ).fetchone()
            if not member:
                raise GroupError(404, "Você não faz parte deste grupo")
            # na mesma semana o valor só cresce (uma sessão nunca "desfaz" horas de outro aparelho)
            if member[0] == week:
                sec = max(sec, member[1])
            self._exec(
                "UPDATE group_members SET week = ?, week_sec = ?, updated = ? WHERE code = ? AND member_id = ?",
                (week, sec, int(time.time()), code, mid),
            )
            self._db.commit()
            return self._snapshot(code, week)

    def group_get(self, code: str, week: str | None) -> dict:
        code = clean_code(code)
        week = _week(week) if week else None
        with self._lock:
            return self._snapshot(code, week)

    def group_leave(self, code: str, raw: dict) -> dict:
        code, mid = clean_code(code), _member_id(raw.get("memberId"))
        with self._lock:
            self._group_row(code)
            self._exec("DELETE FROM group_members WHERE code = ? AND member_id = ?", (code, mid))
            left = self._exec("SELECT COUNT(*) FROM group_members WHERE code = ?", (code,)).fetchone()[0]
            if left == 0:  # grupo vazio some
                self._exec("DELETE FROM groups WHERE code = ?", (code,))
            self._db.commit()
        return {"ok": True}

    def close(self) -> None:
        self._db.close()
