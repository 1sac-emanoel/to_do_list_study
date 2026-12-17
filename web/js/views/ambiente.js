// Ambiente: a casa do seu mundo. A visão geral mostra a casa em corte (todos os cômodos de
// uma vez); abrir um cômodo entra em tela cheia, com a loja de móveis e o arrasto livre dos
// itens já comprados. Cada item tem um preço em moedas (ganhas estudando, ver state.js/rewards.js)
// e alguns têm mais de um visual à venda. Os moradores do mundo moram numa lista à parte.
import { h, toast, openSheet } from '../dom.js';
import { icon } from '../icons.js';
import { roomSVG } from '../iso.js';
import { isDark } from '../mode.js';
import { AMBIENTES, ambienteById, variantsOf } from '../rewards.js';
import * as st from '../state.js';
import { bar, companionImg, itemVisual, sectionTitle } from './parts.js';

const CAST_PRICE = 150; // preço fixo de cada morador: o mundo não define um preço próprio por personagem

// Mundos com a arte pintada nova (gerada por IA). Os outros 9 mundos continuam com a casa
// isométrica de sempre até ganharem a arte deles também — ver DESIGN.md.
const PAINTED_WORLDS = new Set(['sherwood']);
const ROOM_ART = {
  quarto: 'icons/painted/room-quarto.jpg',
  biblioteca: 'icons/painted/room-biblioteca.jpg',
  observatorio: 'icons/painted/room-observatorio.jpg',
};
// Posição (em % da imagem da casa em corte) de cada cômodo clicável — mapeada à mão em cima
// de web/icons/painted/house-cutaway.jpg: o sótão vira o quarto, a sala com estante e lareira
// vira a biblioteca (as duas combinadas, é um único ambiente de dois níveis) e a torre vira o
// observatório.
const HOUSE_HOTSPOTS = {
  quarto: { left: 8, top: 10, width: 62, height: 24 },
  biblioteca: { left: 8, top: 34, width: 62, height: 56 },
  observatorio: { left: 68, top: 3, width: 30, height: 92 },
};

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
    sectionTitle('Sua casa', h('a', { class: 'link', href: '#/ambiente' }, 'Abrir')),
    h('div', { class: 'ambiente-row' },
      h('a', { class: 'ambiente-thumb', href: '#/ambiente', 'aria-label': 'Abrir sua casa' }, svg),
      h('div', { class: 'grow' },
        h('strong', {}, a.name),
        h('p', { class: 'muted small' }, `${owned.length} de ${a.items.length} itens comprados`),
        bar(owned.length / a.items.length, { label: 'Itens comprados' }),
        h('p', { class: 'small' }, coinPill()))));
}

