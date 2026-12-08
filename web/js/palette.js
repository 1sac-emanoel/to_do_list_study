// Paleta de cores de cada tema literário, calculada na hora a partir das duas cores da marca.
// Função pura (sem DOM) para poder ser testada: toda combinação de texto e fundo passa pelo contraste mínimo da WCAG.

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) throw new Error(`cor inválida: ${hex}`);
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export const rgbToHex = (r, g, b) => `#${[r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('')}`;

export function hexToHsl(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  let s = 0;
  if (d) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return [h, s, l];
}

export function hslToHex(h, s, l) {
  h = ((h % 360) + 360) % 360;
  s = clamp(s, 0, 1);
  l = clamp(l, 0, 1);
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
}

export function mix(a, b, t) {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  return rgbToHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
}

export function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Escurece (dir = -1) ou clareia (dir = +1) a cor até alcançar o contraste `min` contra todos os fundos. */
export function ensure(color, backgrounds, min, dir) {
  const bgs = Array.isArray(backgrounds) ? backgrounds : [backgrounds];
  let [h, s, l] = hexToHsl(color);
  let out = color;
  for (let i = 0; i < 100 && !bgs.every((bg) => contrast(out, bg) >= min); i++) {
    l = clamp(l + dir * 0.01, 0, 1);
    out = hslToHex(h, s, l);
  }
  return out;
}

const WHITE = '#ffffff';
const BLACK = '#000000';
const readable = (bg, ink = '#14101c') => (contrast(WHITE, bg) >= contrast(ink, bg) ? WHITE : ink);

/** Texto sobre `bg` que passa em `min`: tenta primeiro branco ou o tom escuro e ajusta a cor de fundo se preciso. */
function pairOn(bg, min, dir) {
  let fill = bg;
  for (let i = 0; i < 100; i++) {
    const ink = readable(fill);
    if (contrast(ink, fill) >= min) return { fill, ink };
    const [h, s, l] = hexToHsl(fill);
    fill = hslToHex(h, s, clamp(l + dir * 0.01, 0, 1));
  }
  return { fill, ink: readable(fill) };
}

/**
 * Variáveis CSS do tema. `world.colors` = { primary, accent, paper, night }.
 * Garante: texto ≥ 7:1 · texto secundário, links, botões e avisos ≥ 4.5:1 · bordas de campo ≥ 3:1.
 */
