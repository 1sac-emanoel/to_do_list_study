"""API FastAPI do StudyQuest: sincronização, relatório e arquivos do app web."""
from __future__ import annotations

import hmac
import os
import re
from datetime import date
from pathlib import Path

from fastapi import Body, Depends, FastAPI, Header, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from fastapi.staticfiles import StaticFiles

from . import __version__
from .engine import load_rules, report
from .store import GroupError, Store

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DB = ROOT / "data" / "studyquest.db"
DEFAULT_WEB = ROOT / "web"
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def create_app(db_path: str | Path | None = None,
               web_dir: str | Path | None = None,
               token: str | None = None) -> FastAPI:
    """Cria a aplicação.

    ``token`` (ou a variável STUDYQUEST_TOKEN) é opcional. Quando definido,
    o app precisa enviá-lo no cabeçalho ``X-Token`` — recomendado se o
    servidor ficar acessível fora da sua casa.
    """
    token = token if token is not None else os.environ.get("STUDYQUEST_TOKEN") or None
    store = Store(db_path or os.environ.get("STUDYQUEST_DB") or DEFAULT_DB)
    rules = load_rules()

    app = FastAPI(title="StudyQuest", version=__version__)
    app.state.store = store
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],  # o APK usa outra origem; a proteção é o token
        allow_methods=["GET", "POST"],
        allow_headers=["*"],
    )

    def check_token(x_token: str | None = Header(default=None)) -> None:
        if token and not hmac.compare_digest(x_token or "", token):
            raise HTTPException(status_code=401, detail="Token inválido")

    @app.get("/api/health")
    def health() -> dict:
        return {"ok": True, "version": __version__, "auth": bool(token)}

    @app.get("/api/state", dependencies=[Depends(check_token)])
    def get_state() -> dict:
        return store.load()

    @app.post("/api/sync", dependencies=[Depends(check_token)])
    def sync(payload: dict = Body(...)) -> dict:
        """Recebe o estado do aparelho, mescla com o do servidor e devolve o resultado."""
        return store.merge(payload.get("state", payload))

    @app.get("/api/report", dependencies=[Depends(check_token)])
    def get_report(today: str | None = Query(default=None)) -> dict:
        if today is not None and not DATE_RE.match(today):
            raise HTTPException(status_code=422, detail="today deve ser YYYY-MM-DD")
        return report(store.load(), today or date.today().isoformat(), rules)

    # ----- modo cooperativo: grupos de estudo com meta semanal compartilhada
    def group_call(fn, *args):
        try:
            return fn(*args)
        except GroupError as err:
            raise HTTPException(status_code=err.status, detail=err.message) from err

    @app.post("/api/group", dependencies=[Depends(check_token)])
    def group_create(payload: dict = Body(...)) -> dict:
        return group_call(store.group_create, payload)

    @app.post("/api/group/{code}/join", dependencies=[Depends(check_token)])
    def group_join(code: str, payload: dict = Body(...)) -> dict:
        return group_call(store.group_join, code, payload)

    @app.post("/api/group/{code}/report", dependencies=[Depends(check_token)])
    def group_report(code: str, payload: dict = Body(...)) -> dict:
        return group_call(store.group_report, code, payload)

    @app.post("/api/group/{code}/leave", dependencies=[Depends(check_token)])
    def group_leave(code: str, payload: dict = Body(...)) -> dict:
        return group_call(store.group_leave, code, payload)

    @app.get("/api/group/{code}", dependencies=[Depends(check_token)])
    def group_get(code: str, week: str | None = Query(default=None)) -> dict:
        return group_call(store.group_get, code, week)

    # O service worker precisa ser servido sem cache para atualizar o app.
    @app.middleware("http")
    async def no_cache_sw(request, call_next):
        response: Response = await call_next(request)
        if request.url.path in ("/sw.js", "/rules.json", "/index.html", "/"):
            response.headers["Cache-Control"] = "no-cache"
        return response

    web = Path(web_dir or DEFAULT_WEB)
    if web.is_dir():
        app.mount("/", StaticFiles(directory=web, html=True), name="web")
    return app


# Para rodar direto com o uvicorn:  uvicorn studyquest.api:create_app --factory
