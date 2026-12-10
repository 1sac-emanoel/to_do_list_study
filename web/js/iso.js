// Vetor isométrico (2:1) dos ambientes: perspectiva limpa e nítida em qualquer tela.
// Cada item é um pequeno desenho feito de caixas, cilindros e esferas, na mesma luz (vinda de cima, à esquerda):
// topo mais claro, face da esquerda média, face da direita escura.
import { s } from './dom.js';
import { mix } from './palette.js';
import { ambienteById } from './rewards.js';

const TW = 40;
const TH = 20;
const WH = 112; // altura das paredes
const SIZE = 6; // o chão tem 6×6 tiles
let uidCount = 0;

const P = (x, y, z = 0) => [((x - y) * TW) / 2, ((x + y) * TH) / 2 - z];
const pts = (a) => a.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
const shade = (hex) => ({ top: mix(hex, '#ffffff', 0.24), left: hex, right: mix(hex, '#000000', 0.26), edge: mix(hex, '#000000', 0.5) });

function poly(g, points, fill, edge, extra = {}) {
  g.append(s('polygon', { points: pts(points), fill, stroke: edge || 'none', 'stroke-width': 0.7, 'stroke-linejoin': 'round', ...extra }));
}

/** Caixa: (x,y) = canto de trás do chão, w ao longo de x, d ao longo de y, h = altura em px. */
function box(g, x, y, z, w, d, h, hex, extra = {}) {
  const c = shade(hex);
  poly(g, [P(x, y + d, z + h), P(x + w, y + d, z + h), P(x + w, y + d, z), P(x, y + d, z)], c.left, c.edge, extra);
  poly(g, [P(x + w, y, z + h), P(x + w, y + d, z + h), P(x + w, y + d, z), P(x + w, y, z)], c.right, c.edge, extra);
  poly(g, [P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)], c.top, c.edge, extra);
}

/** Cilindro de pé: centro (x,y), raio em tiles, altura em px. */
function cyl(g, x, y, z, r, h, hex, extra = {}) {
  const c = shade(hex);
  const [cx, cy] = P(x, y, z);
  const rx = r * 28.28;
  const ry = r * 14.14;
  g.append(s('path', { d: `M${cx - rx} ${cy - h}V${cy}A${rx} ${ry} 0 0 0 ${cx + rx} ${cy}V${cy - h}Z`, fill: c.left, stroke: c.edge, 'stroke-width': 0.7, ...extra }));
  g.append(s('path', { d: `M${cx} ${cy + ry}A${rx} ${ry} 0 0 0 ${cx + rx} ${cy}V${cy - h}H${cx}Z`, fill: c.right, ...extra }));
  g.append(s('ellipse', { cx, cy: cy - h, rx, ry, fill: c.top, stroke: c.edge, 'stroke-width': 0.7, ...extra }));
}

function ball(g, x, y, z, r, hex, extra = {}) {
  const [cx, cy] = P(x, y, z);
  const c = shade(hex);
  g.append(s('circle', { cx, cy, r, fill: c.left, stroke: c.edge, 'stroke-width': 0.7, ...extra }));
  g.append(s('circle', { cx: cx - r * 0.3, cy: cy - r * 0.32, r: r * 0.45, fill: c.top, ...extra }));
}

/** Retângulo na parede de trás: lado 'L' (plano x=0, u ao longo de y) ou 'R' (plano y=0, u ao longo de x). */
function wall(g, side, u, v, w, h, fill, edge) {
  const q = side === 'L'
    ? [P(0, u, v + h), P(0, u + w, v + h), P(0, u + w, v), P(0, u, v)]
    : [P(u, 0, v + h), P(u + w, 0, v + h), P(u + w, 0, v), P(u, 0, v)];
  poly(g, q, fill, edge);
}

function glow(g, x, y, z, r, color, id) {
  const [cx, cy] = P(x, y, z);
  g.append(s('circle', { class: 'iso-glow', cx, cy, r, fill: `url(#${id})`, style: { mixBlendMode: 'screen' } }));
}

