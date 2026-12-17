// Trilha de níveis: um mapa em pixel art que muda a cada 5 níveis (floresta, academia, rio, montanha…).
// Quanto mais alta a região, mais os personagens interagem. Regiões ainda não alcançadas ficam na névoa.
import { h, s, openSheet, toast } from '../dom.js';
import { secNeeded, fmtHours, fmtRemaining } from '../engine.js';
import { icon } from '../icons.js';
import { isDark } from '../mode.js';
import * as G from '../pixel/geometry.js';
import { paintScene } from '../pixel/scenes.js';
import { avatarURL, spriteURL } from '../pixel/sprites.js';
import * as st from '../state.js';
import { npcsForZone } from '../worlds.js';
import { bar, companionImg } from './parts.js';
import { coinPill } from './ambiente.js';

// ------------------------------------------------------------------ cenários pintados (Stylized
// Environment Art) — por enquanto só a zona "floresta" do mundo Sherwood tem essa arte; o resto
// continua com a pintura em pixel art de sempre (ver sceneCanvas, logo abaixo). À medida que a
// pessoa rola a tela dentro da zona, a primeira floresta dá um leve zoom e se funde na segunda,
// dando a sensação de avançar mata adentro — ver updatePaintedScroll.
const PAINTED_ZONE_ART = {
  sherwood: { floresta: ['icons/painted/forest-sherwood-1.jpg', 'icons/painted/forest-sherwood-2.jpg'] },
};

function paintedZoneEl(images, box) {
  const el = h('div', {
    class: 'painted-zone', 'aria-hidden': 'true',
    style: { top: pct(box.top, G.HEIGHT), height: pct(box.height, G.HEIGHT) },
  }, ...images.map((src, i) => h('img', {
    class: 'pz-layer', src, alt: '', draggable: 'false',
    style: { opacity: i === 0 ? 1 : 0 },
  })));
  return el;
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Lê o quanto já se rolou por dentro de cada zona pintada (0 a 1) e funde/aproxima as camadas.
 * Sem matchMedia reduzido: fica parado na primeira cena, sem o efeito de zoom. */
function updatePaintedScroll(zoneEls) {
  const vh = window.innerHeight || 1;
  for (const el of zoneEls) {
    const rect = el.getBoundingClientRect();
    // t vai de 0 (zona entrando pela base da tela) a 1 (zona passando pelo topo). A zona "floresta"
    // fica no fim do documento (é a primeira do mapa) e por isso nem sempre tem espaço de rolagem
    // depois dela pra completar o trajeto inteiro — por isso a troca entre as duas florestas
    // acontece logo na primeira metade de t, bem antes do teto que der pra alcançar.
    const t = Math.max(0, Math.min(1, (vh - rect.top) / (vh + rect.height)));
    const layers = el.querySelectorAll('.pz-layer');
    layers.forEach((layer, i) => {
      if (i === 0) {
        layer.style.opacity = t < 0.22 ? '1' : `${Math.max(0, 1 - (t - 0.22) / 0.28)}`;
        layer.style.transform = `scale(${(1 + Math.min(t, 0.5) * 0.32).toFixed(3)})`;
      } else {
        const local = Math.max(0, (t - 0.12) / 0.28);
        layer.style.opacity = `${Math.min(1, local)}`;
        layer.style.transform = `scale(${(1 + Math.min(local, 1) * 0.16).toFixed(3)})`;
      }
    });
  }
}

let scrollHandler = null;
let paintedZoneEls = [];
function setupPaintedScroll(zoneEls) {
  paintedZoneEls = zoneEls;
  if (scrollHandler) window.removeEventListener('scroll', scrollHandler);
  if (!zoneEls.length || reducedMotion()) return;
  let ticking = false;
  scrollHandler = () => {
    // se a tela mudou (saiu da trilha), os elementos somem do documento: desliga sozinho.
    if (!paintedZoneEls[0]?.isConnected) { window.removeEventListener('scroll', scrollHandler); return; }
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { updatePaintedScroll(paintedZoneEls); ticking = false; });
  };
  window.addEventListener('scroll', scrollHandler, { passive: true });
  updatePaintedScroll(zoneEls);
}

// ------------------------------------------------------------------ cenários (com cache)
const sceneCache = new Map();
let samplesCache = null;

