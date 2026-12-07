// Peças de interface usadas por mais de uma tela.
import { h } from '../dom.js';
import { addDays } from '../engine.js';
import * as st from '../state.js';

/** Avatar da pessoa: adesivo equipado (ou inicial do nome) dentro da moldura equipada. */
export function avatarEl(size = 64) {
  const { profile } = st.getState();
  const sticker = st.getRules().rewards.find(
    (r) => r.kind === 'sticker' && r.id === profile.equipped.sticker,
  );
  const content = sticker && sticker.id !== 'nenhum'
    ? sticker.icon
    : (profile.name.trim().charAt(0).toUpperCase() || '🙂');
  return h('div', { class: `avatar-wrap frame-${profile.equipped.frame}`, style: { '--size': `${size}px` } },
    h('div', { class: 'avatar', 'aria-hidden': 'true' }, content));
}

export function themeBadge(theme) {
  if (!theme) return null;
  return h('span', { class: 'badge', style: { '--c': theme.color } }, `${theme.icon} ${theme.name}`);
}

/** Barra de progresso (0–1). */
export function bar(value, { label } = {}) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return h('div', { class: 'bar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': pct, 'aria-label': label || 'Progresso' },
    h('div', { class: 'bar-fill', style: { width: `${pct}%` } }));
}

export function empty(emoji, title, text) {
  return h('div', { class: 'empty' }, h('div', { class: 'empty-emoji', 'aria-hidden': 'true' }, emoji),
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
