// Peças da conta: validação, escolha do tema literário e criador de avatar.
// Usadas na tela de entrada (onboarding) e no Perfil.
import { h } from '../dom.js';
import { avatarURL, bustURL, HAIRS, SKINS } from '../pixel/sprites.js';
import { WORLDS, worldById } from '../worlds.js';

const EMAIL = /^[^@\s]{1,64}@[^@\s]{1,255}\.[^@\s]{2,}$/;

/** Devolve { campo: mensagem } só para o que está errado. E-mail e telefone são opcionais, mas se vierem precisam estar certos. */
export function validateAccount({ name = '', email = '', phone = '' }) {
  const err = {};
  const n = name.trim();
  if (n.length < 2) err.name = 'Escolha um apelido com pelo menos 2 letras.';
  else if (n.length > 24) err.name = 'O apelido pode ter até 24 letras.';
  const e = email.trim();
  if (e && !EMAIL.test(e)) err.email = 'Esse e-mail parece incompleto. Exemplo: nome@exemplo.com';
  const digits = phone.replace(/\D/g, '');
  if (phone.trim() && (digits.length < 8 || digits.length > 15)) err.phone = 'Digite o telefone com DDD. Exemplo: (11) 91234-5678';
  return err;
}

/** Campo com rótulo sempre visível, dica e mensagem de erro ligadas ao campo. */
export function textField({ id, label, hint, error, ...attrs }) {
  const input = h('input', {
    class: 'input', id, 'aria-invalid': error ? 'true' : 'false', 'aria-describedby': `${id}-msg`, ...attrs,
  });
  return h('div', { class: 'field' },
    h('label', { for: id }, h('span', {}, label)),
    input,
    h('small', { id: `${id}-msg`, class: error ? 'field-error' : 'muted', role: error ? 'alert' : null }, error || hint || ''));
}

/** Grade dos 10 temas literários. `onPick(worldId)` é chamado ao escolher. */
export function worldPicker(selected, onPick) {
  return h('div', { class: 'world-grid', role: 'radiogroup', 'aria-label': 'Tema literário' }, ...WORLDS.map((w) => {
    const on = w.id === selected;
    return h('button', {
      type: 'button', role: 'radio', 'aria-checked': on, class: `world-card${on ? ' on' : ''}`, style: { '--c': w.colors.primary, '--c2': w.colors.accent },
      onClick: () => onPick(w.id),
    },
    h('img', { class: 'pix world-bust', src: bustURL(w.hero, {}), width: 48, height: 44, alt: '', draggable: 'false' }),
    h('span', { class: 'world-txt' }, h('strong', {}, w.name), h('small', {}, w.book)));
  }));
}

const swatch = (color, label, on, onClick) => h('button', {
  type: 'button', class: `swatch-btn${on ? ' on' : ''}`, style: { background: color }, 'aria-pressed': on, 'aria-label': label, onClick,
});

/** Criador de avatar: o herói do tema com a pele, o cabelo e o penteado da pessoa. `onChange(avatar)` a cada mudança. */
export function avatarEditor(worldId, avatar, onChange) {
  const world = worldById(worldId);
  const draw = () => {
    box.replaceChildren(
      h('div', { class: 'avatar-stage' },
        h('img', { class: 'pix avatar-full', src: avatarURL(world.hero, avatar), width: 96, height: 128, alt: `Seu avatar em ${world.name}` })),
      h('div', { class: 'avatar-controls' },
        h('div', { class: 'field' }, h('span', {}, 'Tom de pele'),
          h('div', { class: 'swatch-row' }, ...SKINS.map((c, i) => swatch(c, `Tom de pele ${i + 1}`, avatar.skin === i, () => { avatar.skin = i; onChange(avatar); draw(); })))),
        h('div', { class: 'field' }, h('span', {}, 'Cor do cabelo'),
          h('div', { class: 'swatch-row' }, ...HAIRS.map((c, i) => swatch(c, `Cabelo ${i + 1}`, avatar.hair === i, () => { avatar.hair = i; onChange(avatar); draw(); })))),
        h('div', { class: 'field' }, h('span', {}, 'Penteado'),
          h('div', { class: 'style-row' }, ...[0, 1, 2, 3, 4, 5].map((i) => h('button', {
            type: 'button', class: `style-btn${avatar.style === i ? ' on' : ''}`, 'aria-pressed': avatar.style === i, 'aria-label': `Penteado ${i + 1}`,
            onClick: () => { avatar.style = i; onChange(avatar); draw(); },
          }, h('img', { class: 'pix', src: bustURL(world.hero, { ...avatar, style: i }), width: 48, height: 44, alt: '', draggable: 'false' })))))));
  };
  const box = h('div', { class: 'avatar-editor' });
  draw();
  return box;
}