function sceneCanvas(zones, z, fog, dark, maxLevel, world) {
  const key = `${zones[z].id}|${fog}|${dark ? 1 : 0}|${world.id}`;
  let src = sceneCache.get(key);
  if (!src) {
    if (!samplesCache) samplesCache = G.roadSamples(maxLevel);
    const box = G.zoneBox(z);
    src = paintScene({
      zone: zones[z].id, w: G.W / G.SCALE, h: Math.round(box.height / G.SCALE), path: G.zonePath(samplesCache, z), seed: 1, dark, fog,
      above: zones[z + 1] ? zones[z + 1].id : null, below: zones[z - 1] ? zones[z - 1].id : null, world,
    });
    sceneCache.set(key, src);
  }
  const c = document.createElement('canvas');
  c.width = src.width; c.height = src.height;
  c.getContext('2d').drawImage(src, 0, 0);
  c.className = 'scene';
  c.setAttribute('aria-hidden', 'true');
  return c;
}

const fogFor = (z, curZone) => (z <= curZone ? 0 : z === curZone + 1 ? 0.28 : 0.5);
const pct = (v, total) => `${((v / total) * 100).toFixed(3)}%`;
const octagon = (r) => {
  const c = Math.round(r * 0.36);
  return [[-r + c, -r], [r - c, -r], [r, -r + c], [r, r - c], [r - c, r], [-r + c, r], [-r, r - c], [-r, -r + c]].map((p) => p.join(',')).join(' ');
};

// ------------------------------------------------------------------ personagens
const greeted = new Set();
const lineIndex = new Map();
let observer = null;

function nextLine(key, lines) {
  const i = (lineIndex.get(key) || 0) % lines.length;
  lineIndex.set(key, i + 1);
  return lines[i];
}

function npcPlacement(z, k, cur, curZone, tier) {
  const base = z * G.PER + 1;
  const j = [1, 3, 2][k % 3];
  const road = G.nodePos(base + j);
  let anchor = road;
  // Tier 5: o primeiro personagem da região acompanha você até o seu nível.
  if (tier >= 5 && z === curZone && k === 0) anchor = G.nodePos(cur);
  const right = anchor.x < G.W / 2;
  const off = anchor === road ? 112 : 84;
  const x = right ? Math.min(anchor.x + off, 322) : Math.max(anchor.x - off, 38);
  return { x, y: anchor.y + 12, flip: !right };
}

function showBubble(trail, place, text, ms = 3600) {
  trail.querySelectorAll('.bubble').forEach((b) => b.remove());
  const b = h('div', {
    class: `bubble${place.x > G.W / 2 ? ' to-left' : ''}`, role: 'status',
    style: { left: pct(place.x, G.W), top: pct(place.y - 58, G.HEIGHT) },
  }, text);
  trail.append(b);
  setTimeout(() => b.remove(), ms);
}

function openDialog(npc, z, zone) {
  const key = `${zone.id}:${npc.id}:${npc.name}`;
  openSheet((close) => {
    const said = h('p', { class: 'dialog-text' }, nextLine(key, npc.lines));
    const tipBox = h('p', { class: 'dialog-tip', hidden: true });
    return h('div', { class: 'dialog' },
      h('div', { class: 'dialog-head' }, companionImg(npc.id, 84, 'dialog-sprite'),
        h('div', {}, h('strong', {}, npc.name), h('div', { class: 'muted small' }, zone.name))),
      said, tipBox,
      h('div', { class: 'row gap wrap' },
        h('button', { class: 'btn btn-small', onClick: () => { said.textContent = nextLine(key, npc.lines); } }, 'Outra fala'),
        npc.tips ? h('button', {
          class: 'btn btn-small btn-accent',
          onClick: () => { tipBox.hidden = false; tipBox.textContent = `Dica: ${nextLine(`${key}:tip`, npc.tips)}`; },
        }, icon('sparkles', 16), 'Pedir uma dica') : null,
        h('button', { class: 'btn btn-small grow', onClick: close }, 'Fechar')));
  }, { title: 'Conversa' });
}

function npcButton(trail, npc, z, k, zone, ctx) {
  const { cur, curZone } = ctx;
  const tier = zone.tier;
  const place = npcPlacement(z, k, cur, curZone, tier);
  const fogged = z > curZone;
  const key = `${zone.id}:${k}`;
  const classes = ['npc', `tier-${tier}`];
  if (tier >= 2) classes.push('walk');
  if (fogged) classes.push('fogged');
  const face = h('span', { class: 'npc-face' }, h('span', { class: 'npc-bob' },
    h('img', { class: 'pix', src: spriteURL(npc.id), alt: '', draggable: 'false' })));
  const btn = h('button', {
    type: 'button', class: classes.join(' '), disabled: fogged,
    'aria-label': fogged ? 'Um vulto na névoa' : `Falar com ${npc.name}`,
    style: { left: pct(place.x, G.W), top: pct(place.y, G.HEIGHT), '--delay': `${-(k * 1.3 + z * 0.7).toFixed(1)}s`, '--dur': `${3 + (z % 3) * 0.7}s`, '--flip': place.flip ? -1 : 1 },
    onClick: () => {
      if (tier >= 3) {
        const bob = btn.querySelector('.npc-bob');
        bob.classList.remove('hop'); void bob.offsetWidth; bob.classList.add('hop');
      }
      if (tier >= 4) openDialog(npc, z, zone);
      else showBubble(trail, place, nextLine(key, npc.lines));
    },
  }, face);

  // Tier 3+: o personagem puxa conversa quando aparece na tela (uma vez por visita).
  if (tier >= 3 && !fogged) {
    btn.dataset.greet = key;
    btn._greet = () => showBubble(trail, place, npc.lines[0], 4200);
    if (observer) observer.observe(btn);
  }
  return btn;
}

