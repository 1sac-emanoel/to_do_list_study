// Tela de comemoração ao concluir um estudo: tempo, ofensiva, moedas ganhas e subida de nível.
// A partir de um certo nível, cabe um botão para "assistir um anúncio" e dobrar as moedas da sessão —
// aqui é uma simulação dentro do próprio app (sem SDK de anúncios real: ver studyquest/rules.json → economy.ads).
import { h, openSheet, toast } from '../dom.js';
import { fmtHM } from '../engine.js';
import { icon } from '../icons.js';
import * as st from '../state.js';
import { surpriseById } from '../rewards.js';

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

/** Botão + contador que simula assistir um anúncio e credita o dobro das moedas da sessão. */
function adButton(coinsEarned, onCredited) {
  const rules = st.getRules().economy || {};
  const minLevel = (rules.ads && rules.ads.minLevel) || Infinity;
  const level = st.derived().level.level;
  if (coinsEarned <= 0 || level < minLevel || st.adsLeftToday() <= 0) return null;

  const btn = h('button', { class: 'btn btn-small btn-accent' }, icon('film', 16), `Assistir anúncio: dobrar moedas (+${coinsEarned})`);
  btn.addEventListener('click', () => {
    btn.disabled = true;
    let left = 3;
    btn.replaceChildren(icon('film', 16), ` Anúncio terminando em ${left}s…`);
    const tick = setInterval(() => {
      left -= 1;
      if (left <= 0) {
        clearInterval(tick);
        st.creditAdBonus(coinsEarned);
        toast(`+${coinsEarned} moedas de bônus!`);
        onCredited();
        return;
      }
      btn.replaceChildren(icon('film', 16), ` Anúncio terminando em ${left}s…`);
    }, 1000);
  });
  return btn;
}

export function celebrate(result) {
  if (result.discarded) {
    toast(result.tooShort ? 'Sessão curta demais (menos de 10 s): não foi registrada.' : 'Sessão descartada.');
    return;
  }
  const leveledUp = result.levelAfter > result.levelBefore;
  const streakUp = result.streakAfter > result.streakBefore;
  const coinsEarned = result.coinsEarned || 0;
  const surprise = result.surprise ? surpriseById(result.surprise) : null;

  // Estudo comum (sem subir de nível nem ganhar uma surpresa): um aviso discreto basta.
  if (!leveledUp && !surprise) {
    const bits = [`Estudo salvo: ${fmtHM(result.session.sec)}`];
    if (coinsEarned) bits.push(`+${coinsEarned} moedas`);
    if (streakUp) bits.push(`ofensiva de ${result.streakAfter} dia(s)!`);
    toast(bits.join(' · '));
    return;
  }

  const d = st.derived();
  openSheet((close) => {
    const coinLine = h('p', { class: 'cele-streak' }, icon('coin', 18), `+${coinsEarned} moedas`);
    const adSlot = h('div', { class: 'row gap wrap' });
    const ad = adButton(coinsEarned, () => { adSlot.replaceChildren(); coinLine.textContent = ''; coinLine.append(icon('coin', 18), ' Moedas em dobro creditadas!'); });
    if (ad) adSlot.append(ad);
    return h('div', { class: 'celebrate' },
      confetti(),
      leveledUp ? h('div', { class: 'cele-badge', 'aria-hidden': 'true' }, result.levelAfter) : null,
      h('h2', {}, leveledUp ? `Você chegou ao nível ${result.levelAfter}!` : 'Surpresa desbloqueada!'),
      h('p', { class: 'muted' }, `${d.title} · +${fmtHM(result.session.sec)} neste estudo`),
      streakUp ? h('p', { class: 'cele-streak' }, icon('flame', 18), `Ofensiva de ${result.streakAfter} dia(s)`) : null,
      coinsEarned ? coinLine : null,
      surprise
        ? h('div', { class: 'cele-rewards' },
          h('h3', {}, 'Surpresa da ofensiva'),
          h('div', { class: 'reward-row' },
            h('span', { class: 'reward-visual', 'aria-hidden': 'true' }, icon('sparkles', 32)),
            h('div', { class: 'grow' }, h('strong', {}, surprise.name), h('div', { class: 'muted small' }, surprise.hint))))
        : null,
      adSlot,
      h('button', { class: 'btn btn-primary btn-block', onClick: close }, 'Continuar'));
  }, { title: leveledUp ? 'Subiu de nível' : 'Recompensa' });
}
