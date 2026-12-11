// Regras de gamificação do Scriba Quest (JavaScript puro, sem DOM).
//
// Espelho de studyquest/engine.py — as duas versões seguem as mesmas
// fórmulas e são comparadas nos testes (tests/fixtures/parity.json).
// Datas são strings "YYYY-MM-DD" no fuso local; tempo em segundos.

export const WEIGHTS = { consistency: 40, goal: 40, tasks: 20 };

export const pad2 = (n) => String(n).padStart(2, '0');

/** Data local "YYYY-MM-DD" de um timestamp em ms. */
export function dateKey(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/** Soma n dias a uma data "YYYY-MM-DD" (aritmética em UTC, sem surpresas de horário de verão). */
export function addDays(key, n) {
  const [y, m, d] = key.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${pad2(t.getUTCMonth() + 1)}-${pad2(t.getUTCDate())}`;
}

/** Dia da semana com segunda = 0 ... domingo = 6. */
export function weekdayMon0(key) {
  const [y, m, d] = key.split('-').map(Number);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

export function totalsByDate(sessions) {
  const out = {};
  for (const s of sessions) out[s.date] = (out[s.date] || 0) + s.sec;
  return out;
}

/**
 * Segundos acumulados para ALCANÇAR o nível: passo × 3600 × (N−1)^1,5.
 * Cresce mais devagar que a fórmula antiga (triangular): com o passo padrão de
 * 0,5 h, o nível 10 chega em ~13,5 h e o 50 em ~171 h. n·√n usa só operações
 * exatas do IEEE, então o resultado é idêntico ao do Python.
 */
export const secNeeded = (level, stepHours = 0.5) => {
  const n = Math.max(0, level - 1);
  return Math.floor(stepHours * 3600 * n * Math.sqrt(n) + 0.5);
};

export function levelInfo(totalSec, stepHours = 0.5, maxLevel = 50) {
  let level = 1;
  while (level < maxLevel && totalSec >= secNeeded(level + 1, stepHours)) level++;
  const current = secNeeded(level, stepHours);
  const next = level < maxLevel ? secNeeded(level + 1, stepHours) : null;
  return {
    level,
    hours: totalSec / 3600,
    progress: next === null ? 1 : (totalSec - current) / (next - current),
    hoursToNext: next === null ? 0 : (next - totalSec) / 3600,
    nextAtHours: next === null ? null : next / 3600,
    maxed: next === null,
  };
}

export function levelTitle(level, titles) {
  let name = titles[0].name;
  for (const t of titles) if (level >= t.fromLevel) name = t.name;
  return name;
}

/**
 * Ofensiva atual e melhor ofensiva. Um dia conta quando o estudo chega ao
 * mínimo; se hoje ainda não chegou, a ofensiva segue valendo até ontem.
 */
export function streaks(totals, minSec, today) {
  minSec = Math.max(1, minSec);
  const ok = (d) => (totals[d] || 0) >= minSec;
  let current = 0;
  let d = ok(today) ? today : addDays(today, -1);
  while (ok(d) && current < 36500) {
    current++;
    d = addDays(d, -1);
  }
  let best = 0;
  let run = 0;
  let prev = null;
  for (const day of Object.keys(totals).filter(ok).sort()) {
    run = prev !== null && addDays(prev, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    prev = day;
  }
  return { current, best: Math.max(best, current) };
}

export function indexLabel(index) {
  if (index < 30) return 'Aquecendo';
  if (index < 50) return 'Em ritmo';
  if (index < 70) return 'Consistente';
  if (index < 85) return 'Focado';
  return 'Imparável';
}

/**
 * Índice de desempenho (0–100) da janela de 7 dias que termina em `end`.
 *  - Constância (40): dias com estudo >= mínimo / 7
 *  - Meta diária (40): média de min(1, estudado / meta)
 *  - Tarefas (20): concluídas / (concluídas + vencidas em aberto);
 *    sem tarefas relevantes o peso é redistribuído.
 */
export function performanceIndex({ totals, tasks, minSec, goalSec }, end) {
  minSec = Math.max(1, minSec);
  goalSec = Math.max(1, goalSec);
  const start = addDays(end, -6);

  let days = 0;
  let goalSum = 0;
  for (let i = 0; i < 7; i++) {
    const sec = totals[addDays(start, i)] || 0;
    if (sec >= minSec) days++;
    goalSum += Math.min(1, sec / goalSec);
  }
  const consistency = days / 7;
  const goal = goalSum / 7;

  let done = 0;
  let due = 0;
  for (const t of tasks) {
    if (t.deleted) continue;
    if (t.doneDate && t.doneDate >= start && t.doneDate <= end) done++;
    else if (
      (t.createdDate || '') <= end && t.due && t.due <= end &&
      (!t.doneDate || t.doneDate > end)
    ) due++;
  }
  const relevant = done + due;
  const tasksScore = relevant > 0 ? done / relevant : null;

  let num = WEIGHTS.consistency * consistency + WEIGHTS.goal * goal;
  let den = WEIGHTS.consistency + WEIGHTS.goal;
  if (tasksScore !== null) {
    num += WEIGHTS.tasks * tasksScore;
    den += WEIGHTS.tasks;
  }
  const index = Math.floor((100 * num) / den + 0.5);
  return { index, label: indexLabel(index), parts: { consistency, goal, tasks: tasksScore } };
}

// ---------------------------------------------------------------- formatação
export function fmtHMS(sec) {
  sec = Math.max(0, Math.floor(sec));
  return `${pad2(Math.floor(sec / 3600))}:${pad2(Math.floor((sec % 3600) / 60))}:${pad2(sec % 60)}`;
}

/** "1h20", "45min", "30s" (menos de 1 min) ou "0min" (zero). */
export function fmtHM(sec) {
  sec = Math.max(0, sec);
  if (sec > 0 && sec < 60) return `${Math.floor(sec)}s`;
  const min = Math.floor(sec / 60);
  const h = Math.floor(min / 60);
  return h > 0 ? `${h}h${pad2(min % 60)}` : `${min}min`;
}

/** Quanto falta, em linguagem natural: "12 min" ou "2,5h". */
export function fmtRemaining(hours) {
  const min = Math.ceil(hours * 60 - 1e-9);
  return min < 60 ? `${Math.max(1, min)} min` : fmtHours(hours);
}

/** Horas com até 1 casa: "3h", "2,5h". */
export function fmtHours(h) {
  return `${(Math.round(h * 10) / 10).toString().replace('.', ',')}h`;
}

/** Segunda-feira da semana de `key` (YYYY-MM-DD). A semana do modo cooperativo vai de segunda a domingo. */
export const weekStart = (key) => addDays(key, -weekdayMon0(key));
