// Personagens em pixel art, desenhados por código numa grade de 24×32.
//
// Cada personagem é uma "ficha" (pele, cabelo, chapéu, roupa, objeto na mão). As peças são
// pintadas com materiais (pele, tecido, metal…) e depois passam por dois acabamentos
// automáticos, iguais para todos, que dão unidade ao conjunto:
//   - luz vinda do alto à esquerda: tom claro nas bordas de cima/esquerda e escuro embaixo/direita;
//   - contorno "seletivo": cada material ganha um contorno escuro da própria cor (e não preto).
// Todos os personagens são de obras em domínio público (ou de lendas e mitos).

export const W = 24;
export const H = 32;

export const SKINS = ['#f6d3b3', '#eab98c', '#d29a6a', '#b07046', '#8a5530', '#5b3a24'];
export const HAIRS = ['#241a16', '#5a3a22', '#9a6a38', '#d9a441', '#c4472b', '#dcdce4'];

// ------------------------------------------------------------------ cores
const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const toHex = (r, g, b) => `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
const mixHex = (a, b, t) => { const x = hex(a); const y = hex(b); return toHex(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t); };
const lighten = (c, t) => mixHex(c, '#fff4d6', t);
const darken = (c, t) => mixHex(c, '#2a1840', t);
const INK = '#1b1226';

// ------------------------------------------------------------------ matriz de materiais
class Buf {
  constructor() { this.m = Array.from({ length: H }, () => Array(W).fill('')); }
  set(x, y, m) { if (x >= 0 && y >= 0 && x < W && y < H) this.m[y][x] = m; }
  get(x, y) { return x < 0 || y < 0 || x >= W || y >= H ? '' : this.m[y][x]; }
  rect(x, y, w, h, m) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, m); }
  ell(cx, cy, rx, ry, m) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) this.set(x, y, m);
      }
    }
  }
  line(x0, y0, x1, y1, m) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) this.set(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), m);
  }
  pts(list, m) { for (const [x, y] of list) this.set(x, y, m); }
  grid(rows, x0, y0, map) {
    rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] !== '.') this.set(x0 + i, y0 + j, map[row[i]] || row[i]); });
  }
}
const mx = (x, w = 1) => W - 1 - x - (w - 1); // x espelhado
const rm = (b, x, y, w, h, m) => { b.rect(x, y, w, h, m); b.rect(mx(x, w), y, w, h, m); };
const pm = (b, list, m) => { for (const [x, y] of list) { b.set(x, y, m); b.set(mx(x), y, m); } };

// ------------------------------------------------------------------ peças do personagem
function hairBack(b, s) {
  if (s.style === 1) { b.ell(11.5, 12, 7.2, 8.6, 'hair'); b.rect(5, 12, 14, 8, 'hair'); }
  if (s.style === 2) b.ell(11.5, 9.5, 8, 6.8, 'hair');
  if (s.style === 5) { rm(b, 5, 11, 2, 9, 'hair'); rm(b, 5, 20, 2, 1, 'hat2'); }
}

function legsAndBody(b, s) {
  const o = s.outfit;
  if (s.cape) {
    b.rect(5, 17, 14, 13, 'cape');
    if (s.lining) { b.rect(5, 21, 2, 9, 'lining'); b.rect(17, 21, 2, 9, 'lining'); }
  }
  if (o === 'dress' || o === 'robe') {
    // sem pernas à mostra: a saia chega ao chão
  } else if (o === 'armor') {
    rm(b, 9, 25, 3, 4, 'metal');
  } else {
    rm(b, 9, 25, 3, 4, 'c3');
  }
  if (o === 'tunic') {
    b.rect(8, 17, 8, 8, 'c1'); b.rect(8, 23, 8, 1, 'belt'); b.rect(8, 24, 8, 2, 'c1'); pm(b, [[9, 24], [8, 25]], 'c1');
    b.pts([[11, 18], [12, 18]], 'c2'); b.rect(10, 17, 4, 1, 'c2');
    rm(b, 6, 18, 2, 5, 'c1'); rm(b, 6, 23, 2, 2, 'skin');
    rm(b, 8, 29, 4, 2, 'boot');
  } else if (o === 'dress') {
    b.rect(8, 17, 8, 6, 'c1');
    b.rect(7, 23, 10, 2, 'c1'); b.rect(6, 25, 12, 2, 'c1'); b.rect(5, 27, 14, 2, 'c1'); b.rect(5, 28, 14, 1, 'c2');
    if (s.apron) { b.rect(10, 19, 4, 4, 'c2'); b.rect(9, 23, 6, 5, 'c2'); }
    b.rect(10, 17, 4, 1, 'c2');
    rm(b, 6, 18, 2, 5, s.sleeves || 'c1'); rm(b, 6, 23, 2, 2, 'skin');
    rm(b, 9, 29, 3, 2, 'boot');
  } else if (o === 'coat') {
    b.rect(8, 17, 8, 10, 'c1'); rm(b, 8, 25, 3, 4, 'c1');
    b.rect(11, 17, 2, 5, 'white'); b.rect(9, 17, 6, 1, 'c2'); b.rect(8, 23, 8, 1, 'belt');
    pm(b, [[11, 22], [11, 24]], 'c2');
    rm(b, 6, 18, 2, 5, 'c1'); rm(b, 6, 22, 2, 1, 'c2'); rm(b, 6, 23, 2, 2, 'skin');
    rm(b, 8, 29, 4, 2, 'boot');
  } else if (o === 'robe') {
    b.rect(7, 17, 10, 8, 'c1'); b.rect(6, 25, 12, 4, 'c1'); b.rect(6, 28, 12, 1, 'c2');
    b.rect(7, 22, 10, 1, 'c2'); b.rect(9, 17, 6, 2, 'c2');
    rm(b, 5, 18, 3, 6, 'c1'); rm(b, 5, 24, 2, 1, 'skin'); rm(b, 5, 23, 3, 1, 'c2');
    rm(b, 8, 29, 3, 2, 'boot');
  } else if (o === 'armor') {
    b.rect(8, 17, 8, 8, 'metal'); b.rect(9, 18, 6, 9, 'c1');
    b.rect(11, 19, 2, 6, 'c2'); b.rect(9, 21, 6, 1, 'c2');
    rm(b, 6, 17, 3, 2, 'metal'); rm(b, 6, 19, 2, 4, 'metal'); rm(b, 6, 23, 2, 2, 'gaunt');
    b.rect(8, 24, 8, 1, 'belt');
    rm(b, 8, 29, 4, 2, 'boot');
  }
}

function head(b, s) {
  b.ell(11.5, 11, 6.4, 6.2, 'skin');
  // olhos grandes e simpáticos
  if (s.cyclops) {
    b.rect(11, 10, 2, 3, 'white'); b.rect(11, 11, 2, 2, 'eye'); b.set(12, 11, 'white');
  } else {
    pm(b, [[9, 11], [9, 12]], 'eye');
  }
  pm(b, [[8, 13]], 'blush');
  pm(b, [[11, 14]], 'mouth');
}

function face(b, s) {
  const f = s.face;
  if (f === 'mustache') { b.rect(9, 13, 6, 1, 'hair'); pm(b, [[9, 14]], 'hair'); }
  if (f === 'beard' || f === 'longbeard') {
    b.ell(11.5, 15, 5, 3.4, 'hair'); b.rect(9, 13, 6, 1, 'hair');
    pm(b, [[11, 14]], 'mouth');
    pm(b, [[9, 11], [9, 12]], 'eye');
    if (!s.cyclops) pm(b, [[9, 11], [9, 12]], 'eye');
  }
  if (f === 'fangs') pm(b, [[10, 14], [10, 15]], 'white');
}

function hairFront(b, s) {
  const st = s.style;
  if (st === 3) { pm(b, [[5, 9], [5, 10], [5, 11], [6, 8]], 'hair'); return; }
  if (st === 2) { b.rect(7, 6, 10, 2, 'hair'); pm(b, [[6, 8], [6, 9]], 'hair'); b.rect(9, 8, 6, 1, 'hair'); return; }
  b.rect(8, 5, 8, 1, 'hair'); b.rect(7, 6, 10, 2, 'hair'); pm(b, [[6, 7], [6, 8], [6, 9], [7, 8], [8, 8]], 'hair');
  b.rect(10, 8, 4, 1, 'hair');
  if (st === 4) { b.ell(11.5, 4, 2.4, 2.2, 'hair'); }
  if (st === 5) { rm(b, 5, 11, 2, 9, 'hair'); b.rect(7, 8, 1, 1, 'hair'); }
  if (st === 1) { rm(b, 5, 12, 2, 8, 'hair'); }
}

function hat(b, s) {
  const k = s.hat;
  if (!k || k === 'none') return;
  if (k === 'feather') {
    b.rect(9, 3, 6, 1, 'hat'); b.rect(8, 4, 8, 1, 'hat'); b.rect(7, 5, 10, 2, 'hat'); b.rect(7, 7, 4, 1, 'hat');
    b.line(15, 3, 20, 0, 'hat2'); b.line(16, 4, 21, 1, 'hat2'); b.pts([[16, 3], [17, 2], [18, 1]], 'hat2');
  } else if (k === 'tophat') {
    b.rect(8, 1, 8, 4, 'hat'); b.rect(8, 5, 8, 1, 'hat2'); b.rect(6, 6, 12, 1, 'hat');
  } else if (k === 'tricorn') {
    b.rect(9, 2, 6, 3, 'hat'); b.rect(5, 5, 14, 2, 'hat'); pm(b, [[4, 4], [5, 4], [4, 5]], 'hat'); b.rect(7, 4, 10, 1, 'hat');
    b.line(5, 3, 8, 0, 'hat2'); b.line(6, 4, 9, 1, 'hat2'); b.pts([[6, 3], [7, 2], [8, 1]], 'hat2');
  } else if (k === 'deerstalker') {
    b.rect(8, 2, 8, 4, 'hat'); b.rect(7, 5, 10, 2, 'hat'); rm(b, 5, 7, 2, 4, 'hat'); b.rect(8, 6, 8, 1, 'hat2'); b.pts([[11, 1], [12, 1]], 'hat2');
  } else if (k === 'bowler') {
    b.ell(11.5, 5, 4.6, 3.6, 'hat'); b.rect(6, 6, 12, 1, 'hat'); b.rect(7, 5, 10, 1, 'hat2');
  } else if (k === 'crown') {
    b.rect(8, 4, 8, 2, 'gold'); pm(b, [[8, 3], [10, 3], [10, 2]], 'gold'); b.pts([[11, 2], [12, 2], [11, 3], [12, 3]], 'gold'); b.pts([[11, 4], [12, 4]], 'hat2');
  } else if (k === 'helmet') {
    b.ell(11.5, 7, 5.6, 4.4, 'hat'); b.rect(6, 8, 12, 2, 'hat'); rm(b, 6, 10, 2, 3, 'hat');
    b.rect(10, 3, 4, 1, 'hat2'); b.rect(9, 2, 6, 1, 'hat2'); b.rect(10, 1, 4, 1, 'hat2'); b.rect(11, 4, 2, 4, 'hat2');
  } else if (k === 'wizard' || k === 'witch') {
    b.pts([[11, 1], [12, 1]], 'hat'); b.rect(10, 2, 4, 1, 'hat'); b.rect(9, 3, 6, 1, 'hat'); b.rect(8, 4, 8, 1, 'hat');
    b.rect(7, 5, 10, 1, 'hat2'); b.rect(5, 6, 14, 1, 'hat');
    if (k === 'witch') { b.pts([[13, 2], [14, 1]], 'hat'); b.pts([[14, 0]], 'hat'); }
  } else if (k === 'basin') {
    b.ell(11.5, 7, 5.4, 3.8, 'hat'); b.rect(6, 7, 12, 1, 'hat2'); b.pts([[10, 5], [9, 6]], 'white');
  } else if (k === 'funnel') {
    b.rect(8, 1, 8, 1, 'hat'); b.rect(9, 2, 6, 1, 'hat'); b.rect(10, 3, 4, 1, 'hat'); b.rect(11, 4, 2, 2, 'hat');
    b.rect(7, 6, 10, 1, 'hat');
  } else if (k === 'straw') {
    b.rect(8, 2, 8, 4, 'hat'); b.rect(5, 6, 14, 1, 'hat'); b.rect(8, 5, 8, 1, 'hat2'); pm(b, [[5, 7], [4, 7], [5, 8]], 'hat');
  } else if (k === 'ribbon') {
    b.rect(7, 5, 10, 1, 'hat'); b.rect(6, 6, 1, 3, 'hat'); b.rect(17, 6, 1, 3, 'hat');
    b.pts([[16, 3], [17, 3], [18, 3], [17, 4], [16, 5], [17, 5], [18, 5]], 'hat');
  } else if (k === 'cap') {
    b.rect(8, 3, 8, 2, 'hat'); b.rect(7, 5, 10, 2, 'hat'); b.rect(6, 7, 12, 1, 'hat2');
  }
}

function prop(b, s) {
  const p = s.prop;
  if (!p) return;
  if (p === 'bow') {
    b.pts([[4, 14], [3, 15], [3, 16], [2, 17], [2, 18], [2, 19], [2, 20], [2, 21], [2, 22], [3, 23], [3, 24], [4, 25]], 'wood');
    b.line(4, 14, 4, 25, 'white');
  } else if (p === 'sword' || p === 'rapier') {
    b.rect(18, 8, 1, 14, 'metal'); b.rect(19, 9, 1, 12, 'metalHi'); b.rect(16, 22, 5, 1, 'gold'); b.rect(18, 23, 1, 2, 'wood'); b.set(18, 25, 'gold');
    if (p === 'sword') b.pts([[18, 7]], 'metal');
  } else if (p === 'staff') {
    b.rect(18, 7, 1, 23, 'wood'); b.pts([[17, 5], [18, 5], [19, 5], [17, 6], [19, 6], [18, 4]], 'orb'); b.pts([[18, 6]], 'orbHi');
  } else if (p === 'cane') {
    b.rect(18, 22, 1, 8, 'wood'); b.pts([[18, 21], [19, 21], [19, 22]], 'wood'); b.set(18, 21, 'gold');
  } else if (p === 'lance' || p === 'spear') {
    const top = p === 'lance' ? 1 : 5;
    b.rect(18, top + 3, 1, 30 - top - 3, 'wood'); b.pts([[18, top], [18, top + 1], [18, top + 2], [17, top + 3], [19, top + 3]], 'metal');
    b.pts([[19, top + 6], [20, top + 6], [21, top + 6], [20, top + 7]], 'hat2');
  } else if (p === 'lantern') {
    b.pts([[18, 18], [18, 19], [17, 20], [19, 20]], 'metal'); b.rect(17, 21, 3, 4, 'gold'); b.rect(18, 22, 1, 2, 'glow');
  } else if (p === 'magnifier') {
    b.pts([[18, 16], [19, 16], [17, 17], [20, 17], [17, 18], [20, 18], [18, 19], [19, 19]], 'metal'); b.rect(18, 17, 2, 2, 'glass'); b.line(18, 20, 17, 22, 'wood');
  } else if (p === 'axe') {
    b.rect(18, 14, 1, 15, 'wood'); b.rect(19, 14, 3, 4, 'metal'); b.rect(19, 18, 2, 1, 'metal'); b.rect(19, 15, 1, 2, 'metalHi');
  } else if (p === 'club') {
    b.rect(18, 11, 3, 8, 'wood'); b.rect(18, 19, 2, 6, 'wood'); b.rect(18, 25, 1, 4, 'wood');
  } else if (p === 'basket') {
    b.rect(18, 24, 5, 4, 'wood'); b.rect(18, 24, 5, 1, 'c2'); b.pts([[19, 22], [20, 21], [21, 21], [22, 22], [19, 23], [22, 23]], 'wood');
  } else if (p === 'cross') {
    b.rect(18, 19, 1, 6, 'gold'); b.rect(17, 20, 3, 1, 'gold');
  }
}

// ------------------------------------------------------------------ acabamento: luz e contorno
const FLAT = new Set(['eye', 'blush', 'mouth', 'glow', 'glass', 'white']);

function components(b) {
  const id = Array.from({ length: H }, () => Array(W).fill(-1));
  const boxes = [];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const m = b.m[y][x];
      if (!m || id[y][x] >= 0) continue;
      const k = boxes.length;
      const box = { x0: x, x1: x, y0: y, y1: y };
      const stack = [[x, y]];
      id[y][x] = k;
      while (stack.length) {
        const [cx, cy] = stack.pop();
        box.x0 = Math.min(box.x0, cx); box.x1 = Math.max(box.x1, cx); box.y0 = Math.min(box.y0, cy); box.y1 = Math.max(box.y1, cy);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = cx + dx; const ny = cy + dy;
          if (nx >= 0 && ny >= 0 && nx < W && ny < H && id[ny][nx] < 0 && b.m[ny][nx] === m) { id[ny][nx] = k; stack.push([nx, ny]); }
        }
      }
      boxes.push(box);
    }
  }
  return { id, boxes };
}

function finish(b, colors) {
  const { id, boxes } = components(b);
  const px = Array.from({ length: H }, () => Array(W).fill(null));
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const m = b.m[y][x];
      if (!m) continue;
      const base = colors[m] || '#ff00ff';
      if (FLAT.has(m)) { px[y][x] = base; continue; }
      const up = b.get(x, y - 1) !== m; const left = b.get(x - 1, y) !== m;
      const down = b.get(x, y + 1) !== m; const right = b.get(x + 1, y) !== m;
      let lvl = 0;
      if ((up || left) && !(down || right)) lvl = 1;
      else if ((down || right) && !(up || left)) lvl = -1;
      const bx = boxes[id[y][x]];
      const bw = bx.x1 - bx.x0; const bh = bx.y1 - bx.y0;
      if (lvl === 0 && bw >= 4) {
        const t = (x - bx.x0) / bw; const v = bh ? (y - bx.y0) / bh : 0;
        if (t > 0.7) lvl = -1; else if (t < 0.28 && v < 0.55) lvl = 1;
      }
      px[y][x] = lvl > 0 ? lighten(base, 0.28) : lvl < 0 ? darken(base, 0.26) : base;
    }
  }
  // contorno seletivo
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (px[y][x]) continue;
      for (const [dx, dy] of [[0, 1], [-1, 0], [1, 0], [0, -1]]) {
        const m = b.get(x + dx, y + dy);
        if (m && !(m === 'white' && false)) {
          const base = colors[m] || '#555555';
          px[y][x] = mixHex(darken(base, 0.62), INK, 0.5);
          break;
        }
      }
    }
  }
  return px;
}

function toCanvas(px) {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (px[y][x]) { ctx.fillStyle = px[y][x]; ctx.fillRect(x, y, 1, 1); }
  return c;
}

// ------------------------------------------------------------------ fichas dos personagens
const skinOf = (v) => (typeof v === 'number' ? SKINS[v] : v);

function colorsFor(s) {
  const skin = skinOf(s.skin);
  return {
    skin, hair: s.hairC || '#4a2f1a', hat: s.h1 || '#6a4a2a', hat2: s.h2 || '#d9b04a', c1: s.c1 || '#6a5acd', c2: s.c2 || '#e8dcc0', c3: s.c3 || '#5a4a3a',
    boot: s.boot || '#5a3a22', belt: '#5a3a22', metal: '#aab4c4', metalHi: '#e6edf5', gold: '#e0b64c', wood: '#8a5a32', white: '#fbf7ee',
    eye: s.eye || '#241830', blush: mixHex(skin, '#e0707a', 0.45), mouth: darken(skin, 0.4), cape: s.cape || '#3a2a5a', lining: s.lining || '#b8202f',
    gaunt: '#8a94a4', orb: s.orb || '#8ad0ff', orbHi: '#ffffff', glass: '#bfe6ff', glow: '#fff1a0',
  };
}

export function drawCharacter(spec) {
  const s = { skin: 1, style: 0, outfit: 'tunic', ...spec };
  if (s.outfit === 'armor' && !s.c3) s.c3 = '#8a94a4';
  const b = new Buf();
  if (s.cape && s.outfit !== 'cape') { /* a capa é desenhada junto do corpo */ }
  hairBack(b, s);
  legsAndBody(b, s);
  head(b, s);
  face(b, s);
  hairFront(b, s);
  hat(b, s);
  prop(b, s);
  return toCanvas(finish(b, colorsFor(s)));
}

const CAST = {
  // Robin Hood (lenda inglesa)
  robin: { skin: 1, hairC: '#7a4a2a', hat: 'feather', h1: '#3f8a3c', h2: '#d94f4f', c1: '#4c9a52', c2: '#d9c58a', c3: '#8a6a3a', boot: '#5a3a22', prop: 'bow' },
  joao: { skin: 2, hairC: '#a0522d', style: 1, face: 'beard', c1: '#8a6a3a', c2: '#d9c58a', c3: '#5a4a32', prop: 'staff', orb: '#8a5a32' },
  tuck: { skin: 1, hairC: '#8a5a3a', style: 3, outfit: 'robe', face: 'beard', c1: '#7a5a3a', c2: '#d9c58a' },
  marian: { skin: 0, hairC: '#7a3a1a', style: 1, outfit: 'dress', c1: '#c24a6a', c2: '#f4e2c8', boot: '#6a4a3a' },
  xerife: { skin: 1, hairC: '#2b1d1a', hat: 'cap', h1: '#2b1d1a', h2: '#e0b64c', outfit: 'coat', face: 'mustache', c1: '#8a1f2a', c2: '#e0b64c', c3: '#2b1d1a', prop: 'sword' },
  // Alice no País das Maravilhas (Lewis Carroll)
  alice: { skin: 0, hairC: '#e0b34a', style: 1, hat: 'ribbon', h1: '#e07aa0', outfit: 'dress', apron: true, c1: '#e07aa0', c2: '#fbf7ee', boot: '#3a2a3a' },
  chapeleiro: { skin: 0, hairC: '#d9622b', style: 2, hat: 'tophat', h1: '#6a3fa0', h2: '#f2c14e', outfit: 'coat', face: 'mustache', c1: '#3fa070', c2: '#f4e2c8', c3: '#6a3fa0' },
  rainha: { skin: 0, hairC: '#2b1d1a', style: 4, hat: 'crown', outfit: 'dress', c1: '#c8202f', c2: '#f4e2c8', h2: '#c8202f', boot: '#2b1d1a' },
  // O Mágico de Oz (L. Frank Baum)
  dorothy: { skin: 0, hairC: '#7a4a2a', style: 5, outfit: 'dress', apron: false, c1: '#4a78c8', c2: '#ffffff', h2: '#d94f4f', boot: '#c9ccd4', prop: 'basket' },
  espantalho: { skin: '#e6cf8a', hairC: '#d9b24a', style: 2, hat: 'straw', h1: '#3a5a9a', h2: '#d9b24a', c1: '#6a7ab0', c2: '#d9b24a', c3: '#4a5a8a' },
  lata: { skin: '#c9d3de', hairC: '#c9d3de', style: 3, hat: 'funnel', h1: '#c9d3de', outfit: 'armor', c1: '#b5c0cd', c2: '#e6edf5', c3: '#9aa6b6', boot: '#9aa6b6', prop: 'axe', eye: '#2a3a55' },
  bruxa: { skin: '#8fcf7a', hairC: '#241830', style: 1, hat: 'witch', h1: '#241830', h2: '#6a3fa0', outfit: 'robe', c1: '#2b2b45', c2: '#6a3fa0', prop: 'staff', orb: '#d6a0ff' },
  // Os Três Mosqueteiros (Alexandre Dumas)
  dartagnan: { skin: 1, hairC: '#4a2f1a', style: 1, hat: 'tricorn', h1: '#6a4a2a', h2: '#f4e2c8', outfit: 'coat', face: 'mustache', c1: '#3a5ea8', c2: '#e0b64c', c3: '#6a4a2a', prop: 'rapier' },
  athos: { skin: 1, hairC: '#3a2a1a', style: 1, hat: 'tricorn', h1: '#2b3a6a', h2: '#d94f4f', outfit: 'coat', face: 'mustache', c1: '#3a5ea8', c2: '#e8e0d0', c3: '#2b3a6a', prop: 'rapier' },
  porthos: { skin: 2, hairC: '#6a3a1a', style: 2, hat: 'tricorn', h1: '#8a2f2a', h2: '#e0b64c', outfit: 'coat', face: 'beard', c1: '#3a5ea8', c2: '#e0b64c', c3: '#6a2f2a', prop: 'rapier' },
  aramis: { skin: 0, hairC: '#5a3a22', style: 1, hat: 'tricorn', h1: '#2b1d3a', h2: '#ffffff', outfit: 'coat', face: 'mustache', c1: '#3a5ea8', c2: '#ffffff', c3: '#2b1d3a', prop: 'rapier' },
  richelieu: { skin: 0, hairC: '#dcdce4', style: 3, hat: 'cap', h1: '#b8202f', h2: '#b8202f', outfit: 'robe', face: 'beard', c1: '#b8202f', c2: '#ffffff', prop: 'cane' },
  // Dom Quixote (Miguel de Cervantes)
  quixote: { skin: 1, hairC: '#d8d8de', hat: 'basin', h1: '#b9c0cb', outfit: 'armor', face: 'beard', c1: '#6a5a4a', c2: '#b9c0cb', prop: 'lance' },
  sancho: { skin: 2, hairC: '#4a2f1a', style: 2, hat: 'cap', h1: '#8a6a3a', h2: '#d9c58a', c1: '#8a9a5a', c2: '#d9c58a', c3: '#6a5a3a', face: 'mustache', prop: 'basket' },
  frestao: { skin: 0, hairC: '#dcdce4', style: 1, hat: 'wizard', h1: '#3a2a5a', h2: '#6a3fa0', outfit: 'robe', face: 'longbeard', c1: '#3a2a5a', c2: '#6a3fa0', prop: 'staff', orb: '#ff9ad5' },
  // Sherlock Holmes (Arthur Conan Doyle)
  holmes: { skin: 0, hairC: '#2b1d1a', hat: 'deerstalker', h1: '#8a7a5a', h2: '#6a5a3a', outfit: 'coat', c1: '#7a6a52', c2: '#e8e0d0', c3: '#4a4a52', prop: 'magnifier' },
  watson: { skin: 1, hairC: '#6a4a2a', hat: 'bowler', h1: '#3a3a44', h2: '#6a6a74', outfit: 'coat', face: 'mustache', c1: '#4a5a6a', c2: '#e8e0d0', c3: '#33333c', prop: 'cane' },
  hudson: { skin: 0, hairC: '#cfd2d8', style: 4, outfit: 'dress', apron: true, c1: '#5a4a6a', c2: '#f4f0e8', boot: '#2b1d1a', prop: 'lantern' },
  moriarty: { skin: 0, hairC: '#cfd2d8', style: 3, hat: 'tophat', h1: '#241830', h2: '#6a1f2a', outfit: 'coat', face: 'mustache', c1: '#2b2b3a', c2: '#d9c58a', c3: '#1c1c28', prop: 'cane' },
  // Drácula (Bram Stoker)
  vanhelsing: { skin: 0, hairC: '#dcdce4', style: 2, outfit: 'coat', face: 'beard', c1: '#3a4a3a', c2: '#d9d0b8', c3: '#2b2b2b', prop: 'cross' },
  mina: { skin: 0, hairC: '#4a2a1a', style: 4, outfit: 'dress', c1: '#8a3a5a', c2: '#f4e8d8', boot: '#2b1d1a', prop: 'lantern' },
  harker: { skin: 1, hairC: '#4a3a2a', outfit: 'coat', c1: '#4a4a5a', c2: '#e8e0d0', c3: '#2b2b35', prop: 'cane' },
  dracula: { skin: '#e9e2ea', hairC: '#14101c', outfit: 'coat', face: 'fangs', eye: '#d94f4f', c1: '#1c1426', c2: '#b8202f', c3: '#1c1426', cape: '#1c1426', lining: '#b8202f', boot: '#14101c' },
  // Vinte Mil Léguas Submarinas (Júlio Verne)
  aronnax: { skin: 0, hairC: '#7a5a3a', outfit: 'coat', face: 'beard', c1: '#5a6a7a', c2: '#e8e0d0', c3: '#3a3a44', prop: 'magnifier' },
  nemo: { skin: 1, hairC: '#2b2b3a', hat: 'cap', h1: '#1f2f4a', h2: '#d9b04a', outfit: 'coat', face: 'beard', c1: '#1f4a6a', c2: '#d9b04a', c3: '#14283a', prop: 'cane' },
  ned: { skin: 2, hairC: '#2b1d1a', style: 2, outfit: 'tunic', face: 'beard', c1: '#a8412f', c2: '#e8e0d0', c3: '#4a3a2a', prop: 'spear' },
  conseil: { skin: 0, hairC: '#5a3a22', outfit: 'coat', c1: '#4a6a5a', c2: '#e8e0d0', c3: '#33433a' },
  // Odisseia (Homero)
  ulisses: { skin: 2, hairC: '#4a2f1a', style: 1, outfit: 'tunic', face: 'beard', c1: '#e8dcc0', c2: '#3a6aa8', c3: '#d29a6a', boot: '#8a5a3a', prop: 'spear' },
  atena: { skin: 1, hairC: '#2b1d1a', style: 1, hat: 'helmet', h1: '#d9b04a', h2: '#6a3fa0', outfit: 'dress', c1: '#e8dcc0', c2: '#d9b04a', boot: '#8a5a3a', prop: 'spear' },
  penelope: { skin: 1, hairC: '#4a2a1a', style: 4, outfit: 'dress', c1: '#c8a8d8', c2: '#e8dcc0', boot: '#8a5a3a' },
  circe: { skin: 1, hairC: '#8a1f6a', style: 1, outfit: 'dress', c1: '#6a2a8a', c2: '#d9b04a', boot: '#2b1d1a', prop: 'staff', orb: '#ff9ad5' },
  polifemo: { skin: '#c8a078', hairC: '#4a2a1a', style: 2, outfit: 'tunic', face: 'beard', cyclops: true, c1: '#8a6a4a', c2: '#5a4a3a', c3: '#6a5a40', prop: 'club' },
  // Rei Arthur e a Távola Redonda (lenda)
  arthur: { skin: 0, hairC: '#e0b34a', hat: 'crown', outfit: 'armor', c1: '#b8202f', c2: '#e0b64c', cape: '#b8202f', lining: '#e0b64c', prop: 'sword' },
  merlin: { skin: 0, hairC: '#dcdce4', style: 1, hat: 'wizard', h1: '#3a4aa8', h2: '#f2c14e', outfit: 'robe', face: 'longbeard', c1: '#3a4aa8', c2: '#f2c14e', prop: 'staff', orb: '#8ad0ff' },
  lancelot: { skin: 1, hairC: '#4a2f1a', style: 1, hat: 'helmet', h1: '#c9d3de', h2: '#3a5ea8', outfit: 'armor', c1: '#3a5ea8', c2: '#ffffff', prop: 'sword' },
  guinevere: { skin: 0, hairC: '#a8421f', style: 1, hat: 'crown', outfit: 'dress', c1: '#3a8a6a', c2: '#e0b64c', boot: '#5a3a22' },
  morgana: { skin: 0, hairC: '#14101c', style: 1, outfit: 'robe', c1: '#3a1f5a', c2: '#8a3fa0', prop: 'staff', orb: '#d6a0ff' },
};

// ------------------------------------------------------------------ criaturas
// Grades de meia-largura (espelhadas) ou de largura inteira; mesmo acabamento dos personagens.
const CREATURES = {
  coelho: {
    pal: { w: '#f6f2ee', p: '#f2a0b4', e: '#d63a5c', n: '#f2a0b4', v: '#3d6fb8', g: '#f2c14e' },
    half: ['........www.', '........www.', '........wpw.', '........wpw.', '........wpw.', '........www.', '.......wwwww', '......wwwwww', '......wwwwww', '......wewwww', '......wewwww', '......wwwwwn', '.......wwwww', '.......wwwww', '.....vvvvvvw', '.....vvvvvvw', '....wvvvvvvv', '....wwvvvvvv', '.....vvvvvvv', '.....wwwwwww', '......wwwwww', '......wwwwww', '.....wwwww..', '.....wwwww..'],
    extra: [[9, 17, 'g'], [10, 18, 'g']],
  },
  gato: {
    pal: { b: '#9b6fd0', d: '#6a40a8', l: '#e0cdf7', p: '#f4a3c8', y: '#ffe14d', e: '#241830', n: '#f4a3c8', m: '#4a1d4a', w: '#ffffff' },
    half: ['......bb....', '.....bbbb...', '.....bbpbb..', '....bbbbbbbb', '...bbbbbbbbb', '...bbbdbbbbb', '...bbyyybbbb', '...bbyeybbbb', '...bmbbbbbbn', '...bbmwwwwww', '...bbbmmmmmm', '....bbbbbbbb', '....bbblllll', '....bdblllll', '....bbblllll', '....bdblllll', '...bbbbbblll', '...bbbbbbbbb', '...wwwwww...'],
    extra: [[20, 12, 'b'], [21, 12, 'b'], [21, 13, 'b'], [22, 13, 'd'], [22, 14, 'b'], [22, 15, 'd'], [21, 16, 'b'], [21, 17, 'b']],
  },
  leao: {
    pal: { m: '#b8661e', b: '#e0a64a', l: '#f6e0a8', e: '#241830', n: '#c0504d', k: '#4a2a2a' },
    half: ['....mmmmmmmm', '..mmmmmmmmmm', '..mmmmmmmmmm', '.mmmmmbbbbbb', '.mmmmbbbbbbb', '.mmmbbebbbbb', '.mmmbbbbbbbb', '.mmmbbbbllll', '.mmmbbblllln', '.mmmbbbllllk', '..mmmbbbbbbb', '..mmmmbbbbbb', '..mmmmmbbbbb', '...mmmmbbbbl', '....mmbbbbbl', '....bbbbbbbl', '....bbbbbbbl', '....bbbbbbbb', '...llllll...'],
    extra: [[19, 14, 'b'], [20, 14, 'b'], [20, 15, 'b'], [21, 15, 'b'], [21, 16, 'm'], [22, 16, 'm'], [22, 17, 'm']],
  },
  morcego: {
    pal: { b: '#4a3a5a', m: '#2f2540', e: '#ff4a5a', w: '#ffffff', f: '#4a3a5a', k: '#6a5a7a' },
    half: ['.........bb.', '.........bbb', '........bbbb', '...mm...bebb', '..mmmm..bbwb', '.mmmmmmmbbbb', 'mmmmmmmmmbbb', 'mmkmmmmmmbbb', 'm..kmmmmmbbb', '...mmkmmmbbb', '.....m.m.bbb', '.........bbb', '.........f.f'],
    extra: [],
  },
  coruja: {
    pal: { b: '#8a5a3a', c: '#e0c49a', w: '#fff7e6', e: '#241830', y: '#f5b942', d: '#5f3b25' },
    half: ['.....bbbbbbb', '....bbbbbbbb', '...bwwwwwbbb', '...bwwewwbby', '...bwwewwbby', '...bwwwwwbyy', '....bbbbbbby', '...bbbcccccc', '..bbbcbcbcbc', '..bbbbcccccc', '..bbbcbcbcbc', '..bbbbcccccc', '...bbbbccccc', '...bbbbbcccc', '....bbbbbccc', '.......yyy..'],
    extra: [],
  },
  lula: {
    pal: { b: '#c0504d', t: '#d9706a', w: '#ffffff', e: '#241830', k: '#7a2f2d' },
    half: ['..........bb', '.........bbb', '........bbbb', '........bbbb', '.......bbbbb', '.......bbbbb', '.....bbwwbbb', '.....bbwebbb', '.....bbbbbbb', '....bbbbbbbb', '...tbbbbbbbb', '.tt..tt.tt.t', '.tt.tt..tt.t', '..tt.tt.tt.t', '..tt..tt.tt.', '.tt..tt..tt.', '.t...t...t..'],
    extra: [],
  },
  dragao: {
    pal: { g: '#d8423a', a: '#a8312c', l: '#f4d38a', h: '#f0e6cc', w: '#ffffff', e: '#241830', n: '#7a1f1f', y: '#f0e6cc' },
    half: ['.....h......', '.....hh.....', '....gggggggg', '...ggggggggg', '...gwegggggg', '...ggggggggg', '...gggggggng', '....gggggggg', '.....gggllll', '..a..gggllll', '.aaa.gggllll', 'aaaa.gggllll', '.aaa.gggllll', '..a..gggllll', '.....ggggggg', '....ggggg...', '....yyyyy...'],
    extra: [[20, 13, 'g'], [21, 13, 'g'], [22, 12, 'g'], [22, 11, 'a']],
  },
};

function drawHalf(def) {
  const b = new Buf();
  const rows = def.half;
  const y0 = H - rows.length - 1;
  rows.forEach((row, j) => {
    for (let i = 0; i < 12; i++) {
      const c = row[i];
      if (c && c !== '.') { b.set(i, y0 + j, c); b.set(23 - i, y0 + j, c); }
    }
  });
  for (const [x, y, c] of def.extra || []) b.set(x, y0 + y, c);
  return toCanvas(finish(b, def.pal));
}

// Quadrúpedes de perfil (olhando para a direita), montados com formas simples.
function drawQuad(kind) {
  const b = new Buf();
  let pal;
  if (kind === 'toto') {
    pal = { c: '#2e2a3a', d: '#4a4458', e: '#ffffff', n: '#14101c', t: '#c0504d' };
    b.ell(10, 24, 6.5, 3.6, 'c'); b.ell(16.5, 20.5, 3.6, 3.2, 'c'); b.rect(19, 21, 3, 2, 'c');
    b.pts([[15, 16], [15, 17], [16, 17]], 'c'); b.pts([[18, 16], [18, 17], [17, 17]], 'c'); b.pts([[22, 21], [22, 22]], 'n');
    b.pts([[18, 19]], 'e'); b.line(4, 22, 3, 18, 'c'); b.line(3, 18, 3, 16, 'c');
    rm(b, 6, 26, 2, 4, 'c'); rm(b, 8, 26, 2, 4, 'c'); b.rect(14, 26, 2, 4, 'c'); b.rect(17, 26, 2, 4, 'c'); b.pts([[19, 23]], 't');
  } else if (kind === 'sabujo') {
    pal = { c: '#3a3446', d: '#554e66', e: '#ffe14d', n: '#14101c', w: '#fbf7ee' };
    b.ell(9.5, 20, 7.6, 4.4, 'c'); b.ell(16, 14, 3.6, 4.4, 'c'); b.ell(18, 12.5, 3.4, 3.2, 'c'); b.rect(19, 13, 4, 3, 'c');
    b.pts([[16, 8], [16, 9], [17, 9], [19, 8], [19, 9], [18, 9]], 'c'); b.pts([[19, 11], [20, 11]], 'e'); b.pts([[22, 13]], 'n'); b.pts([[21, 15], [20, 15]], 'w');
    b.line(3, 18, 1, 14, 'c'); b.line(1, 14, 1, 12, 'c');
    rm(b, 4, 23, 2, 7, 'c'); rm(b, 6, 23, 2, 7, 'c'); b.rect(14, 23, 2, 7, 'c'); b.rect(17, 23, 2, 7, 'c');
  } else {
    pal = { c: '#c9c3b0', m: '#6a5a4a', e: '#241830', n: '#8a8478', h: '#5a4a3a' };
    b.ell(9, 17, 6.6, 3.3, 'c');
    b.line(13, 15, 16, 9, 'c'); b.line(14, 15, 17, 9, 'c'); b.line(15, 15, 17, 10, 'c');
    b.ell(18.5, 8.5, 3, 2.2, 'c'); b.rect(19, 8, 4, 3, 'c');
    b.pts([[17, 5], [17, 6], [18, 5], [19, 6]], 'c');
    b.line(12, 9, 14, 15, 'm'); b.line(13, 8, 15, 9, 'm');
    b.pts([[19, 8]], 'e'); b.pts([[22, 10]], 'n');
    b.line(3, 15, 1, 19, 'm'); b.line(1, 19, 1, 23, 'm');
    for (const x of [4, 6, 12, 14]) { b.rect(x, 20, 1, 9, 'c'); b.set(x, 29, 'h'); }
  }
  return toCanvas(finish(b, pal));
}

const QUADS = ['toto', 'sabujo', 'rocinante'];

// ------------------------------------------------------------------ interface pública
export const SPRITE_IDS = [...Object.keys(CAST), ...Object.keys(CREATURES), ...QUADS];
const cache = new Map();

function render(id) {
  if (CAST[id]) return drawCharacter(CAST[id]);
  if (CREATURES[id]) return drawHalf(CREATURES[id]);
  if (QUADS.includes(id)) return drawQuad(id);
  return null;
}

export function spriteCanvas(id) {
  let c = cache.get(id);
  if (!c) { c = render(id); if (c) cache.set(id, c); }
  return c;
}

/** Desenha o sprite no contexto 2D (x, y = canto superior esquerdo; escala inteira). */
export function drawSprite(ctx, id, x = 0, y = 0, scale = 1, { flip = false } = {}) {
  const c = spriteCanvas(id);
  if (!c) return;
  if (flip) { ctx.save(); ctx.translate(x + W * scale, y); ctx.scale(-1, 1); ctx.drawImage(c, 0, 0, W * scale, H * scale); ctx.restore(); } else ctx.drawImage(c, x, y, W * scale, H * scale);
}

const urlCache = new Map();
/** Sprite como imagem (data URL 24×32, ampliada pelo CSS com image-rendering: pixelated). */
export function spriteURL(id) {
  let url = urlCache.get(id);
  if (!url) { const c = spriteCanvas(id); url = c ? c.toDataURL('image/png') : ''; urlCache.set(id, url); }
  return url;
}

// ------------------------------------------------------------------ avatar personalizado
/** Ficha do avatar: o herói do tema com a pele, o cabelo e o penteado escolhidos pela pessoa. */
export function avatarSpec(heroId, avatar = {}) {
  const base = CAST[heroId] || CAST.robin;
  const skin = SKINS[avatar.skin] !== undefined ? avatar.skin : base.skin;
  const spec = { ...base, skin };
  if (HAIRS[avatar.hair] !== undefined && !(base.skin && typeof base.skin === 'string')) spec.hairC = HAIRS[avatar.hair];
  if (Number.isInteger(avatar.style) && avatar.style >= 0 && avatar.style <= 5) spec.style = avatar.style;
  return spec;
}

const avatarCache = new Map();
export function avatarCanvas(heroId, avatar) {
  const key = `${heroId}|${avatar && avatar.skin}|${avatar && avatar.hair}|${avatar && avatar.style}`;
  let c = avatarCache.get(key);
  if (!c) { c = drawCharacter(avatarSpec(heroId, avatar)); avatarCache.set(key, c); }
  return c;
}
export const avatarURL = (heroId, avatar) => avatarCanvas(heroId, avatar).toDataURL('image/png');

/** Só o busto (cabeça e ombros), para o avatar redondo. */
export function bustURL(heroId, avatar) {
  const src = avatarCanvas(heroId, avatar);
  const c = document.createElement('canvas');
  c.width = W; c.height = 22;
  c.getContext('2d').drawImage(src, 0, 0, W, 22, 0, 0, W, 22);
  return c.toDataURL('image/png');
}

/** Verificação usada nos testes/pré-visualização. */
export function validateSprites() {
  const problems = [];
  for (const [id, def] of Object.entries(CREATURES)) {
    def.half.forEach((row, i) => {
      if (row.length !== 12) problems.push(`${id} linha ${i}: ${row.length} colunas (esperado 12)`);
      for (const c of row) if (c !== '.' && !def.pal[c]) problems.push(`${id} linha ${i}: letra ${c} sem cor`);
    });
  }
  for (const id of SPRITE_IDS) if (!spriteCanvas(id)) problems.push(`${id}: não desenhou`);
  return problems;
}
