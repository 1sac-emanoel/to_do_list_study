// Cenários em pixel art, gerados por código (sem imagens): um por região da trilha.
// O desenho é determinístico (mesma região = mesma paisagem) e vive num canvas pequeno
// (120 px de largura) que o CSS amplia com image-rendering: pixelated.

import { SIG } from './props.js';

// ------------------------------------------------------------------ utilidades
const rngFrom = (seed) => {
  let a = seed | 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const colorCache = new Map();
/** '#rrggbb' -> inteiro ABGR (ordem de bytes do ImageData em máquinas little-endian). */
const C = (hex) => {
  let v = colorCache.get(hex);
  if (v === undefined) {
    const n = parseInt(hex.slice(1), 16);
    v = (0xff000000 | ((n & 0xff) << 16) | (n & 0xff00) | ((n >> 16) & 0xff)) >>> 0;
    colorCache.set(hex, v);
  }
  return v;
};
const chan = (c) => [c & 255, (c >> 8) & 255, (c >> 16) & 255];
const pack = (r, g, b) => (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;
const mix = (a, b, t) => {
  const [r1, g1, b1] = chan(a);
  const [r2, g2, b2] = chan(b);
  return pack(Math.round(r1 + (r2 - r1) * t), Math.round(g1 + (g2 - g1) * t), Math.round(b1 + (b2 - b1) * t));
};

const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
const bayer = (x, y) => BAYER[y & 3][x & 3] / 16;

const hash2 = (x, y, s) => {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + s) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
/** Ruído suave (0..1) para a névoa formar manchas em vez de faixas. */
function vnoise(x, y, cell, s) {
  const gx = x / cell; const gy = y / cell;
  const x0 = Math.floor(gx); const y0 = Math.floor(gy);
  const fx = gx - x0; const fy = gy - y0;
  const sx = fx * fx * (3 - 2 * fx); const sy = fy * fy * (3 - 2 * fy);
  const a = hash2(x0, y0, s); const b = hash2(x0 + 1, y0, s); const c = hash2(x0, y0 + 1, s); const d = hash2(x0 + 1, y0 + 1, s);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

class Img {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint32Array(w * h); }
  set(x, y, c) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c; }
  get(x, y) { return this.d[y * this.w + x]; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); }
  disc(cx, cy, r, c) {
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.4) this.set(cx + x, cy + y, c);
  }
  /** Desenha uma grade de letras; `pal` mapeia letra -> cor inteira. */
  grid(rows, x, y, pal, flip = false) {
    rows.forEach((row, ry) => {
      for (let rx = 0; rx < row.length; rx++) {
        const c = pal[row[rx]];
        if (c !== undefined) this.set(x + (flip ? row.length - 1 - rx : rx), y + ry, c);
      }
    });
  }
}

