// Progresso: índice de desempenho, ofensiva (mapa de calor) e horas estudadas no período escolhido.
import { h, s } from '../dom.js';
import { addDays, weekdayMon0, fmtHM, fmtHours } from '../engine.js';
import * as st from '../state.js';
import { icon } from '../icons.js';
import { bar, sectionTitle } from './parts.js';

let range = 7; // 7 | 30 | 90 dias

function rerenderProgress() {
  window.dispatchEvent(new Event('studyquest:rerender'));
}

const R = 64;
const C = 2 * Math.PI * R;

function gauge(value) {
  return h('div', { class: 'gauge' },
    s('svg', { viewBox: '0 0 160 160', 'aria-hidden': 'true' },
      s('circle', { class: 'ring-bg', cx: 80, cy: 80, r: R }),
      value > 0 ? s('circle', { class: 'ring-fg', cx: 80, cy: 80, r: R, 'stroke-dasharray': C, 'stroke-dashoffset': C * (1 - value / 100) }) : null),
    h('div', { class: 'gauge-num' }, h('strong', {}, value), h('span', {}, 'de 100')));
}

function indexCard(d) {
  const { index, parts } = d.index;
  const trend = d.index.index - d.prevIndex.index;
  const days = Math.round(parts.consistency * 7);
  const row = (label, text, value) => h('div', { class: 'part' },
    h('div', { class: 'part-top' }, h('span', {}, label), h('strong', {}, text)), bar(value, { label }));
  return h('section', { class: 'card' },
    sectionTitle('Índice de desempenho', h('span', { class: 'muted small' }, 'últimos 7 dias')),
    h('div', { class: 'index-row' },
      gauge(index),
      h('div', { class: 'grow' },
        h('p', { class: 'index-label' }, d.index.label),
        h('p', { class: `trend ${trend > 0 ? 'up' : trend < 0 ? 'down' : ''}` },
          trend === 0 ? 'Igual à semana anterior' : [icon(trend > 0 ? 'arrowUp' : 'arrowDown', 15), `${Math.abs(trend)} pt vs. semana anterior`]))),
    row('Constância', `${days}/7 dias`, parts.consistency),
    row('Meta diária', `${Math.round(parts.goal * 100)}%`, parts.goal),
    row('Tarefas', parts.tasks === null ? 'sem tarefas no período' : `${Math.round(parts.tasks * 100)}%`, parts.tasks === null ? 0 : parts.tasks),
    h('details', { class: 'details' },
      h('summary', {}, 'Como é calculado?'),
      h('p', { class: 'muted small' }, 'Constância (40%): dias da semana em que você chegou ao mínimo da ofensiva. Meta diária (40%): quanto da sua meta você cumpriu, em média. Tarefas (20%): concluídas ÷ (concluídas + vencidas em aberto). Sem tarefas no período, esse peso é dividido entre os outros dois.')));
}

function heatCell(date, d) {
  const sec = d.totals[date] || 0;
  let lvl = 0;
  if (sec > 0) lvl = 1;
  if (sec >= d.minSec) lvl = 2;
  if (sec >= d.goalSec * 0.6) lvl = 3;
  if (sec >= d.goalSec) lvl = 4;
  const future = date > d.today;
  const [, m, dd] = date.split('-');
  return h('div', {
    class: `heat l${lvl}${future ? ' future' : ''}${date === d.today ? ' today' : ''}`,
    title: future ? '' : `${dd}/${m}: ${fmtHM(sec)}`,
    role: 'img', 'aria-label': future ? 'Dia futuro' : `${dd}/${m}: ${fmtHM(sec)} estudados`,
  });
}