// ------------------------------------------------------------------ itens
// Cada item: pos (para ordenar e para o contorno do bloqueado), foot (largura, profundidade) e draw(g, C, glowId).
const ITEMS = {
  // ----- quarto
  tapete: { pos: [2.6, 3.3], foot: [3, 2.2], draw: (g, C) => { box(g, 1.1, 2.2, 0, 3, 2.2, 1.6, C.prim); box(g, 1.4, 2.5, 1.6, 2.4, 1.6, 0.5, C.acc); } },
  escrivaninha: {
    pos: [3.6, 0.9], foot: [2.6, 1.2],
    draw: (g, C) => {
      for (const [lx, ly] of [[2.35, 0.2], [4.75, 0.2], [2.35, 1.1], [4.75, 1.1]]) box(g, lx, ly, 0, 0.18, 0.18, 26, C.wood2);
      box(g, 2.2, 0.15, 26, 2.8, 1.2, 4, C.wood);
      box(g, 2.5, 0.35, 30, 0.7, 0.5, 2.4, C.acc);
      box(g, 2.55, 0.4, 32.4, 0.6, 0.4, 2, C.paper);
      box(g, 3.7, 0.5, 30, 0.8, 0.6, 0.8, C.paper);
    },
  },
  luminaria: {
    pos: [4.5, 0.7], foot: [0.5, 0.5], glow: [4.6, 0.55, 52],
    draw: (g, C, id) => {
      cyl(g, 4.6, 0.55, 30, 0.2, 3, C.metal);
      cyl(g, 4.6, 0.55, 33, 0.05, 15, C.metal);
      cyl(g, 4.6, 0.55, 48, 0.3, 8, C.gold);
      glow(g, 4.6, 0.55, 46, 56, C.gold, id);
    },
  },
  cadeira: {
    pos: [3.7, 2.1], foot: [1, 1],
    draw: (g, C) => {
      for (const [lx, ly] of [[3.3, 1.7], [4.0, 1.7], [3.3, 2.4], [4.0, 2.4]]) box(g, lx, ly, 0, 0.14, 0.14, 15, C.wood2);
      box(g, 3.2, 1.6, 15, 1, 1, 4, C.prim);
      box(g, 3.2, 2.5, 19, 1, 0.14, 22, C.prim);
    },
  },
  estante: {
    pos: [0.5, 2], foot: [0.7, 1.9],
    draw: (g, C) => {
      box(g, 0, 1, 0, 0.7, 1.9, 74, C.wood);
      const book = [C.acc, C.prim, C.paper, C.green, C.gold];
      for (let row = 0; row < 3; row++) {
        box(g, 0.5, 1.12, 8 + row * 22, 0.12, 1.66, 2, C.wood2);
        for (let i = 0; i < 5; i++) box(g, 0.5, 1.15 + i * 0.32, 10 + row * 22, 0.18, 0.26, 11 + (i % 2) * 3, book[(i + row) % 5]);
      }
    },
  },
  planta: {
    pos: [1, 5], foot: [0.8, 0.8],
    draw: (g, C) => {
      cyl(g, 1, 5, 0, 0.3, 12, C.terra);
      ball(g, 1, 5, 22, 9, C.green);
      ball(g, 0.85, 5.15, 30, 7.5, mix(C.green, '#ffffff', 0.12));
      ball(g, 1.15, 4.85, 27, 7, mix(C.green, '#000000', 0.12));
    },
  },
  janela: {
    pos: [1.2, 0], foot: [1.8, 0.3], light: true,
    draw: (g, C) => {
      wall(g, 'R', 0.8, 34, 1.9, 56, C.woodFrame, C.dark);
      wall(g, 'R', 0.95, 38, 1.6, 48, C.sky, 'none');
      wall(g, 'R', 1.72, 38, 0.06, 48, C.woodFrame, 'none');
      wall(g, 'R', 0.95, 61, 1.6, 2.4, C.woodFrame, 'none');
    },
  },
  gato: {
    pos: [2.4, 3.6], foot: [0.8, 0.8],
    draw: (g, C) => {
      ball(g, 2.6, 3.8, 7, 9, C.fur);
      ball(g, 2.15, 3.55, 14, 6.3, C.fur);
      const [ex, ey] = P(2.15, 3.55, 14);
      g.append(s('polygon', { points: pts([[ex - 5, ey - 3], [ex - 3, ey - 11], [ex, ey - 4]]), fill: C.fur, stroke: C.dark, 'stroke-width': 0.6 }));
      g.append(s('polygon', { points: pts([[ex + 5, ey - 3], [ex + 3, ey - 11], [ex, ey - 4]]), fill: mix(C.fur, '#000000', 0.2), stroke: C.dark, 'stroke-width': 0.6 }));
      g.append(s('circle', { cx: ex - 2, cy: ey, r: 0.9, fill: C.dark }), s('circle', { cx: ex + 2, cy: ey, r: 0.9, fill: C.dark }));
      const [tx, ty] = P(3.1, 4.1, 3);
      g.append(s('path', { d: `M${tx} ${ty}q9 3 6 -8`, fill: 'none', stroke: C.fur, 'stroke-width': 3.2, 'stroke-linecap': 'round' }));
    },
  },
  // ----- biblioteca
  escada: {
    pos: [0.5, 4.4], foot: [0.6, 0.9],
    draw: (g, C) => {
      box(g, 0.3, 3.9, 0, 0.1, 0.1, 78, C.wood2);
      box(g, 0.3, 4.6, 0, 0.1, 0.1, 78, C.wood2);
      for (let i = 0; i < 6; i++) box(g, 0.3, 3.9, 8 + i * 12, 0.1, 0.8, 2.4, C.wood);
    },
  },
  estantealta: {
    pos: [2, 0.4], foot: [3, 0.7],
    draw: (g, C) => {
      box(g, 0.9, 0, 0, 3.2, 0.7, 92, C.wood);
      const book = [C.acc, C.prim, C.paper, C.green, C.gold, C.red];
      for (let row = 0; row < 4; row++) {
        box(g, 1.0, 0.55, 8 + row * 21, 3, 0.12, 2, C.wood2);
        for (let i = 0; i < 9; i++) box(g, 1.05 + i * 0.33, 0.5, 10 + row * 21, 0.26, 0.18, 11 + ((i + row) % 3) * 3, book[(i * 2 + row) % 6]);
      }
    },
  },
  mesaleitura: {
    pos: [2.6, 3], foot: [2.4, 1.3], glow: [3.5, 2.6, 46],
    draw: (g, C, id) => {
      for (const [lx, ly] of [[1.5, 2.3], [3.8, 2.3], [1.5, 3.6], [3.8, 3.6]]) box(g, lx, ly, 0, 0.18, 0.18, 24, C.wood2);
      box(g, 1.4, 2.2, 24, 2.7, 1.5, 4, C.wood);
      box(g, 2.0, 2.7, 28, 0.9, 0.55, 1.4, C.paper);
      box(g, 2.0, 2.7, 29.4, 0.43, 0.55, 0.5, '#e7dcc0');
      cyl(g, 3.9, 2.6, 28, 0.2, 3, C.metal);
      box(g, 3.75, 2.45, 31, 0.3, 0.3, 12, C.greenLamp);
      glow(g, 3.9, 2.6, 46, 50, C.greenLamp, id);
    },
  },
  globo: {
    pos: [5, 1.2], foot: [0.8, 0.8],
    draw: (g, C) => {
      cyl(g, 5, 1.2, 0, 0.3, 3, C.wood);
      cyl(g, 5, 1.2, 3, 0.07, 18, C.gold);
      ball(g, 5, 1.2, 36, 13, C.sea);
      const [cx, cy] = P(5, 1.2, 36);
      g.append(s('ellipse', { cx, cy, rx: 13, ry: 4, fill: 'none', stroke: C.gold, 'stroke-width': 1.2 }));
      g.append(s('path', { d: `M${cx - 4} ${cy - 6}q4 -2 6 1q-2 4 -5 3z`, fill: C.green }));
    },
  },
  // A poltrona tem três visuais à venda (mesmo preço de base, aparência à escolha): clássica (de
  // braços altos), moderna (baixa e comprida) e puff (um balão redondo, sem encosto).
  poltrona: {
    pos: [4.7, 4], foot: [1.2, 1.2],
    draw: (g, C, glowId, variant) => {
      if (variant === 'moderna') {
        box(g, 3.9, 3.5, 0, 1.5, 1.5, 6, mix(C.red, '#000000', 0.08));
        box(g, 3.9, 4.75, 6, 1.5, 0.25, 10, mix(C.red, '#000000', 0.08));
        box(g, 4.05, 3.65, 6, 1.2, 1.1, 2.2, mix(C.red, '#ffffff', 0.18));
        return;
      }
      if (variant === 'puff') {
        ball(g, 4.6, 4.1, 9, 10, C.acc);
        ball(g, 4.3, 3.85, 15, 3.2, mix(C.acc, '#ffffff', 0.2));
        return;
      }
      box(g, 4.0, 3.6, 0, 1.3, 1.3, 12, C.red);
      box(g, 4.0, 4.6, 12, 1.3, 0.3, 24, C.red);
      box(g, 4.0, 3.6, 12, 0.25, 1.3, 11, mix(C.red, '#000000', 0.12));
      box(g, 5.05, 3.6, 12, 0.25, 1.3, 11, mix(C.red, '#000000', 0.12));
      box(g, 4.25, 3.75, 12, 0.8, 0.95, 3, mix(C.red, '#ffffff', 0.15));
    },
  },
  lareira: {
    pos: [0.4, 3], foot: [0.8, 1.8], glow: [0.5, 3, 20],
    draw: (g, C, id) => {
      box(g, 0, 2.1, 0, 0.8, 1.9, 70, C.stone);
      wall(g, 'L', 2.45, 0, 1.2, 38, C.dark, 'none');
      const [fx, fy] = P(0.4, 3.05, 4);
      g.append(s('path', { d: `M${fx - 7} ${fy}q2 -14 6 -18q1 7 5 4q4 4 3 14z`, fill: C.fire, stroke: 'none' }));
      g.append(s('path', { d: `M${fx - 3} ${fy}q1 -8 4 -10q3 4 2 10z`, fill: C.gold }));
      glow(g, 0.7, 3.05, 18, 62, C.fire, id);
    },
  },
  lustre: {
    pos: [3, 3], foot: [0.1, 0.1], overhead: true, glow: [3, 3, 118],
    draw: (g, C, id) => {
      const [cx, cy] = P(3, 3, 112);
      g.append(s('line', { x1: cx, y1: cy - 140, x2: cx, y2: cy, stroke: C.dark, 'stroke-width': 1.4 }));
      g.append(s('ellipse', { cx, cy, rx: 22, ry: 8, fill: 'none', stroke: C.gold, 'stroke-width': 2.4 }));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const px = cx + Math.cos(a) * 22;
        const py = cy + Math.sin(a) * 8;
        g.append(s('rect', { x: px - 1.4, y: py - 9, width: 2.8, height: 9, fill: '#f6efdc' }), s('ellipse', { cx: px, cy: py - 11, rx: 1.8, ry: 2.8, fill: C.fire }));
      }
      glow(g, 3, 3, 112, 96, C.gold, id);
    },
  },
  livros: {
    pos: [4.6, 3.2], foot: [0.8, 0.7],
    draw: (g, C) => {
      box(g, 4.3, 3.0, 0, 0.8, 0.6, 5, C.green);
      box(g, 4.35, 3.05, 5, 0.7, 0.5, 4, C.gold);
      box(g, 4.4, 3.0, 9, 0.6, 0.5, 4, C.prim);
      box(g, 4.45, 3.05, 13, 0.5, 0.4, 3, C.acc);
    },
  },
  // ----- observatório
  telescopio: {
    pos: [3, 3], foot: [1.4, 1.4], glow: null,
    draw: (g, C) => {
      const [bx, by] = P(3, 3.1, 0);
      for (const dx of [-14, 0, 14]) g.append(s('line', { x1: bx + dx * 0.4, y1: by + 6 - Math.abs(dx) * 0.2, x2: bx, y2: by - 36, stroke: C.wood, 'stroke-width': 2.6, 'stroke-linecap': 'round' }));
      g.append(s('line', { x1: bx - 4, y1: by - 34, x2: bx + 24, y2: by - 66, stroke: C.dark, 'stroke-width': 12, 'stroke-linecap': 'round' }));
      g.append(s('line', { x1: bx - 4, y1: by - 34, x2: bx + 24, y2: by - 66, stroke: C.metal, 'stroke-width': 9.4, 'stroke-linecap': 'round' }));
      g.append(s('line', { x1: bx + 14, y1: by - 52, x2: bx + 24, y2: by - 66, stroke: C.gold, 'stroke-width': 9.4, 'stroke-linecap': 'round' }));
      g.append(s('circle', { cx: bx - 4, cy: by - 34, r: 3.6, fill: C.gold }));
    },
  },
  mesaestelar: {
    pos: [4.2, 1.2], foot: [2, 1.3],
    draw: (g, C) => {
      for (const [lx, ly] of [[3.3, 0.3], [5.1, 0.3], [3.3, 1.35], [5.1, 1.35]]) box(g, lx, ly, 0, 0.16, 0.16, 24, C.wood2);
      box(g, 3.2, 0.2, 24, 2.1, 1.3, 4, C.wood);
      box(g, 3.4, 0.35, 28, 1.7, 1, 0.8, '#d9cfae');
      const [mx, my] = P(4.2, 0.85, 29);
      for (const [dx, dy] of [[-12, -2], [-4, 3], [3, -3], [11, 2], [0, 7]]) g.append(s('circle', { cx: mx + dx, cy: my + dy, r: 1.1, fill: C.dark }));
      g.append(s('path', { d: `M${mx - 12} ${my - 2}L${mx - 4} ${my + 3}L${mx + 3} ${my - 3}L${mx + 11} ${my + 2}`, fill: 'none', stroke: C.dark, 'stroke-width': 0.6 }));
    },
  },
  banqueta: {
    pos: [2.3, 4.4], foot: [0.8, 0.8],
    draw: (g, C) => {
      for (const [lx, ly] of [[2.0, 4.1], [2.7, 4.1], [2.0, 4.8], [2.7, 4.8]]) box(g, lx, ly, 0, 0.1, 0.1, 16, C.wood2);
      cyl(g, 2.4, 4.5, 16, 0.5, 4, C.prim);
    },
  },
  planetario: {
    pos: [5, 3.2], foot: [0.9, 0.9],
    draw: (g, C) => {
      cyl(g, 5, 3.2, 0, 0.35, 3, C.metal);
      cyl(g, 5, 3.2, 3, 0.06, 18, C.gold);
      const [cx, cy] = P(5, 3.2, 32);
      for (const [rx, ry, col] of [[22, 8, C.gold], [14, 5, C.metal]]) g.append(s('ellipse', { cx, cy, rx, ry, fill: 'none', stroke: col, 'stroke-width': 1.3 }));
      ball(g, 5, 3.2, 32, 5.5, C.gold);
      g.append(s('circle', { cx: cx + 22, cy, r: 3.2, fill: C.acc, stroke: C.dark, 'stroke-width': 0.6 }));
      g.append(s('circle', { cx: cx - 13, cy: cy + 2.5, r: 2.4, fill: C.sea, stroke: C.dark, 'stroke-width': 0.6 }));
    },
  },
  lanterna: {
    pos: [1.1, 4.8], foot: [0.6, 0.6], glow: [1.1, 4.8, 12],
    draw: (g, C, id) => {
      box(g, 0.85, 4.55, 0, 0.5, 0.5, 3, C.gold);
      box(g, 0.9, 4.6, 3, 0.4, 0.4, 14, C.glowYellow);
      box(g, 0.85, 4.55, 17, 0.5, 0.5, 3, C.gold);
      glow(g, 1.1, 4.8, 11, 46, C.glowYellow, id);
    },
  },
  projetor: {
    pos: [3.3, 4.7], foot: [0.8, 0.8],
    draw: (g, C) => {
      cyl(g, 3.3, 4.7, 0, 0.3, 4, C.metal);
      ball(g, 3.3, 4.7, 17, 12, C.dark);
      const [cx, cy] = P(3.3, 4.7, 17);
      for (let i = 0; i < 9; i++) g.append(s('circle', { cx: cx + Math.cos(i * 2.3) * 8, cy: cy + Math.sin(i * 1.7) * 8, r: 0.9, fill: '#fff6b0' }));
      // estrelas projetadas nas paredes
      const star = (p) => g.append(s('circle', { cx: p[0], cy: p[1], r: 1.2, fill: '#fff6b0', style: { opacity: 0.9 } }));
      [[0, 1.2, 70], [0, 2.4, 52], [0, 3.6, 84], [0, 4.7, 60], [1.4, 0, 80], [2.6, 0, 56], [3.8, 0, 90], [5, 0, 66]].forEach(([x, y, z]) => star(P(x, y, z)));
    },
  },
  claraboia: {
    pos: [1.8, 0], foot: [2.2, 0.3],
    draw: (g, C) => {
      wall(g, 'R', 1.4, 28, 2.3, 64, C.dark, C.dark);
      wall(g, 'R', 1.52, 32, 2.06, 56, C.nightSky, 'none');
      const [sx, sy] = P(1.52, 0, 32);
      for (const [dx, dy] of [[8, 8], [22, 30], [40, 12], [58, 40], [30, 46], [68, 18]]) g.append(s('circle', { cx: sx + dx, cy: sy - dy * 0.9 + 4, r: dx % 3 ? 1 : 1.6, fill: '#fff6b0' }));
    },
  },
  cometa: {
    pos: [5.2, 4.5], foot: [0.9, 0.9],
    draw: (g, C) => {
      box(g, 4.8, 4.1, 0, 0.9, 0.9, 5, C.wood);
      box(g, 4.85, 4.15, 5, 0.8, 0.8, 26, C.glass, { 'fill-opacity': 0.4 });
      const [cx, cy] = P(5.25, 4.55, 20);
      g.append(s('path', { d: `M${cx - 12} ${cy - 10}Q${cx - 4} ${cy - 3} ${cx + 3} ${cy}`, fill: 'none', stroke: '#9fe0ff', 'stroke-width': 3, 'stroke-linecap': 'round' }));
      g.append(s('circle', { cx: cx + 4, cy: cy + 0.5, r: 4.2, fill: '#fff6d0', stroke: C.dark, 'stroke-width': 0.6 }));
    },
  },
};

