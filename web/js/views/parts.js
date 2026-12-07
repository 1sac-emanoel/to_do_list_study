// Peças de interface usadas por mais de uma tela.
import { h } from '../dom.js';
import { addDays } from '../engine.js';
import { icon } from '../icons.js';
import { isDark } from '../mode.js';
import { bannerURL } from '../pixel/scenes.js';
import { spriteURL } from '../pixel/sprites.js';
import * as st from '../state.js';

export const PALETTE_SWATCH = {
  pergaminho: ['#6D3FA0', '#F4EAD2'],
  floresta: ['#2F7D4F', '#D8C8F5'],
  grimorio: ['#5B2A86', '#E0B64C'],
  aurora: ['#2A9D9A', '#7B6CF0'],
};

/** Imagem em pixel art do companheiro (ampliada sem borrar). */
export function companionImg(id, px = 48, cls = '') {
  return h('img', { class: `pix ${cls}`.trim(), src: spriteURL(id), width: px, height: px, alt: '', draggable: 'false' });
}

/** Avatar da pessoa: companheiro equipado (ou inicial do nome) dentro da moldura equipada. */
export function avatarEl(size = 64) {
  const { profile } = st.getState();
  const eq = st.effectiveEquipped();
  const comp = eq.companion;
  let content;
  if (comp && comp !== 'nenhum') content = companionImg(comp, Math.round(size * 0.8));
  else content = profile.name.trim().charAt(0).toUpperCase() || icon('user', Math.round(size * 0.46));
  return h('div', { class: `avatar-wrap frame-${eq.frame}`, style: { '--size': `${size}px` } },
    h('div', { class: 'avatar', 'aria-hidden': 'true' }, content));
}

/** Miniatura de um prêmio, conforme o tipo (cores, moldura, cenário ou companheiro). */
export function rewardVisual(r, size = 44) {
  let inner;
  if (r.kind === 'palette') {
    const [a, b] = PALETTE_SWATCH[r.id] || PALETTE_SWATCH.pergaminho;
    inner = h('span', { class: 'swatch', style: { background: `linear-gradient(135deg, ${a} 50%, ${b} 50%)` } });
  } else if (r.kind === 'frame') {
    inner = h('span', { class: `avatar-wrap frame-${r.id}`, style: { '--size': `${Math.round(size * 0.9)}px` } }, h('span', { class: 'avatar' }));
  } else if (r.kind === 'background') {
    inner = h('img', { class: 'pix banner-thumb', src: bannerURL(r.id, isDark()), alt: '', width: Math.round(size * 1.7), height: Math.round(size * 0.68) });
  } else if (r.id === 'nenhum') {
    inner = icon('x', 22);
  } else {
    inner = companionImg(r.id, size);
  }
  return h('span', { class: 'reward-visual', 'aria-hidden': 'true' }, inner);
}

export function themeBadge(theme) {
  if (!theme) return null;
  return h('span', { class: 'badge', style: { '--c': theme.color } }, icon(theme.icon, 14), theme.name);
}

/** Barra de progresso (0–1). */
export function bar(value, { label } = {}) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return h('div', { class: 'bar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': pct, 'aria-label': label || 'Progresso' },
    h('div', { class: 'bar-fill', style: { width: `${pct}%` } }));
}

/** Estado vazio: ícone de contorno + título + texto. */
export function empty(iconName, title, text) {
  return h('div', { class: 'empty' }, h('div', { class: 'empty-ico', 'aria-hidden': 'true' }, icon(iconName, 26)),
    h('p', { class: 'empty-title' }, title), text ? h('p', { class: 'muted' }, text) : null);
}

/** "Hoje", "Amanhã", "Atrasada (ontem)", "12/12". */
export function dueInfo(due, today, done) {
  if (!due) return null;
  const [, m, d] = due.split('-');
  let text = `${d}/${m}`;
  if (due === today) text = 'Hoje';
  else if (due === addDays(today, 1)) text = 'Amanhã';
  else if (due === addDays(today, -1)) text = 'Ontem';
  const late = !done && due < today;
  return { text: late ? `Atrasada · ${text}` : text, late };
}

export const PRIORITY = {
  alta: { label: 'Alta', order: 0 },
  media: { label: 'Média', order: 1 },
  baixa: { label: 'Baixa', order: 2 },
};

export function sectionTitle(text, right) {
  return h('div', { class: 'section-title' }, h('h2', {}, text), right || null);
}
