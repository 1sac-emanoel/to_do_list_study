// Tutorial em forma de filme curto: o avatar da pessoa, no tema que ela escolheu, mostra como o app funciona,
// com a trilha sonora do tema. Sempre tem legenda (o som é opcional) e funciona sem animação (movimento reduzido).
import { h, openSheet } from '../dom.js';
import { fmtHMS } from '../engine.js';
import { dialSVG } from '../dial.js';
import { icon } from '../icons.js';
import { roomSVG } from '../iso.js';
import { createSoundtrack } from '../audio.js';
import { isDark } from '../mode.js';
import { bannerURL, ZONE_IDS } from '../pixel/scenes.js';
import { avatarURL, spriteURL } from '../pixel/sprites.js';
import { AMBIENTES } from '../rewards.js';
import * as st from '../state.js';
import { goalScene } from './group.js';

const ease = (t) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;
const clamp01 = (t) => Math.min(1, Math.max(0, t));
const sprite = (src, w, h2, cls = '') => h('img', { class: `pix tut-sprite ${cls}`.trim(), src, width: w, height: h2, alt: '', draggable: 'false' });

function confetti(colors) {
  return h('div', { class: 'confetti tut-confetti', 'aria-hidden': 'true' }, ...Array.from({ length: 24 }, (_, i) => h('i', {
    style: { '--x': `${Math.round((i / 24) * 100)}%`, '--d': `${(i % 6) * 0.1}s`, '--r': `${(i * 47) % 360}deg`, '--c': colors[i % colors.length] },
  })));
}

