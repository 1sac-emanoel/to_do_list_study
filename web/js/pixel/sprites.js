// Sprites 16x16 em pixel art, desenhados à mão com letras (uma letra = uma cor da paleta do sprite).
// "." é transparente. Variantes (gnomo, yeti) reaproveitam a grade trocando só as cores.

const O = '#2b1d3a';

const BASE = {
  arqueiro: {
    pal: { o: O, g: '#4c9a52', G: '#2f6b3a', s: '#f2c9a0', S: '#d9a679', b: '#9a6232', B: '#6b4423', w: '#f4f1e6', r: '#d94f4f' },
    rows: [
      '......oooo......',
      '.....oggggo.....',
      '....oggGGggo....',
      '...oggssssGgo...',
      '...ogsosossGo.b.',
      '...ogsssSssGobbw',
      '....oossssoo.bw.',
      '...obgggGGgo.bw.',
      '..obbggGGGgobbw.',
      '..ob.gBBBBg.b.w.',
      '....ogGGGGgo.bb.',
      '....ogg..ggo.bw.',
      '....oss..sso..b.',
      '....oBB..BBo....',
      '...oBBB..BBBo...',
      '................',
    ],
  },
  coruja: {
    pal: { o: O, b: '#8a5a3a', B: '#5f3b25', c: '#d9b48a', w: '#fff7e6', y: '#f5b942', k: '#2b1d3a' },
    rows: [
      '................',
      '...oo......oo...',
      '..obBo....oBbo..',
      '..obbBoooBbbo...',
      '..obbbbbbbbbo...',
      '.obbwwbbbwwbbo..',
      '.obwwkbbbkwwbo..',
      '.obwwwbyybwwbo..',
      '.obbbbbbbbbbbo..',
      '..obcccbbcccbo..',
      '..obcbcbbcbcbo..',
      '..obcccbbcccbo..',
      '...obbbbbbbbo...',
      '....oBByyBBo....',
      '....oy.oo.yo....',
      '................',
    ],
  },
  grifo: {
    pal: { o: O, y: '#f2c14e', Y: '#c8922b', w: '#fff3d0', r: '#b8452e', R: '#8a2f20', b: '#e8a33d', k: '#2b1d3a' },
    rows: [
      '................',
      '...ooo..........',
      '..owwwo.....oo..',
      '..owkwwo...orRo.',
      '.obbbwwwo.orRRo.',
      '.ooobwwwwoRRRRo.',
      '...oyyyyyyyRRro.',
      '..oYyyyyyyyyoro.',
      '..oYyyyyyyyyyo..',
      '.oYbyyyyyyyyYo..',
      '.oYbyyyyyyyYo...',
      '..oYYyyyyYYo.oo.',
      '..obbo.obbo.oyo.',
      '..obbo.obbo..oo.',
      '.obbbo.obbbo....',
      '................',
    ],
  },
  fada: {
    pal: { o: O, w: '#e9fbff', W: '#bff0ff', p: '#f48fc4', P: '#c25a9a', s: '#f6d3b3', h: '#f2d56b', g: '#55c9a6' },
    rows: [
      '.......hh.......',
      '......ohhho.....',
      '..oo..ohhho..oo.',
      '.owWo.osssoowWo.',
      'owWWWosossooWWWo',
      '.owWWWoosssoWWWo',
      '..owWWpoppopWWo.',
      '...oowpppppwoo..',
      '.....oppPPppo...',
      '.....opppPppo...',
      '......oppPpo....',
      '......opppPo....',
      '.......ggoo.....',
      '.......sosso....',
      '.......o..o.....',
      '................',
    ],
  },
  sapo: {
    pal: { o: O, g: '#6cbf4a', G: '#3f8f2f', l: '#b6e28a', w: '#ffffff', k: '#2b1d3a', r: '#e0605a', y: '#f5d142' },
    rows: [
      '................',
      '................',
      '..ooo......ooo..',
      '.owwwo....owwwo.',
      '.owkwo....owkwo.',
      '.oggggoooogggo..',
      '.oggggggggggGo..',
      'oggggggggggggGo.',
      'ogggkgggggkgggGo',
      'ogggggrrrrggggGo',
      'ogllgggrrgggllGo',
      'oglllgggggglllGo',
      '.ogllllyyllllGo.',
      '..oGGoo..ooGGo..',
      '.oGGGo....oGGGo.',
      '................',
    ],
  },
  ogro: {
    pal: { o: O, g: '#8fb35a', G: '#5f8038', s: '#c9d99a', b: '#8a5a3a', B: '#5f3b25', w: '#fff7e6', k: '#2b1d3a', r: '#d94f4f' },
    rows: [
      '................',
      '....oooooooo....',
      '...oGGggggGGo...',
      '..oGggggggggGo..',
      '..oGgwkggkwgGo..',
      '.oogggggggggGoo.',
      '.ogggoowwoogggo.',
      '..ogggwgggwggo..',
      '...oGggggggGo...',
      '..obbbbbbbbbbo..',
      '.ogbBBBbbBBBbgo.',
      '.ogbBBBbbBBBbgo.',
      '.oGobBBBBBBboGo.',
      '...oBBo..oBBo...',
      '..oBBBo..oBBBo..',
      '................',
    ],
  },
  mago: {
    pal: { o: O, h: '#5b3fb0', H: '#3e2a85', y: '#f5c542', s: '#f2c9a0', w: '#f4f1e6', W: '#c9c2d9', r: '#6d4bc2', R: '#4a3290', b: '#9a6232', c: '#6fe3ff' },
    rows: [
      '.......oo.......',
      '......ohHo......',
      '......ohhHo.....',
      '.....ohhyhHo..c.',
      '....ohhhhhHHo.c.',
      '..oohhhhhhhhHoob',
      '...ossssssssob..',
      '...osowsswosob..',
      '...oswwwwwwsob..',
      '....owwwwwwoob..',
      '...orrrrrrrrob..',
      '..orrRrrrrRrsob.',
      '..orrRrrrrRrobb.',
      '...orrRRRRrrob..',
      '...orrrRRrrrob..',
      '....oooooooo.b..',
    ],
  },
  dragao: {
    pal: { o: O, g: '#58b36a', G: '#2f7a45', l: '#e7f3a6', r: '#e0603a', y: '#f5b942', w: '#ffffff', k: '#2b1d3a', t: '#d94f4f' },
    rows: [
      '..........oo....',
      '.....oo..ogGo...',
      '....oGGo.ogko...',
      '...ogggGoggggo..',
      '..oggggggggwyo..',
      '..ogkggggggggoy.',
      '.oogggggoGoogrro',
      '.oGgglllgGGggyyr',
      'oGGgglllggoo.oy.',
      'oggglllllgo.....',
      'ogGgllllggo.....',
      '.oGggllgggoo....',
      '..oGgggGGoGGo...',
      '...ogo.oGo.ogo..',
      '...ooo..oo..oo..',
      '................',
    ],
  },
  unicornio: {
    pal: { o: O, w: '#fdf9ff', W: '#e3d8f5', p: '#f48fc4', v: '#a78bfa', y: '#f5d142', k: '#2b1d3a', c: '#7dd8f0' },
    rows: [
      '.........y......',
      '........yyo.....',
      '.......oyyo.....',
      '......owwwoo....',
      '.....owwkwwpo...',
      '..oo.owwwwwpvo..',
      '.ovpoowwwwwwo...',
      '.opvvowWwwwwo...',
      '.opvwwwWwwwwo...',
      '..oowwwwwwwwo...',
      '...owwwwwwwwo...',
      '...owwWwwwWwo...',
      '...owo.ow.owo...',
      '...owo.ow.owo...',
      '...oWo.oW.oWo...',
      '....o...o..o....',
    ],
  },
  fenix: {
    pal: { o: O, r: '#e5483a', R: '#b8281f', y: '#f5b942', Y: '#ffe08a', w: '#fff3c4', k: '#2b1d3a', b: '#f08a2b' },
    rows: [
      '.....y..........',
      '....yry.........',
      '....orro........',
      '...orbrro.......',
      '...orrkrro......',
      '...orrrrYyo.....',
      '.ooorrrrrYyo....',
      'orbrrrrrrro.....',
      'obbbrrrrrro.oo..',
      'orrbbrrrrro.ooo.',
      '.orrbbrrroobbyo.',
      '..orrrbbrrbbyyo.',
      '...ooorrRRbyyYo.',
      '.....oRRRoybYo..',
      '....oyo.oYo.o...',
      '....oo...oo.....',
    ],
  },
  tomo: {
    pal: { o: O, p: '#7a3fb0', P: '#4f2a80', y: '#f2c14e', w: '#fff7e6', W: '#e8dcc0', k: '#2b1d3a', c: '#7dd8f0' },
    rows: [
      '...c........c...',
      '................',
      '.ooooooooooooo..',
      '.oppppppppppPwo.',
      '.opyPPPPPPPPPwo.',
      '.opPwwPPPwwPPwo.',
      '.opPwkPPPwkPPwo.',
      '.opPPPPPPPPPPwo.',
      '.opPPPPyyPPPPwo.',
      '.opPPPyyyyPPPwo.',
      '.opPPPPPPPPPPwo.',
      '.opppppppppPPwo.',
      '.ooooooooooooo..',
      '..oWWWWWWWWWWo..',
      '..oo..oooo..oo..',
      '................',
    ],
  },
};

