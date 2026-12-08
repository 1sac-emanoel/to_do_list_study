// Modo cooperativo assíncrono: o estudo de cada pessoa soma energia a uma meta coletiva da semana
// ("construir uma ponte" ou "vencer um chefe"). Libera em um nível baixo (rules.json → coop.minLevel).
// Precisa de um servidor em comum (python run.py): sem ele o app avisa e todo o resto continua offline.
import { h, s, toast } from '../dom.js';
import { fmtHM, fmtRemaining, weekStart } from '../engine.js';
import { icon } from '../icons.js';
import { spriteURL } from '../pixel/sprites.js';
import * as st from '../state.js';
import { serverCall } from '../sync.js';
import { worldById } from '../worlds.js';
import { bar, empty, sectionTitle } from './parts.js';

let busy = false;
let message = '';
const draft = { goal: 20, kind: 'bridge', name: '', code: '' };

export const weekKey = () => weekStart(st.today());

/** Segundos estudados nesta semana (segunda a domingo), neste aparelho já mesclado com os outros. */
export function weekSec() {
  const wk = weekKey();
  return st.getState().sessions.reduce((sum, x) => (x.date >= wk ? sum + x.sec : sum), 0);
}

const coop = () => st.getRules().coop;
export const unlocked = (d) => d.level.level >= coop().minLevel;
const cached = () => st.getState().local.group || null;
const nickname = () => st.getState().profile.name || 'Estudante';

function explain(err) {
  if (err.code === 'noserver') return 'Para estudar em grupo, todos precisam do mesmo servidor. Configure o endereço em Perfil → Sincronizar.';
  if (err.code === 'offline') return 'Não consegui falar com o servidor agora. Seus estudos continuam salvos e entram na meta quando ele voltar.';
  if (err.status === 401) return 'O token do servidor está incorreto. Confira em Perfil → Sincronizar.';
  return err.message || 'Algo deu errado. Tente de novo.';
}

/** Manda as horas desta semana ao grupo e guarda o placar. Silenciosa por padrão (chamada em segundo plano). */
export async function groupSync({ quiet = true } = {}) {
  const p = st.getState().profile;
  if (!p.groupCode || busy) return null;
  busy = true;
  try {
    const snap = await serverCall(`/api/group/${p.groupCode}/report`, {
      method: 'POST', body: { memberId: p.memberId, nickname: nickname(), week: weekKey(), weekSec: weekSec() },
    });
    st.setLocal({ group: { snapshot: snap, at: Date.now(), error: '' } });
    return snap;
  } catch (err) {
    const gone = err.status === 404;
    st.setLocal({ group: { snapshot: gone ? null : (cached() || {}).snapshot || null, at: Date.now(), error: explain(err), gone } });
    if (!quiet) toast(explain(err));
    return null;
  } finally {
    busy = false;
  }
}

async function run(label, fn) {
  if (busy) return;
  busy = true;
  message = `${label}…`;
  window.dispatchEvent(new Event('studyquest:rerender'));
  try {
    await fn();
    message = '';
  } catch (err) {
    message = explain(err);
  } finally {
    busy = false;
    window.dispatchEvent(new Event('studyquest:rerender'));
  }
}

function create() {
  const p = st.getState().profile;
  return run('Criando o grupo', async () => {
    const snap = await serverCall('/api/group', {
      method: 'POST',
      body: { memberId: p.memberId, nickname: nickname(), goalHours: draft.goal, kind: draft.kind, worldId: p.worldId, name: draft.name.trim() || 'Grupo de estudo' },
    });
    st.setProfile({ groupCode: snap.code });
    st.setLocal({ group: { snapshot: snap, at: Date.now(), error: '' } });
    busy = false;
    await groupSync();
    toast('Grupo criado! Passe o código para os amigos.');
  });
}

function join() {
  const p = st.getState().profile;
  const code = draft.code.trim().toUpperCase();
  return run('Entrando no grupo', async () => {
    const snap = await serverCall(`/api/group/${encodeURIComponent(code)}/join`, {
      method: 'POST', body: { memberId: p.memberId, nickname: nickname(), week: weekKey() },
    });
    st.setProfile({ groupCode: snap.code });
    st.setLocal({ group: { snapshot: snap, at: Date.now(), error: '' } });
    busy = false;
    await groupSync();
    toast(`Você entrou em ${snap.name}!`);
  });
}

