// Trilha sonora do tutorial: cada tema literário tem a sua, sintetizada na hora com WebAudio (sem arquivos de áudio).
// As melodias são geradas por uma semente fixa a partir do id do tema (escalas e andamentos próprios), então são originais:
// nada aqui reproduz música existente.

const mulberry = (seed) => () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const hash = (str) => [...str].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) | 0, 7);
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);

const SCALES = {
  dorian: [0, 2, 3, 5, 7, 9, 10], major: [0, 2, 4, 5, 7, 9, 11], pent: [0, 2, 4, 7, 9], mixolydian: [0, 2, 4, 5, 7, 9, 10],
  phrygian: [0, 1, 4, 5, 7, 8, 10], minor: [0, 2, 3, 5, 7, 8, 10], harmonic: [0, 2, 3, 5, 7, 8, 11], lydian: [0, 2, 4, 6, 7, 9, 11],
};

// root = nota MIDI da tônica; beats = compasso; prog = graus dos acordes (um por compasso); lead/bass/pad = timbres.
export const THEMES = {
  sherwood: { name: 'Bosque', bpm: 96, beats: 4, root: 62, scale: 'dorian', prog: [0, 3, 4, 0], lead: { wave: 'triangle', decay: 0.5 }, pad: 'triangle', drums: false },
  alice: { name: 'Caixinha de música', bpm: 126, beats: 3, root: 72, scale: 'pent', prog: [0, 2, 3, 1], lead: { wave: 'sine', decay: 0.9, bell: true }, pad: 'sine', drums: false },
  oz: { name: 'Estrada de tijolos', bpm: 112, beats: 4, root: 60, scale: 'major', prog: [0, 3, 4, 0], lead: { wave: 'square', decay: 0.25, duty: 0.4 }, pad: 'triangle', drums: true },
  mosqueteiros: { name: 'Marcha', bpm: 108, beats: 4, root: 58, scale: 'mixolydian', prog: [0, 3, 0, 4], lead: { wave: 'sawtooth', decay: 0.35, cut: 1800 }, pad: 'sawtooth', drums: true },
  quixote: { name: 'Planície', bpm: 100, beats: 3, root: 64, scale: 'phrygian', prog: [0, 1, 0, 3], lead: { wave: 'triangle', decay: 0.35 }, pad: 'triangle', drums: false },
  sherlock: { name: 'Neblina', bpm: 84, beats: 4, root: 57, scale: 'minor', prog: [0, 5, 3, 4], lead: { wave: 'sawtooth', decay: 0.8, cut: 1400, vibrato: true }, pad: 'sine', drums: false },
  dracula: { name: 'Castelo', bpm: 72, beats: 4, root: 50, scale: 'harmonic', prog: [0, 5, 0, 4], lead: { wave: 'square', decay: 0.9, cut: 1000 }, pad: 'sawtooth', drums: false },
  nemo: { name: 'Profundezas', bpm: 66, beats: 4, root: 55, scale: 'lydian', prog: [0, 4, 1, 3], lead: { wave: 'sine', decay: 1.2, bell: true }, pad: 'sine', drums: false },
  odisseia: { name: 'Mar de Ítaca', bpm: 92, beats: 4, root: 62, scale: 'mixolydian', prog: [0, 4, 3, 0], lead: { wave: 'triangle', decay: 0.45 }, pad: 'triangle', drums: false },
  arthur: { name: 'Távola Redonda', bpm: 76, beats: 4, root: 57, scale: 'minor', prog: [0, 2, 5, 4], lead: { wave: 'triangle', decay: 0.7 }, pad: 'sine', drums: false },
};