function buyItemButton(it, { onBought } = {}) {
  const owned = st.ownsItem(it.id);
  const affordable = st.coins() >= it.price;
  return h('button', {
    class: `btn btn-small${owned ? '' : affordable ? ' btn-accent' : ''}`,
    disabled: owned || !affordable,
    onClick: () => {
      const r = st.buyItem(it.id, it.price);
      if (r.ok) { toast(`${it.name} comprado(a)!`); onBought?.(); }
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

function itemRow(it, a, opts) {
  const owned = st.ownsItem(it.id);
  return h('li', { class: 'item-row' },
    h('div', { class: 'item-row-top' },
      itemVisual(a.id, it.id, 68),
      h('div', { class: 'grow' }, h('strong', {}, it.name), h('div', { class: 'muted small' }, it.hint))),
    variantRow(it),
    h('div', { class: 'item-row-actions' }, buyItemButton(it, opts)));
}

function castStrip(world) {
  const rows = world.cast.map((npc) => {
    const owned = st.ownsCast(world.id, npc.id);
    const affordable = st.coins() >= CAST_PRICE;
    return h('li', { class: 'item-row' },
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
    PAINTED_WORLDS.has(world.id)
      ? h('div', { class: 'cast-banner' }, h('img', { src: `icons/painted/trio-${world.id}.jpg`, alt: `${world.cast.map((n) => n.name).join(', ')}, juntos na floresta de ${world.name}.` }))
      : null,
    h('p', { class: 'muted small' }, `Personagens de ${world.name} que você pode convidar para morar na sua casa.`),
    h('ul', { class: 'item-list' }, ...rows));
}

// ---------------------------------------------------------------- visão geral (casa em corte)

function houseHotspot(a) {
  const pos = HOUSE_HOTSPOTS[a.id];
  const owned = ownedOf(a);
  return h('a', {
    class: 'house-hotspot',
    href: `#/ambiente/${a.id}`,
    style: { left: `${pos.left}%`, top: `${pos.top}%`, width: `${pos.width}%`, height: `${pos.height}%` },
    'aria-label': `Abrir ${a.name}: ${owned.length} de ${a.items.length} itens comprados`,
  }, h('span', { class: 'house-hotspot-tag' }, a.name.split(' ')[0], h('b', {}, `${owned.length}/${a.items.length}`)));
}

function houseOverview(root, world) {
  root.append(
    h('div', { class: 'page-head' }, h('h1', {}, 'Sua casa'), coinPill()),
    h('section', { class: 'card house-card' },
      h('p', { class: 'muted small' }, 'Toque num cômodo para entrar e decorar.'),
      h('div', { class: 'house-cutaway' },
        h('img', { src: 'icons/painted/house-cutaway.jpg', alt: 'Sua casa em corte, com os cômodos: quarto de estudos, biblioteca e observatório.' }),
        ...AMBIENTES.map(houseHotspot))),
    castStrip(world));
}

function legacyOverview(root, world) {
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

// ---------------------------------------------------------------- cômodo em tela cheia

function openShopSheet(a, onChange) {
  // A lista se redesenha a cada compra (sem fechar a loja): dá pra comprar peça por peça e
  // já comparar os visuais, sem reabrir o painel a cada clique.
  const list = h('ul', { class: 'item-list' });
  const paint = () => {
    list.replaceChildren(...a.items.map((it) => itemRow(it, a, { onBought: () => { onChange(); paint(); } })));
  };
  paint();
  openSheet(() => h('div', { class: 'shop-sheet' },
    h('p', { class: 'muted small' }, `${a.name}: compre peça por peça, na ordem que quiser.`),
    list), { title: 'Loja de móveis', full: true });
}

/** Deixa o item arrastável dentro do cômodo: solta a posição em %, não em pixel, pra funcionar
 * igual em qualquer tamanho de celular (ver state.js). */
function makeDraggable(el, surface, onDrop) {
  const place = (clientX, clientY) => {
    const r = surface.getBoundingClientRect();
    const x = ((clientX - r.left) / r.width) * 100;
    const y = ((clientY - r.top) / r.height) * 100;
    el.style.left = `${Math.max(0, Math.min(100, x))}%`;
    el.style.top = `${Math.max(0, Math.min(100, y))}%`;
    return [x, y];
  };
  let last = null;
  el.addEventListener('pointerdown', (e) => {
    if (e.button != null && e.button !== 0) return;
    el.setPointerCapture(e.pointerId);
    el.classList.add('dragging');
    last = place(e.clientX, e.clientY);
  });
  el.addEventListener('pointermove', (e) => {
    if (!el.classList.contains('dragging')) return;
    last = place(e.clientX, e.clientY);
  });
  const release = (e) => {
    if (!el.classList.contains('dragging')) return;
    el.classList.remove('dragging');
    if (el.hasPointerCapture?.(e.pointerId)) el.releasePointerCapture(e.pointerId);
    if (last) onDrop(...last);
  };
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);
  // Teclado: setas movem o móvel em passos pequenos — pensado pra quem prefere não usar o mouse.
  // Só salva a posição quando a pessoa para de apertar seta (ou sai do item): salvar a cada tecla
  // redesenharia a tela inteira no meio da sequência e tiraria o foco do item.
  let pendingPos = null;
  let saveTimer = null;
  const flushSave = () => {
    if (!pendingPos) return;
    clearTimeout(saveTimer);
    const { x, y } = pendingPos;
    pendingPos = null;
    onDrop(x, y);
  };
  el.addEventListener('blur', flushSave);
  el.addEventListener('keydown', (e) => {
    const step = e.shiftKey ? 8 : 3;
    const cur = pendingPos || { x: parseFloat(el.style.left) || 50, y: parseFloat(el.style.top) || 50 };
    if (e.key === 'ArrowLeft') cur.x -= step;
    else if (e.key === 'ArrowRight') cur.x += step;
    else if (e.key === 'ArrowUp') cur.y -= step;
    else if (e.key === 'ArrowDown') cur.y += step;
    else return;
    e.preventDefault();
    cur.x = Math.max(0, Math.min(100, cur.x));
    cur.y = Math.max(0, Math.min(100, cur.y));
    el.style.left = `${cur.x}%`;
    el.style.top = `${cur.y}%`;
    pendingPos = cur;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flushSave, 500);
  });
}

function roomFullscreen(root, world, a) {
  const owned = ownedOf(a);
  const art = ROOM_ART[a.id];

  const surface = h('div', { class: 'room-surface', style: art ? { backgroundImage: `url(${art})` } : null });

  const paintItems = () => {
    surface.replaceChildren();
    a.items.forEach((it, i) => {
      if (!st.ownsItem(it.id)) return;
      const pos = st.itemPosition(it.id, i);
      const piece = h('div', {
        class: 'room-item', tabindex: '0', role: 'group',
        'aria-label': `${it.name}. Arraste ou use as setas do teclado pra mover.`,
        style: { left: `${pos.x}%`, top: `${pos.y}%` },
      }, itemVisual(a.id, it.id, 60));
      makeDraggable(piece, surface, (x, y) => st.setItemPosition(it.id, x, y));
      surface.append(piece);
    });
  };
  paintItems();

  let barEl = bar(owned.length / a.items.length, { label: 'Itens comprados' });
  const countEl = h('span', { class: 'small' }, `${owned.length} de ${a.items.length} itens`);

  const refresh = () => {
    const nowOwned = ownedOf(a);
    const wasComplete = owned.length === a.items.length;
    const isComplete = nowOwned.length === a.items.length;
    paintItems();
    countEl.textContent = `${nowOwned.length} de ${a.items.length} itens`;
    const nextBar = bar(nowOwned.length / a.items.length, { label: 'Itens comprados' });
    barEl.replaceWith(nextBar);
    barEl = nextBar;
    if (!wasComplete && isComplete) celebrate(a.name);
  };

  root.append(
    h('div', { class: 'room-stage' },
      h('div', { class: 'room-topbar' },
        h('a', { class: 'icon-btn', href: '#/ambiente', 'aria-label': 'Fechar cômodo' }, icon('x', 20)),
        h('strong', { class: 'room-title' }, a.name),
        coinPill()),
      surface,
      h('div', { class: 'room-dock' },
        h('div', { class: 'room-dock-progress' }, barEl, countEl),
        h('button', { class: 'btn btn-primary btn-block', onClick: () => openShopSheet(a, refresh) }, icon('coin', 17), 'Loja de móveis')),
    ));
  void world;
}

function celebrate(roomName) {
  toast(`Cômodo concluído: ${roomName}! ✨`);
}

export function render(root, { param } = {}) {
  const world = st.world();
  const painted = PAINTED_WORLDS.has(world.id);
  if (param) {
    const a = ambienteById(param);
    if (painted && AMBIENTES.some((x) => x.id === param)) { roomFullscreen(root, world, a); return; }
    // Mundo sem arte pintada ainda, ou cômodo inválido: volta pra visão geral de sempre.
    location.hash = '#/ambiente';
    return;
  }
  if (painted) houseOverview(root, world);
  else legacyOverview(root, world);
}
