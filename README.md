# 📚 Scriba Quest

App de estudos que funciona no **PC e no celular**: cronômetro estilo YPT, tarefas com descrição,
ofensivas 🔥, índice de desempenho, níveis por horas estudadas e uma casa isométrica mobiliada com
moedas ganhas estudando.
Tudo é salvo no próprio aparelho (funciona offline) e, se quiser, sincroniza com uma conta própria
num servidor — o seu PC, ou um servidor hospedado que todo mundo pode usar (veja "Hospedando pra
todo mundo usar" mais abaixo).

- **Python** — regras de gamificação, API (FastAPI), contas/login, banco (SQLite local ou Postgres
  hospedado), sincronização e relatório no terminal.
- **JavaScript** (sem framework e sem etapa de build) — a interface, que roda no navegador, como PWA e como APK (Capacitor).

## O que o app tem

| Recurso | Como funciona |
|---|---|
| ⏱️ **Cronômetro** | Iniciar, pausar, concluir ou descartar. Guarda o horário de início, então continua certo mesmo se a aba for fechada ou o celular bloquear a tela. O anel mostra o quanto você já cumpriu da meta do dia. |
| ✅ **Tarefas** | Título, **descrição**, tema, prioridade e prazo. Cada tarefa tem botão ▶ que inicia o cronômetro já vinculado a ela, e mostra o tempo total estudado nela. |
| 🔥 **Ofensivas** | Um dia conta quando você estuda o mínimo definido (padrão 15 min). Mostra a sequência atual, a melhor e um mapa de calor das últimas 5 semanas. |
| 📈 **Índice de desempenho** | Nota de 0 a 100 dos últimos 7 dias, com comparação com a semana anterior (fórmula abaixo). |
| 🏆 **Níveis** | Sobe de nível a cada tanto de horas estudadas, no ritmo que você escolher em **Perfil → Metas** (Rápido, Equilibrado ou Calmo). Os títulos mudam com o tema literário. |
| 🧩 **Tópico em até 3 partes** | Uma tarefa pode ser dividida em no máximo 3 partes, cada uma com a sua marcação de concluída e o seu tempo de estudo. O cronômetro pode ser ligado direto em uma parte. |
| 🪙 **Casa e moedas** | A cada 10 minutos de foco você ganha moedas, gastáveis a qualquer momento, na ordem que quiser, em qualquer um dos 3 cômodos da casa — **Quarto de estudos**, **Biblioteca** e **Observatório** (3 × 8 itens, sem precisar restaurar um cômodo inteiro antes do outro). Alguns itens (como a poltrona) têm mais de um visual à venda. Ofensivas de 2 dias rendem bônus de moedas, e a cada 7 dias uma surpresa escondida é revelada. Dá para "convidar" personagens do seu tema literário para morar na casa. A partir de um certo nível, um anúncio simulado (sem SDK real) deixa dobrar as moedas de uma sessão. |
| 🤝 **Estudo em grupo (assíncrono)** | A partir do nível 8 você cria ou entra em **vários grupos ao mesmo tempo** (até 8 pessoas cada), com um código de 6 caracteres por grupo. As horas de estudo da semana (segunda a domingo) de todos somam em uma meta coletiva de 10, 20, 30 ou 50 h para **construir uma ponte** ou **vencer um chefe**. Precisa de um servidor em comum (veja “Sincronizar”). |
| 🗺️ **Trilha** | Botão central da barra inferior: um mapa em pixel art do nível 1 ao 50, dividido em 10 regiões de 5 níveis (Floresta, Colinas e Torres, Rio, Montanha, Vale das Brasas, Reino das Nuvens, Minas de Cristal, Picos Gelados, Bosque das Estrelas e Biblioteca Infinita). O cenário, as cores e os personagens seguem o seu tema literário. Regiões ainda não alcançadas ficam na névoa. |
| 📚 **10 temas literários** | Sherwood (Robin Hood), Maravilhas (Alice), Oz, Mosqueteiros, La Mancha (Dom Quixote), Baker Street (Sherlock Holmes), Transilvânia (Drácula), Nautilus (Vinte Mil Léguas), Ítaca (Odisseia) e Camelot (Rei Arthur). Todos são obras e personagens de **domínio público**. Cada tema muda a paleta, o formato do **relógio** (alvo, relógio de bolso, tijolo amarelo, escudo, moinho, escotilha…), os personagens, os cenários, os **ornamentos nos cantos dos cartões** e a **trilha sonora**. |
| 🧑‍🎤 **Avatar e tutorial** | Você cria o seu avatar (pele, cabelo e penteado) com o herói do tema, com uma leve respiração em CSS. O **tutorial** é um filme curto com esse avatar, legendado, com trilha sonora do tema (opcional) e que respeita “reduzir movimento”. Um sting de abertura (sintetizado, sem arquivo de áudio) toca quando o tema é escolhido ou trocado. |
| 🔐 **Entrada** | Tela com apelido, e-mail, telefone (os dois opcionais) e tema — fica só neste aparelho. Pra sincronizar com um servidor (seu PC ou hospedado), cada pessoa cria **conta própria** (usuário + senha, com hash) em Perfil → Sincronizar: cada conta só enxerga o próprio estado. |
| 🎯 **Temas de estudo** | Matemática, Português e Redação, Idiomas, Ciências da Natureza, Humanas, Programação, Concursos e Vestibular, Leitura e Resumos. Você escolhe os seus. |
| 🌙 **Visual** | Cada tema tem cores próprias em **modo claro e escuro** (automático, claro ou escuro, em Perfil → Aparência). As cores são calculadas por código com contraste mínimo garantido (texto 7:1, botões e links 4,5:1). Ícones só de contorno; cenários, personagens e ambientes são gerados por código, sem imagens. |

## Rodando no PC

Precisa de Python 3.10+.

```bash
python -m venv .venv
# Windows:  .venv\Scripts\activate        Linux/Mac:  source .venv/bin/activate
pip install -r requirements.txt
python run.py
```

O navegador abre em `http://127.0.0.1:8000`. Os dados do servidor ficam em `data/studyquest.db`
(SQLite local — veja "Hospedando pra todo mundo usar" pra usar Postgres de verdade).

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
- **Moedas:** `economy.coinsPerTenMin` (padrão 5) a cada 10 min de foco, mais `streakBonusCoins` a cada
  2 dias de ofensiva e `streakSurpriseCoins` + uma surpresa escondida a cada 7 dias (tudo em `rules.json`).
  A economia de moedas é só do aparelho: não faz parte da paridade JS/Python testada em `tests/`.
- **Anúncio (simulado):** a partir de `economy.ads.minLevel`, até `economy.ads.dailyCap` vezes por dia,
  a tela de comemoração oferece dobrar as moedas da sessão. Não há SDK de anúncios real neste ambiente —
  é uma contagem regressiva no próprio app que credita o bônus ao final.

## Estrutura

```
run.py                 inicia o servidor (--lan, --report)
studyquest/            núcleo em Python
  engine.py              regras: níveis, ofensivas, índice, relatório
  store.py               SQLite + validação + mesclagem entre aparelhos
  api.py                 API FastAPI (/api/sync, /api/state, /api/report, /api/group…) e arquivos do app
web/                   o app (JavaScript puro)
  rules.json             matérias, ritmos, regiões, modo em grupo (fonte única, lida por Python e JS)
  js/engine.js           as mesmas regras do engine.py, para funcionar offline
  js/state.js            estado no aparelho (localStorage), cronômetro, tarefas
  js/sync.js             sincronização opcional com o servidor
  js/views/              uma tela por arquivo (início, tarefas, trilha, ambiente, grupo, progresso, perfil, tutorial)
  js/worlds.js           os 10 temas literários (cores, elenco, títulos, relógio, ornamento)
  js/palette.js          calcula as cores de cada tema, claras e escuras, com contraste garantido
  js/theme.js            aplica o tema na página
  js/rewards.js          itens dos 3 cômodos da casa, preços e visuais extras (variantes)
  js/iso.js              cômodos e itens em vetor isométrico (SVG)
  js/dial.js             os 10 formatos de relógio
  js/audio.js            trilha sonora de cada tema (sintetizada no aparelho, sem arquivos de áudio)
  js/pixel/              pixel art: sprites.js (personagens), props.js (objetos), scenes.js (cenários), ornaments.js (cantos), geometry.js (mapa)
  js/icons.js            ícones de contorno
  js/mode.js             modo claro/escuro
  css/styles.css         componentes (as cores vêm do tema, em tempo de execução)
tests/                 pytest + node:test (as duas implementações são comparadas)
scripts/               gerador dos fixtures de paridade
```

**Sincronização:** cada aparelho guarda tudo localmente. Ao entrar com usuário e senha (Perfil →
Sincronizar), o servidor faz a união das sessões daquela conta (nenhum estudo se perde), fica com a
versão mais recente de cada tarefa e do perfil, e devolve o resultado — é assim que dois aparelhos
(celular + PC) com o mesmo login ficam iguais. O cronômetro em andamento nunca é sincronizado.

## Hospedando pra todo mundo usar

Por padrão o servidor usa SQLite num arquivo (bom só para você, no seu PC). Pra um servidor único
que várias pessoas usem ao mesmo tempo, sem depender do seu computador ligado, a receita gratuita é
**Postgres na [Neon](https://neon.com)** (banco) + **web service grátis no [Render](https://render.com)**
(onde o Python roda):

1. **Banco:** crie uma conta na Neon, crie um projeto e copie a *connection string* (começa com
   `postgresql://...`).
2. **Servidor:** crie uma conta no Render → *New → Web Service* → aponte pro seu repositório do
   GitHub. Configure:
   - **Build command:** `pip install -r requirements.txt`
   - **Start command:** `uvicorn studyquest.api:create_app --factory --host 0.0.0.0 --port $PORT`
   - **Variáveis de ambiente:**
     - `DATABASE_URL` = a connection string da Neon
     - `STUDYQUEST_TOKEN` = uma senha sua (opcional) — quem não tiver esse código não consegue
       *criar* conta nova (login de quem já tem conta não precisa dele)
     - `STUDYQUEST_CORS_ORIGINS` = o(s) endereço(s) de onde o app é aberto (ex.:
       `https://seu-app.onrender.com`); deixe sem definir enquanto estiver testando
   - Plano **Free**.
3. No app (PWA ou APK), em **Perfil → Sincronizar**, ponha o endereço que o Render deu (algo como
   `https://seu-app.onrender.com`) e crie sua conta.
4. **Evitar hibernação:** o plano free do Render dorme sem tráfego por 15 min (leva ~1 min pra
   acordar) e o Postgres da Neon "escala a zero" sozinho (acorda na primeira consulta, sem ação
   manual). Um serviço gratuito de ping (ex. [UptimeRobot](https://uptimerobot.com)) batendo em
   `/api/health` a cada ~10 min mantém os dois acordados pra quem usa com regularidade.

Essas duas camadas free não custam nada e não expiram (ao contrário do Postgres grátis do próprio
Render, que some em 30 dias) — só têm limite de uso, improvável de estourar com poucas pessoas.

## Testes

```bash
pip install -r requirements-dev.txt
python -m pytest -q                      # regras (valores calculados à mão), mesclagem e API
node --test tests/engine.test.mjs tests/app.test.mjs   # paridade JS/Python, paletas, recompensas, trilha sonora
```

Se mudar uma regra em `engine.py`/`engine.js`, rode `python scripts/gen_parity_fixtures.py` para
atualizar os casos de comparação.

## Personalizando

- **Um tema novo:** acrescente um item em `web/js/worlds.js` (cores, elenco, títulos, relógio, ornamento) e os personagens que faltarem em `web/js/pixel/sprites.js`. O teste `tests/app.test.mjs` confere o contraste das cores novas.
- **Regras:** `web/rules.json` (matérias, ritmos, regiões, falas, modo em grupo). Rode `python scripts/gen_parity_fixtures.py` se mudar a curva de níveis.
- **Itens da casa:** `web/js/rewards.js` (preço e variantes) e `web/js/iso.js` (desenho e visuais).
- **Trilha sonora:** `web/js/audio.js` (escala, andamento e instrumentos de cada tema).

Os temas usam só obras e personagens de domínio público (Robin Hood, Alice, Oz, Mosqueteiros, Dom Quixote, Sherlock Holmes, Drácula, Nemo, Odisseia, Rei Arthur), sempre com desenhos originais, nunca cópias de adaptações protegidas.

## Limitações conhecidas

- Os dados do aparelho vivem no navegador/app: se limpar os dados do navegador ou desinstalar, perde tudo
  que não foi sincronizado. Use **Perfil → Exportar** para fazer backup.
- Abrir o mesmo app em duas abas ao mesmo tempo pode fazer uma sobrescrever a outra.
- **Login simples.** A conta (usuário + senha) protege a sincronização, mas não há recuperação de senha, verificação de e-mail nem limite de tentativas persistente entre reinícios do servidor (o limite de tentativas de login/cadastro é por processo, em memória).
- O estudo em grupo exige que todos usem o **mesmo servidor** (o seu PC com `--lan`, ou outro hospedado). Sem ele, o resto do app funciona normalmente.
- A trilha sonora e o sting de abertura só tocam depois de um toque na tela (regra dos navegadores) e são sintetizados no aparelho, então o timbre varia um pouco entre aparelhos.
- O fuso horário é o do aparelho; um estudo que atravessa a meia-noite conta no dia em que começou.
- O "anúncio" da tela de comemoração é só uma contagem regressiva simulada dentro do próprio app — não há integração com uma rede de anúncios real (AdMob ou similar).
- O avatar e os personagens têm uma leve animação de respiração em CSS (translação/escala), não uma animação quadro a quadro pintada à mão.
- Os moradores comprados (elenco do mundo) aparecem numa lista própria na tela da casa, não desenhados dentro do cômodo isométrico.
