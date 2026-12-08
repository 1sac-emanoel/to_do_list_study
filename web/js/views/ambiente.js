// Ambiente: recompensas de restauração. Um cômodo isométrico começa às escuras e ganha vida com o estudo.
import { h } from '../dom.js';
import { fmtRemaining } from '../engine.js';
import { icon } from '../icons.js';
import { roomSVG } from '../iso.js';
import { isDark } from '../mode.js';
import { AMBIENTES, ambienteById, currentAmbiente, isItemUnlocked, nextItem, secondsMissing, unlockedIn } from '../rewards.js';
import * as st from '../state.js';
import { bar, itemRule, itemVisual, sectionTitle } from './parts.js';

const hoursLabel = (sec) => fmtRemaining(sec / 3600);

function chosenId(progress) {
  const saved = st.getState().local.ambiente;
  return AMBIENTES.some((a) => a.id === saved) ? saved : currentAmbiente(progress).id;
}

/** Cartão pequeno da tela inicial. */
export function summaryCard(d) {
  const a = ambienteById(currentAmbiente(d.progress).id);
  const got = unlockedIn(a, d.progress).length;
  const next = nextItem(d.progress, st.secForLevel);
  const svg = roomSVG(a.id, d.world, d.progress, { dark: isDark(), label: `${a.name}: ${got} de ${a.items.length} itens` });
  svg.classList.add('iso-thumb');
  return h('section', { class: 'card ambiente-card' },
    sectionTitle('Seu ambiente', h('a', { class: 'link', href: '#/ambiente' }, 'Abrir')),
    h('div', { class: 'ambiente-row' },
      h('a', { class: 'ambiente-thumb', href: '#/ambiente', 'aria-label': `Abrir ${a.name}` }, svg),
      h('div', { class: 'grow' },
        h('strong', {}, a.name),
        h('p', { class: 'muted small' }, `${got} de ${a.items.length} itens restaurados`),
        bar(got / a.items.length, { label: 'Itens restaurados' }),
        next ? h('p', { class: 'muted small' }, `Próximo: ${next.item.name} em ${hoursLabel(next.missing)}`) : h('p', { class: 'muted small' }, 'Tudo restaurado!'))));
}

export function render(root) {
  const d = st.derived();
  const id = chosenId(d.progress);
  const a = ambienteById(id);
  const got = unlockedIn(a, d.progress);
  const next = nextItem(d.progress, st.secForLevel);

  const tabs = h('div', { class: 'segmented', role: 'group', 'aria-label': 'Escolher ambiente' },
    ...AMBIENTES.map((x) => {
      const n = unlockedIn(x, d.progress).length;
      return h('button', {
        class: `seg${x.id === id ? ' on' : ''}`, 'aria-pressed': x.id === id,
        onClick: () => st.setLocal({ ambiente: x.id }),
      }, x.name.split(' ')[0], h('small', { class: 'seg-count' }, `${n}/${x.items.length}`));
    }));

  const svg = roomSVG(a.id, d.world, d.progress, { dark: isDark() });

  const rows = a.items.map((it) => {
    const ok = isItemUnlocked(it, d.progress);
    const missing = secondsMissing(it, d.progress, st.secForLevel);
    return h('li', { class: `item-row${ok ? ' ok' : ' locked'}` },
      itemVisual(a.id, it.id, 68),
      h('div', { class: 'grow' },
        h('strong', {}, it.name),
        h('div', { class: 'muted small' }, it.hint),
        h('div', { class: 'meta' },
          h('span', { class: `badge kind-${it.kind}` }, icon(it.kind === 'ritmo' ? 'flag' : 'hourglass', 13), itemRule(it)),
          ok ? h('span', { class: 'badge badge-ok' }, icon('check', 13), 'Restaurado')
            : h('span', { class: 'badge' }, icon('lock', 13), `Faltam ${hoursLabel(missing)}`))));
  });

  root.append(
    h('div', { class: 'page-head' }, h('h1', {}, 'Ambiente'), h('a', { class: 'btn btn-small', href: '#/trilha' }, icon('map', 16), 'Trilha')),
    tabs,
    h('section', { class: 'card room-card' },
      h('div', { class: 'room-wrap' }, svg),
      h('div', { class: 'room-info' },
        h('strong', {}, a.name),
        h('p', { class: 'muted' }, a.blurb),
        bar(got.length / a.items.length, { label: 'Itens restaurados' }),
        h('p', { class: 'small' }, `${got.length} de ${a.items.length} itens restaurados`),
        next && a.items.some((it) => it.id === next.item.id)
          ? h('p', { class: 'next-prize small' }, icon('gift', 16), `Próximo: ${next.item.name} · faltam ${hoursLabel(next.missing)}`) : null)),
    h('section', { class: 'card' },
      sectionTitle('Itens'),
      h('ul', { class: 'item-list' }, ...rows)),
    h('section', { class: 'card' },
      sectionTitle('Dois jeitos de ganhar itens'),
      h('p', { class: 'small' }, h('strong', {}, 'Ritmo: '), 'o item chega em um nível. Como o nível sobe no ritmo que você escolheu em Metas (rápido, equilibrado ou calmo), o tempo de estudo muda com a sua configuração.'),
      h('p', { class: 'small' }, h('strong', {}, 'Mínimo: '), 'o item exige um total fixo de horas de estudo, não importa o ritmo. É a recompensa de quem se dedica de verdade.')));
}