function streakCard(d) {
  const start = addDays(d.today, -(weekdayMon0(d.today) + 28));
  const cells = [];
  for (let i = 0; i < 35; i++) cells.push(heatCell(addDays(start, i), d));
  return h('section', { class: 'card' },
    sectionTitle('Ofensiva'),
    h('div', { class: 'streak-row' },
      h('div', { class: 'stat' }, h('span', { class: 'stat-num' }, icon('flame', 20), d.streak.current), h('span', { class: 'muted small' }, 'dias seguidos')),
      h('div', { class: 'stat' }, h('span', { class: 'stat-num' }, icon('medal', 20), d.streak.best), h('span', { class: 'muted small' }, 'melhor sequência'))),
    h('p', { class: 'muted small' }, `Um dia conta quando você estuda pelo menos ${st.getState().profile.minStreakMin} min.`),
    h('div', { class: 'heat-head', 'aria-hidden': 'true' }, ...['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((x) => h('span', {}, x))),
    h('div', { class: 'heat-grid' }, ...cells),
    h('div', { class: 'heat-legend muted small', 'aria-hidden': 'true' },
      'menos', ...[0, 1, 2, 3, 4].map((l) => h('i', { class: `heat l${l}` })), 'mais'));
}

const MONTH_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** Agrupa os dias do período: dias (7), faixas de ~5 dias (30) ou meses-calendário (90). */
function rangeCard(d) {
  const days = range;
  const ordered = [];
  for (let i = days - 1; i >= 0; i--) ordered.push(addDays(d.today, -i)); // do mais antigo ao mais novo

  let buckets;
  if (range === 90) {
    // "Últimos 3 meses": cada barra é um mês-calendário, não uma janela fixa de dias.
    const byMonth = new Map();
    for (const date of ordered) {
      const key = date.slice(0, 7); // 'YYYY-MM'
      if (!byMonth.has(key)) byMonth.set(key, []);
      byMonth.get(key).push(date);
    }
    buckets = [...byMonth.values()];
  } else {
    const size = Math.max(1, Math.ceil(days / 7));
    buckets = [];
    for (let end = ordered.length; end > 0; end -= size) buckets.unshift(ordered.slice(Math.max(0, end - size), end));
  }

  const totals = buckets.map((b) => b.reduce((sum, x) => sum + (d.totals[x] || 0), 0));
  const total = totals.reduce((a, b) => a + b, 0);
  const goalLine = d.goalSec * (days / buckets.length); // tamanho médio do balde (exato quando os baldes são uniformes)
  const max = Math.max(goalLine, ...totals, 1);
  const labelFor = (bucket) => {
    if (range === 90) return MONTH_SHORT[Number(bucket[0].split('-')[1]) - 1];
    if (bucket.length === 1) {
      const [y, m, dd] = bucket[0].split('-').map(Number);
      return new Date(y, m - 1, dd).toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
    }
    const [, m1, d1] = bucket[0].split('-');
    const [, m2, d2] = bucket[bucket.length - 1].split('-');
    return `${d1}/${m1}–${d2}/${m2}`;
  };

  const plot = h('div', { class: 'plot' }, h('div', { class: 'plot-inner' },
    h('div', { class: 'goal-line', style: { bottom: `${(goalLine / max) * 100}%` } }, h('span', {}, 'meta')),
    h('div', { class: 'cols' }, ...buckets.map((bucket, i) => {
      const sec = totals[i];
      const pct = (sec / max) * 100;
      return h('div', { class: `col${bucket.includes(d.today) ? ' today' : ''}` },
        sec ? h('div', { class: 'col-val', style: { bottom: `calc(${pct}% + 3px)` } }, fmtHM(sec)) : null,
        h('div', { class: 'col-bar', style: { height: `${pct}%` } }));
    }))));
  const labels = h('div', { class: 'col-labels', 'aria-hidden': 'true' },
    ...buckets.map((bucket) => h('div', { class: `col-lbl${bucket.includes(d.today) ? ' today' : ''}` }, labelFor(bucket))));

  const select = h('select', {
    class: 'select select-small', 'aria-label': 'Período do gráfico',
    onChange: (e) => { range = Number(e.target.value); rerenderProgress(); },
  }, h('option', { value: '7', selected: range === 7 }, 'Últimos 7 dias'),
  h('option', { value: '30', selected: range === 30 }, 'Últimos 30 dias'),
  h('option', { value: '90', selected: range === 90 }, 'Últimos 3 meses'));

  return h('section', { class: 'card' },
    h('div', { class: 'section-title' }, select, h('span', { class: 'muted' }, fmtHM(total))),
    h('div', { class: 'chart', role: 'img', 'aria-label': `Horas estudadas no período, total ${fmtHM(total)}` }, plot, labels));
}

function totalsCard(d) {
  const state = st.getState();
  const done = state.tasks.filter((t) => !t.deleted && t.doneDate).length;
  return h('section', { class: 'card totals' },
    h('div', { class: 'stat' }, h('span', { class: 'stat-num' }, fmtHours(d.totalSec / 3600)), h('span', { class: 'muted small' }, 'estudadas')),
    h('div', { class: 'stat' }, h('span', { class: 'stat-num' }, state.sessions.length), h('span', { class: 'muted small' }, 'sessões')),
    h('div', { class: 'stat' }, h('span', { class: 'stat-num' }, done), h('span', { class: 'muted small' }, 'tarefas feitas')));
}

export function render(root) {
  const d = st.derived();
  root.append(h('div', { class: 'page-head' }, h('h1', {}, 'Progresso')),
    totalsCard(d), indexCard(d), streakCard(d), rangeCard(d));
}
