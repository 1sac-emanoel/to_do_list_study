// Início: saudação, nível, cronômetro (estilo YPT) e resumo do dia.
import { h, s } from '../dom.js';
import { fmtHMS, fmtHM, fmtHours, fmtRemaining } from '../engine.js';
import { icon } from '../icons.js';
import * as st from '../state.js';
import { avatarEl, themeBadge, bar, empty, sectionTitle, dueInfo, PRIORITY } from './parts.js';
import { celebrate } from './celebrate.js';

const R = 96;
const C = 2 * Math.PI * R;

let refs = null;

const fmtClock = (ms) => new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

function openTasksSorted() {
  const t = st.today();
  return st.visibleTasks().filter((x) => !x.doneDate).sort((a, b) => {
    const la = a.due && a.due < t ? 0 : 1;
    const lb = b.due && b.due < t ? 0 : 1;
    if (la !== lb) return la - lb;
    if ((a.due || '9') !== (b.due || '9')) return (a.due || '9') < (b.due || '9') ? -1 : 1;
    return PRIORITY[a.priority].order - PRIORITY[b.priority].order;
  });
}

function heroCard(d) {
  const p = st.getState().profile;
  const lvl = d.level;
  return h('section', { class: 'hero', 'aria-label': 'Seu progresso' },
    h('div', { class: 'hero-row' },
      avatarEl(60),
      h('div', { class: 'grow' },
        h('p', { class: 'hero-hello' }, p.name ? `Olá, ${p.name}!` : 'Olá!'),
        h('p', { class: 'hero-sub' }, `Nível ${lvl.level} · ${d.title}`)),
      h('div', { class: 'streak', title: `Melhor ofensiva: ${d.streak.best} dia(s)` },
        h('span', { 'aria-hidden': 'true' }, '🔥'), h('strong', {}, d.streak.current),
        h('span', { class: 'sr-only' }, ` dias de ofensiva`))),
    h('div', { class: 'hero-level' },
      bar(lvl.progress, { label: 'Progresso para o próximo nível' }),
      h('div', { class: 'hero-level-text' },
        lvl.maxed ? h('span', {}, 'Nível máximo! 👑') : h('span', {}, `Faltam ${fmtRemaining(lvl.hoursToNext)} para o nível ${lvl.level + 1}`),
        h('span', {}, fmtHours(lvl.hours) + ' no total'))));
}

function timerCard(d) {
  const state = st.getState();
  const tm = state.timer;
  const active = tm.status !== 'idle';
  // Tarefa e tema escolhidos ficam no próprio estado do cronômetro (sobrevivem a recarregar a página).
  const task = st.taskById(tm.taskId);
  const themeId = tm.themeId;

  // Anel = meta do dia; centro = tempo do estudo atual.
  const ringProgress = s('circle', { class: 'ring-fg', cx: 110, cy: 110, r: R, 'stroke-dasharray': C, 'stroke-dashoffset': C });
  const ring = s('svg', { class: 'ring', viewBox: '0 0 220 220', 'aria-hidden': 'true' },
    s('circle', { class: 'ring-bg', cx: 110, cy: 110, r: R }), ringProgress);
  const clock = h('div', { class: 'clock', role: 'timer', 'aria-live': 'off' }, '00:00:00');
  const sub = h('div', { class: 'clock-sub' });
  refs = { ringProgress, clock, sub };

  const taskSelect = h('select', {
    class: 'select', 'aria-label': 'Tarefa deste estudo', disabled: active,
    onChange: (e) => {
      const t = st.taskById(e.target.value);
      st.setTimerTarget({ taskId: t ? t.id : null, themeId: t && t.themeId ? t.themeId : tm.themeId });
    },
  }, h('option', { value: '' }, 'Estudo livre (sem tarefa)'),
  ...openTasksSorted().map((t) => h('option', { value: t.id, selected: t.id === (task && task.id) }, t.title)));

  const themeChips = h('div', { class: 'chip-row scroll-x', role: 'group', 'aria-label': 'Tema do estudo' },
    ...st.userThemes().map((th) => h('button', {
      type: 'button', class: `chip-btn${th.id === themeId ? ' on' : ''}`, style: { '--c': th.color },
      'aria-pressed': th.id === themeId, disabled: active,
      onClick: () => st.setTimerTarget({ taskId: tm.taskId, themeId: th.id === tm.themeId ? null : th.id }),
    }, `${th.icon} ${th.name}`)));

  const controls = h('div', { class: 'timer-controls' });
  if (tm.status === 'idle') {
    controls.append(h('button', {
      class: 'btn btn-primary btn-xl', onClick: () => st.startTimer({ taskId: tm.taskId, themeId: tm.themeId }),
    }, icon('play', 22), 'Iniciar'));
  } else {
    controls.append(
      tm.status === 'running'
        ? h('button', { class: 'btn btn-xl', onClick: st.pauseTimer }, icon('pause', 22), 'Pausar')
        : h('button', { class: 'btn btn-primary btn-xl', onClick: st.resumeTimer }, icon('play', 22), 'Continuar'),
      h('button', {
        class: 'btn btn-accent btn-xl',
        onClick: () => celebrate(st.stopTimer()),
      }, icon('stop', 20), 'Concluir'));
  }

  return h('section', { class: `card timer-card ${tm.status}` },
    h('div', { class: 'ring-wrap' }, ring, h('div', { class: 'ring-center' }, clock, sub)),
    active
      ? h('div', { class: 'timer-target' },
        h('strong', {}, task ? task.title : 'Estudo livre'), themeBadge(st.themeById(themeId)),
        tm.status === 'paused' ? h('span', { class: 'badge badge-warn' }, 'Em pausa') : null)
      : h('div', { class: 'timer-pick' },
        h('label', { class: 'field' }, h('span', {}, 'O que vai estudar?'), taskSelect),
        h('div', { class: 'field' }, h('span', {}, 'Tema'), themeChips)),
    controls,
    active ? h('button', {
      class: 'link-btn',
      onClick: () => { if (confirm('Descartar este estudo sem salvar?')) st.discardTimer(); },
    }, 'Descartar sem salvar') : null);
}

