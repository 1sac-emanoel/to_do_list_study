// Estado do app: tudo fica no aparelho (localStorage), então funciona offline.
// Qualquer mudança passa por commit(), que salva e avisa as telas.

import {
  dateKey, addDays, totalsByDate, levelInfo, secNeeded, streaks, performanceIndex,
} from './engine.js';
import { uid } from './dom.js';
import { WORLDS, DEFAULT_WORLD, worldById, titleFor } from './worlds.js';
import { nextSurprise } from './rewards.js';

export const MAX_PARTS = 3;
export const RULES_VERSION = 3;

const KEY = 'studyquest.v1';
const MAX_SESSION_SEC = 86400;
const MIN_SESSION_SEC = 10;

let rules = null;
let state = null;
let rev = 0;
let cache = null;
const listeners = new Set();

// ---------------------------------------------------------------- carga / gravação
function defaults() {
  const d = rules.defaults;
  return {
    v: 1,
    updatedAt: 0,
    profile: {
      name: '',
      email: '',
      phone: '',
      worldId: DEFAULT_WORLD,
      avatar: { skin: 1, hair: 0, style: 0 },
      memberId: '',
      groupCodes: [],
      themes: [],
      dailyGoalMin: d.dailyGoalMin,
      minStreakMin: d.minStreakMin,
      hoursPerLevel: d.hoursPerLevel,
      rulesV: RULES_VERSION,
      onboarded: false,
      updatedAt: 0,
      // Economia da casa: moedas e o que já foi comprado.
      coins: 0,
      ownedItems: [],
      ownedVariants: [],
      activeVariants: {},
      // Onde cada item comprado está hoje dentro do seu cômodo: { [itemId]: { x, y } } em % (0 a 100),
      // pra funcionar igual em qualquer tamanho de tela — nunca pixel fixo.
      itemPos: {},
      ownedCast: [],
      surprisesUnlocked: [],
    },
    tasks: [],
    sessions: [],
    // Só deste aparelho (nunca sincroniza):
    timer: { status: 'idle', startedAt: 0, accMs: 0, sessionStart: 0, taskId: null, partId: null, themeId: null },
    sync: { serverUrl: '', token: '', memberId: '', authToken: '', lastSync: 0 },
    local: { tutorialSeen: false, ambiente: '', groups: {}, adsToday: { date: '', count: 0 } },
  };
}

const num = (v, lo, hi, fallback) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : fallback);

/** Deixa o perfil no formato atual: tema literário e avatar válidos, ritmo novo, sem os prêmios antigos. */
export function normalizeProfile(raw) {
  const base = defaults().profile;
  const p = { ...base, ...(raw && typeof raw === 'object' ? raw : {}) };
  delete p.equipped; // os prêmios antigos (paletas, molduras) viram os ambientes isométricos
  // Uma pessoa pode fazer parte de vários grupos ao mesmo tempo (era um código só, agora é uma lista).
  if (!Array.isArray(p.groupCodes)) p.groupCodes = [];
  if (typeof raw?.groupCode === 'string' && raw.groupCode && !p.groupCodes.includes(raw.groupCode)) {
    p.groupCodes = [...p.groupCodes, raw.groupCode];
  }
  p.groupCodes = [...new Set(p.groupCodes.filter((c) => typeof c === 'string' && c))].slice(0, 8);
  delete p.groupCode;
  if (!WORLDS.some((w) => w.id === p.worldId)) p.worldId = DEFAULT_WORLD;
  const a = p.avatar && typeof p.avatar === 'object' ? p.avatar : {};
  p.avatar = { skin: num(a.skin, 0, 5, 1), hair: num(a.hair, 0, 5, 0), style: num(a.style, 0, 5, 0) };
  p.themes = Array.isArray(p.themes) ? p.themes : [];
  // Ritmo: a curva de níveis mudou na versão 3 (menos horas). Valores antigos (0,5 a 2 h) viram o ritmo mais próximo.
  if ((p.rulesV || 0) < RULES_VERSION) {
    p.hoursPerLevel = p.hoursPerLevel >= 1 ? 0.5 : 0.25;
    p.rulesV = RULES_VERSION;
  }
  if (!Array.isArray(rules.paces) || !rules.paces.some((x) => x.step === p.hoursPerLevel)) p.hoursPerLevel = rules.defaults.hoursPerLevel;
  if (!p.memberId) p.memberId = uid();
  // Economia da casa: moedas e o que já foi comprado (tudo listas/objeto de strings, sem truques).
  p.coins = Number.isFinite(p.coins) ? Math.max(0, Math.min(999999, Math.round(p.coins))) : 0;
  const strList = (v, max) => (Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === 'string' && x))].slice(0, max) : []);
  p.ownedItems = strList(p.ownedItems, 200);
  p.ownedVariants = strList(p.ownedVariants, 200);
  p.ownedCast = strList(p.ownedCast, 200);
  p.surprisesUnlocked = strList(p.surprisesUnlocked, 50);
  p.activeVariants = p.activeVariants && typeof p.activeVariants === 'object' && !Array.isArray(p.activeVariants)
    ? Object.fromEntries(Object.entries(p.activeVariants).filter(([k, v]) => typeof k === 'string' && typeof v === 'string').slice(0, 200))
    : {};
  p.itemPos = p.itemPos && typeof p.itemPos === 'object' && !Array.isArray(p.itemPos)
    ? Object.fromEntries(Object.entries(p.itemPos)
      .filter(([k, v]) => typeof k === 'string' && v && typeof v === 'object')
      .map(([k, v]) => [k, { x: num(v.x, 4, 96, 50), y: num(v.y, 4, 92, 50) }])
      .slice(0, 200))
    : {};
  return p;
}

