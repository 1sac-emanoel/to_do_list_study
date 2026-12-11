"""API FastAPI do Scriba Quest: contas, sincronização, relatório e arquivos do app web."""
from __future__ import annotations

import hmac
import os
import re
import time
from collections import defaultdict, deque
from datetime import date
from pathlib import Path

from fastapi import Body, Depends, FastAPI, Header, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from fastapi.staticfiles import StaticFiles

from . import __version__
from .engine import load_rules, report
from .store import AuthError, GroupError, Store

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DB = ROOT / "data" / "studyquest.db"
DEFAULT_WEB = ROOT / "web"
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")

RATE_LIMIT = 10        # tentativas
RATE_WINDOW = 300       # por 5 minutos, por IP


def create_app(db_path: str | Path | None = None,
               web_dir: str | Path | None = None,
               token: str | None = None) -> FastAPI:
    """Cria a aplicação.

    Cada pessoa tem conta própria (usuário + senha) e só enxerga o próprio
    estado — ``/api/sync``, ``/api/state`` e ``/api/report`` exigem login
    (``Authorization: Bearer <token>`` obtido em ``/api/auth/login`` ou
    ``/api/auth/signup``).

    ``token`` (ou a variável STUDYQUEST_TOKEN) é opcional e funciona como um
    "convite": quando definido, só quem o enviar no cabeçalho ``X-Token``
    consegue *criar* conta — útil pra abrir o servidor só pra um grupo
    fechado de pessoas (turma, família) sem deixar qualquer um se cadastrar.

    O banco é escolhido por ``db_path`` (ou as variáveis ``DATABASE_URL`` /
    ``STUDYQUEST_DB``): uma URL ``postgres://``/``postgresql://`` usa
    Postgres (hospedagem); qualquer outro caminho usa SQLite local.
    """
    token = token if token is not None else os.environ.get("STUDYQUEST_TOKEN") or None
    store = Store(
        db_path
        or os.environ.get("DATABASE_URL")
        or os.environ.get("STUDYQUEST_DB")
        or DEFAULT_DB
    )
    rules = load_rules()

    app = FastAPI(title="Scriba Quest", version=__version__)
    app.state.store = store
    cors_env = os.environ.get("STUDYQUEST_CORS_ORIGINS", "").strip()
    allow_origins = [o.strip() for o in cors_env.split(",") if o.strip()] or ["*"]
    app.add_middleware(
        CORSMiddleware,
        allow_origins=allow_origins,
        allow_methods=["GET", "POST"],
        allow_headers=["*"],
    )

    def check_invite(x_token: str | None = Header(default=None)) -> None:
        """Só vale pra criar conta nova — ver docstring de ``create_app``."""
        if token and not hmac.compare_digest(x_token or "", token):
            raise HTTPException(status_code=401, detail="Código de convite inválido")

    # Limite de tentativas em login/cadastro (por IP, em memória — reinicia
    # com o processo, mas já corta ataque automatizado de força bruta).
    _attempts: dict[str, deque] = defaultdict(deque)

    def rate_limit(request: Request, bucket: str) -> None:
        key = f"{bucket}:{request.client.host if request.client else '?'}"
        now = time.time()
        dq = _attempts[key]
        while dq and now - dq[0] > RATE_WINDOW:
            dq.popleft()
        if len(dq) >= RATE_LIMIT:
            raise HTTPException(status_code=429, detail="Muitas tentativas — aguarde alguns minutos")
        dq.append(now)

    def auth_call(fn, *args):
        try:
            return fn(*args)
        except AuthError as err:
            raise HTTPException(status_code=err.status, detail=err.message) from err

    def current_member(authorization: str | None = Header(default=None)) -> str:
        scheme, _, raw_token = (authorization or "").partition(" ")
        member_id = store.member_for_token(raw_token) if scheme.lower() == "bearer" else None
        if not member_id:
            raise HTTPException(status_code=401, detail="Faça login de novo")
        return member_id

    @app.get("/api/health")
    def health() -> dict:
        store.ping()  # mantém o banco acordado (Neon/Supabase hibernam sem uso)
        return {"ok": True, "version": __version__, "signupInviteRequired": bool(token)}

    @app.post("/api/auth/signup", dependencies=[Depends(check_invite)])
    def signup(request: Request, payload: dict = Body(...)) -> dict:
        rate_limit(request, "signup")
        return auth_call(store.signup, payload.get("memberId"), payload.get("password"))

    @app.post("/api/auth/login")
    def login(request: Request, payload: dict = Body(...)) -> dict:
        rate_limit(request, "login")
        return auth_call(store.login, payload.get("memberId"), payload.get("password"))

    @app.get("/api/state")
    def get_state(member_id: str = Depends(current_member)) -> dict:
        return store.load(member_id)

    @app.post("/api/sync")
    def sync(payload: dict = Body(...), member_id: str = Depends(current_member)) -> dict:
        """Recebe o estado do aparelho, mescla com o da conta e devolve o resultado."""
        return store.merge(member_id, payload.get("state", payload))

    @app.get("/api/report")
    def get_report(today: str | None = Query(default=None), member_id: str = Depends(current_member)) -> dict:
        if today is not None and not DATE_RE.match(today):
            raise HTTPException(status_code=422, detail="today deve ser YYYY-MM-DD")
        return report(store.load(member_id), today or date.today().isoformat(), rules)

    # ----- modo cooperativo: grupos de estudo com meta semanal compartilhada
    def group_call(fn, *args):
        try:
            return fn(*args)
        except GroupError as err:
            raise HTTPException(status_code=err.status, detail=err.message) from err

    @app.post("/api/group")
    def group_create(payload: dict = Body(...), member_id: str = Depends(current_member)) -> dict:
        return group_call(store.group_create, {**payload, "memberId": member_id})

    @app.post("/api/group/{code}/join")
    def group_join(code: str, payload: dict = Body(...), member_id: str = Depends(current_member)) -> dict:
        return group_call(store.group_join, code, {**payload, "memberId": member_id})

    @app.post("/api/group/{code}/report")
    def group_report(code: str, payload: dict = Body(...), member_id: str = Depends(current_member)) -> dict:
        return group_call(store.group_report, code, {**payload, "memberId": member_id})

    @app.post("/api/group/{code}/leave")
    def group_leave(code: str, payload: dict = Body(...), member_id: str = Depends(current_member)) -> dict:
        return group_call(store.group_leave, code, {**payload, "memberId": member_id})

    @app.get("/api/group/{code}")
    def group_get(code: str, week: str | None = Query(default=None), member_id: str = Depends(current_member)) -> dict:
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