function leave() {
  const p = st.getState().profile;
  if (!confirm('Sair deste grupo? Você pode voltar depois com o código.')) return;
  run('Saindo do grupo', async () => {
    try {
      await serverCall(`/api/group/${p.groupCode}/leave`, { method: 'POST', body: { memberId: p.memberId } });
    } catch (err) {
      if (err.status !== 404) toast('Saiu só neste aparelho: o servidor não respondeu.');
    }
    st.setProfile({ groupCode: '' });
    st.setLocal({ group: null });
  });
}

// ------------------------------------------------------------------ meta coletiva (ponte ou chefe)
export function goalScene(kind, world, progress) {
  const p = Math.max(0, Math.min(1, progress));
  const svg = s('svg', { class: 'goal-scene', viewBox: '0 0 240 110', role: 'img', 'aria-label': kind === 'boss' ? `${world.boss}: ${Math.round((1 - p) * 100)}% da energia restante` : `${world.bridge}: ${Math.round(p * 100)}% construída` });
  const water = '#3a78b0';
  svg.append(s('rect', { x: 0, y: 0, width: 240, height: 110, class: 'goal-sky' }));
  if (kind === 'bridge') {
    svg.append(s('rect', { x: 0, y: 66, width: 240, height: 44, fill: water, opacity: 0.85 }));
    for (let i = 0; i < 6; i++) svg.append(s('path', { d: `M${16 + i * 40} ${82 + (i % 2) * 10}q6 -4 12 0t12 0`, fill: 'none', stroke: '#bfe4f5', 'stroke-width': 1.6, opacity: 0.8 }));
    svg.append(s('rect', { x: 0, y: 52, width: 32, height: 58, class: 'goal-bank' }), s('rect', { x: 208, y: 52, width: 32, height: 58, class: 'goal-bank' }));
    const n = 10;
    const done = Math.floor(p * n + 1e-9);
    for (let i = 0; i < n; i++) {
      const x = 32 + i * 17.6;
      svg.append(s('rect', i < done
        ? { x, y: 56, width: 16.6, height: 7, class: 'goal-plank' }
        : { x, y: 56, width: 16.6, height: 7, class: 'goal-plank-ghost' }));
    }
    const hx = 32 + p * 176 - 12;
    svg.append(s('image', { href: spriteURL(world.hero), x: Math.min(hx, 196), y: 13, width: 24, height: 32, class: 'pix-img', style: { imageRendering: 'pixelated' } }));
  } else {
    svg.append(s('rect', { x: 0, y: 84, width: 240, height: 26, class: 'goal-bank' }));
    const dead = p >= 1;
    svg.append(s('image', {
      href: spriteURL(world.villain), x: 150, y: 14, width: 60, height: 80, style: { imageRendering: 'pixelated', filter: dead ? 'grayscale(1) brightness(0.7)' : 'none' },
    }));
    svg.append(s('image', { href: spriteURL(world.hero), x: 40, y: 38, width: 48, height: 64, style: { imageRendering: 'pixelated' } }));
    svg.append(s('rect', { x: 130, y: 6, width: 100, height: 8, class: 'goal-hp-bg' }), s('rect', { x: 130, y: 6, width: 100 * (1 - p), height: 8, class: 'goal-hp' }));
  }
  return svg;
}