function load() {
  const base = defaults();
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!raw || typeof raw !== 'object') return base;
    const profile = normalizeProfile(raw.profile);
    const local = { ...base.local, ...raw.local, groups: { ...(raw.local && raw.local.groups) } };
    // Migra o placar em cache de "um grupo só" (local.group) para o mapa por código.
    const oldGroupCode = raw.profile && typeof raw.profile.groupCode === 'string' ? raw.profile.groupCode : '';
    if (oldGroupCode && raw.local && raw.local.group && !local.groups[oldGroupCode]) {
      local.groups[oldGroupCode] = raw.local.group;
    }
    delete local.group;
    return {
      ...base,
      ...raw,
      profile,
      timer: { ...base.timer, ...raw.timer },
      sync: { ...base.sync, ...raw.sync },
      local,
      tasks: Array.isArray(raw.tasks) ? raw.tasks.map(normalizeTask) : [],
      sessions: Array.isArray(raw.sessions) ? raw.sessions : [],
    };
  } catch {
    return base;
  }
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* armazenamento cheio ou bloqueado: o app segue funcionando em memória */
  }
}

export async function init() {
  const res = await fetch('rules.json');
  rules = await res.json();
  state = load();
}

/** Garante que a tarefa tenha a lista de partes (no máximo 3). */
function normalizeTask(t) {
  const parts = Array.isArray(t.parts) ? t.parts.filter((p) => p && p.id && p.title).slice(0, MAX_PARTS).map((p) => ({ id: p.id, title: String(p.title), done: !!p.done })) : [];
  return { ...t, parts };
}

export const getState = () => state;
export const getRules = () => rules;
export const getRev = () => rev;

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Aplica uma mudança, salva e avisa as telas. `sync:false` = mudança só local (ex.: cronômetro). */
function commit(mutator, { sync = true } = {}) {
  mutator(state);
  if (sync) state.updatedAt = Date.now();
  rev++;
  cache = null;
  save();
  listeners.forEach((fn) => fn());
}

// ---------------------------------------------------------------- consultas
export const today = () => dateKey(Date.now());

export function derived() {
  const t = today();
  if (cache && cache.today === t) return cache;
  const p = state.profile;
  const totals = totalsByDate(state.sessions);
  const totalSec = state.sessions.reduce((sum, s) => sum + s.sec, 0);
  const minSec = p.minStreakMin * 60;
  const goalSec = p.dailyGoalMin * 60;
  const ctx = { totals, tasks: state.tasks, minSec, goalSec };
  const level = levelInfo(totalSec, p.hoursPerLevel, rules.maxLevel);
  const spentByTask = {};
  const spentByPart = {};
  for (const s of state.sessions) {
    if (s.taskId) spentByTask[s.taskId] = (spentByTask[s.taskId] || 0) + s.sec;
    if (s.partId) spentByPart[s.partId] = (spentByPart[s.partId] || 0) + s.sec;
  }
  const world = worldById(p.worldId);
  cache = {
    today: t, totals, totalSec, minSec, goalSec, level, spentByTask, spentByPart, world,
    progress: { level: level.level, totalSec },
    title: titleFor(world, level.level),
    streak: streaks(totals, minSec, t),
    index: performanceIndex(ctx, t),
    prevIndex: performanceIndex(ctx, addDays(t, -7)),
  };
  return cache;
}

export const themeById = (id) => rules.themes.find((x) => x.id === id) || null;

