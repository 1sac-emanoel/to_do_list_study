// Entrada do app: apelido, e-mail, telefone e tema literário; depois avatar, matérias e metas.
// Não existe senha: o perfil fica neste aparelho e, se a pessoa sincronizar, no servidor dela.
import { h, clear, openSheet, toast } from '../dom.js';
import { secNeeded } from '../engine.js';
import { icon } from '../icons.js';
import { isDark } from '../mode.js';
import * as st from '../state.js';
import { syncNow } from '../sync.js';
import { worldById } from '../worlds.js';
import { applyTheme } from '../theme.js';
import { playSting } from '../audio.js';
import { avatarEditor, textField, validateAccount, worldPicker } from './account.js';
import { openTutorial } from './tutorial.js';

const GOALS = [30, 60, 90, 120, 180, 240];
const MINS = [10, 15, 30];
const fmtH = (v) => String(Math.round(v * 10) / 10).replace('.', ',');

function chips(options, current, onPick, fmt) {
  return h('div', { class: 'chip-row', role: 'radiogroup' }, ...options.map((v) => h('button', {
    type: 'button', role: 'radio', 'aria-checked': v === current, class: `chip-btn${v === current ? ' on' : ''}`, onClick: () => onPick(v),
  }, fmt(v))));
}

export function openOnboarding(onDone) {
  const rules = st.getRules();
  const p0 = st.getState().profile;
  const draft = {
    name: p0.name, email: p0.email, phone: p0.phone, worldId: p0.worldId,
    avatar: { ...p0.avatar },
    themes: [...p0.themes], dailyGoalMin: p0.dailyGoalMin, minStreakMin: p0.minStreakMin, hoursPerLevel: p0.hoursPerLevel,
  };
  let step = 0; // 0 entrada · 1 avatar · 2 matérias · 3 metas · 4 pronto · 'device' = já uso em outro aparelho
  let errors = {};
  let deviceMsg = '';
  let deviceUrl = st.getState().sync.serverUrl;
  let deviceToken = st.getState().sync.token;

  openSheet((close) => {
    const body = h('div', { class: 'onboarding' });

    const stepper = () => h('div', { class: 'steps', role: 'img', 'aria-label': `Passo ${Math.min(step, 4) + 1} de 5` },
      ...[0, 1, 2, 3, 4].map((i) => h('span', { class: i <= step ? 'on' : '' })));

    const draw = () => {
      clear(body);
      if (step === 'device') return drawDevice();
      body.append(stepper());
      if (step === 0) drawLogin();
      else if (step === 1) drawAvatar();
      else if (step === 2) drawSubjects();
      else if (step === 3) drawGoals();
      else drawDone();
    };

    // ----- 0 · entrada
    function drawLogin() {
      const nameField = textField({
        id: 'ob-name', label: 'Apelido', hint: 'Aparece no seu perfil e nos grupos de estudo.', error: errors.name, type: 'text', maxlength: 24,
        autocomplete: 'nickname', value: draft.name, required: true, onInput: (e) => { draft.name = e.target.value; },
      });
      const emailField = textField({
        id: 'ob-email', label: 'E-mail (opcional)', hint: 'Para você se reconhecer em outro aparelho.', error: errors.email, type: 'email', inputmode: 'email',
        autocomplete: 'email', value: draft.email, autocapitalize: 'off', onInput: (e) => { draft.email = e.target.value; },
      });
      const phoneField = textField({
        id: 'ob-phone', label: 'Telefone (opcional)', hint: 'Com DDD.', error: errors.phone, type: 'tel', inputmode: 'tel',
        autocomplete: 'tel', value: draft.phone, onInput: (e) => { draft.phone = e.target.value; },
      });
      body.append(
        h('div', { class: 'onb-ico', 'aria-hidden': 'true' }, icon('book', 34, { stroke: 1.4 })),
        h('h2', {}, 'Bem-vindo ao Scriba Quest!'),
        h('p', { class: 'muted' }, 'Estude, suba de nível e restaure um ambiente inteiro. Vamos criar o seu perfil.'),
        h('form', {
          class: 'form', novalidate: true,
          onSubmit: (e) => { e.preventDefault(); toAvatar(); },
        },
        nameField, emailField, phoneField,
        h('div', { class: 'field' }, h('span', {}, 'Seu tema literário'),
          h('p', { class: 'muted small' }, 'Muda as cores, os personagens, os cenários e o relógio. Você pode trocar quando quiser.'),
          worldPicker(draft.worldId, (id) => { draft.worldId = id; st.setAccount({ worldId: id }); applyTheme(id, isDark()); playSting(id); draw(); })),
        h('p', { class: 'muted small' }, worldById(draft.worldId).blurb),
        h('button', { type: 'submit', class: 'btn btn-primary btn-block' }, 'Continuar')),
        h('p', { class: 'muted small center' }, 'Sem senha: seu perfil fica salvo neste aparelho e, se você sincronizar, no seu servidor.'),
        h('button', { type: 'button', class: 'link-btn', onClick: () => { step = 'device'; draw(); } }, 'Já uso o Scriba Quest em outro aparelho'));
      const firstBad = body.querySelector('[aria-invalid="true"]');
      if (firstBad) firstBad.focus();
    }

    function toAvatar() {
      errors = validateAccount(draft);
      if (Object.keys(errors).length) { draw(); return; }
      st.setAccount({ name: draft.name, email: draft.email, phone: draft.phone, worldId: draft.worldId });
      step = 1; draw();
    }

    // ----- 1 · avatar
    function drawAvatar() {
      const w = worldById(draft.worldId);
      body.append(
        h('h2', {}, 'Crie o seu avatar'),
        h('p', { class: 'muted' }, `Você será um viajante em ${w.name}. Ele aparece na trilha, no seu perfil e no tutorial.`),
        avatarEditor(draft.worldId, draft.avatar, () => {}),
        h('div', { class: 'row gap' },
          h('button', { class: 'btn', onClick: () => { step = 0; draw(); } }, 'Voltar'),
          h('button', { class: 'btn btn-primary grow', onClick: () => { st.setAccount({ avatar: draft.avatar }); step = 2; draw(); } }, 'Continuar')));
    }

    // ----- 2 · matérias
    function drawSubjects() {
      body.append(
        h('h2', {}, 'O que você estuda?'),
        h('p', { class: 'muted' }, 'Escolha uma ou mais matérias. Elas aparecem no cronômetro e nas tarefas.'),
        h('div', { class: 'theme-grid' }, ...rules.themes.map((th) => {
          const on = draft.themes.includes(th.id);
          return h('button', {
            type: 'button', class: `theme-card${on ? ' on' : ''}`, 'aria-pressed': on, style: { '--c': th.color },
            onClick: () => { draft.themes = on ? draft.themes.filter((x) => x !== th.id) : [...draft.themes, th.id]; draw(); },
          }, h('span', { class: 'theme-ico', 'aria-hidden': 'true' }, icon(th.icon, 20)), h('span', {}, th.name));
        })),
        h('div', { class: 'row gap' },
          h('button', { class: 'btn', onClick: () => { step = 1; draw(); } }, 'Voltar'),
          h('button', { class: 'btn btn-primary grow', onClick: () => { if (!draft.themes.length) { toast('Escolha pelo menos uma matéria.'); return; } step = 3; draw(); } }, 'Continuar')));
    }

    // ----- 3 · metas e ritmo
    function drawGoals() {
      const paces = rules.paces;
      body.append(
        h('h2', {}, 'Suas metas'),
        h('p', { class: 'muted' }, 'Sem pressão: você pode ajustar quando quiser.'),
        h('div', { class: 'field' }, h('span', {}, 'Meta de estudo por dia'),
          chips(GOALS, draft.dailyGoalMin, (v) => { draft.dailyGoalMin = v; draw(); }, (v) => (v >= 60 && v % 60 === 0 ? `${v / 60} h` : `${v} min`))),
        h('div', { class: 'field' }, h('span', {}, 'Mínimo para manter a ofensiva'),
          chips(MINS, draft.minStreakMin, (v) => { draft.minStreakMin = v; draw(); }, (v) => `${v} min`)),
        h('div', { class: 'field' }, h('span', {}, 'Ritmo dos níveis e dos itens de ritmo'),
          h('div', { class: 'segmented', role: 'radiogroup', 'aria-label': 'Ritmo' }, ...paces.map((pc) => h('button', {
            type: 'button', role: 'radio', 'aria-checked': draft.hoursPerLevel === pc.step, class: `seg${draft.hoursPerLevel === pc.step ? ' on' : ''}`,
            onClick: () => { draft.hoursPerLevel = pc.step; draw(); },
          }, pc.name))),
          h('small', { class: 'muted' }, `Neste ritmo: nível 2 em ${fmtH(secNeeded(2, draft.hoursPerLevel) / 3600)} h, nível 5 em ${fmtH(secNeeded(5, draft.hoursPerLevel) / 3600)} h e nível 10 em ${fmtH(secNeeded(10, draft.hoursPerLevel) / 3600)} h de estudo.`)),
        h('div', { class: 'row gap' },
          h('button', { class: 'btn', onClick: () => { step = 2; draw(); } }, 'Voltar'),
          h('button', { class: 'btn btn-primary grow', onClick: finish }, 'Concluir')));
    }

    function finish() {
      st.setProfile({
        themes: draft.themes, dailyGoalMin: draft.dailyGoalMin, minStreakMin: draft.minStreakMin, hoursPerLevel: draft.hoursPerLevel, onboarded: true,
      });
      step = 4; draw();
    }

    // ----- 4 · pronto
    function drawDone() {
      const w = worldById(draft.worldId);
      body.append(
        h('div', { class: 'onb-ico', 'aria-hidden': 'true' }, icon('sparkles', 34, { stroke: 1.4 })),
        h('h2', {}, `Tudo pronto, ${draft.name.trim()}!`),
        h('p', { class: 'muted' }, `Quer ver um filme curto (cerca de 45 segundos) com o seu avatar mostrando como o app funciona, com a trilha sonora de ${w.name}?`),
        h('button', { class: 'btn btn-primary btn-block', onClick: () => { close(); if (onDone) onDone(); openTutorial(); } }, icon('film', 18), 'Ver o tutorial'),
        h('button', { class: 'btn btn-block', onClick: () => { st.setLocal({ tutorialSeen: true }); close(); if (onDone) onDone(); } }, 'Agora não'),
        h('p', { class: 'muted small center' }, 'Você pode ver o tutorial quando quiser em Perfil.'));
    }

    // ----- já uso em outro aparelho
    function drawDevice() {
      body.append(
        h('h2', {}, 'Entrar com o seu servidor'),
        h('p', { class: 'muted' }, 'Use o mesmo endereço que você configurou no outro aparelho (python run.py --lan no computador). O perfil, as tarefas e os estudos vêm de lá.'),
        textField({ id: 'dv-url', label: 'Endereço do servidor', hint: 'Exemplo: http://192.168.0.10:8000', type: 'url', inputmode: 'url', value: deviceUrl, autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false', onInput: (e) => { deviceUrl = e.target.value; } }),
        textField({ id: 'dv-token', label: 'Token (se você definiu um)', type: 'password', value: deviceToken, autocomplete: 'off', onInput: (e) => { deviceToken = e.target.value; } }),
        deviceMsg ? h('p', { class: 'sync-status', role: 'status', 'data-kind': 'error' }, deviceMsg) : null,
        h('div', { class: 'row gap' },
          h('button', { class: 'btn', onClick: () => { step = 0; draw(); } }, 'Voltar'),
          h('button', {
            class: 'btn btn-primary grow', onClick: async () => {
              st.setSyncSettings({ serverUrl: deviceUrl.trim(), token: deviceToken.trim() });
              deviceMsg = 'Conectando…'; draw();
              const ok = await syncNow();
              if (ok && st.getState().profile.onboarded) { toast('Bem-vindo de volta!'); close(); if (onDone) onDone(); return; }
              deviceMsg = ok ? 'Conectei, mas esse servidor ainda não tem um perfil. Crie o seu aqui.' : 'Não consegui falar com esse servidor. Confira o endereço e o token.';
              draw();
            },
          }, 'Conectar')));
    }

    draw();
    return body;
  }, { full: true, dismissible: false, title: '' });
}