export function deriveVars(colors, dark) {
  const [ph, ps] = hexToHsl(colors.primary);
  const [ah] = hexToHsl(colors.accent);
  const dir = dark ? 1 : -1; // no escuro as cores de destaque clareiam; no claro, escurecem

  const bg = dark ? colors.night : colors.paper;
  const surface = dark ? mix(bg, WHITE, 0.07) : mix(bg, WHITE, 0.65);
  const surface2 = dark ? mix(bg, WHITE, 0.13) : mix(bg, colors.primary, 0.1);
  const tintBase = dark ? mix(surface, colors.primary, 0.22) : mix(surface, colors.primary, 0.12);
  const lilacSoft = tintBase;
  const lilac = dark ? mix(surface, colors.primary, 0.42) : mix(surface, colors.primary, 0.32);

  const text = ensure(dark ? hslToHex(ph, 0.25, 0.94) : hslToHex(ph, 0.3, 0.12), [bg, surface, surface2, lilacSoft], 7, dark ? 1 : -1);
  const muted = ensure(dark ? hslToHex(ph, 0.18, 0.72) : hslToHex(ph, 0.14, 0.38), [bg, surface, surface2, lilacSoft, lilac], 4.5, dir);

  const bgs = [bg, surface, surface2, lilacSoft];
  const primaryText = ensure(colors.primary, bgs, 4.5, dir);
  const primaryStrong = ensure(dark ? hslToHex(ph, ps, 0.8) : hslToHex(ph, ps, 0.22), bgs, 4.5, dir);
  const accentText = ensure(colors.accent, bgs, 4.5, dir);
  const prim = pairOn(primaryText, 4.5, dir);
  const acc = pairOn(accentText, 4.5, dir);

  const line = ensure(mix(surface, colors.primary, dark ? 0.5 : 0.45), [surface, bg], 3, dark ? 1 : -1);
  const danger = ensure(dark ? '#ff6b8d' : '#c81e4b', bgs, 4.5, dir);
  const gold = ensure(dark ? '#e3b94f' : '#c9972b', [surface], 3, dir);
  const stone = dark ? mix(surface2, WHITE, 0.15) : mix(surface2, '#8a8070', 0.35);
  const ink = dark ? mix(bg, BLACK, 0.5) : hslToHex(ph, 0.3, 0.15);
  const deep = dark ? mix(bg, BLACK, 0.5) : hslToHex(ph, clamp(ps, 0, 0.7), 0.16);

  const glowColor = acc.fill;
  const [gr, gg, gb] = hexToRgb(glowColor);
  const glow = `rgba(${gr}, ${gg}, ${gb}, ${dark ? 0.3 : 0.42})`;
  const heroA = dark ? mix(bg, colors.primary, 0.45) : hslToHex(ph, clamp(ps, 0, 0.75), 0.22);
  const heroB = dark ? mix(bg, colors.primary, 0.7) : prim.fill;
  const heroC = dark ? mix(bg, colors.accent, 0.5) : mix(colors.primary, WHITE, 0.45);

  return {
    '--bg': bg, '--surface': surface, '--surface-2': surface2, '--text': text, '--muted': muted,
    '--primary': prim.fill, '--primary-strong': primaryStrong, '--primary-deep': deep, '--on-primary': prim.ink,
    '--lilac': lilac, '--lilac-soft': lilacSoft, '--line': line,
    '--accent': acc.fill, '--accent-soft': dark ? mix(surface, colors.accent, 0.25) : mix(surface, colors.accent, 0.18), '--on-accent': acc.ink,
    '--gold': gold, '--danger': danger, '--stone': stone, '--ink': ink,
    '--hero': `linear-gradient(135deg, ${heroA} 0%, ${heroB} 60%, ${heroC} 130%)`,
    '--glow': glow,
    '--edge': mix(surface, colors.primary, dark ? 0.35 : 0.22),
    '--edge-glow': dark ? `rgba(${hexToRgb(colors.primary).join(', ')}, 0.28)` : `rgba(${hexToRgb(colors.primary).join(', ')}, 0.16)`,
    '--shadow': dark
      ? `0 1px 2px rgba(0, 0, 0, 0.35), 0 12px 24px -14px rgba(0, 0, 0, 0.75), 0 18px 32px -24px ${glow}`
      : `0 1px 2px rgba(20, 16, 28, 0.07), 0 12px 24px -14px ${mix(colors.primary, BLACK, 0.2)}66, 0 18px 32px -22px ${glow}`,
    '--theme-color': surface,
    // usadas só pelos testes e pelas peças desenhadas em canvas
    '--ah': String(Math.round(ah)),
  };
}

/** Pares (texto, fundo, mínimo) que o tema precisa respeitar. Usado pelo teste de contraste. */
export function contrastPairs(v) {
  return [
    ['--text', '--bg', 7], ['--text', '--surface', 7], ['--text', '--surface-2', 7], ['--text', '--lilac-soft', 7],
    ['--muted', '--bg', 4.5], ['--muted', '--surface', 4.5], ['--muted', '--surface-2', 4.5], ['--muted', '--lilac-soft', 4.5],
    ['--primary', '--surface', 4.5], ['--primary', '--bg', 4.5], ['--primary', '--lilac-soft', 4.5],
    ['--primary-strong', '--surface', 4.5], ['--primary-strong', '--lilac-soft', 4.5],
    ['--accent', '--surface', 4.5], ['--accent', '--bg', 4.5],
    ['--on-primary', '--primary', 4.5], ['--on-accent', '--accent', 4.5],
    ['--danger', '--surface', 4.5], ['--danger', '--surface-2', 4.5],
    ['--line', '--surface', 3], ['--line', '--bg', 3],
  ];
}
