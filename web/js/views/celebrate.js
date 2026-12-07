// Tela de comemoração ao concluir um estudo: tempo, ofensiva e subida de nível com prêmios.
import { h, openSheet, toast } from '../dom.js';
import { fmtHM } from '../engine.js';
import { icon } from '../icons.js';
import * as st from '../state.js';
import { rewardVisual } from './parts.js';

const CONFETTI = ['#7C3AED', '#C4B5FD', '#14B8A6', '#F5B942', '#F472B6', '#A78BFA'];

function confetti() {
  const pieces = [];
  for (let i = 0; i < 28; i++) {
    pieces.push(h('i', {
      style: {
        '--x': `${Math.round((i / 28) * 100)}%`,
        '--d': `${(i % 7) * 0.12}s`,
        '--r': `${(i * 47) % 360}deg`,
        '--c': CONFETTI[i % CONFETTI.length],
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

  // Estudo comum: um aviso discreto basta (sem interromper o fluxo).
  if (!leveledUp) {
    toast(`Estudo salvo: ${fmtHM(result.session.sec)}${streakUp ? ` · ofensiva de ${result.streakAfter} dia(s)!` : ''}`);
    return;
  }

  const d = st.derived();
  openSheet((close) => h('div', { class: 'celebrate' },
    confetti(),
    h('div', { class: 'cele-badge', 'aria-hidden': 'true' }, result.levelAfter),
    h('h2', {}, `Você chegou ao nível ${result.levelAfter}!`),
    h('p', { class: 'muted' }, `${d.title} · +${fmtHM(result.session.sec)} neste estudo`),
    streakUp ? h('p', { class: 'cele-streak' }, icon('flame', 18), `Ofensiva de ${result.streakAfter} dia(s)`) : null,
    result.newRewards.length
      ? h('div', { class: 'cele-rewards' },
        h('h3', {}, result.newRewards.length > 1 ? 'Prêmios desbloqueados' : 'Prêmio desbloqueado'),
        ...result.newRewards.map((r) => h('div', { class: 'reward-row' },
          rewardVisual(r, 40),
          h('div', { class: 'grow' }, h('strong', {}, r.name),
            h('div', { class: 'muted small' }, st.getRules().rewardKinds[r.kind])),
          h('button', {
            class: 'btn btn-small',
            onClick: () => { st.equip(r.kind, r.id); toast(`${r.name} equipado!`); close(); },
          }, 'Equipar'))))
      : null,
    h('button', { class: 'btn btn-primary btn-block', onClick: close }, 'Continuar')), { title: 'Subiu de nível' });
}