// ------------------------------------------------------------------ paletas por região
const P = {
  floresta: {
    g1: '#62b050', g2: '#56a246', gd: '#3f8a3c', a: '#3f9c47', b: '#27703a', t: '#7a4a28', r: '#bdb7aa', R: '#8c867a',
    road1: '#d1b88c', road2: '#c0a578', edge: '#8d7a55', mortar: '#a88f64', u: '#e3cf98', U: '#b49a63', k: '#2b1d3a', f: '#ff8a2a', y: '#ffd84a',
    flowers: ['#ffd84a', '#ff7aa8', '#ffffff', '#b79cfb'],
  },
  academia: {
    g1: '#6fb55e', g2: '#62a552', gd: '#4c9446', a: '#3d8a44', b: '#27663a', t: '#7a4a28', r: '#cfcadb', R: '#9b95b0',
    road1: '#c4bdd2', road2: '#aea7be', edge: '#6f6887', mortar: '#8f88a6', w: '#e1dbef', W: '#b3abc9', v: '#7d57d3', V: '#573aa0',
    k: '#2b1d3a', y: '#ffd84a', f: '#e0483a', flowers: ['#ffd84a', '#ffffff', '#f48fc4'],
  },
  rio: {
    g1: '#6dbb6b', g2: '#5fad5f', gd: '#468f4e', a: '#3f9c47', b: '#27703a', t: '#7a4a28', r: '#c9c4b8', R: '#938e82',
    road1: '#55b0e6', road2: '#74c8f2', edge: '#e6d89c', mortar: '#2f86c4', foam: '#e9faff', deep: '#2f86c4', k: '#2b1d3a',
    flowers: ['#f48fc4', '#ffffff', '#ffd84a'], y: '#ffd84a',
  },
  montanha: {
    g1: '#8f8f87', g2: '#7f7f78', gd: '#6c6c66', a: '#4f8a52', b: '#2f6038', t: '#6a4426', r: '#bcb9b3', R: '#6f6c67', s: '#f6f9fc',
    road1: '#ad8f62', road2: '#9a7d52', edge: '#5f4a2e', mortar: '#7d633e', k: '#2b1d3a', flowers: ['#ffffff', '#ffd84a'], y: '#ffd84a',
  },
  vale: {
    g1: '#4d3c3c', g2: '#413232', gd: '#322626', a: '#7a4a3a', b: '#4a2c26', t: '#3a2a26', r: '#7b5a54', R: '#4f3733',
    road1: '#74605f', road2: '#665352', edge: '#2d2222', mortar: '#4a3b3a', lava1: '#ff6a2a', lava2: '#ffc23a', f: '#ff6a2a', y: '#ffd84a',
    k: '#1d1414', flowers: ['#ff6a2a', '#ffc23a'],
  },
  nuvens: {
    g1: '#bfe3ff', g2: '#acd7fb', gd: '#98c8f5', a: '#ffffff', b: '#d5e8fa', t: '#c9a46a', r: '#ffffff', R: '#cfe3f7',
    road1: '#fff1c9', road2: '#ffe3a1', edge: '#e0b86a', mortar: '#f2cf84', k: '#5a4a8a', y: '#ffd84a', f: '#ff9ad5', flowers: ['#ff9ad5', '#ffffff', '#ffd84a'],
  },
  cristal: {
    g1: '#3b3060', g2: '#30274f', gd: '#251d3f', a: '#6b5f8f', b: '#463c6b', t: '#5a4a3a', r: '#8b80b0', R: '#5d5380',
    road1: '#74689b', road2: '#645a89', edge: '#241c3d', mortar: '#4d4373', c: '#8de9ff', C: '#3fb6dc', d: '#d2b4ff', D: '#8e63e0', p: '#ff9ad5', P: '#d4569c',
    k: '#150f26', f: '#ff9a3a', y: '#ffe08a', flowers: ['#8de9ff', '#d2b4ff', '#ff9ad5'],
  },
  gelo: {
    g1: '#eaf3fc', g2: '#d9e8f7', gd: '#c3d9f0', a: '#f4f9ff', b: '#9fc0e0', t: '#6a4a36', r: '#b6c9dc', R: '#8aa2bb', s: '#ffffff', ice: '#a9d6f7', ice2: '#7fbbe8',
    road1: '#c6d6e8', road2: '#b3c6dc', edge: '#7f97b3', mortar: '#9cb1c9', k: '#2b3a55', y: '#ffd84a', f: '#ff8a2a', g: '#3f7f6a', flowers: ['#ffffff', '#a9d6f7'],
  },
  estrelas: {
    g1: '#22336a', g2: '#1c2b5c', gd: '#15234b', a: '#2a4c8c', b: '#16294f', t: '#2a2145', r: '#5f6fae', R: '#3a4880',
    road1: '#6b7cc4', road2: '#5a6bb2', edge: '#2a3770', mortar: '#4a5a9f', glow: '#fff3a0', k: '#0b1330', y: '#ffe566', f: '#ffe566',
    flowers: ['#fff3a0', '#9fe8ff', '#ff9ad5'],
  },
  biblioteca: {
    g1: '#cfae80', g2: '#c19f72', gd: '#b08e62', a: '#6b3f26', b: '#4a2918', t: '#6b3f26', r: '#e8dcc0', R: '#bfae8c',
    road1: '#9a3040', road2: '#8a2838', edge: '#d9b04a', mortar: '#d9b04a', w: '#fdf6e3', k: '#2b1d3a', y: '#ffd84a', f: '#ff9a3a',
    flowers: ['#d9b04a', '#9a3040', '#3f7fb0', '#5e8c1f'],
  },
};