/** Cenas do filme. Cada uma devolve { el, tick(t01) }; `tick` é chamado a cada quadro com o progresso da cena. */
function makeScenes(ctx) {
  const { world, nick, avatar, title } = ctx;
  const me = avatarURL(world.hero, avatar);
  const dark = isDark();
  const cs = getComputedStyle(document.documentElement);
  const colors = ['--primary', '--accent', '--gold', '--lilac'].map((v) => cs.getPropertyValue(v).trim());
  const ambiente = AMBIENTES[0];
  const bg = (zone) => h('div', { class: 'tut-bg pix', style: { backgroundImage: `url(${bannerURL(zone, dark, world)})` } });

  return [
    {
      dur: 6500,
      caption: `Oi, ${nick}! Eu sou o seu avatar em ${world.name}. Vou mostrar como o Scriba Quest funciona.`,
      build() {
        const hero = sprite(me, 96, 128, 'tut-hero');
        const bubble = h('div', { class: 'tut-bubble' }, `Olá, ${nick}!`);
        const el = h('div', { class: 'tut-scene' }, bg(ZONE_IDS[0]), hero, bubble);
        return {
          el,
          tick(t) {
            const x = -70 + 70 * ease(t / 0.5);
            hero.style.transform = `translateX(${x}%)`;
            bubble.style.opacity = t > 0.55 ? '1' : '0';
          },
        };
      },
    },
    {
      dur: 6500,
      caption: 'Escolha o que vai estudar e toque em Iniciar. O contorno do relógio vai enchendo até a meta do dia.',
      build() {
        const { svg, progress } = dialSVG(world.clock);
        const clock = h('div', { class: 'clock tut-clock' }, '00:00:00');
        const btn = h('div', { class: 'btn btn-primary tut-btn' }, icon('play', 18), 'Iniciar');
        const el = h('div', { class: 'tut-scene tut-plain' },
          h('div', { class: 'tut-dial' }, svg, h('div', { class: 'ring-center' }, clock, h('div', { class: 'clock-sub' }, 'Hoje · meta 2 h'))),
          btn, sprite(me, 48, 64, 'tut-hero small'));
        return {
          el,
          tick(t) {
            const run = clamp01((t - 0.12) / 0.88);
            progress.setAttribute('stroke-dashoffset', String(1 - 0.72 * ease(run)));
            progress.style.opacity = run > 0 ? '1' : '0';
            clock.textContent = fmtHMS(run * 5230);
            btn.classList.toggle('tap', t > 0.04 && t < 0.2);
            btn.replaceChildren(icon(t > 0.12 ? 'pause' : 'play', 18), t > 0.12 ? 'Pausar' : 'Iniciar');
          },
        };
      },
    },
    {
      dur: 6500,
      caption: 'Dividiu um tópico grande? Quebre em até 3 partes e vá marcando uma de cada vez.',
      build() {
        const names = ['Ler o capítulo', 'Resolver os exercícios', 'Revisar os erros'];
        const checks = names.map(() => h('span', { class: 'check check-sm' }, icon('check', 13)));
        const badge = h('span', { class: 'badge' }, icon('list', 14), '0/3 partes');
        const el = h('div', { class: 'tut-scene tut-plain' },
          h('div', { class: 'card tut-card' },
            h('strong', { class: 'task-title' }, 'Capítulo 3 · Probabilidade'),
            h('div', { class: 'meta' }, badge),
            h('ul', { class: 'subparts' }, ...names.map((n, i) => h('li', { class: 'subpart' }, checks[i], h('span', { class: 'grow' }, n))))),
          sprite(me, 48, 64, 'tut-hero small'));
        return {
          el,
          tick(t) {
            const n = [0.2, 0.5, 0.8].filter((x) => t >= x).length;
            checks.forEach((c, i) => c.setAttribute('aria-pressed', String(i < n)));
            checks.forEach((c, i) => c.parentElement.classList.toggle('done', i < n));
            badge.lastChild.textContent = `${n}/3 partes`;
          },
        };
      },
    },
    {
      dur: 6500,
      caption: 'Cada estudo mantém a ofensiva e sobe o seu nível. Os títulos mudam com o tema.',
      build() {
        const lvl = h('div', { class: 'cele-badge tut-level' }, '4');
        const streak = h('p', { class: 'cele-streak' }, icon('flame', 18), 'Ofensiva de 6 dias');
        const label = h('p', { class: 'muted' }, title);
        const heat = h('div', { class: 'tut-heat' }, ...Array.from({ length: 7 }, () => h('div', { class: 'heat l0' })));
        const conf = confetti(colors);
        conf.style.visibility = 'hidden';
        const el = h('div', { class: 'tut-scene tut-plain center-col' }, conf, lvl, h('h2', {}, 'Subiu de nível!'), label, streak, heat);
        return {
          el,
          tick(t) {
            lvl.textContent = t > 0.45 ? '5' : '4';
            const n = Math.min(7, Math.floor(t * 9));
            [...heat.children].forEach((c, i) => { c.className = `heat ${i < n ? (i === 6 ? 'l4' : 'l3') : 'l0'}`; });
            streak.lastChild.textContent = `Ofensiva de ${t > 0.7 ? 7 : 6} dias`;
            conf.style.visibility = t > 0.45 ? 'visible' : 'hidden';
          },
        };
      },
    },
    {
      dur: 7500,
      caption: `A cada 10 minutos de foco você ganha moedas: gaste na ordem que quiser, em qualquer cômodo da sua casa. A partir do nível ${st.getRules().economy.ads.minLevel}, dá pra assistir um anúncio e dobrar as moedas de uma sessão.`,
      build() {
        const wrap = h('div', { class: 'tut-room' });
        const tag = h('div', { class: 'tut-tag' }, 'Quarto de estudos');
        const coinTag = h('div', { class: 'coin-pill tut-coin' }, icon('coin', 15), '0 moedas');
        const steps = [0, 1, 2, 3, 5, 6, ambiente.items.length];
        let shown = -1;
        const el = h('div', { class: 'tut-scene tut-plain' }, wrap, coinTag, tag);
        return {
          el,
          tick(t) {
            coinTag.lastChild.textContent = `${Math.round(clamp01(t) * 65)} moedas`;
            const i = Math.min(steps.length - 1, Math.floor(t * (steps.length + 0.4)));
            if (i === shown) return;
            shown = i;
            const got = ambiente.items.slice(0, steps[i]);
            wrap.replaceChildren(roomSVG(ambiente.id, world, got.map((it) => it.id), { dark, label: 'Seu quarto ganhando vida' }));
            tag.textContent = got.length ? `Comprado: ${got[got.length - 1].name}` : 'Quarto de estudos, ainda às escuras';
          },
        };
      },
    },
    {
      dur: 7000,
      caption: `A partir do nível ${st.getRules().coop.minLevel}, chame amigos: juntos, somem as horas da semana para construir a ${world.bridge} ou vencer ${world.boss}.`,
      build() {
        const holder = h('div', { class: 'tut-goal' });
        const label = h('p', { class: 'goal-title' }, `Construam: ${world.bridge}`);
        const crew = world.cast.slice(0, 3);
        const mates = h('div', { class: 'tut-crew' }, ...crew.map((c) => h('div', { class: 'tut-mate' }, sprite(spriteURL(c.id), 36, 48), h('small', {}, c.name.split(' ')[0]))));
        const el = h('div', { class: 'tut-scene tut-plain center-col' }, h('h2', {}, 'Estudo em grupo'), holder, label, mates);
        let last = -1;
        return {
          el,
          tick(t) {
            const p = Math.floor(clamp01(t / 0.85) * 10) / 10;
            if (p === last) return;
            last = p;
            holder.replaceChildren(goalScene('bridge', world, p));
            label.textContent = p >= 1 ? `${world.bridge} está pronta!` : `Construam: ${world.bridge}`;
          },
        };
      },
    },
    {
      dur: 6000,
      caption: `Pronto, ${nick}! Cada hora conta. Bons estudos em ${world.name}!`,
      build() {
        const hero = sprite(me, 96, 128, 'tut-hero');
        const el = h('div', { class: 'tut-scene' }, bg(ZONE_IDS[4]), hero, h('div', { class: 'tut-bubble show' }, 'Boa viagem!'));
        return { el, tick(t) { hero.style.transform = `translateX(${(1 - ease(t / 0.4)) * 40}%)`; } };
      },
    },
  ];
}

