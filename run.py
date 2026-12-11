"""Inicia o Scriba Quest no computador.

    python run.py                 # abre em http://127.0.0.1:8000
    python run.py --lan           # também acessível pelo celular (mesma rede Wi-Fi)
    python run.py --report        # imprime o relatório semanal no terminal
"""
from __future__ import annotations

import argparse
import socket
import threading
import webbrowser
from datetime import date

import uvicorn

from studyquest.api import create_app
from studyquest.engine import load_rules, report
from studyquest.store import Store


def lan_ip() -> str:
    """Descobre o IP da máquina na rede local (sem enviar nada pela rede)."""
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("10.255.255.255", 1))
        return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        s.close()


def print_report(db_path: str | None) -> None:
    from studyquest.api import DEFAULT_DB

    state = Store(db_path or DEFAULT_DB).load()
    rules = load_rules()
    r = report(state, date.today().isoformat(), rules)
    names = {t["id"]: t["name"] for t in rules["themes"]}
    lvl = r["level"]
    print(f"\n📚 Scriba Quest — relatório de {r['today']}")
    print(f"Nível {lvl['level']} ({r['title']}) · {r['totalHours']} h estudadas no total")
    print(f"Ofensiva: {r['streak']['current']} dia(s) (recorde: {r['streak']['best']})")
    print(f"📈 Índice de desempenho: {r['index']['index']}/100 — {r['index']['label']} "
          f"({r['trend']:+d} vs. semana anterior)")
    print("\nÚltimos 7 dias:")
    for d in r["minutesByDay"]:
        print(f"  {d['date']}  {'█' * (d['minutes'] // 10):<20} {d['minutes']} min")
    if r["minutesByTheme"]:
        print("\nPor tema:")
        for k, v in r["minutesByTheme"].items():
            print(f"  {names.get(k, k):<24} {v} min")


def main() -> None:
    p = argparse.ArgumentParser(description="Scriba Quest")
    p.add_argument("--host", default=None, help="endereço (padrão 127.0.0.1)")
    p.add_argument("--port", type=int, default=8000)
    p.add_argument("--lan", action="store_true", help="aceitar conexões do celular na rede local")
    p.add_argument("--no-browser", action="store_true")
    p.add_argument("--db", default=None, help="caminho do arquivo SQLite")
    p.add_argument("--report", action="store_true", help="mostra o relatório semanal e sai")
    args = p.parse_args()

    if args.report:
        print_report(args.db)
        return

    host = args.host or ("0.0.0.0" if args.lan else "127.0.0.1")
    url = f"http://127.0.0.1:{args.port}"
    print(f"\n  Scriba Quest rodando em {url}")
    if host == "0.0.0.0":
        print(f"  No celular (mesmo Wi-Fi): http://{lan_ip()}:{args.port}")
        print("  Dica: defina STUDYQUEST_TOKEN para proteger seus dados.")
    print("  Ctrl+C para parar.\n")
    if not args.no_browser:
        threading.Timer(1.0, lambda: webbrowser.open(url)).start()
    uvicorn.run(create_app(args.db), host=host, port=args.port, log_level="warning")


if __name__ == "__main__":
    main()
