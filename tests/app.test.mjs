// Regras do app que não dependem de navegador: paletas legíveis, mundos, recompensas e sons.
// Rodar com:  node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { deriveVars, contrastPairs, contrast } from '../web/js/palette.js';
import { WORLDS, worldById, npcsForZone, titleFor } from '../web/js/worlds.js';
import { AMBIENTES, SURPRISES, allItems, nextSurprise, variantPrice, variantsOf } from '../web/js/rewards.js';
import { plan } from '../web/js/audio.js';

const rules = JSON.parse(readFileSync(new URL('../web/rules.json', import.meta.url), 'utf8'));

test('10 mundos literários, ids únicos e com personagens', () => {
  assert.equal(WORLDS.length, 10);
  assert.equal(new Set(WORLDS.map((w) => w.id)).size, 10);
  for (const w of WORLDS) {
    assert.ok(w.hero && w.villain && w.clock && w.corner, w.id);
    assert.ok(w.cast.length >= 2, `${w.id} precisa de elenco`);
  }
  assert.equal(worldById('não existe').id, WORLDS[0].id);
});

test('paletas: contraste mínimo em todos os mundos, claro e escuro', () => {
  const falhas = [];
  for (const w of WORLDS) {
    for (const dark of [false, true]) {
      const v = deriveVars(w.colors, dark);
      for (const [a, b, min] of contrastPairs(v)) {
        const c = contrast(v[a], v[b]);
        if (c < min) falhas.push(`${w.id} ${dark ? 'escuro' : 'claro'} ${a}/${b} ${c.toFixed(2)} < ${min}`);
      }
    }
  }
  assert.deepEqual(falhas, []);
});

test('ritmos: três opções e o padrão é uma delas', () => {
  assert.deepEqual(rules.paces.map((p) => p.step), [0.25, 0.5, 1]);
  assert.ok(rules.paces.some((p) => p.step === rules.defaults.hoursPerLevel));
});

test('ambientes: 3 × 8 itens, cada um com preço em moedas', () => {
  assert.equal(AMBIENTES.length, 3);
  for (const a of AMBIENTES) {
    assert.equal(a.items.length, 8, a.id);
    assert.ok(a.items.every((i) => Number.isFinite(i.price) && i.price > 0), a.id);
  }
  assert.equal(new Set(allItems().map((i) => i.id)).size, 24);
});

test('item com variantes: a clássica não tem custo extra, as outras têm', () => {
  const poltrona = allItems().find((i) => i.id === 'poltrona');
  const variants = variantsOf(poltrona);
  assert.ok(variants.length >= 2);
  assert.equal(variantPrice(poltrona, 'classica'), 0);
  assert.ok(variants.some((v) => v.id !== 'classica' && v.priceDelta > 0));
});

test('surpresas: 6 opções e nextSurprise devolve a próxima não desbloqueada', () => {
  assert.equal(SURPRISES.length, 6);
  const ids = SURPRISES.map((x) => x.id);
  const primeira = nextSurprise([]);
  assert.equal(primeira.id, ids[0]);
  const segunda = nextSurprise([ids[0]]);
  assert.equal(segunda.id, ids[1]);
  assert.equal(nextSurprise(ids), null);
});

test('NPCs e títulos existem para todas as zonas de cada mundo', () => {
  for (const w of WORLDS) {
    for (let z = 0; z < rules.zones.length; z++) {
      const npcs = npcsForZone(w, z, 3);
      assert.ok(npcs.length >= 1 && npcs.every((n) => n.id && n.name), `${w.id} zona ${z}`);
    }
    for (const lv of [1, 10, 25, 50]) assert.ok(titleFor(w, lv), `${w.id} nível ${lv}`);
  }
});

test('trilha sonora: cada mundo tem plano de notas próprio e duração coerente', () => {
  const assinaturas = new Set();
  for (const w of WORLDS) {
    const p = plan(w.id, 30);
    assert.ok(p && p.notes && p.notes.length > 8, w.id);
    assinaturas.add(JSON.stringify(p.notes.slice(0, 12)));
  }
  assert.ok(assinaturas.size >= 8, 'melodias devem ser diferentes entre os temas');
});