// ------------------------------------------------------------------ cores do ambiente
function colorsFor(world, dark) {
  const p = world.colors.primary;
  const a = world.colors.accent;
  return {
    prim: p, acc: a, paper: mix('#f4ecd8', p, 0.06), wood: '#a8743e', wood2: '#c89560', woodFrame: '#7a5230', terra: '#c0643a',
    green: '#3f8a4a', greenLamp: '#2e8a5a', metal: '#9aa3ad', gold: '#d9a937', dark: dark ? '#05070d' : '#2b2330', fur: '#d98a3a', red: '#a8323f',
    stone: '#8a8a94', fire: '#f06a24', sea: '#3a78b0', glass: '#bfe4f5', sky: '#9fd3f2', nightSky: '#0d1530', glowYellow: '#ffd96a',
  };
}

let defCount = 0;
function glowDef(color) {
  const id = `g${(defCount += 1)}`;
  return {
    id,
    el: s('radialGradient', { id },
      s('stop', { offset: '0%', 'stop-color': color, 'stop-opacity': 0.55 }),
      s('stop', { offset: '100%', 'stop-color': color, 'stop-opacity': 0 })),
  };
}

function drawShell(g, ambiente, world, dark) {
  const p = world.colors.primary;
  const floorA = mix(ambiente.id === 'observatorio' ? '#4a5368' : ambiente.id === 'biblioteca' ? '#7a5030' : '#b88a5a', p, 0.12);
  const floorB = mix(floorA, '#000000', 0.12);
  const wallBase = mix(dark ? '#2b2740' : '#efe6d2', p, ambiente.id === 'observatorio' ? 0.5 : 0.22);
  const dim = dark ? 0.0 : 0;
  for (let x = 0; x < SIZE; x++) {
    for (let y = 0; y < SIZE; y++) {
      poly(g, [P(x, y), P(x + 1, y), P(x + 1, y + 1), P(x, y + 1)], (x + y) % 2 ? floorA : floorB, mix(floorA, '#000000', 0.35), { 'stroke-width': 0.4 });
    }
  }
  const wl = mix(wallBase, '#ffffff', 0.04 + dim);
  const wr = mix(wallBase, '#000000', 0.12);
  poly(g, [P(0, 0, WH), P(0, SIZE, WH), P(0, SIZE, 0), P(0, 0, 0)], wl, mix(wl, '#000000', 0.4));
  poly(g, [P(0, 0, WH), P(SIZE, 0, WH), P(SIZE, 0, 0), P(0, 0, 0)], wr, mix(wr, '#000000', 0.4));
  // rodapé e friso
  poly(g, [P(0, 0, 8), P(0, SIZE, 8), P(0, SIZE, 0), P(0, 0, 0)], mix(wl, '#000000', 0.18), 'none');
  poly(g, [P(0, 0, 8), P(SIZE, 0, 8), P(SIZE, 0, 0), P(0, 0, 0)], mix(wr, '#000000', 0.18), 'none');
}

