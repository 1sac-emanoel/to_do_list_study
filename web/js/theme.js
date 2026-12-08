// Aplica o tema literário escolhido: cores (calculadas em palette.js), ornamentos de cantos e meta theme-color.
import { deriveVars } from './palette.js';
import { cornerSet } from './pixel/ornaments.js';
import { worldById } from './worlds.js';

let applied = '';

export function applyTheme(worldId, dark) {
  const key = `${worldId}|${dark ? 1 : 0}`;
  if (key === applied) return;
  applied = key;
  const world = worldById(worldId);
  const vars = deriveVars(world.colors, dark);
  const root = document.documentElement;
  for (const [name, value] of Object.entries(vars)) {
    if (name !== '--theme-color' && name !== '--ah') root.style.setProperty(name, value);
  }
  const c = cornerSet(world.corner, vars['--line'], vars['--accent']);
  root.style.setProperty('--c-tl', c.tl);
  root.style.setProperty('--c-tr', c.tr);
  root.style.setProperty('--c-bl', c.bl);
  root.style.setProperty('--c-br', c.br);
  root.dataset.world = world.id;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', vars['--theme-color']);
}