// ---- tema literário: o chão de cada região muda de matiz/saturação/luz, as estradas podem ser trocadas
const rgbToHsl = (hexv) => {
  const n = parseInt(hexv.slice(1), 16);
  const r = ((n >> 16) & 255) / 255; const g = ((n >> 8) & 255) / 255; const b = (n & 255) / 255;
  const mx = Math.max(r, g, b); const mn = Math.min(r, g, b); const l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn; const sat = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  let h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, sat, l];
};
const hslToHex = (h, sat, l) => {
  const f = (n) => { const k = (n + h / 30) % 12; const a = sat * Math.min(l, 1 - l); return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return `#${[f(0), f(8), f(4)].map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('')}`;
};
function tintHex(hexv, t) {
  const [h, sat, l] = rgbToHsl(hexv);
  const nh = h >= 60 && h <= 180 ? (h + t.h + 360) % 360 : h; // só os verdes mudam de matiz
  return hslToHex(nh, Math.min(1, sat * t.s), Math.min(0.96, l * t.l));
}
const TINT_KEYS = ['g1', 'g2', 'gd', 'a', 'b'];
function worldPalette(zone, world) {
  const base = P[zone];
  if (!world) return base;
  const out = { ...base };
  const t = world.tint || { h: 0, s: 1, l: 1 };
  if (t.h || t.s !== 1 || t.l !== 1) for (const k of TINT_KEYS) if (typeof out[k] === 'string') out[k] = tintHex(out[k], t);
  if (world.road && ['dirt', 'cobble'].includes(ROAD[zone].style)) Object.assign(out, world.road);
  return out;
}

const toInts = (pal) => {
  const o = {};
  for (const [k, v] of Object.entries(pal)) o[k] = typeof v === 'string' ? C(v) : v;
  return o;
};

// ------------------------------------------------------------------ pequenos objetos (grades)
const PROPS = {
  pine: ['...a...', '..aaa..', '..aab..', '.aaaab.', '.aaabb.', 'aaaaabb', 'aaabbbb', '...t...', '...t...'],
  tree: ['...aaa...', '.aaaaaaa.', 'aaaabaaaa', 'aaaaaabba', 'aabaaaabb', '.abbbbbb.', '...ttt...', '...ttt...', '...ttt...'],
  oak: ['..aaaaaaa..', '.aaaaaaaaab.', 'aaaabaaaaabb', 'aaaaaaaabbab', 'aabaaaaabbbb', 'aaaaabbbbbb.', '.abbbbbbbb..', '...tt.tt....', '....tttt....', '....tttt....', '...tttttt...'],
  bush: ['.aaa.', 'aabaa', 'bbbbb'],
  rock: ['..rr..', '.rrrR.', 'rrrRRR', '.RRRR.'],
  bigrock: ['...rrr...', '..rrrrR..', '.rrrrrRR.', 'rrrrrRRRR', 'rrrRRRRRR', '.RRRRRRR.'],
  tent: ['....u....', '...uuU...', '..uuuUU..', '.uuukkUU.', 'uuuukkUUU', 'uuuukkUUU'],
  fire: ['.f.', 'fyf', 'kkk'],
  mush: ['.mmm.', 'mmwmm', '..e..', '..e..'],
  tower: ['....f....', '....ff...', '....t....', '...vvv...', '..vvvvV..', '.vvvvvVV.', 'vvvvvvVVV', '.wwwwwWW.', '.wwkkwWW.', '.wwkkwWW.', '.wwwwwWW.', '.wwwwwWW.', '.wwyywWW.', '.wwyywWW.', '.wwwwwWW.', '.WWWWWWW.'],
  hedge: ['aaaaaaaa', 'abaabaab', 'bbbbbbbb'],
  lamp: ['.y.', '.t.', '.t.', '.t.'],
  reed: ['.a.a.', '.a.a.', 'aaaaa', '.t.t.'],
  lily: ['.aa.', 'aaaa', '.aa.'],
  crystal: ['..c..', '.ccC.', '.ccC.', 'cccCC', 'cccCC', '.ccCC', '.ccCC'],
  crystal2: ['..d..', '.ddD.', 'dddDD', 'dddDD', '.ddDD'],
  crystal3: ['.p.', 'ppP', 'ppP', 'pPP'],
  torch: ['.f.', '.y.', '.t.', '.t.', '.t.'],
  igloo: ['..sss..', '.ssrss.', 'ssrssrs', 'sskksss', 'ssksssr'],
  snowpine: ['...s...', '..sss..', '..sab..', '.ssaab.', '.saabb.', 'sssabbs', 'saabbbb', '...t...', '...t...'],
  deadtree: ['t..t.t', '.t.tt.', '..tt..', '..tt..', '..tt..', '.tttt.'],
  bones: ['r.r.r', '.rrr.', 'r...r'],
  shelf: ['tttttttttt', 'tmnomnomnt', 'tmnomnomnt', 'tttttttttt', 'tnomnomnot', 'tnomnomnot', 'tttttttttt', '.t......t.'],
  book: ['.rr.', 'rrw.', 'RRR.'],
  candle: ['.f.', '.w.', '.w.', '.w.'],
  star: ['.y.', 'yyy', '.y.'],
};

function draw(img, name, x, y, pal, extra = {}) {
  const rows = PROPS[name];
  img.grid(rows, x - (rows[0].length >> 1), y - rows.length + 1, { ...pal, ...extra }, extra.flip);
}

// ------------------------------------------------------------------ estrada
function stamp(mask, w, h, path, r) {
  for (const p of path) {
    const cx = Math.round(p.x);
    const cy = Math.round(p.y);
    for (let y = -r; y <= r; y++) {
      const yy = cy + y;
      if (yy < 0 || yy >= h) continue;
      for (let x = -r; x <= r; x++) {
        const xx = cx + x;
        if (xx >= 0 && xx < w && x * x + y * y <= r * r + r * 0.3) mask[yy * w + xx] = 1;
      }
    }
  }
}

const ROAD = {
  floresta: { r: 5, style: 'dirt' },
  academia: { r: 5, style: 'cobble' },
  rio: { r: 8, style: 'water' },
  montanha: { r: 5, style: 'cobble' },
  vale: { r: 5, style: 'cobble' },
  nuvens: { r: 5, style: 'cloud' },
  cristal: { r: 5, style: 'cobble' },
  gelo: { r: 5, style: 'dirt' },
  estrelas: { r: 5, style: 'glow' },
  biblioteca: { r: 5, style: 'carpet' },
};

function paintRoad(img, zone, pal, path, rnd) {
  const { w, h } = img;
  const cfg = ROAD[zone];
  const road = new Uint8Array(w * h);
  stamp(road, w, h, path, cfg.r);
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : road[y * w + x]);
  const edgeCol = pal.edge;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!road[y * w + x]) continue;
      const isEdge = !at(x - 1, y) || !at(x + 1, y) || !at(x, y - 1) || !at(x, y + 1);
      if (cfg.style === 'water') {
        // rio: margem de areia fina + água com ondinhas que escorrem
        if (isEdge) { img.set(x, y, edgeCol); continue; }
        const deepZone = !at(x - 2, y) || !at(x + 2, y);
        let c = ((x + y) & 1) ? pal.road1 : pal.road2;
        if (deepZone) c = mix(c, pal.deep, 0.35);
        const wave = (x * 7 + y * 3 + ((y >> 2) % 3) * 5) % 13;
        if (wave === 0 && !deepZone) c = pal.foam;
        img.set(x, y, c);
      } else if (isEdge) {
        img.set(x, y, edgeCol);
      } else if (cfg.style === 'cobble') {
        const row = Math.floor(y / 3);
        const off = (row & 1) * 2;
        const mortar = y % 3 === 2 || (x + off) % 4 === 3;
        let c = mortar ? pal.mortar : (((x + y) & 1) ? pal.road1 : pal.road2);
        if (!mortar && rnd() < 0.07) c = mix(c, pal.edge, 0.3);
        img.set(x, y, c);
      } else if (cfg.style === 'carpet') {
        const side = !at(x - 2, y) || !at(x + 2, y);
        img.set(x, y, side ? pal.edge : (((x >> 1) + (y >> 1)) & 1 ? pal.road1 : pal.road2));
      } else if (cfg.style === 'cloud') {
        img.set(x, y, ((x + y) & 1) ? pal.road1 : (rnd() < 0.2 ? pal.edge : pal.road2));
      } else if (cfg.style === 'glow') {
        const side = !at(x - 2, y) || !at(x + 2, y);
        let c = ((x + y) & 1) ? pal.road1 : pal.road2;
        if (side) c = mix(c, pal.glow, 0.45);
        if (rnd() < 0.04) c = pal.glow;
        img.set(x, y, c);
      } else {
        let c = ((x + y) & 1) ? pal.road1 : pal.road2;
        if (rnd() < 0.09) c = pal.mortar;
        if (rnd() < 0.015) c = pal.r;
        img.set(x, y, c);
      }
    }
  }
}