// Variações de cor (mesma grade).
const VARIANTS = {
  gnomo: { from: 'mago', pal: { h: '#c9402f', H: '#8f2a1f', y: '#f5c542', r: '#3f7f56', R: '#2c5a3c', w: '#f4f1e6', c: '#f5b942' } },
  yeti: { from: 'ogro', pal: { g: '#f1f6ff', G: '#b9cdea', s: '#ffffff', b: '#6aa7d6', B: '#3f78a8', r: '#7dd8f0' } },
};

export const SPRITE_IDS = [...Object.keys(BASE), ...Object.keys(VARIANTS)];

export function spriteDef(id) {
  if (BASE[id]) return BASE[id];
  const v = VARIANTS[id];
  if (v) return { rows: BASE[v.from].rows, pal: { ...BASE[v.from].pal, ...v.pal } };
  return null;
}

const urlCache = new Map();
const SIZE = 16;

/** Desenha o sprite no contexto 2D (x, y = canto superior esquerdo; escala inteira). */
export function drawSprite(ctx, id, x = 0, y = 0, scale = 1, { flip = false } = {}) {
  const def = spriteDef(id);
  if (!def) return;
  def.rows.forEach((row, ry) => {
    for (let rx = 0; rx < row.length && rx < SIZE; rx++) {
      const c = row[rx];
      const color = def.pal[c];
      if (c === '.' || !color) continue;
      ctx.fillStyle = color;
      const px = flip ? SIZE - 1 - rx : rx;
      ctx.fillRect(x + px * scale, y + ry * scale, scale, scale);
    }
  });
}

/** Sprite como imagem (data URL, 16x16, ampliada pelo CSS com image-rendering: pixelated). */
export function spriteURL(id) {
  if (urlCache.has(id)) return urlCache.get(id);
  const c = document.createElement('canvas');
  c.width = SIZE; c.height = SIZE;
  drawSprite(c.getContext('2d'), id);
  const url = c.toDataURL('image/png');
  urlCache.set(id, url);
  return url;
}

/** Verificação usada nos testes/pré-visualização: toda linha com 16 colunas, letras existentes na paleta. */
export function validateSprites() {
  const problems = [];
  for (const id of SPRITE_IDS) {
    const def = spriteDef(id);
    if (def.rows.length !== SIZE) problems.push(`${id}: ${def.rows.length} linhas`);
    def.rows.forEach((row, i) => {
      if (row.length !== SIZE) problems.push(`${id} linha ${i}: ${row.length} colunas`);
      for (const c of row) if (c !== '.' && !def.pal[c]) problems.push(`${id} linha ${i}: letra ${c} sem cor`);
    });
  }
  return problems;
}