export function openTutorial() {
  const profile = st.getState().profile;
  const world = st.world();
  const reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scenes = makeScenes({ world, nick: profile.name || 'viajante', avatar: profile.avatar, title: st.derived().title });
  const total = scenes.reduce((a, s) => a + s.dur, 0);
  const startOf = (i) => scenes.slice(0, i).reduce((a, s) => a + s.dur, 0);

  let index = 0;
  let elapsed = 0;
  let playing = !reduced;
  let finished = false;
  let current = null;
  let raf = 0;
  let last = 0;
  let sound = reduced ? null : createSoundtrack(world.id, Math.ceil(total / 1000) + 8);
  let muted = !!st.getState().local.tutorialMuted;
  if (sound) sound.setMuted(muted);

  let teardown = () => {};
  openSheet((close) => {
    const stage = h('div', { class: 'tut-stage', role: 'img', 'aria-label': 'Tutorial animado do Scriba Quest' });
    const caption = h('p', { class: 'tut-caption', 'aria-live': 'polite' });
    const fill = h('div', { class: 'bar-fill' });
    const progress = h('div', { class: 'bar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': 'Andamento do tutorial' }, fill);
    const playBtn = h('button', { class: 'icon-btn tut-play', onClick: toggle });
    const prevBtn = h('button', { class: 'icon-btn', 'aria-label': 'Cena anterior', onClick: () => go(index - 1) }, icon('arrowLeft', 18));
    const nextBtn = h('button', { class: 'icon-btn', 'aria-label': 'Próxima cena', onClick: () => go(index + 1) }, icon('arrowRight', 18));
    const soundBtn = h('button', { class: 'icon-btn', onClick: () => { muted = !muted; if (sound) sound.setMuted(muted); st.setLocal({ tutorialMuted: muted }); paint(); } });
    const dots = h('div', { class: 'tut-dots' }, ...scenes.map((_, i) => h('button', { class: 'tut-dot', 'aria-label': `Ir para a cena ${i + 1}`, onClick: () => go(i) })));

    function paint() {
      playBtn.replaceChildren(icon(finished ? 'replay' : playing ? 'pause' : 'play', 20));
      playBtn.setAttribute('aria-label', finished ? 'Ver de novo' : playing ? 'Pausar' : 'Tocar');
      soundBtn.replaceChildren(icon(muted || !sound ? 'mute' : 'volume', 18));
      soundBtn.setAttribute('aria-label', muted ? 'Ligar o som' : 'Desligar o som');
      soundBtn.disabled = !sound;
      [...dots.children].forEach((d, i) => { d.classList.toggle('on', i === index); if (i === index) d.setAttribute('aria-current', 'step'); else d.removeAttribute('aria-current'); });
      stage.classList.toggle('paused', !playing);
    }

    function mount(i) {
      index = i;
      current = scenes[i].build();
      stage.replaceChildren(current.el);
      caption.textContent = scenes[i].caption;
      current.tick(reduced ? 1 : 0);
      paint();
    }

    function go(i) {
      if (i < 0) i = 0;
      if (i >= scenes.length) { finish(); return; }
      finished = false;
      elapsed = 0;
      mount(i);
      if (reduced) current.tick(1);
    }

    function finish() {
      finished = true;
      playing = false;
      if (sound) sound.pause();
      current.tick(1);
      paint();
    }

    function toggle() {
      if (finished) {
        // recomeça do início, com a trilha de novo (o toque do usuário libera o áudio)
        if (sound) sound.stop();
        sound = reduced ? null : createSoundtrack(world.id, Math.ceil(total / 1000) + 8);
        if (sound) sound.setMuted(muted);
        finished = false; playing = true; elapsed = 0; mount(0);
        return;
      }
      playing = !playing;
      if (sound) (playing ? sound.resume() : sound.pause());
      paint();
    }

    function loop(now) {
      const dt = Math.min(100, now - (last || now));
      last = now;
      if (playing && current) {
        elapsed += dt;
        const sc = scenes[index];
        if (elapsed >= sc.dur) {
          if (index + 1 < scenes.length) { elapsed = 0; mount(index + 1); } else { finish(); }
        } else current.tick(elapsed / sc.dur);
      }
      const done = finished ? total : startOf(index) + Math.min(elapsed, scenes[index].dur);
      const pct = Math.round((done / total) * 100);
      fill.style.width = `${pct}%`;
      progress.setAttribute('aria-valuenow', String(pct));
      raf = requestAnimationFrame(loop);
    }

    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      cancelAnimationFrame(raf);
      if (sound) sound.stop();
      document.removeEventListener('keydown', onKey);
      st.setLocal({ tutorialSeen: true });
    };
    teardown = cleanup;
    const onKey = (e) => {
      if (e.key === ' ' && !/^(BUTTON|INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName)) { e.preventDefault(); toggle(); }
      if (e.key === 'ArrowRight') go(index + 1);
      if (e.key === 'ArrowLeft') go(index - 1);
    };
    document.addEventListener('keydown', onKey);

    mount(0);
    if (reduced) current.tick(1);
    raf = requestAnimationFrame(loop);

    return h('div', { class: 'tut' },
      stage, caption, progress,
      h('div', { class: 'tut-controls' }, prevBtn, playBtn, nextBtn, soundBtn,
        h('button', { class: 'btn btn-small', onClick: close }, 'Fechar')),
      dots,
      reduced ? h('p', { class: 'muted small center' }, 'Movimento reduzido: use as setas para passar as cenas.') : null);
  }, { title: `Tutorial · ${world.name}`, onClose: () => teardown() });
}