// ------------------------------------------------------------------ chão
function paintGround(img, pal, rnd, aboveG, belowG, extra) {
  const { w, h } = img;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let base = pal.g1;
      // transição pontilhada com a região vizinha (cima e baixo)
      const FAD = 16;
      if (aboveG && y < FAD && bayer(x, y) < (1 - y / FAD) * 0.9) base = aboveG;
      else if (belowG && y >= h - FAD && bayer(x, y) < ((y - (h - FAD)) / FAD) * 0.9) base = belowG;
      else {
        const r = rnd();
        if (r < 0.14) base = pal.g2;
        else if (r < 0.17) base = pal.gd;
      }
      img.set(x, y, base);
    }
  }
  if (extra) extra();
}

function blob(img, cx, cy, rx, ry, c1, c2) {
  for (let y = -ry; y <= ry; y++) {
    for (let x = -rx; x <= rx; x++) {
      if ((x * x) / (rx * rx) + (y * y) / (ry * ry) <= 1) img.set(cx + x, cy + y, y > ry * 0.3 ? c2 : c1);
    }
  }
}

function mountain(img, cx, by, w, hgt, pal) {
  for (let i = 0; i < hgt; i++) {
    const half = Math.round((w / 2) * ((i + 1) / hgt));
    for (let x = -half; x <= half; x++) {
      const snow = i < hgt * 0.28;
      const left = x < Math.round(half * 0.1);
      let c = left ? pal.r : pal.R;
      if (snow) c = left ? pal.s : mix(pal.s, pal.R, 0.35);
      if (((x + i) & 3) === 0 && !snow) c = mix(c, pal.k, 0.18);
      img.set(cx + x, by - hgt + 1 + i, c);
    }
  }
}