// ------------------------------------------------------------------ cartão da tela inicial
export function summaryCard(d) {
  const c = coop();
  const p = st.getState().profile;
  if (!unlocked(d)) {
    const missing = Math.max(0, st.secForLevel(c.minLevel) - d.totalSec) / 3600;
    return h('section', { class: 'card group-card locked' },
      sectionTitle('Estudo em grupo', icon('lock', 18)),
      h('p', { class: 'muted small' }, `Desbloqueia no nível ${c.minLevel}: some horas com amigos para construir uma ponte ou vencer um chefe. Faltam ${fmtRemaining(missing)} de estudo.`));
  }
  const snap = (cached() || {}).snapshot;
  if (!p.groupCode || !snap) {
    return h('section', { class: 'card group-card' },
      sectionTitle('Estudo em grupo', h('a', { class: 'link', href: '#/grupo' }, 'Abrir')),
      h('p', { class: 'muted small' }, p.groupCode ? 'Toque em Abrir para atualizar o placar do seu grupo.' : 'Junte amigos e somem horas na semana para construir uma ponte ou vencer um chefe.'),
      h('a', { class: 'btn btn-small', href: '#/grupo' }, icon('users', 16), p.groupCode ? 'Ver o grupo' : 'Criar ou entrar'));
  }
  const goal = snap.goalHours * 3600;
  return h('section', { class: 'card group-card' },
    sectionTitle(snap.name, h('a', { class: 'link', href: '#/grupo' }, 'Abrir')),
    bar(snap.totalSec / goal, { label: 'Meta da semana do grupo' }),
    h('p', { class: 'small' }, snap.done ? (snap.kind === 'boss' ? 'Chefe derrotado!' : 'Ponte construída!') : `${fmtHM(snap.totalSec)} de ${snap.goalHours} h nesta semana`));
}

