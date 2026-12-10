"""Armazenamento (SQLite) e mesclagem do estado entre dispositivos.

O app funciona 100% offline: cada aparelho guarda o próprio estado. Quando há
um servidor por perto (PC), os aparelhos *mesclam* seus dados com o dele:

* sessões de estudo: união por ``id`` (nunca se perde um estudo);
* tarefas: vence a versão com ``updatedAt`` maior (exclusão = ``deleted``);
* perfil: vence o ``profile.updatedAt`` mais recente.

O cronômetro (``timer``) e as configurações de sincronização ficam só no
aparelho e nunca chegam aqui.
"""
from __future__ import annotations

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


class Store:
    """Guarda o estado mesclado em um único arquivo SQLite."""

    def __init__(self, path: str | Path):
        self.path = str(path)
        if self.path != ":memory:":
            Path(self.path).parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.Lock()
        self._db = sqlite3.connect(self.path, check_same_thread=False)
        self._db.execute(
            "CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT NOT NULL)"
        )
        self._db.execute(
            "CREATE TABLE IF NOT EXISTS groups (code TEXT PRIMARY KEY, name TEXT NOT NULL, "
            "goal_hours INTEGER NOT NULL, world TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'bridge', created INTEGER NOT NULL)"
        )
        self._db.execute(
            "CREATE TABLE IF NOT EXISTS group_members (code TEXT NOT NULL, member_id TEXT NOT NULL, "
            "nickname TEXT NOT NULL, week TEXT NOT NULL DEFAULT '', week_sec INTEGER NOT NULL DEFAULT 0, "
            "updated INTEGER NOT NULL, PRIMARY KEY (code, member_id))"
        )
        self._db.commit()

    def load(self) -> dict:
        with self._lock:
            return self._load()

    def _load(self) -> dict:
        row = self._db.execute("SELECT value FROM kv WHERE key = 'state'").fetchone()
        return sanitize_state(json.loads(row[0])) if row else empty_state()

    def merge(self, incoming_raw) -> dict:
        incoming = sanitize_state(incoming_raw)
        with self._lock:
            merged = merge_states(self._load(), incoming)
            self._db.execute(
                "INSERT INTO kv (key, value) VALUES ('state', ?) "
                "ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                (json.dumps(merged, ensure_ascii=False),),
            )
            self._db.commit()
            return merged

    # ----- grupos: cada pessoa soma as horas da semana; juntas, cumprem a meta coletiva
    def _group_row(self, code: str):
        row = self._db.execute(
            "SELECT code, name, goal_hours, world, created, kind FROM groups WHERE code = ?", (code,)
        ).fetchone()
        if not row:
            raise GroupError(404, "Grupo não encontrado")
        return row

    def _snapshot(self, code: str, week: str | None) -> dict:
        _, name, goal, world, created, kind = self._group_row(code)
        members = self._db.execute(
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
                if not self._db.execute("SELECT 1 FROM groups WHERE code = ?", (code,)).fetchone():
                    break
            else:  # praticamente impossível
                raise GroupError(503, "Não foi possível gerar um código agora")
            self._db.execute("INSERT INTO groups VALUES (?, ?, ?, ?, ?, ?)", (code, name, goal, world, kind, int(time.time())))
            self._db.execute(
                "INSERT INTO group_members VALUES (?, ?, ?, '', 0, ?)", (code, mid, nick, int(time.time()))
            )
            self._db.commit()
            return self._snapshot(code, None)

    def group_join(self, code: str, raw: dict) -> dict:
        code, mid, nick = clean_code(code), _member_id(raw.get("memberId")), _nick(raw.get("nickname"))
        with self._lock:
            self._group_row(code)
            known = self._db.execute(
                "SELECT 1 FROM group_members WHERE code = ? AND member_id = ?", (code, mid)
            ).fetchone()
            count = self._db.execute("SELECT COUNT(*) FROM group_members WHERE code = ?", (code,)).fetchone()[0]
            if not known and count >= MAX_MEMBERS:
                raise GroupError(409, f"Grupo cheio (máximo de {MAX_MEMBERS} pessoas)")
            self._db.execute(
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
            member = self._db.execute(
                "SELECT week, week_sec FROM group_members WHERE code = ? AND member_id = ?", (code, mid)
            ).fetchone()
            if not member:
                raise GroupError(404, "Você não faz parte deste grupo")
            # na mesma semana o valor só cresce (uma sessão nunca "desfaz" horas de outro aparelho)
            if member[0] == week:
                sec = max(sec, member[1])
            self._db.execute(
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
            self._db.execute("DELETE FROM group_members WHERE code = ? AND member_id = ?", (code, mid))
            left = self._db.execute("SELECT COUNT(*) FROM group_members WHERE code = ?", (code,)).fetchone()[0]
            if left == 0:  # grupo vazio some
                self._db.execute("DELETE FROM groups WHERE code = ?", (code,))
            self._db.commit()
        return {"ok": True}

    def close(self) -> None:
        self._db.close()
