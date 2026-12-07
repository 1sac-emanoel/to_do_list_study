# 📚 StudyQuest

App de estudos que funciona no **PC e no celular**: cronômetro estilo YPT, tarefas com descrição,
ofensivas 🔥, índice de desempenho, níveis por horas estudadas e prêmios para decorar o app.
Tudo é salvo no próprio aparelho (funciona offline) e, se quiser, sincroniza com o PC.

- **Python** — regras de gamificação, API (FastAPI), banco SQLite, sincronização e relatório no terminal.
- **JavaScript** (sem framework e sem etapa de build) — a interface, que roda no navegador, como PWA e como APK (Capacitor).

## O que o app tem

| Recurso | Como funciona |
|---|---|
| ⏱️ **Cronômetro** | Iniciar, pausar, concluir ou descartar. Guarda o horário de início, então continua certo mesmo se a aba for fechada ou o celular bloquear a tela. O anel mostra o quanto você já cumpriu da meta do dia. |
| ✅ **Tarefas** | Título, **descrição**, tema, prioridade e prazo. Cada tarefa tem botão ▶ que inicia o cronômetro já vinculado a ela, e mostra o tempo total estudado nela. |
| 🔥 **Ofensivas** | Um dia conta quando você estuda o mínimo definido (padrão 15 min). Mostra a sequência atual, a melhor e um mapa de calor das últimas 5 semanas. |
| 📈 **Índice de desempenho** | Nota de 0 a 100 dos últimos 7 dias, com comparação com a semana anterior (fórmula abaixo). |
| 🏆 **Níveis e prêmios** | Sobe de nível a cada tanto de horas estudadas. Os prêmios combinam com a região da trilha onde você está: companheiros em pixel art (arqueiro, coruja, grifo, fada, dragão…), cenários do cabeçalho, molduras do avatar e cores do app. |
| 🗺️ **Trilha** | Botão central da barra inferior: um mapa em pixel art do nível 1 ao 50, dividido em 10 regiões de 5 níveis — Floresta dos Arqueiros, Academia dos Arcanos, Rio das Fadas (o caminho vira água), Montanha dos Ogros, Vale dos Dragões, Reino das Nuvens, Minas de Cristal, Picos Gelados, Bosque das Estrelas e Biblioteca Infinita. Regiões ainda não alcançadas ficam na névoa. Os personagens interagem cada vez mais: nas primeiras regiões só falam ao toque; depois andam pelo caminho, puxam conversa, abrem diálogos com dicas de estudo e, no topo, acompanham você. |
| 🎨 **8 temas de estudo** | Matemática, Português e Redação, Idiomas, Ciências da Natureza, Humanas, Programação, Concursos e Vestibular, Leitura e Resumos. Na primeira abertura você escolhe os seus. |
| 🌙 **Visual** | Clima literário-fantasia em roxo + lilás, com sombreamento verde. 4 paletas (Pergaminho, Floresta Encantada, Grimório e Aurora Boreal), cada uma com **modo claro e escuro** (automático, claro ou escuro, em Perfil → Aparência ou no botão do topo). Ícones só de contorno e cenários em pixel art gerados por código, sem imagens. |

## Rodando no PC

Precisa de Python 3.10+.

```bash
python -m venv .venv
# Windows:  .venv\Scripts\activate        Linux/Mac:  source .venv/bin/activate
pip install -r requirements.txt
python run.py
```

O navegador abre em `http://127.0.0.1:8000`. Os dados do servidor ficam em `data/studyquest.db`.

Relatório da semana direto no terminal: `python run.py --report`

## Usando no celular

**Opção A — pelo navegador, na mesma rede Wi-Fi do PC (mais rápida):**

```bash
python run.py --lan
```

O terminal mostra o endereço (ex.: `http://192.168.0.10:8000`). Abra no celular. O app sincroniza
sozinho com o PC. Observação: por ser `http` (sem HTTPS), o navegador não oferece "instalar app"
nem deixa a tela acesa durante o cronômetro nesse modo. Para isso, use a opção B ou publique com HTTPS.

**Opção B — APK (app instalado, funciona sem o PC):**

