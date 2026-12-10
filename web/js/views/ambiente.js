// Ambiente: a casa do seu mundo. Um cômodo por vez, mas qualquer um pode ser escolhido a qualquer
// momento — não é mais preciso restaurar um cômodo inteiro antes de abrir o próximo. Cada item tem
// um preço em moedas (ganhas estudando, ver state.js/rewards.js) e alguns têm mais de um visual à venda.
// Os moradores do mundo (o elenco do tema escolhido) moram à parte, numa lista própria.
import { h, toast } from '../dom.js';
import { icon } from '../icons.js';
import { roomSVG } from '../iso.js';
import { isDark } from '../mode.js';
import { AMBIENTES, ambienteById, variantsOf } from '../rewards.js';
import * as st from '../state.js';
import { bar, companionImg, itemVisual, sectionTitle } from './parts.js';

const CAST_PRICE = 150; // preço fixo de cada morador: o mundo não define um preço próprio por personagem

function chosenId() {
  const saved = st.getState().local.ambiente;
  return AMBIENTES.some((a) => a.id === saved) ? saved : AMBIENTES[0].id;
}

const ownedOf = (a) => a.items.filter((it) => st.ownsItem(it.id)).map((it) => it.id);
const activeVariantsOf = (a) => Object.fromEntries(a.items.map((it) => [it.id, st.activeVariant(it.id)]));

/** "128 moedas" com o ícone de moeda, para usar em qualquer tela. */
export function coinPill() {
  return h('span', { class: 'coin-pill' }, icon('coin', 16), `${st.coins()} moedas`);
}

/** Cartão pequeno da tela inicial. */
export function summaryCard() {
  const world = st.world();
  const a = ambienteById(chosenId());
  const owned = ownedOf(a);
  const svg = roomSVG(a.id, world, owned, {
    dark: isDark(), activeVariants: activeVariantsOf(a), label: `${a.name}: ${owned.length} de ${a.items.length} itens comprados`,
  });
  svg.classList.add('iso-thumb');
  return h('section', { class: 'card ambiente-card' },
    sectionTitle('Seu ambiente', h('a', { class: 'link', href: '#/ambiente' }, 'Abrir')),
    h('div', { class: 'ambiente-row' },
      h('a', { class: 'ambiente-thumb', href: '#/ambiente', 'aria-label': `Abrir ${a.name}` }, svg),
      h('div', { class: 'grow' },
        h('strong', {}, a.name),
        h('p', { class: 'muted small' }, `${owned.length} de ${a.items.length} itens comprados`),
        bar(owned.length / a.items.length, { label: 'Itens comprados' }),
        h('p', { class: 'small' }, coinPill()))));
}

function buyItemButton(it) {
  const owned = st.ownsItem(it.id);
  const affordable = st.coins() >= it.price;
  return h('button', {
    class: `btn btn-small${owned ? '' : affordable ? ' btn-accent' : ''}`,
    disabled: owned || !affordable,
    onClick: () => {
      const r = st.buyItem(it.id, it.price);
      if (r.ok) toast(`${it.name} comprado(a)!`);
      else if (r.reason === 'sem-moedas') toast('Moedas insuficientes para este item.');
    },
  }, owned ? icon('check', 14) : icon('coin', 14), owned ? 'Comprado' : `Comprar · ${it.price}`);
}

function variantRow(it) {
  const variants = variantsOf(it);
  if (!st.ownsItem(it.id) || variants.length <= 1) return null;
  const active = st.activeVariant(it.id);
  return h('div', { class: 'chip-row' }, ...variants.map((v) => {
    const owned = v.id === 'classica' || st.ownsVariant(it.id, v.id);
    return h('button', {
      class: `chip-btn${active === v.id ? ' on' : ''}`,
      onClick: () => {
        if (owned) { st.setActiveVariant(it.id, v.id); return; }
        const r = st.buyVariant(it.id, v.id, v.priceDelta);
        if (!r.ok && r.reason === 'sem-moedas') toast('Moedas insuficientes para este visual.');
      },
    }, v.name, owned ? null : h('small', { class: 'muted' }, ` +${v.priceDelta}`));
  }));
}

