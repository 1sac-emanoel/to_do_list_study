// Ícones só de contorno (traço fino, herdam a cor do texto via currentColor).
// Cada entrada é uma lista de formas: string = caminho; [tag, atributos] = outra forma.
import { s } from './dom.js';

const circle = (cx, cy, r) => ['circle', { cx, cy, r }];
const rect = (x, y, width, height, rx = 0) => ['rect', { x, y, width, height, rx }];

const SHAPES = {
  home: ['M3.5 11 12 3.5l8.5 7.5', 'M5.5 9.5V20h13V9.5', 'M10 20v-5.5h4V20'],
  tasks: [rect(4, 3.5, 16, 17, 2.5), 'M8 9l1.7 1.7L12.5 8', 'M8 15.5h8'],
  chart: ['M4 20h16', 'M7 20v-7', 'M12 20V5', 'M17 20v-10'],
  user: [circle(12, 8, 3.8), 'M4.5 20.5c.6-3.7 3.7-5.5 7.5-5.5s6.9 1.8 7.5 5.5'],
  map: ['M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6z', 'M9 4v14', 'M15 6v14'],
  plus: ['M12 5v14', 'M5 12h14'],
  check: ['M5 12.5l4.5 4.5L19 7.5'],
  edit: ['M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z', 'M14.5 6.5l3 3'],
  pen: ['M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z', 'M14.5 6.5l3 3'],
  trash: ['M4 7h16', 'M9 7V4.5h6V7', 'M6.5 7l1 13h9l1-13'],
  cloud: ['M7 18.5a4.5 4.5 0 0 1-.4-9A6 6 0 0 1 18 10.5a4 4 0 0 1-.5 8z'],
  download: ['M12 4v11', 'M7.5 10.5 12 15l4.5-4.5', 'M5 19.5h14'],
  upload: ['M12 15V4', 'M7.5 8.5 12 4l4.5 4.5', 'M5 19.5h14'],
  x: ['M6 6l12 12', 'M18 6 6 18'],
  clock: [circle(12, 12, 8.5), 'M12 7.5V12l3 2'],
  flame: ['M12 3.5c.8 3.2 5.5 5.5 5.5 10a5.5 5.5 0 0 1-11 0c0-2 1-3.5 2.4-4.6.2 1.8.9 2.8 2 3.1C10 9.5 10.2 6.2 12 3.5z'],
  medal: [circle(12, 14.5, 5), 'M8.5 3.5 11 9.7', 'M15.5 3.5 13 9.7', 'M12 12.5v4'],
  calendar: [rect(4, 5.5, 16, 14.5, 2.5), 'M4 10.5h16', 'M8.5 3.5v4', 'M15.5 3.5v4'],
  hourglass: ['M7 3.5h10', 'M7 20.5h10', 'M8 3.5c0 4.5 4 5.5 4 8.5s-4 4-4 8.5', 'M16 3.5c0 4.5-4 5.5-4 8.5s4 4 4 8.5'],
  lock: [rect(5.5, 10.5, 13, 10, 2.5), 'M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5'],
  gift: [rect(4, 9, 16, 4), 'M5.5 13v7h13v-7', 'M12 9v11', 'M12 9C9 9 7.5 7 8.5 5.7 10 4.2 12 7 12 9z', 'M12 9c3 0 4.5-2 3.5-3.3C14 4.2 12 7 12 9z'],
  crown: ['M4 8.5l4 3.5 4-6.5 4 6.5 4-3.5L18.5 18h-13z'],
  users: [circle(9, 8.5, 3.3), 'M2.8 19.5c.5-3.3 3.1-5 6.2-5s5.7 1.7 6.2 5', circle(17, 9.5, 2.6), 'M16.5 14.6c2.6 0 4.2 1.4 4.7 4'],
  mail: [rect(3.5, 5.5, 17, 13, 2.5), 'M4 7.5l8 6 8-6'],
  phone: [rect(7, 3, 10, 18, 2.5), 'M11 18h2'],
  volume: ['M4 9.5h3.5L12 5.5v13L7.5 14.5H4z', 'M15.5 9a4 4 0 0 1 0 6', 'M18 6.5a7.5 7.5 0 0 1 0 11'],
  mute: ['M4 9.5h3.5L12 5.5v13L7.5 14.5H4z', 'M16 9.5l5 5', 'M21 9.5l-5 5'],
  film: [rect(3.5, 5, 17, 14, 2), 'M8 5v14', 'M16 5v14', 'M3.5 9.5H8', 'M3.5 14.5H8', 'M16 9.5h4.5', 'M16 14.5h4.5'],
  skip: ['M5 5.5l9 6.5-9 6.5z', 'M18 5.5v13'],
  replay: ['M4.5 12a7.5 7.5 0 1 0 2.4-5.5', 'M4.5 4.5v4h4'],
  chevron: ['M6 9.5l6 6 6-6'],
  arrowLeft: ['M19 12H5', 'M11 6l-6 6 6 6'],
  arrowRight: ['M5 12h14', 'M13 6l6 6-6 6'],
  help: [circle(12, 12, 8.5), 'M9.6 9.6a2.5 2.5 0 1 1 3.6 2.2c-.8.5-1.2 1-1.2 1.9', 'M12 16.8h.01'],
  sun: [circle(12, 12, 4), 'M12 3v2', 'M12 19v2', 'M3 12h2', 'M19 12h2', 'M5.6 5.6 7 7', 'M17 17l1.4 1.4', 'M18.4 5.6 17 7', 'M7 17l-1.4 1.4'],
  moon: ['M19.5 14.5A8 8 0 1 1 9.5 4.5a6.5 6.5 0 0 0 10 10z'],
  monitor: [rect(3.5, 4.5, 17, 11.5, 2), 'M8.5 20h7', 'M12 16v4'],
  sparkles: ['M11 4l1.6 4.4L17 10l-4.4 1.6L11 16l-1.6-4.4L5 10l4.4-1.6z', 'M18 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z'],
  star: ['M12 3.8l2.5 5.1 5.6.8-4 4 1 5.6L12 16.6 6.9 19.3l1-5.6-4-4 5.6-.8z'],
  shield: ['M12 3.5l7 2.5v6c0 4.2-3 7.3-7 8.5-4-1.2-7-4.3-7-8.5V6z'],
  flag: ['M5.5 21V4', 'M5.5 5h11l-2 3.5 2 3.5h-11'],
  leaf: ['M5 19.5C5 11 10 5 19.5 4.5 19.5 14 14 19.5 5 19.5z', 'M5 19.5c3-4 6-7 10-9.5'],
  pin: ['M12 21s6.5-5.7 6.5-11A6.5 6.5 0 0 0 5.5 10c0 5.3 6.5 11 6.5 11z', circle(12, 10, 2.3)],
  list: ['M9 6.5h11', 'M9 12h11', 'M9 17.5h11', 'M4.5 6.5h.01', 'M4.5 12h.01', 'M4.5 17.5h.01'],
  sigma: ['M18 5.5V4H6l6 8-6 8h12v-1.5'],
  globe: [circle(12, 12, 8.5), 'M3.5 12h17', 'M12 3.5c3 3 3 14 0 17', 'M12 3.5c-3 3-3 14 0 17'],
  flask: ['M9.5 3.5h5', 'M10.5 3.5v5.5L5.2 18.3a1.6 1.6 0 0 0 1.4 2.2h10.8a1.6 1.6 0 0 0 1.4-2.2L13.5 9V3.5', 'M7.8 14.5h8.4'],
  landmark: ['M3.5 9.5 12 4l8.5 5.5z', 'M5.5 20.5h13', 'M6.5 12v6', 'M10 12v6', 'M14 12v6', 'M17.5 12v6'],
  code: ['M8.5 7 3.5 12l5 5', 'M15.5 7l5 5-5 5', 'M13.5 5 10.5 19'],
  target: [circle(12, 12, 8.5), circle(12, 12, 4.8), circle(12, 12, 1)],
  book: ['M12 6.5C10 5 7 4.5 4 4.5v14c3 0 6 .5 8 2 2-1.5 5-2 8-2v-14c-3 0-6 .5-8 2z', 'M12 6.5v14'],
  frame: [rect(4, 4, 16, 16, 3), rect(8.5, 8.5, 7, 7, 1.5)],
  image: [rect(3.5, 5, 17, 14, 2.5), circle(9, 10, 1.6), 'M4 17l5-4.5 3.5 3 3-2.5 5 4'],
  drop: ['M12 3.5c3.8 4.7 6 7.7 6 10.6a6 6 0 0 1-12 0c0-2.9 2.2-5.9 6-10.6z'],
  arrowUp: ['M12 19V5.5', 'M6 11.5l6-6 6 6'],
  arrowDown: ['M12 5v13.5', 'M6 12.5l6 6 6-6'],
  chevronRight: ['M9.5 6l6 6-6 6'],
  info: [circle(12, 12, 8.5), 'M12 11v5', 'M12 8h.01'],
  seed: ['M12 20.5v-8', 'M12 12.5C12 8.5 9 6 5 6c0 4 2.5 6.5 7 6.5', 'M12 14.5c0-3 2-5 6-5 0 3-2 5-6 5'],
  inbox: ['M3.5 13l2.5-8h12l2.5 8', 'M3.5 13v6h17v-6', 'M3.5 13h5l1 2.5h5l1-2.5h5'],
  checkCircle: [circle(12, 12, 8.5), 'M8 12.3l2.8 2.8L16 9.5'],
  paw: [circle(8, 9, 1.8), circle(16, 9, 1.8), circle(5.5, 13.5, 1.6), circle(18.5, 13.5, 1.6), 'M12 12.5c-3 0-5 2.7-5 5 0 1.6 1.4 2.5 3 2.5 1 0 1.4-.4 2-.4s1 .4 2 .4c1.6 0 3-.9 3-2.5 0-2.3-2-5-5-5z'],
  search: [circle(10.5, 10.5, 6), 'M15 15l5.5 5.5'],
  coin: [circle(12, 12, 8.5), circle(12, 12, 5.5), 'M12 9v6', 'M10.3 10.3h3.4'],
};

/** icon('home', 20) -> <svg>. Tamanho padrão pequeno (20px); traço fino. */
export function icon(name, size = 20, { stroke = 1.6 } = {}) {
  const svg = s('svg', {
    viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor',
    'stroke-width': stroke, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false', class: 'ico',
  });
  if (name === 'play') {
    svg.append(s('path', { d: 'M7 4.5 19 12 7 19.5z' }));
  } else if (name === 'pause') {
    svg.append(s('rect', { x: 6.5, y: 4.5, width: 3.6, height: 15, rx: 1 }), s('rect', { x: 13.9, y: 4.5, width: 3.6, height: 15, rx: 1 }));
  } else if (name === 'stop') {
    svg.append(s('rect', { x: 5.5, y: 5.5, width: 13, height: 13, rx: 2.5 }));
  } else {
    for (const shape of SHAPES[name] || []) {
      svg.append(typeof shape === 'string' ? s('path', { d: shape }) : s(shape[0], shape[1]));
    }
  }
  return svg;
}

/** Marcação do mesmo ícone como texto SVG (usada no index.html estático). */
export const ICON_NAMES = Object.keys(SHAPES);
