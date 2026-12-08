// Objetos "assinatura" de cada tema literário, desenhados por código (pixel art) e espalhados
// pelos cenários da trilha. (x, y) = centro da base; o objeto cresce para cima.
// `c` converte '#rrggbb' na cor do buffer; `img` é a imagem do cenário (set/rect/disc/line).

const line = (img, x0, y0, x1, y1, col) => {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i++) img.set(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), col);
};
const ell = (img, cx, cy, rx, ry, col) => {
  for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) if ((x * x) / (rx * rx + 0.3) + (y * y) / (ry * ry + 0.3) <= 1) img.set(cx + x, cy + y, col);
};

export const SIG = {
  // ---- Sherwood
  target: { w: 11, h: 15, draw(img, x, y, c) {
    img.rect(x - 4, y - 4, 1, 5, c('#6a4a2a')); img.rect(x + 4, y - 4, 1, 5, c('#6a4a2a')); img.rect(x - 4, y - 5, 9, 1, c('#8a5a32'));
    img.disc(x, y - 10, 5, c('#3a2a1a')); img.disc(x, y - 10, 4, c('#f4f1e6')); img.disc(x, y - 10, 3, c('#d94f4f')); img.disc(x, y - 10, 2, c('#f4f1e6')); img.disc(x, y - 10, 1, c('#d94f4f'));
    img.rect(x + 1, y - 11, 6, 1, c('#8a5a32')); img.set(x + 7, y - 12, c('#d94f4f')); img.set(x + 7, y - 10, c('#d94f4f'));
  } },
  // ---- Alice
  bigmush: { w: 13, h: 14, draw(img, x, y, c) {
    img.rect(x - 1, y - 6, 3, 7, c('#f4ecd8')); img.rect(x + 1, y - 6, 1, 7, c('#d8ccb0'));
    ell(img, x, y - 8, 6, 4, c('#c43c8a')); img.rect(x - 6, y - 7, 13, 1, c('#8a2a66'));
    for (const [dx, dy] of [[-3, -10], [1, -11], [3, -8], [-1, -8], [4, -10]]) { img.set(x + dx, y + dy, c('#ffffff')); img.set(x + dx + 1, y + dy, c('#ffffff')); }
  } },
  card: { w: 8, h: 14, draw(img, x, y, c) {
    img.rect(x - 3, y - 12, 7, 10, c('#2a1d3a')); img.rect(x - 2, y - 11, 5, 8, c('#fffaf0'));
    for (const [dx, dy] of [[-1, -9], [1, -9], [-2, -8], [0, -8], [2, -8], [-1, -7], [1, -7], [0, -6]]) img.set(x + dx, y + dy, c('#d02a4a'));
    img.rect(x - 2, y - 2, 1, 3, c('#2a1d3a')); img.rect(x + 2, y - 2, 1, 3, c('#2a1d3a'));
  } },
  teapot: { w: 11, h: 10, draw(img, x, y, c) {
    img.rect(x - 4, y - 2, 9, 3, c('#8a5a32')); img.rect(x - 4, y - 3, 9, 1, c('#a8743e'));
    ell(img, x, y - 6, 3, 3, c('#f4a3c8')); img.rect(x - 1, y - 10, 3, 1, c('#d9709e')); img.rect(x - 3, y - 6, 7, 1, c('#fff3a0'));
    line(img, x + 3, y - 7, x + 5, y - 9, c('#f4a3c8')); line(img, x - 3, y - 7, x - 5, y - 5, c('#f4a3c8')); img.set(x - 5, y - 6, c('#f4a3c8'));
  } },
  // ---- Oz
  poppy: { w: 9, h: 8, draw(img, x, y, c) {
    for (const dx of [-3, 0, 3]) { const h = dx === 0 ? 7 : 5; img.rect(x + dx, y - h, 1, h + 1, c('#2f8a3a')); img.disc(x + dx, y - h - 1, 1, c('#e02a3a')); img.set(x + dx, y - h - 1, c('#2a1d3a')); }
  } },
  emerald: { w: 11, h: 22, draw(img, x, y, c) {
    img.rect(x - 4, y - 12, 9, 13, c('#2fbf7a')); img.rect(x - 4, y - 12, 2, 13, c('#58e8a0')); img.rect(x + 3, y - 12, 2, 13, c('#1a8a56'));
    img.rect(x - 3, y - 16, 7, 4, c('#2fbf7a')); img.rect(x - 1, y - 20, 3, 4, c('#58e8a0')); img.set(x, y - 22, c('#f4ffd0')); img.set(x, y - 21, c('#f4ffd0'));
    for (const dy of [-10, -6, -3]) { img.rect(x - 1, y + dy, 1, 2, c('#d9fff0')); img.rect(x + 1, y + dy, 1, 2, c('#d9fff0')); }
    img.rect(x - 1, y - 2, 3, 3, c('#14583a'));
  } },
  pole: { w: 11, h: 17, draw(img, x, y, c) {
    img.rect(x, y - 14, 1, 15, c('#8a5a32')); img.rect(x - 4, y - 10, 9, 1, c('#8a5a32'));
    img.rect(x - 2, y - 9, 5, 4, c('#6a7ab0')); img.rect(x - 2, y - 13, 5, 3, c('#e6cf8a')); img.rect(x - 3, y - 14, 7, 1, c('#3a5a9a')); img.rect(x - 1, y - 16, 3, 2, c('#3a5a9a'));
    for (const dx of [-5, 5]) img.rect(x + dx, y - 9, 1, 2, c('#d9b24a'));
  } },
  // ---- Mosqueteiros
  banner: { w: 9, h: 20, draw(img, x, y, c) {
    img.rect(x - 4, y - 18, 1, 19, c('#8a5a32')); img.rect(x - 3, y - 18, 8, 7, c('#2f4f9a')); img.rect(x - 3, y - 18, 8, 1, c('#e0b64c')); img.rect(x - 3, y - 12, 8, 1, c('#e0b64c'));
    img.rect(x, y - 16, 2, 4, c('#e0b64c')); img.rect(x - 1, y - 15, 1, 2, c('#e0b64c')); img.rect(x + 2, y - 15, 1, 2, c('#e0b64c')); img.set(x - 4, y - 19, c('#e0b64c'));
  } },
  barrel: { w: 8, h: 9, draw(img, x, y, c) {
    ell(img, x, y - 4, 4, 4, c('#8a5a32')); img.rect(x - 4, y - 6, 9, 1, c('#4a3a2a')); img.rect(x - 4, y - 2, 9, 1, c('#4a3a2a')); img.rect(x - 2, y - 7, 1, 7, c('#a8743e'));
  } },
  swords: { w: 11, h: 14, draw(img, x, y, c) {
    line(img, x - 4, y - 12, x - 2, y, c('#dbe3ee')); line(img, x + 4, y - 12, x + 2, y, c('#aab4c4'));
    img.rect(x - 6, y - 5, 5, 1, c('#e0b64c')); img.rect(x + 2, y - 5, 5, 1, c('#e0b64c'));
  } },
  // ---- Dom Quixote
  windmill: { w: 21, h: 26, draw(img, x, y, c) {
    for (let i = 0; i < 14; i++) { const half = 5 - Math.floor(i / 4); img.rect(x - half, y - i, half * 2 + 1, 1, c(i % 5 === 4 ? '#c8bca0' : '#f4ecd8')); img.set(x + half, y - i, c('#b8aa8a')); }
    img.rect(x - 1, y - 3, 3, 4, c('#6a4a2a'));
    img.rect(x - 4, y - 16, 9, 3, c('#8a5a32')); img.rect(x - 2, y - 18, 5, 2, c('#6a4a2a'));
    line(img, x, y - 15, x - 9, y - 25, c('#6a4a2a')); line(img, x, y - 15, x + 9, y - 5, c('#6a4a2a'));
    line(img, x, y - 15, x + 9, y - 25, c('#6a4a2a')); line(img, x, y - 15, x - 9, y - 5, c('#6a4a2a'));
    for (const [sx, sy] of [[-9, -25], [9, -25], [9, -5], [-9, -5]]) img.rect(Math.min(x + sx, x + sx - Math.sign(sx) * 2), y + sy, 3, 2, c('#fbf7ee'));
  } },
  haystack: { w: 11, h: 9, draw(img, x, y, c) {
    ell(img, x, y - 3, 5, 4, c('#e0b84a')); img.rect(x - 5, y - 1, 11, 2, c('#e0b84a')); for (let i = -4; i <= 4; i += 2) img.set(x + i, y - 3 + (i & 1), c('#b88a1f')); img.rect(x - 5, y + 1, 11, 1, c('#b88a1f'));
  } },
  olive: { w: 11, h: 14, draw(img, x, y, c) {
    line(img, x, y, x - 1, y - 6, c('#5a4a3a')); line(img, x - 1, y - 6, x + 1, y - 8, c('#5a4a3a')); img.rect(x - 1, y - 4, 3, 5, c('#5a4a3a'));
    for (const [dx, dy, r] of [[-3, -9, 3], [3, -9, 3], [0, -12, 3], [0, -8, 3]]) ell(img, x + dx, y + dy, r + 1, r, c('#8a9a6a'));
    for (const [dx, dy] of [[-4, -9], [2, -11], [4, -8]]) img.set(x + dx, y + dy, c('#5a6a3a'));
  } },
  // ---- Sherlock
  gaslamp: { w: 7, h: 20, draw(img, x, y, c) {
    img.rect(x - 1, y - 2, 3, 3, c('#2b2b3a')); img.rect(x, y - 15, 1, 14, c('#2b2b3a')); img.rect(x - 2, y - 19, 5, 4, c('#ffe08a')); img.rect(x - 2, y - 20, 5, 1, c('#2b2b3a')); img.rect(x - 2, y - 15, 5, 1, c('#2b2b3a'));
    img.set(x, y - 18, c('#fffbe0')); img.set(x - 3, y - 17, c('#fff3a0')); img.set(x + 3, y - 17, c('#fff3a0'));
  } },
  chimney: { w: 9, h: 16, draw(img, x, y, c) {
    img.rect(x - 3, y - 12, 7, 13, c('#9a4a3a')); for (let j = 0; j < 13; j += 3) img.rect(x - 3, y - 12 + j, 7, 1, c('#6a2f26')); img.rect(x - 4, y - 14, 9, 2, c('#5a4a4a'));
    img.disc(x, y - 17, 2, c('#c9c9d0')); img.set(x + 2, y - 19, c('#dcdce4'));
  } },
  crate: { w: 8, h: 8, draw(img, x, y, c) {
    img.rect(x - 3, y - 6, 7, 7, c('#a8743e')); img.rect(x - 3, y - 6, 7, 1, c('#6a4a2a')); img.rect(x - 3, y, 7, 1, c('#6a4a2a')); line(img, x - 3, y - 5, x + 3, y - 1, c('#6a4a2a')); line(img, x + 3, y - 5, x - 3, y - 1, c('#6a4a2a'));
  } },
  // ---- Drácula
  tomb: { w: 8, h: 12, draw(img, x, y, c) {
    img.rect(x - 3, y - 8, 7, 9, c('#9a98a8')); ell(img, x, y - 8, 3, 2, c('#9a98a8')); img.rect(x - 3, y - 8, 1, 9, c('#c0bece')); img.rect(x + 3, y - 8, 1, 9, c('#6a687a'));
    img.rect(x, y - 9, 1, 5, c('#4a485a')); img.rect(x - 1, y - 7, 3, 1, c('#4a485a')); img.rect(x - 4, y + 1, 9, 1, c('#5a586a'));
  } },
  coffin: { w: 9, h: 14, draw(img, x, y, c) {
    for (let i = 0; i < 13; i++) { const half = i < 3 ? 1 + i : i > 9 ? 4 - (i - 9) : 3; img.rect(x - half, y - 13 + i, half * 2 + 1, 1, c('#5a3a26')); }
    img.rect(x - 1, y - 10, 3, 1, c('#e0b64c')); img.rect(x, y - 11, 1, 4, c('#e0b64c')); img.rect(x - 3, y - 8, 1, 7, c('#7a5238'));
  } },
  castle: { w: 13, h: 22, draw(img, x, y, c) {
    img.rect(x - 5, y - 14, 11, 15, c('#6a6684')); img.rect(x - 5, y - 14, 3, 15, c('#8a86a4')); img.rect(x + 3, y - 14, 3, 15, c('#4a4664'));
    for (const dx of [-5, -2, 1, 4]) img.rect(x + dx, y - 17, 2, 3, c('#6a6684'));
    img.rect(x - 2, y - 20, 5, 6, c('#4a4664')); img.rect(x - 1, y - 22, 3, 2, c('#3a3654'));
    img.rect(x - 1, y - 9, 2, 3, c('#ffd84a')); img.rect(x - 1, y - 2, 3, 3, c('#2a2640')); img.rect(x, y - 18, 1, 2, c('#ffd84a'));
  } },
  // ---- Vinte Mil Léguas
  coral: { w: 11, h: 12, draw(img, x, y, c) {
    for (const [dx, h, col] of [[-3, 7, '#f4709a'], [0, 10, '#ff8a5a'], [3, 6, '#f4709a']]) { img.rect(x + dx, y - h, 1, h + 1, c(col)); img.set(x + dx - 1, y - h + 2, c(col)); img.set(x + dx + 1, y - h + 4, c(col)); img.set(x + dx - 1, y - h + 1, c(col)); }
    img.rect(x - 4, y, 9, 1, c('#c0507a'));
  } },
  seaweed: { w: 7, h: 14, draw(img, x, y, c) {
    for (const dx of [-2, 1, 3]) for (let i = 0; i < 11 - Math.abs(dx); i++) img.set(x + dx + Math.round(Math.sin(i * 0.9 + dx) * 1.2), y - i, c(i % 3 ? '#2fa05a' : '#58c878'));
  } },
  anchor: { w: 11, h: 14, draw(img, x, y, c) {
    img.rect(x, y - 12, 1, 12, c('#4a5a6a')); img.rect(x - 2, y - 10, 5, 1, c('#4a5a6a')); img.disc(x, y - 13, 1, c('#6a7a8a'));
    line(img, x - 5, y - 5, x - 1, y, c('#4a5a6a')); line(img, x + 5, y - 5, x + 1, y, c('#4a5a6a')); img.set(x - 5, y - 6, c('#4a5a6a')); img.set(x + 5, y - 6, c('#4a5a6a'));
  } },
  // ---- Odisseia
  column: { w: 9, h: 18, draw(img, x, y, c) {
    img.rect(x - 4, y - 2, 9, 3, c('#e8e4da')); img.rect(x - 3, y - 14, 7, 12, c('#f4f1ea')); for (const dx of [-1, 1]) img.rect(x + dx, y - 14, 1, 12, c('#d8d2c4')); img.rect(x + 3, y - 14, 1, 12, c('#c0baac'));
    img.rect(x - 4, y - 16, 9, 2, c('#e8e4da')); img.set(x - 4, y - 17, c('#e8e4da')); img.set(x + 4, y - 17, c('#e8e4da')); img.set(x + 2, y - 18, c('#e8e4da'));
  } },
  amphora: { w: 9, h: 14, draw(img, x, y, c) {
    ell(img, x, y - 5, 3, 4, c('#c8602f')); img.rect(x - 1, y - 12, 3, 4, c('#c8602f')); img.rect(x - 2, y - 13, 5, 1, c('#8a3a1a')); img.rect(x - 3, y - 6, 7, 1, c('#2b1d3a')); img.rect(x - 1, y, 3, 1, c('#8a3a1a'));
    line(img, x - 4, y - 11, x - 3, y - 6, c('#a84a22')); line(img, x + 4, y - 11, x + 3, y - 6, c('#a84a22')); img.rect(x - 2, y - 4, 2, 3, c('#e0884a'));
  } },
  cypress: { w: 7, h: 20, draw(img, x, y, c) {
    ell(img, x, y - 10, 3, 9, c('#2f5a3a')); img.rect(x, y - 2, 1, 3, c('#5a4a3a')); img.rect(x - 2, y - 14, 1, 8, c('#1f4a2e')); img.rect(x + 1, y - 17, 2, 10, c('#3f7a4a'));
  } },
  // ---- Rei Arthur
  swordstone: { w: 11, h: 15, draw(img, x, y, c) {
    ell(img, x, y - 3, 5, 3, c('#8a8aa0')); img.rect(x - 5, y - 2, 11, 3, c('#8a8aa0')); img.rect(x - 4, y - 5, 4, 1, c('#aeaec4')); img.rect(x + 3, y - 1, 3, 2, c('#5a5a70'));
    img.rect(x, y - 13, 1, 9, c('#e6edf5')); img.rect(x - 2, y - 10, 5, 1, c('#e0b64c')); img.set(x, y - 14, c('#e0b64c'));
  } },
  turret: { w: 11, h: 22, draw(img, x, y, c) {
    img.rect(x - 4, y - 13, 9, 14, c('#9a9ab0')); img.rect(x - 4, y - 13, 2, 14, c('#bcbcd0')); img.rect(x + 3, y - 13, 2, 14, c('#6a6a84'));
    for (const dx of [-4, -1, 2]) img.rect(x + dx, y - 15, 2, 2, c('#9a9ab0')); img.rect(x, y - 21, 1, 7, c('#6a4a2a')); img.rect(x + 1, y - 21, 4, 3, c('#b8202f')); img.rect(x - 1, y - 9, 3, 3, c('#3a3a5a')); img.rect(x - 1, y - 2, 3, 3, c('#4a3a2a'));
  } },
  standing: { w: 13, h: 14, draw(img, x, y, c) {
    img.rect(x - 5, y - 11, 3, 12, c('#9a9ab0')); img.rect(x - 5, y - 11, 1, 12, c('#bcbcd0')); img.rect(x - 3, y - 10, 1, 10, c('#6a6a84'));
    img.rect(x + 2, y - 8, 4, 9, c('#8a8aa0')); img.rect(x + 2, y - 8, 1, 9, c('#aeaec4')); img.rect(x - 1, y - 13, 3, 2, c('#7a7a94'));
  } },
};
