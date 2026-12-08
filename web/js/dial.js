// Relógio do cronômetro: cada tema literário muda um pouco o formato do mostrador.
// O traço de progresso acompanha o contorno (círculo, quadrado de tijolos, escudo, octógono…).
// Tudo no mesmo espaço de 220×220; o progresso é um caminho com pathLength = 1.
import { s } from './dom.js';

const C = 110;
const f = (n) => Number(n.toFixed(1));

const circlePath = (r) => `M${C} ${C - r}A${r} ${r} 0 0 1 ${C} ${C + r}A${r} ${r} 0 0 1 ${C} ${C - r}Z`;
const roundRect = (m, rad) => `M${C} ${m}H${220 - m - rad}A${rad} ${rad} 0 0 1 ${220 - m} ${m + rad}V${220 - m - rad}A${rad} ${rad} 0 0 1 ${220 - m - rad} ${220 - m}H${m + rad}A${rad} ${rad} 0 0 1 ${m} ${220 - m - rad}V${m + rad}A${rad} ${rad} 0 0 1 ${m + rad} ${m}Z`;
const shield = 'M110 16H184V102C184 158 150 190 110 206C70 190 36 158 36 102V16Z';
function octagon(r) {
  const pts = [];
  for (let i = 0; i < 8; i++) {
    const a = (-90 + 22.5 + i * 45) * (Math.PI / 180);
    pts.push([f(C + r * Math.cos(a)), f(C + r * Math.sin(a))]);
  }
  // começa no meio do lado de cima e dá a volta no sentido horário
  const mid = [f((pts[7][0] + pts[0][0]) / 2), f((pts[7][1] + pts[0][1]) / 2)];
  return `M${mid[0]} ${mid[1]}${pts.map((p) => `L${p[0]} ${p[1]}`).join('')}Z`;
}

const tick = (angle, r1, r2, extra = {}) => {
  const a = ((angle - 90) * Math.PI) / 180;
  return s('line', { x1: f(C + r1 * Math.cos(a)), y1: f(C + r1 * Math.sin(a)), x2: f(C + r2 * Math.cos(a)), y2: f(C + r2 * Math.sin(a)), class: 'dial-deco', ...extra });
};
const ringCircle = (r, extra = {}) => s('circle', { cx: C, cy: C, r, class: 'dial-deco', fill: 'none', ...extra });
const dot = (x, y, r = 2.4) => s('circle', { cx: f(x), cy: f(y), r, class: 'dial-fill' });
const around = (n, r, fn, start = 0) => { for (let i = 0; i < n; i++) { const a = ((start + (i * 360) / n - 90) * Math.PI) / 180; fn(C + r * Math.cos(a), C + r * Math.sin(a), i); } };