/** Temas escolhidos pela pessoa (se nenhum, todos). */
export function userThemes() {
  const chosen = rules.themes.filter((th) => state.profile.themes.includes(th.id));
  return chosen.length ? chosen : rules.themes;
}

export const visibleTasks = () => state.tasks.filter((t) => !t.deleted);
export const taskById = (id) => state.tasks.find((t) => t.id === id && !t.deleted) || null;

/** Tempo (s) de estudo acumulado exigido para chegar a um nível, no ritmo atual. */
export const secForLevel = (level) => secNeeded(level, state.profile.hoursPerLevel);

export const world = () => worldById(state.profile.worldId);
export const partById = (task, partId) => (task ? task.parts.find((p) => p.id === partId) || null : null);

// ---------------------------------------------------------------- perfil
export function setProfile(patch) {
  commit((s) => {
    Object.assign(s.profile, patch);
    s.profile.updatedAt = Date.now();
  });
}

/** Dados da conta e do tema literário (tela de entrada e Perfil). */
export function setAccount({ name, email, phone, worldId, avatar }) {
  commit((s) => {
    const p = s.profile;
    if (name !== undefined) p.name = name.trim().slice(0, 40);
    if (email !== undefined) p.email = email.trim().slice(0, 120);
    if (phone !== undefined) p.phone = phone.trim().slice(0, 30);
    if (worldId !== undefined && WORLDS.some((w) => w.id === worldId)) p.worldId = worldId;
    if (avatar) p.avatar = { ...p.avatar, ...avatar };
    p.updatedAt = Date.now();
  });
}

/** Preferências só deste aparelho (não sincronizam). */
export function setLocal(patch) {
  commit((s) => Object.assign(s.local, patch), { sync: false });
}

// ---------------------------------------------------------------- economia da casa
export const coins = () => state.profile.coins;
export const ownsItem = (itemId) => state.profile.ownedItems.includes(itemId);
export const ownsVariant = (itemId, variantId) => variantId === 'classica' || state.profile.ownedVariants.includes(`${itemId}:${variantId}`);
export const activeVariant = (itemId) => state.profile.activeVariants[itemId] || 'classica';
export const ownsCast = (worldId, castId) => state.profile.ownedCast.includes(`${worldId}:${castId}`);

/** Compra um item do cômodo com moedas. Devolve { ok, reason }. */
export function buyItem(itemId, price) {
  if (ownsItem(itemId)) return { ok: false, reason: 'ja-tem' };
  if (state.profile.coins < price) return { ok: false, reason: 'sem-moedas' };
  commit((s) => {
    s.profile.coins -= price;
    s.profile.ownedItems = [...s.profile.ownedItems, itemId];
  });
  return { ok: true };
}

/** Compra um visual extra para um item já comprado. */
export function buyVariant(itemId, variantId, priceDelta) {
  if (!ownsItem(itemId)) return { ok: false, reason: 'sem-item' };
  if (ownsVariant(itemId, variantId)) return { ok: false, reason: 'ja-tem' };
  if (state.profile.coins < priceDelta) return { ok: false, reason: 'sem-moedas' };
  commit((s) => {
    s.profile.coins -= priceDelta;
    s.profile.ownedVariants = [...s.profile.ownedVariants, `${itemId}:${variantId}`];
    s.profile.activeVariants = { ...s.profile.activeVariants, [itemId]: variantId };
  });
  return { ok: true };
}

/** Troca o visual em uso de um item (grátis entre visuais já comprados). */
export function setActiveVariant(itemId, variantId) {
  if (!ownsVariant(itemId, variantId)) return;
  commit((s) => { s.profile.activeVariants = { ...s.profile.activeVariants, [itemId]: variantId }; });
}

/** Onde o item está no cômodo (% de 0 a 100). Sem posição salva, espalha os itens numa grade. */
export function itemPosition(itemId, fallbackIndex = 0) {
  const saved = state.profile.itemPos[itemId];
  if (saved) return saved;
  const col = fallbackIndex % 3;
  const row = Math.floor(fallbackIndex / 3);
  return { x: 22 + col * 28, y: 30 + row * 26 };
}

/** Move um item pra uma nova posição (% de 0 a 100, já contida dentro do cômodo). */
export function setItemPosition(itemId, x, y) {
  const clamped = { x: Math.max(4, Math.min(96, Math.round(x))), y: Math.max(4, Math.min(92, Math.round(y))) };
  commit((s) => { s.profile.itemPos = { ...s.profile.itemPos, [itemId]: clamped }; });
}

