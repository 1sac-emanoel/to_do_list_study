// Estado do app: tudo fica no aparelho (localStorage), então funciona offline.
// Qualquer mudança passa por commit(), que salva e avisa as telas.

import {
  dateKey, addDays, totalsByDate, levelInfo, levelTitle, streaks, performanceIndex,
} from './engine.js';
import { uid } from './dom.js';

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
      themes: [],
      dailyGoalMin: d.dailyGoalMin,
      minStreakMin: d.minStreakMin,
      hoursPerLevel: d.hoursPerLevel,
      equipped: { palette: 'pergaminho', frame: 'nenhuma', background: 'floresta', companion: 'nenhum' },
      onboarded: false,
      updatedAt: 0,
    },
    tasks: [],
    sessions: [],
    // Só deste aparelho (nunca sincroniza):
    timer: { status: 'idle', startedAt: 0, accMs: 0, sessionStart: 0, taskId: null, themeId: null },
    sync: { serverUrl: '', token: '', lastSync: 0 },
  };
}

/** Garante que cada prêmio equipado exista nas regras; converte ids antigos (versão 1) e descarta o resto. */
export function normalizeEquipped(eq) {
  const src = eq && typeof eq === 'object' ? eq : {};
  const exists = (kind, id) => rules.rewards.some((r) => r.kind === kind && r.id === id);
  const out = {};
  for (const kind of Object.keys(rules.rewardKinds)) {
    let id = src[kind];
    if (kind === 'companion' && id === undefined) id = src.sticker; // "adesivo" virou "companheiro"
    if (!exists(kind, id)) id = (rules.legacy && rules.legacy[kind] && rules.legacy[kind][id]) || null;
    if (!exists(kind, id)) id = rules.rewards.find((r) => r.kind === kind).id;
    out[kind] = id;
  }
  return out;
}

function load() {
  const base = defaults();
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!raw || typeof raw !== 'object') return base;
    return {
      ...base,
      ...raw,
      profile: { ...base.profile, ...raw.profile, equipped: normalizeEquipped((raw.profile || {}).equipped) },
      timer: { ...base.timer, ...raw.timer },
      sync: { ...base.sync, ...raw.sync },
      tasks: Array.isArray(raw.tasks) ? raw.tasks : [],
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
  for (const s of state.sessions) if (s.taskId) spentByTask[s.taskId] = (spentByTask[s.taskId] || 0) + s.sec;
  cache = {
    today: t, totals, totalSec, minSec, goalSec, level, spentByTask,
    title: levelTitle(level.level, rules.titles),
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
export const isUnlocked = (reward, level) => reward.level <= level;

/** Prêmios em uso, ignorando os que ainda não foram desbloqueados (ex.: ids vindos de outro aparelho). */
export function effectiveEquipped(level = derived().level.level) {
  const out = {};
  for (const kind of Object.keys(rules.rewardKinds)) {
    const first = rules.rewards.find((r) => r.kind === kind);
    const r = rules.rewards.find((x) => x.kind === kind && x.id === state.profile.equipped[kind]);
    out[kind] = r && r.level <= level ? r.id : first.id;
  }
  return out;
}

export function rewardsOfKind(kind) {
  return rules.rewards.filter((r) => r.kind === kind);
}

// ---------------------------------------------------------------- perfil
export function setProfile(patch) {
  commit((s) => {
    Object.assign(s.profile, patch);
    s.profile.updatedAt = Date.now();
  });
}

export function equip(kind, id) {
  commit((s) => {
    s.profile.equipped = { ...s.profile.equipped, [kind]: id };
    s.profile.updatedAt = Date.now();
  });
}

// ---------------------------------------------------------------- tarefas
export function addTask({ title, desc = '', themeId = null, priority = 'media', due = null }) {
  const task = {
    id: uid(), title: title.trim(), desc: desc.trim(), themeId, priority, due: due || null,
    createdDate: today(), doneDate: null, deleted: false, updatedAt: Date.now(),
  };
  commit((s) => s.tasks.push(task));
  return task;
}

export function updateTask(id, patch) {
  commit((s) => {
    const t = s.tasks.find((x) => x.id === id);
    if (t) Object.assign(t, patch, { updatedAt: Date.now() });
  });
}

export function toggleTask(id) {
  commit((s) => {
    const t = s.tasks.find((x) => x.id === id);
    if (t) {
      t.doneDate = t.doneDate ? null : today();
      t.updatedAt = Date.now();
    }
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

export function startTimer({ taskId = null, themeId = null }) {
  const now = Date.now();
  commit((s) => {
    s.timer = { status: 'running', startedAt: now, accMs: 0, sessionStart: now, taskId, themeId };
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

export function setTimerTarget({ taskId, themeId }) {
  commit((s) => Object.assign(s.timer, { taskId, themeId }), { sync: false });
}

/** Conclui o estudo: grava a sessão e devolve o que mudou (para celebrar). */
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
    taskId: t.taskId, themeId: t.themeId, date: dateKey(t.sessionStart),
  };
  commit((s) => {
    s.sessions.push(session);
    s.timer = idleTimer(t.themeId);
  });
  const after = derived();
  const newRewards = rules.rewards.filter(
    (r) => r.level > before.level.level && r.level <= after.level.level,
  );
  return {
    session,
    levelBefore: before.level.level,
    levelAfter: after.level.level,
    streakBefore: before.streak.current,
    streakAfter: after.streak.current,
    newRewards,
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
    s.profile = { ...defaults().profile, ...data.profile, updatedAt: Date.now() };
    s.profile.equipped = normalizeEquipped((data.profile || {}).equipped);
    s.tasks = data.tasks;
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
    s.profile = { ...s.profile, ...merged.profile };
    s.profile.equipped = normalizeEquipped(s.profile.equipped);
    s.tasks = merged.tasks;
    s.sessions = merged.sessions;
    s.updatedAt = Math.max(s.updatedAt, merged.updatedAt || 0);
    s.sync.lastSync = Date.now();
  }, { sync: false });
}