// Cada relógio: o caminho do progresso e as peças de decoração desenhadas fora/atrás dele.
export const DIALS = {
  target: { // alvo de arco e flecha
    path: circlePath(94),
    deco: () => [ringCircle(78, { 'stroke-width': 2 }), ringCircle(64, { 'stroke-width': 1.5, 'stroke-dasharray': '2 5' }), ...[0, 90, 180, 270].map((a) => tick(a, 100, 108, { 'stroke-width': 4 }))],
  },
  pocketwatch: { // relógio de bolso com coroa e argola
    path: circlePath(90),
    deco: () => [
      s('rect', { x: 100, y: 3, width: 20, height: 14, rx: 4, class: 'dial-fill' }),
      s('path', { d: 'M96 3a14 14 0 0 1 28 0', class: 'dial-deco', fill: 'none', 'stroke-width': 3, transform: 'translate(0 2)' }),
      ringCircle(104, { 'stroke-width': 2.4 }), ringCircle(72, { 'stroke-width': 1.4, 'stroke-dasharray': '1 6' }),
    ],
  },
  brick: { // quadrado de tijolos
    path: roundRect(22, 26),
    deco: () => {
      const els = [s('path', { d: roundRect(11, 32), class: 'dial-deco', fill: 'none', 'stroke-width': 3 })];
      for (let i = 0; i < 6; i++) {
        els.push(s('line', { x1: 14, y1: 40 + i * 28, x2: 20, y2: 40 + i * 28, class: 'dial-deco', 'stroke-width': 2 }));
        els.push(s('line', { x1: 200, y1: 40 + i * 28, x2: 206, y2: 40 + i * 28, class: 'dial-deco', 'stroke-width': 2 }));
      }
      return els;
    },
  },
  shield: { // escudo
    path: shield,
    deco: () => [
      s('path', { d: 'M110 8H192V104C192 164 154 198 110 214C66 198 28 164 28 104V8Z', class: 'dial-deco', fill: 'none', 'stroke-width': 3 }),
      s('path', { d: 'M110 28V190', class: 'dial-deco', 'stroke-width': 1.4, 'stroke-dasharray': '2 5' }),
    ],
  },
  windmill: { // moinho: pás nos quatro cantos
    path: circlePath(86),
    deco: () => {
      const els = [ringCircle(98, { 'stroke-width': 2 })];
      for (let i = 0; i < 4; i++) {
        const a = 45 + i * 90;
        els.push(s('polygon', { points: '-6,-98 6,-98 11,-146 -11,-146', class: 'dial-fill', transform: `translate(${C} ${C}) rotate(${a})`, opacity: 0.85 }));
      }
      return els;
    },
  },
  pocketwatch2: { // relógio vitoriano: octógono
    path: octagon(94),
    deco: () => [
      s('rect', { x: 102, y: 2, width: 16, height: 12, rx: 3, class: 'dial-fill' }),
      s('path', { d: octagon(103), class: 'dial-deco', fill: 'none', 'stroke-width': 2.4 }),
      ...[0, 45, 90, 135, 180, 225, 270, 315].map((a) => tick(a, 72, 80, { 'stroke-width': 2 })),
    ],
  },
  moon: { // lua e estrelas
    path: circlePath(92),
    deco: () => [
      ringCircle(104, { 'stroke-width': 2.4 }),
      s('path', { d: 'M178 34a20 20 0 1 0 12 30a16 16 0 0 1-12-30z', class: 'dial-fill', transform: 'translate(-14 -6)' }),
      dot(40, 44, 2.6), dot(26, 84, 1.8), dot(62, 24, 1.8), dot(188, 150, 2.2), dot(172, 190, 1.8),
    ],
  },
  porthole: { // vigia de submarino com parafusos
    path: circlePath(90),
    deco: () => {
      const els = [ringCircle(103, { 'stroke-width': 5 }), ringCircle(96, { 'stroke-width': 1.2 })];
      around(8, 103, (x, y) => els.push(dot(x, y, 3.4)), 22.5);
      return els;
    },
  },
  meander: { // grega
    path: circlePath(90),
    deco: () => [
      ringCircle(104, { 'stroke-width': 7, 'stroke-dasharray': '10 4 4 4' }),
      ringCircle(98, { 'stroke-width': 1.2 }),
    ],
  },
  roundtable: { // távola redonda: 12 lugares
    path: circlePath(90),
    deco: () => {
      const els = [ringCircle(103, { 'stroke-width': 2.2 })];
      around(12, 103, (x, y) => els.push(dot(x, y, 4)));
      els.push(s('path', { d: 'M110 78l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z', class: 'dial-deco', fill: 'none', 'stroke-width': 1.2, opacity: 0.4 }));
      return els;
    },
  },
};

/** SVG do relógio. Retorna { svg, progress } — `progress` é o caminho que se preenche (stroke-dashoffset). */
export function dialSVG(id) {
  const d = DIALS[id] || DIALS.target;
  const track = s('path', { class: 'ring-bg', d: d.path, pathLength: 1 });
  const progress = s('path', { class: 'ring-fg', d: d.path, pathLength: 1, 'stroke-dasharray': 1, 'stroke-dashoffset': 1 });
  const svg = s('svg', { class: `ring dial-${id}`, viewBox: '0 0 220 220', 'aria-hidden': 'true' },
    s('g', { class: 'dial-decor' }, ...d.deco()), track, progress);
  return { svg, progress };
}