// ------------------------------------------------------------------ cenário de cada região
const SCENES = {
  floresta(img, pal, o) {
    o.props([['oak', 3, 0], ['pine', 14, 0], ['tree', 9, 0], ['bush', 12, 0], ['rock', 8, 0]]);
    o.flowers(34);
    o.once('tent', 1, 'left');
    o.once('fire', 1, 'left', 6);
    o.props([['mush', 3, 0]]);
  },
  academia(img, pal, o) {
    o.once('tower', 1, 'left');
    o.once('tower', 1, 'right');
    o.props([['hedge', 8, 0], ['tree', 6, 0], ['lamp', 6, 0], ['bush', 6, 0], ['rock', 3, 0]]);
    o.flowers(22);
  },
  rio(img, pal, o) {
    o.props([['tree', 7, 0], ['reed', 14, 0], ['bush', 8, 0], ['rock', 5, 0], ['mush', 5, 0]]);
    o.flowers(36);
    o.waterProps('lily', 14);
  },
  montanha(img, pal, o) {
    o.mountains(5);
    o.props([['bigrock', 8, 0], ['rock', 16, 0], ['pine', 7, 0], ['deadtree', 4, 0], ['bones', 2, 0]]);
  },
  vale(img, pal, o) {
    o.lava(2);
    o.props([['bigrock', 8, 0], ['rock', 12, 0], ['deadtree', 8, 0], ['bones', 4, 0], ['torch', 5, 0]]);
  },
  nuvens(img, pal, o) {
    o.clouds(16);
    o.props([['star', 10, 0], ['lily', 0, 0]]);
    o.sparkles(40);
  },
  cristal(img, pal, o) {
    o.props([['crystal', 12, 0], ['crystal2', 10, 0], ['crystal3', 8, 0], ['rock', 12, 0], ['torch', 6, 0], ['mush', 5, 0]]);
  },
  gelo(img, pal, o) {
    o.icePatches(10);
    o.props([['snowpine', 14, 0], ['rock', 7, 0], ['bigrock', 4, 0], ['deadtree', 3, 0]]);
    o.once('igloo', 1, 'left');
    o.footprints();
  },
  estrelas(img, pal, o) {
    o.props([['tree', 12, 0], ['pine', 10, 0], ['mush', 12, 0], ['rock', 5, 0], ['bush', 6, 0]]);
    o.sparkles(60);
    o.fireflies(26);
  },
  biblioteca(img, pal, o) {
    o.tiles();
    o.props([['shelf', 10, 0], ['book', 14, 0], ['candle', 12, 0], ['rock', 0, 0]]);
    o.sparkles(24);
  },
};

// ------------------------------------------------------------------ montagem
const DENSITY = 1.7; // mais árvores, pedras e arbustos: o fundo fica bem preenchido
const HASH = (s) => [...s].reduce((a, ch) => (Math.imul(a, 31) + ch.charCodeAt(0)) | 0, 7);

/**
 * paintScene({ zone, w, h, path, seed, dark, fog, above, below })
 *  - path: pontos {x, y} em pixels lógicos (já amostrados) por onde passa a estrada
 *  - fog: 0..1, névoa pontilhada para regiões ainda não alcançadas
 *  - above/below: ids das regiões vizinhas (para suavizar a fronteira)
 */