// ------------------------------------------------------------------ tela
export function render(root) {
  const d = st.derived();
  const c = coop();
  const p = st.getState().profile;
  const world = worldById(p.worldId);

  root.append(h('div', { class: 'page-head' }, h('h1', {}, 'Estudo em grupo'), h('a', { class: 'btn btn-small', href: '#/inicio' }, 'Voltar')));

  if (!unlocked(d)) {
    const missing = Math.max(0, st.secForLevel(c.minLevel) - d.totalSec) / 3600;
    root.append(h('section', { class: 'card' }, empty('lock', `Libera no nível ${c.minLevel}`,
      `Você está no nível ${d.level.level}. Faltam ${fmtRemaining(missing)} de estudo para convidar amigos e somar horas na semana.`)));
    return;
  }

  const note = message ? h('p', { class: 'sync-status', role: 'status', 'data-kind': message.endsWith('…') ? 'busy' : 'error' }, message) : null;
  const info = cached();

  if (!p.groupCode) {
    const goalChips = h('div', { class: 'chip-row', role: 'radiogroup', 'aria-label': 'Meta da semana' }, ...c.goalOptions.map((g) => h('button', {
      type: 'button', role: 'radio', 'aria-checked': draft.goal === g, class: `chip-btn${draft.goal === g ? ' on' : ''}`,
      onClick: () => { draft.goal = g; window.dispatchEvent(new Event('studyquest:rerender')); },
    }, `${g} h`)));
    const kindSeg = h('div', { class: 'segmented', role: 'radiogroup', 'aria-label': 'Tipo de meta' },
      ...[['bridge', world.bridge], ['boss', world.boss]].map(([k, label]) => h('button', {
        type: 'button', role: 'radio', 'aria-checked': draft.kind === k, class: `seg${draft.kind === k ? ' on' : ''}`,
        onClick: () => { draft.kind = k; window.dispatchEvent(new Event('studyquest:rerender')); },
      }, k === 'bridge' ? 'Construir ponte' : 'Vencer chefe')));
    root.append(
      h('section', { class: 'card' },
        sectionTitle('Criar um grupo'),
        h('p', { class: 'muted small' }, `Até ${c.maxMembers} pessoas. Cada hora que alguém estuda na semana soma na meta de todos. A semana vai de segunda a domingo.`),
        h('div', { class: 'field' }, h('span', {}, 'Meta da semana'), goalChips),
        h('div', { class: 'field' }, h('span', {}, 'O que o grupo vai fazer?'), kindSeg),
        h('label', { class: 'field' }, h('span', {}, 'Nome do grupo (opcional)'),
          h('input', { class: 'input', type: 'text', maxlength: 40, value: draft.name, placeholder: 'Ex.: Turma do TADS', onInput: (e) => { draft.name = e.target.value; } })),
        h('button', { class: 'btn btn-primary btn-block', disabled: busy, onClick: create }, icon('users', 18), 'Criar grupo')),
      h('section', { class: 'card' },
        sectionTitle('Entrar com um código'),
        h('label', { class: 'field' }, h('span', {}, 'Código do grupo (6 letras e números)'),
          h('input', {
            class: 'input code-input', type: 'text', maxlength: 6, value: draft.code, placeholder: 'ABC234', autocapitalize: 'characters', autocomplete: 'off', spellcheck: 'false',
            onInput: (e) => { e.target.value = e.target.value.toUpperCase(); draft.code = e.target.value; },
          })),
        h('button', { class: 'btn btn-block', disabled: busy, onClick: () => { if (draft.code.trim().length !== 6) { toast('O código tem 6 caracteres.'); return; } join(); } }, 'Entrar no grupo')),
      note);
    return;
  }

  // já está em um grupo: atualiza o placar ao abrir a tela
  const snap = info && info.snapshot;
  if (!info || Date.now() - info.at > 20_000) groupSync();
  if (!snap) {
    root.append(h('section', { class: 'card' },
      empty('users', info && info.gone ? 'Este grupo não existe mais' : 'Carregando o grupo…', info && info.error ? info.error : 'Buscando o placar no servidor.'),
      info && info.gone ? h('button', { class: 'btn btn-block', onClick: () => { st.setProfile({ groupCode: '' }); st.setLocal({ group: null }); } }, 'Escolher outro grupo') : null,
      info && info.error && !info.gone ? h('button', { class: 'btn btn-block', onClick: () => groupSync({ quiet: false }) }, 'Tentar de novo') : null));
    return;
  }

  const gworld = worldById(snap.worldId || p.worldId);
  const goal = snap.goalHours * 3600;
  const progress = snap.totalSec / goal;
  const title = snap.kind === 'boss' ? gworld.boss : gworld.bridge;
  const share = async () => {
    const text = `Vem estudar comigo no StudyQuest! Código do grupo: ${snap.code}`;
    try {
      if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(snap.code); toast('Código copiado!'); }
    } catch { /* cancelado */ }
  };
  root.append(
    h('section', { class: 'card' },
      sectionTitle(snap.name, h('span', { class: 'badge' }, icon('users', 13), `${snap.members.length}/${snap.maxMembers}`)),
      goalScene(snap.kind, gworld, progress),
      h('p', { class: 'goal-title' }, snap.done ? (snap.kind === 'boss' ? `${title} foi derrotado!` : `${title} está pronta!`) : (snap.kind === 'boss' ? `Derrotem: ${title}` : `Construam: ${title}`)),
      bar(progress, { label: 'Meta da semana do grupo' }),
      h('p', { class: 'small' }, `${fmtHM(snap.totalSec)} de ${snap.goalHours} h · semana de ${snap.week.split('-').reverse().slice(0, 2).join('/')}`),
      snap.done ? null : h('p', { class: 'muted small' }, `Faltam ${fmtRemaining(Math.max(0, goal - snap.totalSec) / 3600)}. Cada estudo seu entra sozinho na meta.`)),
    h('section', { class: 'card' },
      sectionTitle('Quem está somando'),
      h('ul', { class: 'list' }, ...snap.members.map((m) => {
        const me = m.memberId === p.memberId;
        return h('li', { class: `list-item${me ? ' me' : ''}` },
          h('div', { class: 'grow' }, h('strong', {}, m.nickname, me ? ' (você)' : ''),
            bar(goal ? m.weekSec / goal : 0, { label: `Contribuição de ${m.nickname}` })),
          h('span', { class: 'time-pill' }, fmtHM(m.weekSec)));
      }))),
    h('section', { class: 'card' },
      sectionTitle('Convidar amigos'),
      h('p', { class: 'muted small' }, 'Quem tiver o código entra no grupo, desde que use o mesmo servidor que você.'),
      h('div', { class: 'row gap' }, h('div', { class: 'code-box', 'aria-label': `Código do grupo: ${snap.code.split('').join(' ')}` }, snap.code),
        h('button', { class: 'btn', onClick: share }, icon('upload', 16), 'Compartilhar')),
      h('div', { class: 'row gap wrap' },
        h('button', { class: 'btn btn-small', disabled: busy, onClick: () => groupSync({ quiet: false }).then((r) => { if (r) toast('Placar atualizado.'); }) }, 'Atualizar placar'),
        h('button', { class: 'btn btn-small btn-danger', onClick: leave }, 'Sair do grupo')),
      info && info.error ? h('p', { class: 'sync-status', role: 'status', 'data-kind': 'error' }, info.error) : null,
      note));
}