// ------------------------------------------------------------------ painel de um nível
function openNode(level, d) {
  const rules = st.getRules();
  const step = st.getState().profile.hoursPerLevel;
  const needed = secNeeded(level, step) / 3600;
  const cur = d.level.level;
  const zone = rules.zones[G.zoneOfLevel(level)];
  const missing = needed - d.level.hours;
  const status = level < cur
    ? [icon('checkCircle', 18), 'Nível concluído']
    : level === cur ? [icon('pin', 18), 'Você está aqui'] : [icon('lock', 18), `Faltam ${fmtRemaining(missing)} de estudo`];

  openSheet((close) => h('div', { class: 'node-sheet' },
    h('div', { class: `node-big ${level < cur ? 'done' : level === cur ? 'current' : 'locked'}` }, level),
    h('p', { class: 'node-zone muted small' }, `${zone.name} · ${st.world().name}`),
    h('p', { class: 'node-status' }, ...status),
    h('p', { class: 'muted' }, level === 1 ? 'Ponto de partida.' : `Exige ${fmtHours(needed)} de estudo acumulado.`),
    h('p', { class: 'muted small' }, 'Cada 10 minutos de foco rende moedas, que valem em qualquer cômodo da sua casa, na ordem que você quiser.'),
    h('a', { class: 'btn btn-small', href: '#/ambiente', onClick: close }, icon('coin', 16), 'Ver a casa'),
    h('button', { class: 'btn btn-block', onClick: close }, 'Fechar')), { title: `Nível ${level}` });
}

