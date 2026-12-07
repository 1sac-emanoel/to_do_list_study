// Primeira abertura: nome, temas de estudo e metas. Tudo pode ser mudado depois no Perfil.
import { h, clear, openSheet, toast } from '../dom.js';
import { icon } from '../icons.js';
import * as st from '../state.js';

const GOALS = [30, 60, 90, 120, 180, 240];
const MINS = [10, 15, 30];
const STEPS = [0.5, 1, 2];

function chips(options, current, onPick, fmt) {
  return h('div', { class: 'chip-row' }, ...options.map((v) => h('button', {
    type: 'button', class: `chip-btn${v === current ? ' on' : ''}`, 'aria-pressed': v === current, onClick: () => onPick(v),
  }, fmt(v))));
}

export function openOnboarding(onDone) {
  const rules = st.getRules();
  const draft = {
    name: st.getState().profile.name,
    themes: [...st.getState().profile.themes],
    dailyGoalMin: st.getState().profile.dailyGoalMin,
    minStreakMin: st.getState().profile.minStreakMin,
    hoursPerLevel: st.getState().profile.hoursPerLevel,
  };
  let step = 0;

  openSheet((close) => {
    const body = h('div', { class: 'onboarding' });

    const draw = () => {
      clear(body);
      body.append(h('div', { class: 'steps', 'aria-label': `Passo ${step + 1} de 3` },
        ...[0, 1, 2].map((i) => h('span', { class: i <= step ? 'on' : '' }))));

      if (step === 0) {
        const input = h('input', {
          class: 'input', type: 'text', maxlength: 40, placeholder: 'Seu nome ou apelido', value: draft.name,
          autocomplete: 'given-name', 'aria-label': 'Seu nome',
          onInput: (e) => { draft.name = e.target.value; },
          onKeydown: (e) => { if (e.key === 'Enter') next(); },
        });
        body.append(
          h('div', { class: 'onb-ico', 'aria-hidden': 'true' }, icon('book', 34, { stroke: 1.4 })),
          h('h2', {}, 'Bem-vindo ao StudyQuest!'),
          h('p', { class: 'muted' }, 'Estude, acumule horas, suba de nível e desbloqueie prêmios para decorar o app. Vamos deixá-lo com a sua cara?'),
          h('label', { class: 'field' }, h('span', {}, 'Como podemos te chamar?'), input),
          h('button', { class: 'btn btn-primary btn-block', onClick: next }, 'Continuar'),
        );
      } else if (step === 1) {
        body.append(
          h('h2', {}, 'O que você estuda?'),
          h('p', { class: 'muted' }, 'Escolha um ou mais temas. Eles aparecem no cronômetro e nas tarefas.'),
          h('div', { class: 'theme-grid' }, ...rules.themes.map((th) => {
            const on = draft.themes.includes(th.id);
            return h('button', {
              type: 'button', class: `theme-card${on ? ' on' : ''}`, 'aria-pressed': on, style: { '--c': th.color },
              onClick: () => {
                draft.themes = on ? draft.themes.filter((x) => x !== th.id) : [...draft.themes, th.id];
                draw();
              },
            }, h('span', { class: 'theme-ico', 'aria-hidden': 'true' }, icon(th.icon, 20)), h('span', {}, th.name));
          })),
          h('div', { class: 'row gap' },
            h('button', { class: 'btn', onClick: () => { step = 0; draw(); } }, 'Voltar'),
            h('button', { class: 'btn btn-primary grow', onClick: next }, 'Continuar')),
        );
      } else {
        body.append(
          h('h2', {}, 'Suas metas'),
          h('p', { class: 'muted' }, 'Sem pressão: você pode ajustar quando quiser.'),
          h('div', { class: 'field' }, h('span', {}, 'Meta de estudo por dia'),
            chips(GOALS, draft.dailyGoalMin, (v) => { draft.dailyGoalMin = v; draw(); }, (v) => (v >= 60 && v % 60 === 0 ? `${v / 60} h` : `${v} min`))),
          h('div', { class: 'field' }, h('span', {}, 'Mínimo para manter a ofensiva'),
            chips(MINS, draft.minStreakMin, (v) => { draft.minStreakMin = v; draw(); }, (v) => `${v} min`)),
          h('div', { class: 'field' }, h('span', {}, 'Velocidade dos níveis (horas por passo)'),
            chips(STEPS, draft.hoursPerLevel, (v) => { draft.hoursPerLevel = v; draw(); }, (v) => `${String(v).replace('.', ',')} h`),
            h('small', { class: 'muted' }, `Com ${String(draft.hoursPerLevel).replace('.', ',')} h por passo, o nível 2 chega em ${String(draft.hoursPerLevel).replace('.', ',')} h, o 3 em ${String(draft.hoursPerLevel * 3).replace('.', ',')} h, o 4 em ${String(draft.hoursPerLevel * 6).replace('.', ',')} h…`)),
          h('div', { class: 'row gap' },
            h('button', { class: 'btn', onClick: () => { step = 1; draw(); } }, 'Voltar'),
            h('button', { class: 'btn btn-primary grow', onClick: finish }, 'Começar a estudar')),
        );
      }
    };

    function next() {
      if (step === 1 && draft.themes.length === 0) {
        toast('Escolha pelo menos um tema.');
        return;
      }
      step += 1;
      draw();
    }

    function finish() {
      st.setProfile({ ...draft, name: draft.name.trim(), onboarded: true });
      close();
      if (onDone) onDone();
    }

    draw();
    return body;
  }, { full: true, dismissible: false, title: 'Configuração inicial' });
}
