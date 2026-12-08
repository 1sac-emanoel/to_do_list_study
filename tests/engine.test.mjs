// Confere que web/js/engine.js dá os mesmos resultados que studyquest/engine.py.
// Rodar com:  node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  addDays, levelInfo, secNeeded, streaks, performanceIndex, weekdayMon0, fmtHM, fmtHMS, fmtHours, fmtRemaining,
} from '../web/js/engine.js';

const cases = JSON.parse(readFileSync(new URL('./fixtures/parity.json', import.meta.url), 'utf8'));

const close = (a, b, msg) => {
  if (a === null || b === null) return assert.equal(a, b, msg);
  assert.ok(Math.abs(a - b) < 1e-9, `${msg}: ${a} != ${b}`);
};

for (const c of cases) {
  test(`paridade com Python: ${c.name}`, () => {
    const ctx = { totals: c.totals, tasks: c.tasks, minSec: c.minSec, goalSec: c.goalSec };

    const lvl = levelInfo(c.totalSec, c.step, 50);
    assert.equal(lvl.level, c.expected.level.level, 'nível');
    assert.equal(lvl.maxed, c.expected.level.maxed, 'maxed');
    close(lvl.progress, c.expected.level.progress, 'progresso');
    close(lvl.hoursToNext, c.expected.level.hoursToNext, 'horas p/ próximo');

    assert.deepEqual(streaks(c.totals, c.minSec, c.today), c.expected.streak, 'ofensiva');

    const idx = performanceIndex(ctx, c.today);
    assert.equal(idx.index, c.expected.index.index, 'índice');
    assert.equal(idx.label, c.expected.index.label, 'rótulo');
    close(idx.parts.consistency, c.expected.index.parts.consistency, 'constância');
    close(idx.parts.goal, c.expected.index.parts.goal, 'meta');
    close(idx.parts.tasks, c.expected.index.parts.tasks, 'tarefas');

    const prev = performanceIndex(ctx, addDays(c.today, -7));
    assert.equal(prev.index, c.expected.indexPrev.index, 'índice anterior');
  });
}

test('limiares de nível (curva (N−1)^1,5)', () => {
  assert.equal(secNeeded(1), 0);
  assert.equal(secNeeded(2, 1) / 3600, 1);
  assert.equal(secNeeded(5, 1) / 3600, 8);
  assert.equal(secNeeded(50, 0.5) / 3600, 171.5);
  assert.equal(levelInfo(0.5 * 3600 - 1).level, 1);
  assert.equal(levelInfo(0.5 * 3600).level, 2);
  assert.equal(levelInfo(13.5 * 3600 - 1).level, 9);
  assert.equal(levelInfo(13.5 * 3600).level, 10);
  assert.equal(levelInfo(1e9).level, 50);
  assert.ok(Number.isInteger(secNeeded(17, 0.5)));
});

test('datas e formatação', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(weekdayMon0('2026-12-07'), 0); // segunda-feira
  assert.equal(fmtHMS(3725), '01:02:05');
  assert.equal(fmtHM(4800), '1h20');
  assert.equal(fmtHM(2700), '45min');
  assert.equal(fmtHours(2.5), '2,5h');
  assert.equal(fmtHM(12), '12s');
  assert.equal(fmtHM(0), '0min');
  assert.equal(fmtRemaining(0.002), '1 min');
  assert.equal(fmtRemaining(0.5), '30 min');
  assert.equal(fmtRemaining(2.5), '2,5h');
});

test('weekStart: semana de segunda a domingo', async () => {
  const { weekStart } = await import('../web/js/engine.js');
  assert.equal(weekStart('2026-12-07'), '2026-12-07'); // segunda
  assert.equal(weekStart('2026-12-13'), '2026-12-07'); // domingo
  assert.equal(weekStart('2026-12-14'), '2026-12-14');
  assert.equal(weekStart('2027-01-01'), '2026-12-28'); // vira o ano
});