/** Compra um personagem do mundo literário para morar na casa. */
export function buyCast(worldId, castId, price) {
  const key = `${worldId}:${castId}`;
  if (state.profile.ownedCast.includes(key)) return { ok: false, reason: 'ja-tem' };
  if (state.profile.coins < price) return { ok: false, reason: 'sem-moedas' };
  commit((s) => {
    s.profile.coins -= price;
    s.profile.ownedCast = [...s.profile.ownedCast, key];
  });
  return { ok: true };
}

/** Quantos anúncios (simulados) ainda restam hoje, pelo limite de studyquest/rules.json. */
export function adsLeftToday() {
  const cap = (rules.economy && rules.economy.ads && rules.economy.ads.dailyCap) || 0;
  const ads = state.local.adsToday;
  const used = ads && ads.date === today() ? ads.count : 0;
  return Math.max(0, cap - used);
}

/** Credita o bônus de um "anúncio" assistido (tela simulada: este ambiente não integra um SDK de anúncios real). */
export function creditAdBonus(amount) {
  commit((s) => {
    s.profile.coins = Math.min(999999, s.profile.coins + amount);
    const t = today();
    const used = s.local.adsToday && s.local.adsToday.date === t ? s.local.adsToday.count : 0;
    s.local.adsToday = { date: t, count: used + 1 };
  });
}

// ---------------------------------------------------------------- tarefas
/** `parts`: lista de títulos (ou { id, title, done }) com no máximo 3 partes. */
function buildParts(list, old = []) {
  const kept = new Map(old.map((p) => [p.id, p]));
  return (list || []).slice(0, MAX_PARTS).map((p) => {
    const item = typeof p === 'string' ? { title: p } : p;
    const prev = item.id ? kept.get(item.id) : null;
    return { id: (prev && prev.id) || uid(), title: String(item.title || '').trim().slice(0, 120), done: prev ? prev.done : !!item.done };
  }).filter((p) => p.title);
}

export function addTask({ title, desc = '', themeId = null, priority = 'media', due = null, parts = [] }) {
  const task = {
    id: uid(), title: title.trim(), desc: desc.trim(), parts: buildParts(parts), themeId, priority, due: due || null,
    createdDate: today(), doneDate: null, deleted: false, updatedAt: Date.now(),
  };
  commit((s) => s.tasks.push(task));
  return task;
}

export function updateTask(id, patch) {
  commit((s) => {
    const t = s.tasks.find((x) => x.id === id);
    if (!t) return;
    const { parts, ...rest } = patch;
    Object.assign(t, rest, { updatedAt: Date.now() });
    if (parts) {
      t.parts = buildParts(parts, t.parts);
      syncDone(t);
    }
    if (s.timer.taskId === id && s.timer.partId && !t.parts.some((p) => p.id === s.timer.partId)) s.timer.partId = null;
  });
}

/** Tópico com partes: está feito quando todas as partes estão feitas. */
function syncDone(t) {
  if (!t.parts.length) return;
  const all = t.parts.every((p) => p.done);
  if (all && !t.doneDate) t.doneDate = today();
  if (!all && t.doneDate) t.doneDate = null;
}

export function toggleTask(id) {
  commit((s) => {
    const t = s.tasks.find((x) => x.id === id);
    if (!t) return;
    const done = !t.doneDate;
    t.doneDate = done ? today() : null;
    if (done) t.parts.forEach((p) => { p.done = true; }); // concluir o tópico conclui as partes
    t.updatedAt = Date.now();
  });
}

export function togglePart(taskId, partId) {
  commit((s) => {
    const t = s.tasks.find((x) => x.id === taskId);
    const p = t && t.parts.find((x) => x.id === partId);
    if (!p) return;
    p.done = !p.done;
    syncDone(t);
    t.updatedAt = Date.now();
  });
}

export function deleteTask(id) {
  commit((s) => {
    const t = s.tasks.find((x) => x.id === id);
    if (t) {
      t.deleted = true;
      t.updatedAt = Date.now();
    }
    if (s.timer.taskId === id) s.timer.taskId = null;
  });
}

// ---------------------------------------------------------------- cronômetro
export function timerElapsedMs() {
  const t = state.timer;
  if (t.status === 'idle') return 0;
  return t.accMs + (t.status === 'running' ? Date.now() - t.startedAt : 0);
}

export function startTimer({ taskId = null, partId = null, themeId = null }) {
  const now = Date.now();
  commit((s) => {
    s.timer = { status: 'running', startedAt: now, accMs: 0, sessionStart: now, taskId, partId, themeId };
  }, { sync: false });
}

export function pauseTimer() {
  commit((s) => {
    if (s.timer.status !== 'running') return;
    s.timer.accMs += Date.now() - s.timer.startedAt;
    s.timer.status = 'paused';
  }, { sync: false });
}