function itemRow(it, a) {
  const owned = st.ownsItem(it.id);
  return h('li', { class: `item-row${owned ? ' ok' : ''}` },
    h('div', { class: 'item-row-top' },
      itemVisual(a.id, it.id, 68),
      h('div', { class: 'grow' }, h('strong', {}, it.name), h('div', { class: 'muted small' }, it.hint))),
    variantRow(it),
    h('div', { class: 'item-row-actions' }, buyItemButton(it)));
}

function castStrip(world) {
  const rows = world.cast.map((npc) => {
    const owned = st.ownsCast(world.id, npc.id);
    const affordable = st.coins() >= CAST_PRICE;
    return h('li', { class: `item-row${owned ? ' ok' : ''}` },
      h('div', { class: 'item-row-top' },
        companionImg(npc.id, 56),
        h('div', { class: 'grow' }, h('strong', {}, npc.name), h('div', { class: 'muted small' }, 'Vem morar na sua casa.'))),
      h('div', { class: 'item-row-actions' }, h('button', {
        class: `btn btn-small${owned ? '' : affordable ? ' btn-accent' : ''}`,
        disabled: owned || !affordable,
        onClick: () => {
          const r = st.buyCast(world.id, npc.id, CAST_PRICE);
          if (r.ok) toast(`${npc.name} agora mora com você!`);
          else if (r.reason === 'sem-moedas') toast('Moedas insuficientes para este morador.');
        },
      }, owned ? icon('check', 14) : icon('coin', 14), owned ? 'Já mora aqui' : `Convidar · ${CAST_PRICE}`)));
  });
  return h('section', { class: 'card' },
    sectionTitle('Moradores', h('span', { class: 'muted small' }, `${world.cast.filter((n) => st.ownsCast(world.id, n.id)).length} de ${world.cast.length}`)),
    h('p', { class: 'muted small' }, `Personagens de ${world.name} que você pode convidar para morar na sua casa.`),
    h('ul', { class: 'item-list' }, ...rows));
}

export function render(root) {
  const world = st.world();
  const id = chosenId();
  const a = ambienteById(id);
  const owned = ownedOf(a);

  const tabs = h('div', { class: 'segmented', role: 'group', 'aria-label': 'Escolher cômodo' },
    ...AMBIENTES.map((x) => {
      const n = ownedOf(x).length;
      return h('button', {
        class: `seg${x.id === id ? ' on' : ''}`, 'aria-pressed': x.id === id,
        onClick: () => st.setLocal({ ambiente: x.id }),
      }, x.name.split(' ')[0], h('small', { class: 'seg-count' }, `${n}/${x.items.length}`));
    }));

  const svg = roomSVG(a.id, world, owned, { dark: isDark(), activeVariants: activeVariantsOf(a) });

  root.append(
    h('div', { class: 'page-head' },
      h('h1', {}, 'Sua casa'),
      h('div', { class: 'row gap' }, coinPill(), h('a', { class: 'btn btn-small', href: '#/trilha' }, icon('map', 16), 'Trilha'))),
    tabs,
    h('section', { class: 'card room-card' },
      h('div', { class: 'room-wrap' }, svg),
      h('div', { class: 'room-info' },
        h('strong', {}, a.name),
        h('p', { class: 'muted' }, a.blurb),
        bar(owned.length / a.items.length, { label: 'Itens comprados' }),
        h('p', { class: 'small' }, `${owned.length} de ${a.items.length} itens comprados`))),
    h('section', { class: 'card' },
      sectionTitle('Itens à venda'),
      h('ul', { class: 'item-list' }, ...a.items.map((it) => itemRow(it, a)))),
    castStrip(world));
}
