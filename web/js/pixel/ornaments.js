// Ornamentos de canto dos cartões: um por tema literário, em pixel art 11×11 (ampliados 2× pelo CSS).
// Todos têm a mesma moldura em "L" e um motivo diferente no canto. A moldura leva a cor da borda; o motivo, a de destaque.

const N = 11;

const MOTIFS = {
  leaf: ['.oo..', 'oo#o.', '.o#o.', '..#..', '..#..'],
  heart: ['.o.o.', 'ooooo', 'ooooo', '.ooo.', '..o..'],
  gem: ['..o..', '.o#o.', 'o###o', '.o#o.', '..o..'],
  fleur: ['..o..', '.ooo.', 'o.o.o', '..#..', '.###.'],
  sun: ['o.o.o', '.ooo.', 'ooooo', '.ooo.', 'o.o.o'],
  fog: ['.ooo.', 'ooooo', '.....', '..oo.', '.oooo'],
  web: ['o.o.o', '.o#o.', 'o#o#o', '.o#o.', 'o.o.o'],
  bubble: ['.oo..', 'o..o.', 'o..o.', '.oo.o', '....o'],
  meander: ['#####', '#...#', '#.#.#', '#.#..', '#.###'],
  knot: ['.oo..', 'o..o.', 'o.oo.', '.oo.o', '..o.o'],
};

export const CORNER_IDS = Object.keys(MOTIFS);

function drawTopLeft(ctx, id, frame, motif) {
  ctx.fillStyle = frame;
  for (let i = 0; i < N; i++) { ctx.fillRect(i, 0, 1, 1); ctx.fillRect(0, i, 1, 1); }
  // segunda linha curta: dá a ideia de moldura dupla
  for (let i = 1; i < 5; i++) { ctx.fillRect(i, 1, 1, 1); ctx.fillRect(1, i, 1, 1); }
  const rows = MOTIFS[id] || MOTIFS.leaf;
  rows.forEach((row, y) => {
    [...row].forEach((c, x) => {
      if (c === '.') return;
      ctx.fillStyle = c === '#' ? frame : motif;
      ctx.fillRect(2 + x, 2 + y, 1, 1);
    });
  });
}

const cache = new Map();

/** Quatro imagens (canto superior esquerdo/direito e inferior esquerdo/direito) como data URLs. */
export function cornerSet(id, frame, motif) {
  const key = `${id}|${frame}|${motif}`;
  if (cache.has(key)) return cache.get(key);
  const base = document.createElement('canvas');
  base.width = N; base.height = N;
  drawTopLeft(base.getContext('2d'), id, frame, motif);
  const flipped = (sx, sy) => {
    const c = document.createElement('canvas');
    c.width = N; c.height = N;
    const x = c.getContext('2d');
    x.translate(sx < 0 ? N : 0, sy < 0 ? N : 0);
    x.scale(sx, sy);
    x.drawImage(base, 0, 0);
    return `url("${c.toDataURL('image/png')}")`;
  };
  const set = { tl: `url("${base.toDataURL('image/png')}")`, tr: flipped(-1, 1), bl: flipped(1, -1), br: flipped(-1, -1) };
  cache.set(key, set);
  return set;
}