export function resumeTimer() {
  commit((s) => {
    if (s.timer.status !== 'paused') return;
    s.timer.startedAt = Date.now();
    s.timer.status = 'running';
  }, { sync: false });
}

/** Zera o cronômetro, mas lembra o último tema para o próximo estudo. */
const idleTimer = (themeId) => ({ ...defaults().timer, themeId });

export function discardTimer() {
  commit((s) => {
    s.timer = idleTimer(s.timer.themeId);
  }, { sync: false });
}

export function setTimerTarget({ taskId, partId = null, themeId }) {
  commit((s) => Object.assign(s.timer, { taskId, partId, themeId }), { sync: false });
}

/** Conclui o estudo: grava a sessão, paga as moedas do foco e devolve o que mudou (para celebrar). */
export function stopTimer() {
  const t = state.timer;
  const sec = Math.min(MAX_SESSION_SEC, Math.round(timerElapsedMs() / 1000));
  if (t.status === 'idle') return { discarded: true };
  if (sec < MIN_SESSION_SEC) {
    discardTimer();
    return { discarded: true, tooShort: true };
  }
  const before = derived();
  const session = {
    id: uid(), start: t.sessionStart, end: Date.now(), sec,
    taskId: t.taskId, partId: t.partId || null, themeId: t.themeId, date: dateKey(t.sessionStart),
  };
  // A cada 10 min de foco, um tanto de moedas (studyquest/rules.json → economy.coinsPerTenMin).
  const eco = rules.economy || { coinsPerTenMin: 5, streakBonusCoins: 0, streakSurpriseCoins: 0 };
  const studyCoins = Math.floor(sec / 600) * eco.coinsPerTenMin;
  commit((s) => {
    s.sessions.push(session);
    s.timer = idleTimer(t.themeId);
    s.profile.coins = Math.min(999999, s.profile.coins + studyCoins);
  });
  const after = derived();
  const streakBefore = before.streak.current;
  const streakAfter = after.streak.current;

  // A cada 2 dias de ofensiva, um bônus; a cada 7 dias, também uma surpresa escondida.
  let streakCoins = 0;
  let surprise = null;
  if (streakAfter > streakBefore) {
    if (streakAfter % 2 === 0) streakCoins += eco.streakBonusCoins || 0;
    if (streakAfter % 7 === 0) {
      surprise = nextSurprise(state.profile.surprisesUnlocked);
      streakCoins += eco.streakSurpriseCoins || 0;
    }
  }
  if (streakCoins > 0 || surprise) {
    commit((s) => {
      if (streakCoins > 0) s.profile.coins = Math.min(999999, s.profile.coins + streakCoins);
      if (surprise) s.profile.surprisesUnlocked = [...s.profile.surprisesUnlocked, surprise.id];
    });
  }

  return {
    session,
    levelBefore: before.level.level,
    levelAfter: after.level.level,
    streakBefore,
    streakAfter,
    coinsEarned: studyCoins + streakCoins,
    surprise,
  };
}

// ---------------------------------------------------------------- dados
export function exportData() {
  const { profile, tasks, sessions } = state;
  return JSON.stringify({ app: 'studyquest', v: 1, exportedAt: new Date().toISOString(), profile, tasks, sessions }, null, 2);
}

export function importData(text) {
  const data = JSON.parse(text);
  if (!data || data.app !== 'studyquest' || !Array.isArray(data.tasks) || !Array.isArray(data.sessions)) {
    throw new Error('Arquivo inválido');
  }
  commit((s) => {
    s.profile = { ...normalizeProfile(data.profile), updatedAt: Date.now() };
    s.tasks = data.tasks.map(normalizeTask);
    s.sessions = data.sessions;
  });
}

export function resetAll() {
  try {
    localStorage.removeItem(KEY);
  } catch { /* ignorado */ }
  state = defaults();
  rev++;
  cache = null;
  listeners.forEach((fn) => fn());
}

// ---------------------------------------------------------------- sincronização
export function setSyncSettings(patch) {
  commit((s) => Object.assign(s.sync, patch), { sync: false });
}

/** Aplica o estado mesclado devolvido pelo servidor. */
export function applyMerged(merged) {
  commit((s) => {
    s.profile = normalizeProfile({ ...s.profile, ...merged.profile });
    s.tasks = merged.tasks.map(normalizeTask);
    s.sessions = merged.sessions;
    s.updatedAt = Math.max(s.updatedAt, merged.updatedAt || 0);
    s.sync.lastSync = Date.now();
  }, { sync: false });
}