const depth = (it) => it.pos[0] + it.pos[1];

/**
 * Desenha o ambiente. `owned` = lista (ou Set) dos ids dos itens já comprados; os que faltam
 * aparecem só como contorno tracejado, e o cômodo fica mais escuro quanto menos foram comprados.
 * `activeVariants` = { [itemId]: variantId } com o visual escolhido para cada item (quando tem mais de um).
 */
export function roomSVG(ambienteId, world, owned, { dark = false, label, activeVariants = {} } = {}) {
  const ambiente = ambienteById(ambienteId);
  const ownedSet = owned instanceof Set ? owned : new Set(owned);
  const C = colorsFor(world, dark);
  const root = s('svg', {
    class: 'iso-room', viewBox: '-140 -140 280 280', role: 'img',
    'aria-label': label || `${ambiente.name}: ${ambiente.items.filter((it) => ownedSet.has(it.id)).length} de ${ambiente.items.length} itens comprados`,
  });
  const defs = s('defs');
  const gold = glowDef(C.gold);
  const fire = glowDef(C.fire);
  const warm = glowDef(C.glowYellow);
  const green = glowDef(C.greenLamp);
  defs.append(gold.el, fire.el, warm.el, green.el);
  root.append(defs);
  const g = s('g', { transform: 'translate(0 -10)' });
  root.append(g);
  drawShell(g, ambiente, world, dark);

  const list = ambiente.items.map((it) => ({ ...it, ...ITEMS[it.id], unlocked: ownedSet.has(it.id) })).sort((a, b) => depth(a) - depth(b));
  const glowFor = (it) => (it.id === 'lareira' ? fire : it.id === 'luminaria' ? warm : it.id === 'mesaleitura' ? green : it.id === 'lanterna' ? warm : gold);
  const lights = [];
  for (const it of list) {
    if (!it.unlocked) {
      const [fw, fd] = it.foot;
      const [cx, cy] = it.pos;
      const x0 = cx - fw / 2;
      const y0 = cy - fd / 2;
      g.append(s('polygon', {
        class: 'iso-ghost', points: pts([P(x0, y0), P(x0 + fw, y0), P(x0 + fw, y0 + fd), P(x0, y0 + fd)]),
        fill: 'none', stroke: mix(C.paper, '#808080', 0.2), 'stroke-width': 1.3, 'stroke-dasharray': '4 3', opacity: dark ? 0.55 : 0.7,
      }));
      continue;
    }
    const item = s('g', { class: `iso-item iso-${it.id}` });
    it.draw(item, C, glowFor(it).id, activeVariants[it.id] || 'classica');
    g.append(item);
    if (it.light) lights.push(it);
  }

  // escuridão do ambiente abandonado: some aos poucos conforme os itens voltam
  const done = list.filter((it) => it.unlocked).length;
  const dimness = 0.62 * (1 - done / list.length) ** 1.2;
  if (dimness > 0.01) {
    const night = dark ? '#02030a' : '#10101e';
    const room = [
      [P(0, 0, WH), P(0, SIZE, WH), P(0, SIZE, 0), P(0, 0, 0)],
      [P(0, 0, WH), P(SIZE, 0, WH), P(SIZE, 0, 0), P(0, 0, 0)],
      [P(0, 0), P(SIZE, 0), P(SIZE, SIZE), P(0, SIZE)],
    ];
    const shadow = s('g', { class: 'iso-dark', 'aria-hidden': 'true', style: { pointerEvents: 'none' } });
    room.forEach((q) => shadow.append(s('polygon', { points: pts(q), fill: night, opacity: dimness.toFixed(3) })));
    g.append(shadow);
  }
  // as luzes acesas furam a escuridão
  list.filter((it) => it.unlocked && it.glow).forEach((it) => {
    const [x, y, z] = it.glow;
    const [cx, cy] = P(x, y, z);
    const gl = glowFor(it);
    g.append(s('circle', { cx, cy, r: it.id === 'lustre' ? 110 : 70, fill: `url(#${gl.id})`, style: { mixBlendMode: 'screen', pointerEvents: 'none' } }));
  });
  void uidCount;
  return root;
}

/** Miniatura de um item sozinho (para listas e para os painéis de nível). */
export function itemIcon(ambienteId, itemId, world, { size = 56, dark = false, variant = 'classica' } = {}) {
  const def = ITEMS[itemId];
  const C = colorsFor(world, dark);
  const svg = s('svg', { class: 'iso-icon', width: size, height: size, viewBox: '-50 -102 100 118', 'aria-hidden': 'true' });
  const gl = glowDef(C.gold);
  svg.append(s('defs', {}, gl.el));
  const [px, py] = def.pos;
  const [ox, oy] = P(px, py, 0);
  const g = s('g', { transform: `translate(${-ox} ${-oy + (def.overhead ? 96 : 0)})` });
  if (def.light || itemId === 'claraboia' || itemId === 'janela') {
    // itens de parede: desenha uma mini parede para dar contexto
    g.append(s('polygon', { points: pts([P(0, 0, WH), P(6, 0, WH), P(6, 0, 0), P(0, 0, 0)]), fill: mix(world.colors.paper, world.colors.primary, 0.2), opacity: 0.8 }));
  }
  def.draw(g, C, gl.id, variant);
  svg.append(g);
  void ambienteId;
  return svg;
}

export const ITEM_IDS = Object.keys(ITEMS);
