// Ícones em SVG (traço simples, herdam a cor do texto via currentColor).
import { s } from './dom.js';

const PATHS = {
  home: ['M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z'],
  tasks: ['M9 11l3 3L22 4', 'M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11'],
  chart: ['M18 20V10', 'M12 20V4', 'M6 20v-6'],
  user: ['M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2'],
  trail: ['M4 20c6 0 2-8 8-8s2-8 8-8'],
  plus: ['M12 5v14', 'M5 12h14'],
  check: ['M20 6L9 17l-5-5'],
  edit: ['M12 20h9', 'M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z'],
  trash: ['M3 6h18', 'M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2', 'M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6'],
  cloud: ['M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z'],
  download: ['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'M7 10l5 5 5-5', 'M12 15V3'],
  upload: ['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'M17 8l-5-5-5 5', 'M12 3v12'],
  x: ['M18 6L6 18', 'M6 6l12 12'],
  clock: ['M12 6v6l4 2'],
};

/** icon('home', 24) -> <svg> */
export function icon(name, size = 24) {
  const svg = s('svg', {
    viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor',
    'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false',
  });
  if (name === 'play') {
    svg.append(s('polygon', { points: '6 3 20 12 6 21 6 3', fill: 'currentColor' }));
  } else if (name === 'pause') {
    svg.append(s('rect', { x: 6, y: 4, width: 4, height: 16, rx: 1, fill: 'currentColor' }),
      s('rect', { x: 14, y: 4, width: 4, height: 16, rx: 1, fill: 'currentColor' }));
  } else if (name === 'stop') {
    svg.append(s('rect', { x: 5, y: 5, width: 14, height: 14, rx: 2.5, fill: 'currentColor' }));
  } else {
    for (const d of PATHS[name] || []) svg.append(s('path', { d }));
    if (name === 'user') svg.append(s('circle', { cx: 12, cy: 7, r: 4 }));
    if (name === 'trail') svg.append(s('circle', { cx: 4, cy: 20, r: 2, fill: 'currentColor' }), s('circle', { cx: 20, cy: 4, r: 2, fill: 'currentColor' }));
    if (name === 'clock') svg.append(s('circle', { cx: 12, cy: 12, r: 9 }));
  }
  return svg;
}