Precisa de Node 20+ e do [Android Studio](https://developer.android.com/studio).

```bash
npm install
npm run android:add      # cria a pasta android/ (uma vez só)
npm run android:sync     # copia a pasta web/ para o projeto Android (repita após mudar o app)
npm run android:open     # abre no Android Studio -> Run ▶ (celular por USB ou emulador)
```

No Android Studio, para gerar o arquivo instalável: *Build → Build Bundle(s) / APK(s) → Build APK(s)*.
Também há um workflow do GitHub Actions (`APK de teste`) que tenta gerar um APK de depuração
sozinho — ele nunca foi executado, então trate como ponto de partida.

Para sincronizar o APK com o PC: rode `python run.py --lan` no PC e, no app, vá em
**Perfil → Sincronizar com o PC** e digite o endereço do servidor.

## Como as regras funcionam

- **Níveis:** o nível `N` exige `passo × N × (N−1) / 2` horas acumuladas. Com o passo padrão de 1 h:
  nível 2 = 1 h, nível 3 = 3 h, nível 4 = 6 h, nível 5 = 10 h, nível 10 = 45 h, nível 50 = 1225 h.
  O passo (0,5 / 1 / 2 h) pode ser mudado no Perfil.
- **Ofensiva:** dias seguidos com estudo ≥ mínimo. Se hoje ainda não bateu o mínimo, a sequência de ontem
  continua valendo até o dia acabar.
- **Índice de desempenho (0–100):** 40% *constância* (dias com estudo ÷ 7) + 40% *meta diária*
  (média de quanto da meta foi cumprida) + 20% *tarefas* (concluídas ÷ concluídas + vencidas em aberto).
  Sem tarefas no período, o peso de 20% é dividido entre os outros dois.
- Uma sessão só é salva se tiver pelo menos 10 s, e pertence ao dia em que começou.

## Estrutura

```
run.py                 inicia o servidor (--lan, --report)
studyquest/            núcleo em Python
  engine.py              regras: níveis, ofensivas, índice, relatório
  store.py               SQLite + validação + mesclagem entre aparelhos
  api.py                 API FastAPI (/api/sync, /api/state, /api/report) e arquivos do app
web/                   o app (JavaScript puro)
  rules.json             temas, títulos de nível e prêmios (fonte única, lida por Python e JS)
  js/engine.js           as mesmas regras do engine.py, para funcionar offline
  js/state.js            estado no aparelho (localStorage), cronômetro, tarefas
  js/sync.js             sincronização opcional com o servidor
  js/views/              uma tela por arquivo (início, tarefas, trilha, progresso, perfil)
  js/pixel/              pixel art: sprites.js (personagens 16x16), scenes.js (cenários), geometry.js (mapa)
  js/icons.js            ícones de contorno
  js/mode.js             modo claro/escuro
  css/styles.css         paletas (claras e escuras) e componentes
tests/                 pytest + node:test (as duas implementações são comparadas)
scripts/               gerador dos fixtures de paridade
```

**Sincronização:** cada aparelho guarda tudo localmente. Ao sincronizar, o servidor faz a união das
sessões (nenhum estudo se perde), fica com a versão mais recente de cada tarefa e do perfil, e devolve
o resultado. O cronômetro em andamento nunca é sincronizado. Se o PC ficar acessível fora de casa,
defina `STUDYQUEST_TOKEN` antes de rodar o servidor e use o mesmo token no app.

## Testes

```bash
pip install -r requirements-dev.txt
python -m pytest -q                      # regras (valores calculados à mão), mesclagem e API
node --test tests/engine.test.mjs        # confere que o JavaScript dá o mesmo resultado do Python
```

Se mudar uma regra em `engine.py`/`engine.js`, rode `python scripts/gen_parity_fixtures.py` para
atualizar os casos de comparação.

## Personalizando

Edite `web/rules.json` para trocar os 8 temas (nome, ícone, cor), os títulos de nível, as regiões (falas dos
personagens, dicas) ou os prêmios. Um companheiro novo precisa de um sprite em `web/js/pixel/sprites.js`;
uma moldura ou paleta nova precisa de um estilo em `web/css/styles.css`; um cenário novo, de uma paleta e de
um pintor em `web/js/pixel/scenes.js`. Ícones de contorno: `web/js/icons.js`.

As personagens e regiões são de fantasia genérica (arqueiro de floresta, academia de magia, grifo, dragão…),
sem elementos de obras protegidas.

## Limitações conhecidas

- Os dados do aparelho vivem no navegador/app: se limpar os dados do navegador ou desinstalar, perde tudo
  que não foi sincronizado. Use **Perfil → Exportar** para fazer backup.
- Abrir o mesmo app em duas abas ao mesmo tempo pode fazer uma sobrescrever a outra.
- O fuso horário é o do aparelho; um estudo que atravessa a meia-noite conta no dia em que começou.
