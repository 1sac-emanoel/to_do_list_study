// Início: saudação, nível e o cronômetro (estilo YPT) — só o relógio e os botões.
// O que estudar se escolhe na aba Tarefas; o resumo do dia e os grupos também moraram para lá.
import { h } from '../dom.js';
import { fmtHMS, fmtHours, fmtRemaining } from '../engine.js';
import { dialSVG } from '../dial.js';
import { icon } from '../icons.js';
import * as st from '../state.js';
import { avatarEl, themeBadge, bar } from './parts.js';
import { celebrate } from './celebrate.js';
import { summaryCard as ambienteCard } from './ambiente.js';

let refs = null;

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
        icon('flame', 18), h('strong', {}, d.streak.current),
        h('span', { class: 'sr-only' }, ` dias de ofensiva`))),
    h('div', { class: 'hero-level' },
      bar(lvl.progress, { label: 'Progresso para o próximo nível' }),
      h('div', { class: 'hero-level-text' },
        lvl.maxed ? h('span', {}, 'Nível máximo!') : h('span', {}, `Faltam ${fmtRemaining(lvl.hoursToNext)} para o nível ${lvl.level + 1}`),
        h('span', {}, fmtHours(lvl.hours) + ' no total'))));
}

/** Cartão do cronômetro: só o relógio e os botões. Escolher tarefa e tema é lá em Tarefas. */
function timerCard() {
  const tm = st.getState().timer;
  const active = tm.status !== 'idle';
  const task = st.taskById(tm.taskId);
  const part = st.partById(task, tm.partId);
  const themeId = tm.themeId;

  // Contorno = meta do dia (o formato muda com o tema literário); centro = tempo do estudo atual.
  const { svg: ring, progress: ringProgress } = dialSVG(st.world().clock);
  const clock = h('div', { class: 'clock', role: 'timer', 'aria-live': 'off' }, '00:00:00');
  refs = { ringProgress, clock };

  const controls = h('div', { class: 'timer-controls' });
  if (tm.status === 'idle') {
    controls.append(h('button', {
      class: 'btn btn-primary btn-xl', onClick: () => st.startTimer({ taskId: tm.taskId, partId: tm.partId, themeId: tm.themeId }),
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
    h('div', { class: 'ring-wrap' }, ring, h('div', { class: 'ring-center' }, clock)),
    active
      ? h('div', { class: 'timer-target' },
        h('strong', {}, task ? task.title : 'Estudo livre'), part ? h('span', { class: 'badge' }, part.title) : null, themeBadge(st.themeById(themeId)),
        tm.status === 'paused' ? h('span', { class: 'badge badge-warn' }, 'Em pausa') : null)
      : null,
    controls,
    active ? h('button', {
      class: 'link-btn',
      onClick: () => { if (confirm('Descartar este estudo sem salvar?')) st.discardTimer(); },
    }, 'Descartar sem salvar') : h('a', { class: 'link-btn', href: '#/tarefas' }, 'Escolher o que estudar em Tarefas'));
}

export function render(root) {
  const d = st.derived();
  root.append(heroCard(d), timerCard(), ambienteCard(d));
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
  refs.ringProgress.setAttribute('stroke-dashoffset', String(1 - p));
  refs.ringProgress.classList.toggle('done', p >= 1);
  refs.ringProgress.style.opacity = p > 0 ? '1' : '0'; // sem ponto solto quando está em 0%
}