/** Gera o plano de notas (função pura, para teste): lista de { t (s), dur (s), midi, voice, vel }. */
export function plan(worldId, seconds) {
  const cfg = THEMES[worldId] || THEMES.sherwood;
  const scale = SCALES[cfg.scale];
  const rnd = mulberry(hash(worldId));
  const beat = 60 / cfg.bpm;
  const bar = beat * cfg.beats;
  const bars = Math.ceil(seconds / bar);
  const degree = (d, oct = 0) => cfg.root + oct * 12 + scale[((d % scale.length) + scale.length) % scale.length] + 12 * Math.floor(d / scale.length);
  const notes = [];
  // melodia: 4 compassos que se repetem, com variação leve no último
  const motif = [];
  let d = 2;
  for (let b = 0; b < 4; b++) {
    const bar4 = [];
    let pos = 0;
    while (pos < cfg.beats) {
      const len = rnd() < 0.5 ? 1 : rnd() < 0.5 ? 0.5 : 2;
      const dur = Math.min(len, cfg.beats - pos);
      d = Math.max(0, Math.min(scale.length + 3, d + Math.round((rnd() - 0.5) * 3)));
      if (pos === 0 && b === 3) d = 0;
      bar4.push({ pos, dur, d });
      pos += dur;
    }
    motif.push(bar4);
  }
  for (let b = 0; b < bars; b++) {
    const chord = cfg.prog[b % cfg.prog.length];
    const t0 = b * bar;
    // baixo e pad
    notes.push({ t: t0, dur: bar * 0.98, midi: degree(chord, -1), voice: 'bass', vel: 0.5 });
    for (const k of [0, 2, 4]) notes.push({ t: t0, dur: bar * 0.98, midi: degree(chord + k, 0), voice: 'pad', vel: 0.16 });
    if (cfg.drums) for (let i = 0; i < cfg.beats; i++) notes.push({ t: t0 + i * beat, dur: 0.08, midi: 0, voice: i % 2 ? 'snare' : 'kick', vel: 0.35 });
    if (cfg.beats === 3 || cfg.bpm < 80) for (let i = 0; i < cfg.beats * 2; i++) notes.push({ t: t0 + i * beat * 0.5, dur: beat * 0.45, midi: degree(chord + [0, 2, 4, 2][i % 4], 1), voice: 'arp', vel: 0.1 });
    // melodia (entra a partir do segundo compasso)
    if (b >= 1) for (const n of motif[b % 4]) notes.push({ t: t0 + n.pos * beat, dur: n.dur * beat * 0.95, midi: degree(n.d, 1), voice: 'lead', vel: 0.34 });
  }
  return { cfg, notes: notes.filter((n) => n.t < seconds), bar };
}

function voice(ctx, dest, cfg, n, when) {
  const t = when + n.t;
  const g = ctx.createGain();
  g.connect(dest);
  if (n.voice === 'kick' || n.voice === 'snare') {
    const len = n.voice === 'kick' ? 0.12 : 0.1;
    if (n.voice === 'kick') {
      const o = ctx.createOscillator();
      o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(45, t + len);
      g.gain.setValueAtTime(n.vel, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
      o.connect(g); o.start(t); o.stop(t + len + 0.02);
    } else {
      const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * len), ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1500;
      g.gain.setValueAtTime(n.vel * 0.7, t);
      src.connect(f); f.connect(g); src.start(t);
    }
    return;
  }
  const o = ctx.createOscillator();
  const freq = mtof(n.midi);
  o.frequency.value = freq;
  let out = o;
  let attack = 0.01;
  let peak = n.vel;
  let end = n.dur;
  if (n.voice === 'lead') {
    o.type = cfg.lead.wave;
    if (cfg.lead.cut) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cfg.lead.cut; o.connect(f); out = f; }
    if (cfg.lead.vibrato) {
      const lfo = ctx.createOscillator(); const lg = ctx.createGain();
      lfo.frequency.value = 5.2; lg.gain.value = freq * 0.012; lfo.connect(lg); lg.connect(o.frequency); lfo.start(t); lfo.stop(t + n.dur + 1);
    }
    end = Math.max(n.dur, 0.2) + (cfg.lead.bell ? cfg.lead.decay : 0);
    attack = cfg.lead.bell ? 0.004 : 0.02;
    if (cfg.lead.bell) { // sinete: um harmônico agudo e suave
      const o2 = ctx.createOscillator(); const g2 = ctx.createGain();
      o2.frequency.value = freq * 3; g2.gain.value = 0.3; o2.connect(g2); g2.connect(g); o2.start(t); o2.stop(t + end + 0.1);
    }
  } else if (n.voice === 'bass') {
    o.type = 'triangle';
    attack = 0.03; end = n.dur;
  } else if (n.voice === 'pad') {
    o.type = cfg.pad; attack = 0.25; end = n.dur + 0.3;
    if (cfg.pad === 'sawtooth') { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700; o.connect(f); out = f; }
  } else { // arp
    o.type = 'sine'; attack = 0.005; end = n.dur;
  }
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + attack);
  const tail = n.voice === 'lead' ? Math.min(end, n.dur + (cfg.lead.decay || 0.4)) : end;
  g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(tail, attack + 0.05));
  out.connect(g);
  o.start(t);
  o.stop(t + Math.max(tail, attack + 0.05) + 0.05);
}

