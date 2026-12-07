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
import sqlite3
import threading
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
        "themeId": _opt_id(raw.get("themeId")),
    }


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
        return 1
    return max(0.25, min(10, value))


def clean_profile(raw) -> dict:
    raw = raw if isinstance(raw, dict) else {}
    equipped = raw.get("equipped") if isinstance(raw.get("equipped"), dict) else {}
    themes = raw.get("themes") if isinstance(raw.get("themes"), list) else []
    return {
        "name": _str(raw.get("name"), 40),
        "themes": [t[:40] for t in themes if isinstance(t, str)][:16],
        "dailyGoalMin": _int(raw.get("dailyGoalMin"), 5, 1440, 120),
        "minStreakMin": _int(raw.get("minStreakMin"), 1, 600, 15),
        "hoursPerLevel": _hours_per_level(raw.get("hoursPerLevel")),
        "equipped": {k[:20]: v[:40] for k, v in equipped.items()
                     if isinstance(k, str) and isinstance(v, str)},
        "onboarded": bool(raw.get("onboarded")),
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

    def close(self) -> None:
        self._db.close()
