// Geometria da trilha: onde fica cada nível, cada região e a estrada entre eles.
export const W = 360;          // largura do desenho (em unidades; o CSS escala para a tela)
export const GAP = 102;        // distância vertical entre níveis
export const PER = 5;          // níveis por região
export const ZONES = 10;
export const ZONE_H = PER * GAP;   // 510
export const TOPX = 60;
export const BOTX = 90;
export const SCALE = 3;        // 1 pixel de pixel art = 3 unidades
export const HEIGHT = ZONES * ZONE_H + TOPX + BOTX;

export const zoneOfLevel = (level) => Math.min(ZONES - 1, Math.floor((level - 1) / PER));
export const zoneTop = (z) => TOPX + (ZONES - 1 - z) * ZONE_H;

/** Posição do nível `level` (0 e 51 são pontas invisíveis que prolongam a estrada). */
export function nodePos(level) {
  const z = Math.min(ZONES - 1, Math.max(0, Math.floor((level - 1) / PER)));
  const j = level - 1 - z * PER;
  const lvl = level;
  return {
    x: W / 2 + 98 * Math.sin((lvl - 1) * 0.92 + 0.4),
    y: zoneTop(z) + ZONE_H - GAP / 2 - j * GAP,
  };
}

/** Controle vertical da curva entre dois níveis consecutivos. */
export function segment(a, b) {
  const k = GAP * 0.55;
  return { a, b, c1: { x: a.x, y: a.y - k }, c2: { x: b.x, y: b.y + k } };
}

export function segmentPath(i) {
  const g = segment(nodePos(i), nodePos(i + 1));
  const f = (n) => n.toFixed(1);
  return `M${f(g.a.x)} ${f(g.a.y)} C${f(g.c1.x)} ${f(g.c1.y)} ${f(g.c2.x)} ${f(g.c2.y)} ${f(g.b.x)} ${f(g.b.y)}`;
}

function bez(g, t) {
  const u = 1 - t;
  return {
    x: u * u * u * g.a.x + 3 * u * u * t * g.c1.x + 3 * u * t * t * g.c2.x + t * t * t * g.b.x,
    y: u * u * u * g.a.y + 3 * u * u * t * g.c1.y + 3 * u * t * t * g.c2.y + t * t * t * g.b.y,
  };
}

/** Pontos densos da estrada inteira, em unidades do desenho. */
export function roadSamples(maxLevel) {
  const pts = [];
  // pontas: nível 0 (abaixo do 1) e nível maxLevel+1 (acima do último), na mesma curva
  const nodes = [];
  for (let i = 0; i <= maxLevel + 1; i++) {
    if (i === 0) { const p = nodePos(1); nodes.push({ x: nodePos(1).x - 10, y: p.y + GAP }); } else if (i === maxLevel + 1) {
      const p = nodePos(maxLevel); nodes.push({ x: p.x + 10, y: p.y - GAP });
    } else nodes.push(nodePos(i));
  }
  for (let i = 0; i < nodes.length - 1; i++) {
    const g = segment(nodes[i], nodes[i + 1]);
    for (let t = 0; t < 1; t += 1 / 60) pts.push(bez(g, t));
  }
  return pts;
}

/** Limites do canvas de cada região (em unidades) e o recorte da estrada em pixels lógicos. */
export function zoneBox(z) {
  const top = zoneTop(z) - (z === ZONES - 1 ? TOPX : 0);
  const bottom = zoneTop(z) + ZONE_H + (z === 0 ? BOTX : 0);
  return { top, height: bottom - top };
}

export function zonePath(samples, z) {
  const { top, height } = zoneBox(z);
  return samples
    .filter((p) => p.y >= top - 40 && p.y <= top + height + 40)
    .map((p) => ({ x: p.x / SCALE, y: (p.y - top) / SCALE }));
}
