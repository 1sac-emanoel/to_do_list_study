// Progresso: índice de desempenho, ofensiva (mapa de calor), últimos 7 dias e horas por tema.
import { h, s } from '../dom.js';
import { addDays, weekdayMon0, fmtHM, fmtHours } from '../engine.js';
import * as st from '../state.js';
import { icon } from '../icons.js';
import { bar, empty, sectionTitle } from './parts.js';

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

function weekCard(d) {
  const days = [];
  for (let i = 6; i >= 0; i--) days.push(addDays(d.today, -i));
  const max = Math.max(d.goalSec, ...days.map((x) => d.totals[x] || 0));
  const total = days.reduce((sum, x) => sum + (d.totals[x] || 0), 0);
  const label = (date) => {
    const [y, m, dd] = date.split('-').map(Number);
    return new Date(y, m - 1, dd).toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
  };
  const plot = h('div', { class: 'plot' }, h('div', { class: 'plot-inner' },
    h('div', { class: 'goal-line', style: { bottom: `${(d.goalSec / max) * 100}%` } }, h('span', {}, 'meta')),
    h('div', { class: 'cols' }, ...days.map((day) => {
      const sec = d.totals[day] || 0;
      const pct = (sec / max) * 100;
      return h('div', { class: `col${day === d.today ? ' today' : ''}` },
        sec ? h('div', { class: 'col-val', style: { bottom: `calc(${pct}% + 3px)` } }, fmtHM(sec)) : null,
        h('div', { class: 'col-bar', style: { height: `${pct}%` } }));
    }))));
  const labels = h('div', { class: 'col-labels', 'aria-hidden': 'true' },
    ...days.map((day) => h('div', { class: `col-lbl${day === d.today ? ' today' : ''}` }, label(day))));
  return h('section', { class: 'card' },
    sectionTitle('Últimos 7 dias', h('span', { class: 'muted' }, fmtHM(total))),
    h('div', { class: 'chart', role: 'img', 'aria-label': `Horas por dia nos últimos 7 dias, total ${fmtHM(total)}` }, plot, labels));
}

function themesCard() {
  const sessions = st.getState().sessions;
  const by = {};
  for (const x of sessions) by[x.themeId || ''] = (by[x.themeId || ''] || 0) + x.sec;
  const rows = Object.entries(by).sort((a, b) => b[1] - a[1]);
  const max = rows.length ? rows[0][1] : 1;
  return h('section', { class: 'card' },
    sectionTitle('Horas por tema', h('span', { class: 'muted small' }, 'desde o início')),
    rows.length === 0
      ? empty('chart', 'Ainda sem dados', 'Estude com o cronômetro para ver a distribuição por tema.')
      : h('div', { class: 'theme-bars' }, ...rows.map(([id, sec]) => {
        const th = st.themeById(id);
        return h('div', { class: 'tbar', style: { '--c': th ? th.color : '#8b83b5' } },
          h('div', { class: 'tbar-top' }, h('span', { class: 'tbar-name' }, icon(th ? th.icon : 'pin', 15), th ? th.name : 'Sem tema'), h('strong', {}, fmtHM(sec))),
          h('div', { class: 'bar' }, h('div', { class: 'bar-fill', style: { width: `${(sec / max) * 100}%` } })));
      })));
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
    totalsCard(d), indexCard(d), streakCard(d), weekCard(d), themesCard());
}