/** Agenda toda a trilha em `ctx` (tempo real ou offline). */
export function schedule(ctx, worldId, seconds, when = 0) {
  const { cfg, notes } = plan(worldId, seconds);
  const master = ctx.createGain();
  master.gain.value = 0.55;
  const comp = ctx.createDynamicsCompressor();
  master.connect(comp); comp.connect(ctx.destination);
  for (const n of notes) voice(ctx, master, cfg, n, when);
  return { master, cfg };
}

/** Trilha em tempo real. Só pode ser criada depois de um toque/clique (regra dos navegadores). */
export function createSoundtrack(worldId, seconds = 60) {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  const ctx = new Ctx();
  const { master } = schedule(ctx, worldId, seconds, ctx.currentTime + 0.1);
  let muted = false;
  return {
    pause: () => ctx.suspend(),
    resume: () => ctx.resume(),
    setMuted(v) { muted = v; master.gain.setTargetAtTime(v ? 0 : 0.55, ctx.currentTime, 0.05); },
    get muted() { return muted; },
    stop() {
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
      setTimeout(() => ctx.close().catch(() => {}), 500);
    },
  };
}

/**
 * Sting curto de abertura: um arpejo de 4 notas no clima do tema escolhido, tocado uma vez quando o
 * tema é revelado (escolhido no onboarding ou trocado no perfil). Só funciona depois de um toque/clique
 * (regra dos navegadores), por isso é chamado sempre a partir de um onClick.
 */
export function playSting(worldId) {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return false;
  const cfg = THEMES[worldId] || THEMES.sherwood;
  const scale = SCALES[cfg.scale];
  const degree = (d, oct = 0) => cfg.root + oct * 12 + scale[((d % scale.length) + scale.length) % scale.length] + 12 * Math.floor(d / scale.length);
  const ctx = new Ctx();
  const master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  const degrees = [0, 2, 4, 7];
  const step = 0.11;
  const t0 = ctx.currentTime + 0.05;
  degrees.forEach((d, i) => {
    const last = i === degrees.length - 1;
    voice(ctx, master, cfg, { t: i * step, dur: last ? 0.6 : step * 1.4, midi: degree(d, last ? 1 : 0), voice: 'lead', vel: 0.4 }, t0);
  });
  const totalMs = (degrees.length * step + 0.8) * 1000;
  setTimeout(() => {
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
    setTimeout(() => ctx.close().catch(() => {}), 600);
  }, totalMs);
  return true;
}

/** Renderiza alguns segundos fora do tempo real (usado nos testes: confere que não é silêncio nem estoura). */
export async function renderOffline(worldId, seconds = 6, rate = 22050) {
  const ctx = new OfflineAudioContext(1, Math.ceil(seconds * rate), rate);
  schedule(ctx, worldId, seconds, 0);
  const buf = await ctx.startRendering();
  const data = buf.getChannelData(0);
  let sum = 0; let peak = 0; let bad = 0;
  for (const v of data) { if (!Number.isFinite(v)) bad++; sum += v * v; peak = Math.max(peak, Math.abs(v)); }
  return { rms: Math.sqrt(sum / data.length), peak, bad };
}
