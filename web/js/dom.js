// Pequenos helpers para montar elementos sem framework e sem innerHTML
// (textos do usuário entram sempre como nós de texto, nunca como HTML).

const SVG_NS = 'http://www.w3.org/2000/svg';

function applyProps(el, props, isSvg) {
  for (const [key, value] of Object.entries(props || {})) {
    if (value == null || value === false) continue;
    if (key === 'class') el.setAttribute('class', value);
    else if (key === 'style' && typeof value === 'object') {
      for (const [prop, val] of Object.entries(value)) {
        if (prop.startsWith('--')) el.style.setProperty(prop, val);
        else el.style[prop] = val;
      }
    }
    else if (key.startsWith('on') && typeof value === 'function') {
      el.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (key === 'value' && !isSvg) el.value = value;
    else if (key === 'checked' && !isSvg) el.checked = !!value;
    else if (value === true) el.setAttribute(key, '');
    else el.setAttribute(key, value);
  }
}

function appendChildren(el, children) {
  for (const child of children.flat(Infinity)) {
    if (child == null || child === false) continue;
    el.append(child.nodeType ? child : document.createTextNode(String(child)));
  }
}

/** h('div', {class: 'card', onClick: fn}, 'texto', outroNo) */
export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  applyProps(el, props, false);
  appendChildren(el, children);
  return el;
}

/** Igual ao h(), para elementos SVG. */
export function s(tag, props, ...children) {
  const el = document.createElementNS(SVG_NS, tag);
  applyProps(el, props, true);
  appendChildren(el, children);
  return el;
}

export function clear(el) {
  while (el.firstChild) el.removeChild(el.firstChild);
  return el;
}

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}

let toastTimer;
export function toast(message) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

// ---------------------------------------------------------------- modal / sheet
let lastFocus = null;

/** Abre um painel sobreposto. Retorna uma função `close`. */
export function openSheet(build, { title = '', full = false, dismissible = true, onClose } = {}) {
  const layer = document.getElementById('sheet-layer');
  lastFocus = document.activeElement;
  const close = () => {
    clear(layer);
    layer.classList.remove('open');
    document.body.classList.remove('no-scroll');
    document.removeEventListener('keydown', onKey);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
    if (onClose) onClose();
  };
  const onKey = (e) => {
    if (e.key === 'Escape' && dismissible) close();
  };
  const sheet = h(
    'div',
    { class: `sheet${full ? ' sheet-full' : ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('div', { class: 'sheet-grip', 'aria-hidden': 'true' }),
    title ? h('h2', { class: 'sheet-title' }, title) : null,
    build(close),
  );
  clear(layer).append(h('div', { class: 'sheet-backdrop', onClick: dismissible ? close : null }), sheet);
  layer.classList.add('open');
  document.body.classList.add('no-scroll');
  document.addEventListener('keydown', onKey);
  const focusable = sheet.querySelector('input, textarea, select, button');
  if (focusable) {
    setTimeout(() => {
      if (!sheet.contains(document.activeElement)) focusable.focus({ preventScroll: true });
    }, 50);
  }
  return close;
}
