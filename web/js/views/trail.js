// Trilha de níveis (estilo mapa de jogo): uma estrada em zigue-zague que sobe até o nível máximo.
import { h, s, openSheet, toast } from '../dom.js';
import { secNeeded, fmtHours, fmtRemaining } from '../engine.js';
import * as st from '../state.js';
import { bar } from './parts.js';

const W = 360;
const GAP = 104;
const TOP = 96;
const BOTTOM = 120;
const SWAY = 98;

const geometry = (n) => TOP + (n - 1) * GAP + BOTTOM;
const pos = (i, height) => ({
  x: W / 2 + SWAY * Math.sin((i - 1) * 0.92 + 0.4),
  y: height - BOTTOM - (i - 1) * GAP,
});

function segmentPath(a, b) {
  const k = GAP * 0.55;
  return `M${a.x.toFixed(1)} ${a.y.toFixed(1)} C${a.x.toFixed(1)} ${(a.y - k).toFixed(1)} ${b.x.toFixed(1)} ${(b.y + k).toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
}

function cloud(x, y, scale = 1) {
  return s('g', { class: 'cloud', transform: `translate(${x} ${y}) scale(${scale})` },
    s('circle', { cx: -14, cy: 4, r: 11 }), s('circle', { cx: 0, cy: -2, r: 15 }),
    s('circle', { cx: 15, cy: 4, r: 11 }), s('rect', { x: -25, y: 4, width: 50, height: 11, rx: 5 }));
}

function rewardsAt(level) {
  return st.getRules().rewards.filter((r) => r.level === level && level > 1);
}

function openNode(level, d) {
  const rules = st.getRules();
  const step = st.getState().profile.hoursPerLevel;
  const needed = secNeeded(level, step) / 3600;
  const cur = d.level.level;
  const missing = needed - d.level.hours;
  const rewards = rules.rewards.filter((r) => r.level === level);
  const status = level < cur ? '✔ Nível concluído' : level === cur ? '📍 Você está aqui' : `🔒 Faltam ${fmtRemaining(missing)} de estudo`;

  openSheet((close) => h('div', { class: 'node-sheet' },
    h('div', { class: `node-big ${level < cur ? 'done' : level === cur ? 'current' : 'locked'}` }, level),
    h('p', { class: 'node-status' }, status),
    h('p', { class: 'muted' }, level === 1 ? 'Ponto de partida.' : `Exige ${fmtHours(needed)} de estudo acumulado.`),
    rewards.length
      ? h('div', { class: 'cele-rewards' },
        h('h3', {}, rewards.length > 1 ? 'Prêmios deste nível' : 'Prêmio deste nível'),
        ...rewards.map((r) => {
          const unlocked = r.level <= cur;
          const equipped = st.getState().profile.equipped[r.kind] === r.id;
          return h('div', { class: `reward-row${unlocked ? '' : ' locked'}` },
            h('span', { class: 'reward-icon', 'aria-hidden': 'true' }, unlocked ? r.icon : '🔒'),
            h('div', { class: 'grow' }, h('strong', {}, r.name), h('div', { class: 'muted small' }, rules.rewardKinds[r.kind])),
            unlocked
              ? h('button', {
                class: 'btn btn-small', disabled: equipped,
                onClick: () => { st.equip(r.kind, r.id); toast(`${r.name} equipado!`); close(); },
              }, equipped ? 'Em uso' : 'Equipar')
              : h('span', { class: 'muted small' }, `Nível ${r.level}`));
        }))
      : h('p', { class: 'muted small' }, 'Este nível não tem prêmio, mas cada hora conta. 💜'),
    h('button', { class: 'btn btn-block', onClick: close }, 'Fechar')), { title: `Nível ${level}` });
}

export function render(root, ctx = {}) {
  const rules = st.getRules();
  const d = st.derived();
  const state = st.getState();
  const step = state.profile.hoursPerLevel;
  const n = rules.maxLevel;
  const cur = d.level.level;
  const height = geometry(n);

  // Próximo prêmio
  const next = rules.rewards.filter((r) => r.level > cur).sort((a, b) => a.level - b.level)[0];
  const nextHours = next ? (secNeeded(next.level, step) - d.totalSec) / 3600 : 0;

  const head = h('div', { class: 'trail-head' },
    h('div', { class: 'grow' },
      h('strong', {}, `Nível ${cur} · ${d.title}`),
      bar(d.level.progress, { label: 'Progresso para o próximo nível' }),
      h('small', { class: 'muted' },
        next ? `Próximo prêmio: ${next.icon} ${next.name} (nível ${next.level}, faltam ${fmtRemaining(nextHours)})` : 'Você desbloqueou todos os prêmios! 👑')),
    h('button', { class: 'btn btn-small', onClick: () => scrollToCurrent(true) }, 'Meu nível'));

  // ----- desenho
  const defs = s('defs', {},
    s('linearGradient', { id: 'g-done', x1: 0, y1: 0, x2: 0, y2: 1 },
      s('stop', { offset: '0%', style: 'stop-color: var(--lilac)' }), s('stop', { offset: '100%', style: 'stop-color: var(--primary)' })),
    s('linearGradient', { id: 'g-cur', x1: 0, y1: 0, x2: 0, y2: 1 },
      s('stop', { offset: '0%', style: 'stop-color: var(--accent)' }), s('stop', { offset: '100%', style: 'stop-color: var(--primary)' })));

  const scenery = s('g', { class: 'scenery', 'aria-hidden': 'true' });
  const road = s('g', { class: 'road' });
  const nodes = s('g', { class: 'nodes' });

  for (let i = 1; i <= n; i++) {
    const p = pos(i, height);
    if (i % 3 === 0) scenery.append(cloud(i % 2 ? 42 : 318, p.y - 52, 0.9 + (i % 4) * 0.12));
    if (i % 2 === 1) scenery.append(s('text', { class: 'spark', x: i % 4 === 1 ? 30 : 330, y: p.y + 30 }, '✦'));

    if (i < n) {
      const q = pos(i + 1, height);
      const d0 = segmentPath(p, q);
      road.append(s('path', { class: 'road-edge', d: d0 }), s('path', { class: 'road-bed', d: d0 }));
      if (i < cur) road.append(s('path', { class: 'road-done', d: d0 }));
      else if (i === cur && d.level.progress > 0) {
        road.append(s('path', { class: 'road-done', d: d0, pathLength: 1, 'stroke-dasharray': `${d.level.progress.toFixed(4)} 1` }));
      }
      road.append(s('path', { class: 'road-dash', d: d0 }));
    }
  }

  let currentNode = null;
  for (let i = 1; i <= n; i++) {
    const p = pos(i, height);
    const status = i < cur ? 'done' : i === cur ? 'current' : 'locked';
    const milestone = i % 10 === 0;
    const r = i === cur ? 34 : milestone ? 32 : 27;
    const rewards = rewardsAt(i);
    const hoursLabel = i === 1 ? 'início' : fmtHours(secNeeded(i, step) / 3600);

    const g = s('g', {
      class: `node ${status}${milestone ? ' milestone' : ''}`, transform: `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`,
      tabindex: 0, role: 'button',
      'aria-label': `Nível ${i}, ${status === 'done' ? 'concluído' : status === 'current' ? 'seu nível atual' : 'bloqueado'}${rewards.length ? `, com prêmio: ${rewards.map((x) => x.name).join(', ')}` : ''}`,
      onClick: () => openNode(i, d),
      onKeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openNode(i, d); } },
    });
    if (status === 'current') g.append(s('circle', { class: 'pulse', r }));
    g.append(
      s('circle', { class: 'node-shadow', r: r + 4, cy: 5 }),
      s('circle', { class: 'node-ring', r: r + 3 }),
      s('circle', { class: 'node-face', r }),
      s('text', { class: 'node-num', y: 7 }, i),
      s('text', { class: 'node-hours', y: r + (status === 'current' ? 26 : 20) }, hoursLabel));
    if (rewards.length) {
      g.append(s('g', { class: 'node-reward', transform: `translate(${r - 4} ${-r + 4})` },
        s('circle', { r: 13 }), s('text', { y: 5 }, i <= cur ? rewards[0].icon : '🎁')));
    }
    if (status === 'current') {
      const { profile } = state;
      const sticker = rules.rewards.find((x) => x.kind === 'sticker' && x.id === profile.equipped.sticker);
      const face = sticker && sticker.id !== 'nenhum' ? sticker.icon : (profile.name.trim().charAt(0).toUpperCase() || '🙂');
      g.append(s('g', { class: 'you', transform: `translate(0 ${-r - 30})` },
        s('path', { d: 'M-8 14 L0 24 L8 14 Z' }), s('circle', { r: 19 }), s('text', { y: 7 }, face)));
      currentNode = g;
    }
    nodes.append(g);
  }

  const svg = s('svg', {
    class: 'trail-svg', viewBox: `0 0 ${W} ${height}`, role: 'group', 'aria-label': 'Mapa de níveis, do nível 1 ao ' + n,
  }, defs, scenery, road, nodes);

  function scrollToCurrent(smooth) {
    if (!currentNode) return;
    const rect = currentNode.getBoundingClientRect();
    const target = window.scrollY + rect.top - window.innerHeight / 2 + 30;
    window.scrollTo({ top: Math.max(0, target), behavior: smooth ? 'smooth' : 'auto' });
  }

  root.append(head, h('div', { class: 'trail' }, svg));
  if (ctx.entering) requestAnimationFrame(() => scrollToCurrent(false));
}
