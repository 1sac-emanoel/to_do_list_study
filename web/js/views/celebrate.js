// Tela de comemoração ao concluir um estudo: tempo, ofensiva e subida de nível com prêmios.
import { h, openSheet, toast } from '../dom.js';
import { fmtHM } from '../engine.js';
import { icon } from '../icons.js';
import * as st from '../state.js';
import { AMBIENTES } from '../rewards.js';
import { itemVisual, itemRule } from './parts.js';

const confettiColors = () => {
  const cs = getComputedStyle(document.documentElement);
  return ['--primary', '--accent', '--gold', '--lilac', '--primary-strong'].map((v) => cs.getPropertyValue(v).trim() || '#888');
};

function confetti() {
  const pieces = [];
  const colors = confettiColors();
  for (let i = 0; i < 28; i++) {
    pieces.push(h('i', {
      style: {
        '--x': `${Math.round((i / 28) * 100)}%`,
        '--d': `${(i % 7) * 0.12}s`,
        '--r': `${(i * 47) % 360}deg`,
        '--c': colors[i % colors.length],
      },
    }));
  }
  return h('div', { class: 'confetti', 'aria-hidden': 'true' }, ...pieces);
}

export function celebrate(result) {
  if (result.discarded) {
    toast(result.tooShort ? 'Sessão curta demais (menos de 10 s): não foi registrada.' : 'Sessão descartada.');
    return;
  }
  const leveledUp = result.levelAfter > result.levelBefore;
  const streakUp = result.streakAfter > result.streakBefore;

  const items = result.newItems || [];
  // Estudo comum: um aviso discreto basta (sem interromper o fluxo).
  if (!leveledUp && !items.length) {
    toast(`Estudo salvo: ${fmtHM(result.session.sec)}${streakUp ? ` · ofensiva de ${result.streakAfter} dia(s)!` : ''}`);
    return;
  }

  const d = st.derived();
  const nameOf = (id) => (AMBIENTES.find((a) => a.id === id) || {}).name || '';
  openSheet((close) => h('div', { class: 'celebrate' },
    confetti(),
    leveledUp ? h('div', { class: 'cele-badge', 'aria-hidden': 'true' }, result.levelAfter) : null,
    h('h2', {}, leveledUp ? `Você chegou ao nível ${result.levelAfter}!` : 'Novo item restaurado!'),
    h('p', { class: 'muted' }, `${d.title} · +${fmtHM(result.session.sec)} neste estudo`),
    streakUp ? h('p', { class: 'cele-streak' }, icon('flame', 18), `Ofensiva de ${result.streakAfter} dia(s)`) : null,
    items.length
      ? h('div', { class: 'cele-rewards' },
        h('h3', {}, items.length > 1 ? 'Itens restaurados no seu ambiente' : 'Item restaurado no seu ambiente'),
        ...items.map((it) => h('div', { class: 'reward-row' },
          itemVisual(it.ambiente, it.id, 48),
          h('div', { class: 'grow' }, h('strong', {}, it.name),
            h('div', { class: 'muted small' }, `${nameOf(it.ambiente)} · ${itemRule(it)}`)))),
        h('button', { class: 'btn btn-small', onClick: () => { close(); location.hash = '#/ambiente'; } }, 'Ver meu ambiente'))
      : null,
    h('button', { class: 'btn btn-primary btn-block', onClick: close }, 'Continuar')), { title: leveledUp ? 'Subiu de nível' : 'Recompensa' });
}