export function paintScene({ zone, w = 120, h = 170, path = [], seed = 1, dark = false, fog = 0, above = null, below = null, world = null }) {
  const pal = toInts(worldPalette(zone, world));
  const rnd = rngFrom(HASH(zone) + seed * 977);
  const img = new Img(w, h);

  paintGround(img, pal, rnd, above ? C(worldPalette(above, world).g1) : null, below ? C(worldPalette(below, world).g1) : null);

  // máscara da estrada (+ margem) para não plantar nada em cima dela
  const near = new Uint8Array(w * h);
  const cfg = ROAD[zone];
  stamp(near, w, h, path, cfg.r + 4);
  const taken = new Uint8Array(w * h);

  // terreno que vem antes da estrada
  const helpers = {
    free(x, y, bw, bh) {
      for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) {
        const xx = x + i; const yy = y - j;
        if (xx < 1 || yy < 2 || xx >= w - 1 || yy >= h - 1) return false;
        const k = yy * w + xx;
        if (near[k] || taken[k]) return false;
      }
      return true;
    },
    claim(x, y, bw, bh) { for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) taken[(y - j) * w + x + i] = 1; },
    queue: [],
    props(list) {
      for (const [name, base] of list) {
        const count = Math.round(base * DENSITY);
        if (!count || !PROPS[name]) continue;
        const rows = PROPS[name];
        const bw = rows[0].length;
        const bh = rows.length;
        for (let n = 0, placed = 0; n < count * 14 && placed < count; n++) {
          const x = 2 + Math.floor(rnd() * (w - bw - 4));
          const y = bh + 1 + Math.floor(rnd() * (h - bh - 3));
          if (!this.free(x, y, bw, bh)) continue;
          this.claim(x, y, bw, bh);
          this.queue.push({ name, x: x + (bw >> 1), y, flip: rnd() < 0.5 });
          placed++;
        }
      }
    },
    once(name, count, side, dy = 0) {
      const rows = PROPS[name];
      const bw = rows[0].length;
      const bh = rows.length;
      for (let n = 0; n < 200; n++) {
        const x = side === 'left' ? 4 + Math.floor(rnd() * 24) : w - bw - 4 - Math.floor(rnd() * 24);
        const y = bh + 4 + Math.floor(rnd() * (h - bh - 8)) + dy;
        if (y >= h - 2 || !this.free(x, y, bw, bh)) continue;
        this.claim(x, y, bw, bh);
        this.queue.push({ name, x: x + (bw >> 1), y, flip: false });
        return;
      }
    },
    tufts(n) {
      // tufos de capim/pedrinhas para o chão não ficar liso
      for (let i = 0; i < n; i++) {
        const x = 1 + Math.floor(rnd() * (w - 3));
        const y = 2 + Math.floor(rnd() * (h - 4));
        const k = y * w + x;
        if (near[k] || taken[k]) continue;
        img.set(x, y, pal.gd); img.set(x + 1, y, pal.g2);
        if (rnd() < 0.5) { img.set(x, y - 1, pal.gd); img.set(x + 1, y - 2 + (rnd() < 0.5 ? 1 : 0), pal.g2); }
      }
    },
    pebbles(n) {
      for (let i = 0; i < n; i++) {
        const x = 1 + Math.floor(rnd() * (w - 3));
        const y = 2 + Math.floor(rnd() * (h - 4));
        if (near[y * w + x] || taken[y * w + x]) continue;
        img.set(x, y, pal.r); img.set(x + 1, y, pal.R !== undefined ? pal.R : pal.r);
      }
    },
    sig(list) {
      // objetos assinatura do tema literário
      for (const [name, base] of list) {
        const count = Math.max(1, Math.round(base * 1.25));
        const def = SIG[name];
        const rows = PROPS[name];
        const bw = def ? def.w : rows ? rows[0].length : 0;
        const bh = def ? def.h : rows ? rows.length : 0;
        if (!bw) continue;
        for (let n = 0, placed = 0; n < count * 30 && placed < count; n++) {
          const x = 2 + Math.floor(rnd() * (w - bw - 4));
          const y = bh + 2 + Math.floor(rnd() * (h - bh - 4));
          if (!this.free(x, y, bw, bh)) continue;
          this.claim(x, y, bw, bh);
          if (def) this.queue.push({ sig: name, x: x + (bw >> 1), y, w: bw });
          else this.queue.push({ name, x: x + (bw >> 1), y, flip: rnd() < 0.5 });
          placed++;
        }
      }
    },
    flowers(n) {
      for (let i = 0; i < n; i++) {
        const x = 1 + Math.floor(rnd() * (w - 2));
        const y = 2 + Math.floor(rnd() * (h - 4));
        if (near[y * w + x] || taken[y * w + x]) continue;
        const fl = P[zone].flowers;
        img.set(x, y, C(fl[Math.floor(rnd() * fl.length)]));
        img.set(x, y + 1, pal.gd);
      }
    },
    sparkles(n) {
      for (let i = 0; i < n; i++) {
        const x = 1 + Math.floor(rnd() * (w - 2));
        const y = 1 + Math.floor(rnd() * (h - 2));
        if (near[y * w + x]) continue;
        const c = pal.y !== undefined ? pal.y : pal.r;
        img.set(x, y, c);
        if (rnd() < 0.35) { img.set(x - 1, y, mix(c, pal.g1, 0.5)); img.set(x + 1, y, mix(c, pal.g1, 0.5)); img.set(x, y - 1, mix(c, pal.g1, 0.5)); img.set(x, y + 1, mix(c, pal.g1, 0.5)); }
      }
    },
    fireflies(n) {
      for (let i = 0; i < n; i++) {
        const x = 2 + Math.floor(rnd() * (w - 4));
        const y = 2 + Math.floor(rnd() * (h - 4));
        img.set(x, y, pal.glow);
        img.set(x + 1, y, mix(pal.glow, pal.g1, 0.6));
        img.set(x - 1, y, mix(pal.glow, pal.g1, 0.6));
        img.set(x, y + 1, mix(pal.glow, pal.g1, 0.6));
        img.set(x, y - 1, mix(pal.glow, pal.g1, 0.6));
      }
    },
    waterProps(name, n) {
      // vitórias-régias e junco sobre a água do rio (perto da margem)
      const rows = PROPS[name];
      for (let i = 0, placed = 0; i < n * 20 && placed < n; i++) {
        const p = path[Math.floor(rnd() * path.length)];
        if (!p) break;
        const x = Math.round(p.x + (rnd() * 12 - 6));
        const y = Math.round(p.y + (rnd() * 6 - 3));
        if (x < 3 || y < 3 || x >= w - 5 || y >= h - 3) continue;
        const onWater = Math.abs(x - p.x) <= 5;
        if (!onWater) continue;
        this.queue.push({ name, x, y, flip: false, water: true });
        placed++;
      }
    },
    mountains(n) {
      for (let i = 0; i < n; i++) {
        const mw = 22 + Math.floor(rnd() * 18);
        const mh = 16 + Math.floor(rnd() * 12);
        for (let t = 0; t < 40; t++) {
          const cx = Math.floor(rnd() * w);
          const by = mh + Math.floor(rnd() * (h - mh));
          if (this.free(cx - (mw >> 1), by, mw, 6)) {
            this.claim(cx - (mw >> 1), by, mw, 6);
            this.queue.push({ mountain: true, cx, by, mw, mh });
            break;
          }
        }
      }
    },
    lava(n) {
      for (let k = 0; k < n; k++) {
        const left = k % 2 === 0;
        const ph = rnd() * 6;
        for (let y = 0; y < h; y++) {
          const cx = Math.round((left ? 10 : w - 10) + Math.sin(y * 0.09 + ph) * 6);
          for (let x = -2; x <= 2; x++) {
            const xx = cx + x;
            if (xx < 0 || xx >= w || near[y * w + xx]) continue;
            img.set(xx, y, Math.abs(x) === 2 ? pal.edge : (((x + y) & 1) ? pal.lava1 : pal.lava2));
            taken[y * w + xx] = 1;
          }
        }
      }
    },
    clouds(n) {
      for (let i = 0; i < n; i++) {
        const cx = Math.floor(rnd() * w);
        const cy = 4 + Math.floor(rnd() * (h - 8));
        const rx = 5 + Math.floor(rnd() * 6);
        if (!this.free(cx - rx, cy + 3, rx * 2, 6)) continue;
        this.claim(cx - rx, cy + 3, rx * 2, 6);
        blob(img, cx, cy, rx, 3, pal.a, pal.b);
        blob(img, cx - (rx >> 1), cy - 2, Math.max(2, rx >> 1), 2, pal.a, pal.a);
        blob(img, cx + (rx >> 1), cy - 1, Math.max(2, rx >> 1), 2, pal.a, pal.a);
      }
    },
    icePatches(n) {
      for (let i = 0; i < n; i++) {
        const cx = Math.floor(rnd() * w);
        const cy = Math.floor(rnd() * h);
        const rx = 4 + Math.floor(rnd() * 6);
        for (let y = -3; y <= 3; y++) for (let x = -rx; x <= rx; x++) {
          const xx = cx + x; const yy = cy + y;
          if (xx < 0 || yy < 0 || xx >= w || yy >= h || near[yy * w + xx]) continue;
          if ((x * x) / (rx * rx) + (y * y) / 9 <= 1) img.set(xx, yy, ((x + y) & 1) && rnd() < 0.5 ? pal.ice2 : pal.ice);
        }
      }
    },
    footprints() {
      for (let i = 0; i < path.length; i += 7) {
        const p = path[i];
        img.set(Math.round(p.x) - 2 + ((i / 7) & 1) * 4, Math.round(p.y), pal.edge);
      }
    },
    tiles() {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if ((x % 12 === 0 || y % 12 === 0) && !(x % 12 === 0 && y % 12 === 0)) img.set(x, y, mix(img.get(x, y), pal.gd, 0.6));
      }
    },
  };

  SCENES[zone](img, pal, helpers);
  helpers.tufts(Math.round(w * h * 0.0075));
  helpers.pebbles(Math.round(w * h * 0.0016));
  if (world && world.props) helpers.sig(world.props);

  // estrada por cima do chão e do relevo
  paintRoad(img, zone, pal, path, rnd);

  // objetos, de cima para baixo (os de baixo cobrem os de cima)
  helpers.queue.sort((a, b) => (a.by || a.y) - (b.by || b.y));
  for (const it of helpers.queue) {
    if (it.mountain) { mountain(img, it.cx, it.by, it.mw, it.mh, pal); continue; }
    if (it.sig) {
      for (let i = -(it.w >> 1); i <= (it.w >> 1); i++) img.set(it.x + i, it.y + 1, mix(img.get(it.x + i, it.y + 1), pal.k, 0.3));
      SIG[it.sig].draw(img, it.x, it.y, C);
      continue;
    }
    const extra = { flip: it.flip };
    if (it.name === 'shelf') {
      const spines = ['#9a3040', '#3f7fb0', '#5e8c1f', '#d9b04a', '#7a3fb0', '#d9d0b8'];
      for (const key of ['m', 'n', 'o']) extra[key] = C(spines[Math.floor(rnd() * spines.length)]);
    }
    if (it.name === 'book') { extra.r = C(['#9a3040', '#3f7fb0', '#7a3fb0'][Math.floor(rnd() * 3)]); extra.R = pal.b; }
    if (it.name === 'candle') extra.w = C('#fdf6e3');
    if (it.name === 'mush') Object.assign(extra, { m: C('#d94f4f'), w: C('#ffffff'), e: C('#f2e4c6') });
    if (it.name === 'lily') Object.assign(extra, { a: pal.a === C('#ffffff') ? pal.a : C('#3f9c47') });
    if (it.name === 'crystal' || it.name === 'crystal2' || it.name === 'crystal3') extra.flip = false;
    // sombra curtinha no chão
    if (!it.water && PROPS[it.name]) {
      const rows = PROPS[it.name];
      const sx = it.x - (rows[0].length >> 1);
      for (let i = 0; i < rows[0].length; i++) img.set(sx + i + 1, it.y + 1, mix(img.get(sx + i + 1, it.y + 1), pal.k, 0.35));
    }
    draw(img, it.name, it.x, it.y, pal, extra);
  }

  // pós-processamento: noite (modo escuro) e névoa pontilhada
  const px = img.d;
  if (dark) {
    for (let i = 0; i < px.length; i++) {
      const [r, g, b] = chan(px[i]);
      px[i] = pack(Math.round(r * 0.5 + 6), Math.round(g * 0.56 + 10), Math.round(b * 0.74 + 26));
    }
  }
  if (fog > 0) {
    const haze = dark ? C('#3b3f66') : C('#e9e4f5');
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const k = y * w + x;
        const wave = 0.35 + 0.95 * (0.65 * vnoise(x, y, 16, 3) + 0.35 * vnoise(x, y, 6, 9));
        const [r, g, b] = chan(px[k]);
        const gray = (r + g + b) / 3;
        let c = pack(Math.round(r + (gray - r) * fog * 0.55), Math.round(g + (gray - g) * fog * 0.55), Math.round(b + (gray - b) * fog * 0.55));
        if (bayer(x, y) < fog * wave) c = mix(c, haze, 0.82);
        else if (bayer(x + 2, y + 1) < fog * wave * 0.5) c = mix(c, haze, 0.4);
        px[k] = c;
      }
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const id = new ImageData(new Uint8ClampedArray(px.buffer.slice(0)), w, h);
  ctx.putImageData(id, 0, 0);
  return canvas;
}

export const ZONE_IDS = Object.keys(P);

// ------------------------------------------------------------------ faixas (cabeçalho do app)
const bannerCache = new Map();

/** Imagem panorâmica (data URL) de uma região, usada como cenário do cabeçalho. */
export function bannerURL(zone, dark = false, world = null) {
  const key = `${zone}|${dark ? 1 : 0}|${world ? world.id : ''}`;
  if (bannerCache.has(key)) return bannerCache.get(key);
  const w = 120; const h = 48;
  const path = [];
  for (let x = -6; x <= w + 6; x += 2) path.push({ x, y: h * 0.62 + Math.sin(x * 0.07 + 1) * 5 });
  // estrada horizontal: troca x/y só na estrada usando os mesmos pontos
  const canvas = paintScene({ zone, w, h, path, seed: 7, dark, world });
  const url = canvas.toDataURL('image/png');
  bannerCache.set(key, url);
  return url;
}