// ------------------------------------------------------------------ tela
export function render(root, ctx = {}) {
  const rules = st.getRules();
  const zones = rules.zones;
  const d = st.derived();
  const state = st.getState();
  const step = state.profile.hoursPerLevel;
  const n = rules.maxLevel;
  const cur = d.level.level;
  const curZone = G.zoneOfLevel(cur);
  const dark = isDark();
  const world = st.world();
  const me = avatarURL(world.hero, state.profile.avatar);

  if (observer) observer.disconnect();
  observer = typeof IntersectionObserver === 'function'
    ? new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const el = e.target;
        observer.unobserve(el);
        if (!greeted.has(el.dataset.greet)) { greeted.add(el.dataset.greet); el._greet(); }
      }
    }, { threshold: 0.9 })
    : null;

  // ----- cabeçalho fixo: progresso e próximo prêmio
  const head = h('div', { class: 'trail-head' },
    h('div', { class: 'grow' },
      h('strong', { class: 'trail-title' }, `Nível ${cur} · ${d.title}`),
      h('div', { class: 'muted small' }, `${zones[curZone].name} · ${world.name}`),
      bar(d.level.progress, { label: 'Progresso para o próximo nível' }),
      h('div', { class: 'next-prize small' }, coinPill())),
    h('button', { class: 'btn btn-small', onClick: () => scrollToCurrent(true) }, icon('pin', 16), 'Meu nível'));

  // ----- cenários, um por região
  const trail = h('div', { class: 'trail', style: { aspectRatio: `${G.W} / ${G.HEIGHT}` } });
  const paintedZoneEls = [];
  for (let z = 0; z < G.ZONES; z++) {
    const box = G.zoneBox(z);
    const painted = PAINTED_ZONE_ART[world.id]?.[zones[z].id];
    if (painted) {
      const el = paintedZoneEl(painted, box);
      paintedZoneEls.push(el);
      trail.append(el);
      continue;
    }
    const c = sceneCanvas(zones, z, fogFor(z, curZone), dark, n, world);
    c.style.top = pct(box.top, G.HEIGHT);
    c.style.height = pct(box.height, G.HEIGHT);
    trail.append(c);
  }

  // ----- estrada percorrida e níveis
  const done = s('g', { class: 'trail-done' });
  for (let i = 1; i < n; i++) {
    if (i > cur) break;
    const dd = G.segmentPath(i);
    if (i < cur) {
      done.append(s('path', { class: 'td-edge', d: dd }), s('path', { class: 'td-line', d: dd }));
    } else if (d.level.progress > 0) {
      const dash = `${d.level.progress.toFixed(4)} 1`;
      done.append(s('path', { class: 'td-edge', d: dd, pathLength: 1, 'stroke-dasharray': dash }),
        s('path', { class: 'td-line', d: dd, pathLength: 1, 'stroke-dasharray': dash }));
    }
  }

  const nodes = s('g', { class: 'nodes' });
  let currentNode = null;
  for (let i = 1; i <= n; i++) {
    const p = G.nodePos(i);
    const status = i < cur ? 'done' : i === cur ? 'current' : 'locked';
    const boss = i % G.PER === 0;
    const r = boss ? 31 : 26;
    const hoursLabel = i === 1 ? 'início' : fmtHours(secNeeded(i, step) / 3600);

    const g = s('g', {
      class: `node ${status}${boss ? ' boss' : ''}`, transform: `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`,
      tabindex: 0, role: 'button',
      'aria-label': `Nível ${i}, ${status === 'done' ? 'concluído' : status === 'current' ? 'seu nível atual' : 'bloqueado'}`,
      onClick: () => openNode(i, d),
      onKeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openNode(i, d); } },
    });
    if (status === 'current') g.append(s('polygon', { class: 'pulse', points: octagon(r + 3) }));
    g.append(
      s('polygon', { class: 'node-shadow', points: octagon(r + 3), transform: 'translate(0 5)' }),
      s('polygon', { class: 'node-ring', points: octagon(r + 3) }),
      s('polygon', { class: 'node-face', points: octagon(r) }),
      s('text', { class: 'node-num', y: 8 }, i),
      s('text', { class: 'node-hours', y: r + 21 }, hoursLabel));
    if (boss) {
      const crown = icon('crown', 16, { stroke: 1.8 });
      crown.setAttribute('x', -8); crown.setAttribute('y', -r - 8);
      crown.setAttribute('class', 'ico node-crown');
      g.append(crown);
    }
    if (status === 'current') {
      const you = s('g', { class: 'you' });
      you.append(s('image', { class: 'you-img', href: me, x: -27, y: -36, width: 54, height: 72 }));
      you.append(s('polygon', { class: 'you-arrow', points: '-7,40 7,40 0,50' }));
      g.append(s('g', { transform: `translate(0 ${-r - 58})` }, you));
      currentNode = g;
    }
    nodes.append(g);
  }

  const svg = s('svg', {
    class: 'trail-svg', viewBox: `0 0 ${G.W} ${G.HEIGHT}`, role: 'group', 'aria-label': `Mapa de níveis, do nível 1 ao ${n}`,
  }, done, nodes);
  trail.append(svg);

  // ----- faixas com o nome de cada região (na entrada dela)
  zones.forEach((zone, z) => {
    const y = G.zoneTop(z) + G.ZONE_H;
    const reached = z <= curZone;
    // a faixa fica do lado oposto ao da estrada, para não cobrir os níveis
    const roadX = (G.nodePos(Math.max(1, z * G.PER)).x + G.nodePos(z * G.PER + 1).x) / 2;
    const side = roadX < G.W / 2 ? 'right' : 'left';
    trail.append(h('div', {
      class: `zone-ribbon ${side}${reached ? '' : ' locked'}${z === curZone ? ' current' : ''}`, style: { top: pct(y, G.HEIGHT) },
    }, icon(reached ? 'map' : 'lock', 16),
    h('span', { class: 'zr-text' }, h('strong', {}, zone.name), h('small', {}, `Níveis ${z * G.PER + 1} a ${(z + 1) * G.PER}`))));
  });

  // ----- personagens
  const npcCtx = { cur, curZone };
  zones.forEach((zone, z) => npcsForZone(world, z, 3).forEach((npc, k) => trail.append(npcButton(trail, npc, z, k, zone, npcCtx))));

  function scrollToCurrent(smooth) {
    if (!currentNode) return;
    const rect = currentNode.getBoundingClientRect();
    const target = window.scrollY + rect.top - window.innerHeight / 2 + 30;
    window.scrollTo({ top: Math.max(0, target), behavior: smooth ? 'smooth' : 'auto' });
  }

  root.append(head, trail);
  if (ctx.entering) requestAnimationFrame(() => scrollToCurrent(false));
  setupPaintedScroll(paintedZoneEls);
}
