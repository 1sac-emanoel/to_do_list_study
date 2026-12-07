// Modo claro / escuro / automático (preferência só deste aparelho; não sincroniza).
const KEY = 'studyquest.mode';
export const MODES = ['auto', 'claro', 'escuro'];
export const MODE_LABEL = { auto: 'Automático', claro: 'Claro', escuro: 'Escuro' };

export function getMode() {
  try {
    const v = localStorage.getItem(KEY);
    return MODES.includes(v) ? v : 'auto';
  } catch { return 'auto'; }
}

export const isDark = () => document.documentElement.dataset.mode === 'escuro';

const systemDark = () => !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);

/** Aplica o modo ao <html>; devolve true se o visual efetivo mudou. */
export function applyMode() {
  const m = getMode();
  const dark = m === 'escuro' || (m === 'auto' && systemDark());
  const root = document.documentElement;
  const before = root.dataset.mode;
  root.dataset.mode = dark ? 'escuro' : 'claro';
  return before !== root.dataset.mode;
}

export function setMode(mode) {
  try { localStorage.setItem(KEY, mode); } catch { /* sem armazenamento: vale só nesta sessão */ }
  applyMode();
  window.dispatchEvent(new Event('studyquest:rerender'));
}

if (window.matchMedia) {
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (getMode() === 'auto' && applyMode()) window.dispatchEvent(new Event('studyquest:rerender'));
  });
}
