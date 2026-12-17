// Peças de interface usadas por mais de uma tela.
import { h } from '../dom.js';
import { addDays } from '../engine.js';
import { icon } from '../icons.js';
import { itemIcon } from '../iso.js';
import { isDark } from '../mode.js';
import { bustURL, spriteURL } from '../pixel/sprites.js';
import * as st from '../state.js';

/** Imagem em pixel art de um personagem (ampliada sem borrar). */
export function companionImg(id, px = 48, cls = '') {
  return h('img', { class: `pix ${cls}`.trim(), src: spriteURL(id), width: px, height: px, alt: '', draggable: 'false' });
}

/** Avatar da pessoa: o herói do tema escolhido, com a pele, o cabelo e o penteado que ela criou. */
export function avatarEl(size = 64) {
  const { profile } = st.getState();
  const world = st.world();
  const w = Math.round(size * 0.86);
  return h('div', { class: 'avatar-wrap', style: { '--size': `${size}px` } },
    h('div', { class: 'avatar', 'aria-hidden': 'true' },
      h('img', { class: 'pix avatar-img', src: bustURL(world.hero, profile.avatar), width: w, height: Math.round((w * 22) / 24), alt: '', draggable: 'false' })));
}

/** Miniatura isométrica de um item de ambiente. Sem `variant`, usa o visual ativo salvo (ver state.js). */
export function itemVisual(ambienteId, itemId, size = 48, variant) {
  const v = variant || st.activeVariant(itemId);
  return h('span', { class: 'reward-visual', 'aria-hidden': 'true' }, itemIcon(ambienteId, itemId, st.world(), { size, dark: isDark(), variant: v }));
}

/** "80 moedas" para o rótulo de preço de um item do cômodo. */
export function itemRule(item) {
  return `${item.price} moedas`;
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

/** Seção recolhível (acordeão): só o resumo aparece até a pessoa tocar. */
export function accordionSection(title, iconName, bodyEl, { open = false } = {}) {
  return h('details', { class: 'card accordion', open: open || null },
    h('summary', { class: 'accordion-summary' },
      h('span', { class: 'row gap' }, icon(iconName, 18), h('strong', {}, title)),
      h('span', { class: 'accordion-chevron', 'aria-hidden': 'true' }, icon('chevron', 16))),
    h('div', { class: 'accordion-body' }, bodyEl));
}
