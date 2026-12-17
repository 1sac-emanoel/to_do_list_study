// Ponto de entrada: carrega o estado, desenha a tela da rota atual e mantém o relógio.
import * as st from './state.js';
import { syncNow, scheduleSync } from './sync.js';
import { clear } from './dom.js';
import { icon } from './icons.js';
import { applyMode, isDark } from './mode.js';
import { bannerURL } from './pixel/scenes.js';
import { applyTheme } from './theme.js';
import { fmtHMS, dateKey } from './engine.js';
import * as G from './pixel/geometry.js';
import * as home from './views/home.js';
import * as tasks from './views/tasks.js';
import * as trail from './views/trail.js';
import * as progress from './views/progress.js';
import * as profile from './views/profile.js';
import * as ambiente from './views/ambiente.js';
import * as group from './views/group.js';
import { openOnboarding } from './views/onboarding.js';

const ROUTES = { inicio: home, tarefas: tasks, trilha: trail, progresso: progress, perfil: profile, ambiente, grupo: group };

let shown = null;
let shownFull = null;
let lastDay = null;
let wakeLock = null;

// Uma rota pode ter um parâmetro extra depois de outra barra (ex. #/ambiente/quarto abre
// o cômodo "quarto" em tela cheia dentro da própria tela de ambiente).
const hashParts = () => location.hash.replace(/^#\//, '').split('/');
const routeName = () => {
  const [name] = hashParts();
  return ROUTES[name] ? name : 'inicio';
};
const routeParam = () => hashParts()[1] || null;

// ---------------------------------------------------------------- aparência
let heroKey = '';

function paintIcons() {
  document.querySelectorAll('.tab-ico').forEach((el) => {
    if (el.childElementCount) return;
    el.append(icon(el.dataset.icon, Number(el.dataset.size) || 22));
  });
}

function applyAppearance() {
  const { timer } = st.getState();
  const d = st.derived();
  const body = document.body;
  const world = st.world();
  applyTheme(world.id, isDark());

  // cenário do cabeçalho: faixa em pixel art da região onde a pessoa está na trilha
  const rules = st.getRules();
  const zone = rules.zones[G.zoneOfLevel(d.level.level)];
  const key = `${zone.id}|${world.id}|${isDark() ? 1 : 0}`;
  if (key !== heroKey) {
    heroKey = key;
    body.style.setProperty('--hero-img', `url(${bannerURL(zone.id, isDark(), world)})`);
  }

  const chip = document.getElementById('level-chip');
  chip.textContent = '';
  chip.append(`Nv ${d.level.level}`, Object.assign(document.createElement('span'), { className: 'chip-streak' }));
  chip.lastChild.append(icon('flame', 15), String(d.streak.current));
  chip.setAttribute('aria-label', `Nível ${d.level.level}, ofensiva de ${d.streak.current} dias. Abrir trilha.`);

  document.querySelectorAll('.tabbar a').forEach((a) => {
    if (a.getAttribute('href') === `#/${shown}`) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  document.body.classList.toggle('timer-on', timer.status !== 'idle');
}

// ---------------------------------------------------------------- desenho
function render() {
  const name = routeName();
  const param = routeParam();
  const fullKey = `${name}/${param || ''}`;
  const entering = fullKey !== shownFull;
  const view = document.getElementById('view');
  const y = window.scrollY;
  clear(view);
  shown = name;
  shownFull = fullKey;
  // Um cômodo aberto (#/ambiente/<id>) vira tela cheia: esconde topo e abas, sem precisar
  // que cada tela se lembre de desligar isso — todo render() decide de novo, a partir da rota atual.
  document.body.classList.toggle('room-fullscreen', name === 'ambiente' && !!param);
  ROUTES[name].render(view, { entering, param });
  applyAppearance();
  if (entering && name !== 'trilha') window.scrollTo(0, 0);
  else if (!entering) window.scrollTo(0, y);
  if (entering) view.focus({ preventScroll: true });
}

// Não redesenhar no meio de um clique/toque: o botão sumiria e o clique se perderia.
let pointerDown = false;
let dirty = false;
let timeoutId = null;
const flush = () => { dirty = false; render(); };
function requestRender() {
  if (pointerDown) { dirty = true; return; }
  clearTimeout(timeoutId);
  timeoutId = setTimeout(flush, 0);
}
window.addEventListener('pointerdown', () => { pointerDown = true; }, true);
const released = () => {
  pointerDown = false;
  if (dirty) setTimeout(flush, 60);
};
window.addEventListener('pointerup', released, true);
window.addEventListener('pointercancel', released, true);

// ---------------------------------------------------------------- relógio
function tick() {
  const tm = st.getState().timer;
  if (shown === 'inicio') home.tick();
  document.title = tm.status === 'idle' ? 'Scriba Quest' : `${fmtHMS(st.timerElapsedMs() / 1000)}${tm.status === 'paused' ? ' (pausa)' : ''} · Scriba Quest`;
  const day = dateKey(Date.now());
  if (lastDay && day !== lastDay) render(); // virou o dia: ofensiva, meta e calendário mudam
  lastDay = day;
}

async function syncWakeLock() {
  const running = st.getState().timer.status === 'running';
  try {
    if (running && !wakeLock && 'wakeLock' in navigator) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } else if (!running && wakeLock) {
      await wakeLock.release();
      wakeLock = null;
    }
  } catch { /* o navegador pode negar; o cronômetro funciona do mesmo jeito */ }
}

// Co-op: manda o tempo da semana ao grupo (no máximo uma vez a cada 20 s, sem redesenhar em laço).
let groupTimer = null;
function scheduleGroup(ms = 4000) {
  clearTimeout(groupTimer);
  groupTimer = setTimeout(() => { group.groupSync({ quiet: true }); }, ms);
}

// ---------------------------------------------------------------- início
async function boot() {
  applyMode();
  paintIcons();
  await st.init();
  lastDay = dateKey(Date.now());

  let lastUpdated = st.getState().updatedAt;
  st.subscribe(() => {
    requestRender();
    syncWakeLock();
    const u = st.getState().updatedAt;
    if (u !== lastUpdated) { lastUpdated = u; scheduleSync(); scheduleGroup(); }
  });
  window.addEventListener('hashchange', requestRender);
  window.addEventListener('studyquest:rerender', requestRender);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') { tick(); syncWakeLock(); scheduleSync(500); scheduleGroup(1500); }
  });
  window.addEventListener('online', () => { scheduleSync(500); scheduleGroup(1500); });

  render();
  setInterval(tick, 250);
  syncWakeLock();

  if (!st.getState().profile.onboarded) {
    // Um aparelho novo pode já ter perfil no servidor: tenta sincronizar antes de perguntar tudo de novo.
    await Promise.race([syncNow({ quiet: true }), new Promise((r) => setTimeout(r, 1500))]);
    if (!st.getState().profile.onboarded) openOnboarding(() => { location.hash = '#/inicio'; });
  } else {
    syncNow({ quiet: true });
    scheduleGroup(2500);
  }

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !window.Capacitor) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

boot().catch((err) => {
  const view = document.getElementById('view');
  view.textContent = `Não foi possível iniciar o app: ${err.message}`;
});