function todayCard(d) {
  const t = d.today;
  const sessions = st.getState().sessions.filter((x) => x.date === t).sort((a, b) => b.start - a.start);
  const todaySec = d.totals[t] || 0;
  return h('section', { class: 'card' },
    sectionTitle('Hoje', h('span', { class: 'muted' }, `${fmtHM(todaySec)} de ${fmtHM(d.goalSec)}`)),
    bar(todaySec / d.goalSec, { label: 'Meta do dia' }),
    sessions.length === 0
      ? empty('🌱', 'Nenhum estudo hoje ainda', `Estude ${st.getState().profile.minStreakMin} min para manter a ofensiva.`)
      : h('ul', { class: 'list' }, ...sessions.slice(0, 6).map((x) => {
        const task = st.taskById(x.taskId);
        return h('li', { class: 'list-item' },
          h('div', { class: 'grow' },
            h('strong', {}, task ? task.title : 'Estudo livre'),
            h('div', { class: 'muted small' }, `${fmtClock(x.start)} – ${fmtClock(x.end)}`)),
          themeBadge(st.themeById(x.themeId)),
          h('span', { class: 'time-pill' }, fmtHM(x.sec)));
      })));
}

function upNextCard(d) {
  const tasks = openTasksSorted().slice(0, 3);
  const active = st.getState().timer.status !== 'idle';
  return h('section', { class: 'card' },
    sectionTitle('Próximas tarefas', h('a', { class: 'link', href: '#/tarefas' }, 'Ver todas')),
    tasks.length === 0
      ? empty('✅', 'Nada pendente', 'Crie tarefas na aba Tarefas para organizar seus estudos.')
      : h('ul', { class: 'list' }, ...tasks.map((t) => {
        const due = dueInfo(t.due, d.today, false);
        return h('li', { class: 'list-item' },
          h('div', { class: 'grow' },
            h('strong', {}, t.title),
            h('div', { class: 'meta' }, themeBadge(st.themeById(t.themeId)),
              due ? h('span', { class: `badge${due.late ? ' badge-late' : ''}` }, due.text) : null)),
          h('button', {
            class: 'icon-btn', 'aria-label': `Estudar: ${t.title}`, disabled: active,
            onClick: () => st.startTimer({ taskId: t.id, themeId: t.themeId || st.getState().timer.themeId }),
          }, icon('play', 18)));
      })));
}

export function render(root) {
  const d = st.derived();
  root.append(heroCard(d), timerCard(d), todayCard(d), upNextCard(d));
  tick();
}

/** Atualiza só o relógio e o anel (chamado várias vezes por segundo, sem redesenhar a tela). */
export function tick() {
  if (!refs || !refs.clock.isConnected) return;
  const d = st.derived();
  const tm = st.getState().timer;
  const elapsedSec = st.timerElapsedMs() / 1000;
  refs.clock.textContent = fmtHMS(elapsedSec);
  const todaySec = (d.totals[d.today] || 0) + (tm.status !== 'idle' ? elapsedSec : 0);
  const p = Math.min(1, todaySec / d.goalSec);
  refs.ringProgress.setAttribute('stroke-dashoffset', String(C * (1 - p)));
  refs.ringProgress.classList.toggle('done', p >= 1);
  refs.ringProgress.style.opacity = p > 0 ? '1' : '0'; // sem ponto solto quando está em 0%
  refs.sub.textContent = tm.status === 'idle'
    ? `Hoje ${fmtHM(todaySec)} · meta ${fmtHM(d.goalSec)}`
    : `Hoje ${fmtHM(todaySec)} de ${fmtHM(d.goalSec)}`;
}
