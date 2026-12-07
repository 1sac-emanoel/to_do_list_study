// Perfil: nome, temas, metas, prêmios para decorar o app, sincronização e dados.
import { h, toast } from '../dom.js';
import { icon } from '../icons.js';
import * as st from '../state.js';
import { syncNow, testServer, getSyncStatus, onSyncStatus } from '../sync.js';
import { MODES, MODE_LABEL, getMode, setMode } from '../mode.js';
import { avatarEl, rewardVisual, sectionTitle } from './parts.js';

const STEPS = [0.5, 1, 2];

let statusEl = null;
onSyncStatus((status) => {
  if (statusEl && statusEl.isConnected) {
    statusEl.textContent = status.message;
    statusEl.dataset.kind = status.kind;
  }
});

const num = (v, lo, hi, fallback) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : fallback;
};

function identityCard(d) {
  const p = st.getState().profile;
  return h('section', { class: 'card hero-lite' },
    h('div', { class: 'hero-row' },
      avatarEl(76),
      h('div', { class: 'grow' },
        h('label', { class: 'field' }, h('span', {}, 'Seu nome'),
          h('input', {
            class: 'input', type: 'text', maxlength: 40, value: p.name, placeholder: 'Como quer ser chamado(a)?',
            onChange: (e) => st.setProfile({ name: e.target.value.trim() }),
          })),
        h('small', { class: 'muted' }, `Nível ${d.level.level} · ${d.title}`))));
}

function themesCard() {
  const p = st.getState().profile;
  return h('section', { class: 'card' },
    sectionTitle('Meus temas'),
    h('p', { class: 'muted small' }, 'Aparecem no cronômetro e nas tarefas. Mantenha pelo menos um.'),
    h('div', { class: 'theme-grid' }, ...st.getRules().themes.map((th) => {
      const on = p.themes.includes(th.id);
      return h('button', {
        type: 'button', class: `theme-card${on ? ' on' : ''}`, 'aria-pressed': on, style: { '--c': th.color },
        onClick: () => {
          const themes = on ? p.themes.filter((x) => x !== th.id) : [...p.themes, th.id];
          if (themes.length === 0) { toast('Mantenha pelo menos um tema.'); return; }
          st.setProfile({ themes });
        },
      }, h('span', { class: 'theme-ico', 'aria-hidden': 'true' }, icon(th.icon, 20)), h('span', {}, th.name));
    })));
}

function goalsCard() {
  const p = st.getState().profile;
  const field = (label, hint, input) => h('label', { class: 'field' }, h('span', {}, label), input, hint ? h('small', { class: 'muted' }, hint) : null);
  return h('section', { class: 'card' },
    sectionTitle('Metas e níveis'),
    field('Meta de estudo por dia (min)', 'Preenche o anel do cronômetro.', h('input', {
      class: 'input', type: 'number', inputmode: 'numeric', min: 5, max: 1440, step: 5, value: p.dailyGoalMin,
      onChange: (e) => st.setProfile({ dailyGoalMin: num(e.target.value, 5, 1440, p.dailyGoalMin) }),
    })),
    field('Mínimo para manter a ofensiva (min)', 'Quanto estudar no dia para a ofensiva contar.', h('input', {
      class: 'input', type: 'number', inputmode: 'numeric', min: 1, max: 600, step: 1, value: p.minStreakMin,
      onChange: (e) => st.setProfile({ minStreakMin: num(e.target.value, 1, 600, p.minStreakMin) }),
    })),
    h('div', { class: 'field' }, h('span', {}, 'Horas por nível (passo)'),
      h('div', { class: 'segmented', role: 'radiogroup', 'aria-label': 'Horas por nível' }, ...STEPS.map((v) => h('button', {
        type: 'button', role: 'radio', 'aria-checked': p.hoursPerLevel === v, class: `seg${p.hoursPerLevel === v ? ' on' : ''}`,
        onClick: () => st.setProfile({ hoursPerLevel: v }),
      }, `${String(v).replace('.', ',')} h`))),
      h('small', { class: 'muted' }, 'Nível 2 = 1 passo, nível 3 = 3 passos, nível 4 = 6 passos… Mudar isso recalcula seu nível atual.')));
}

function appearanceCard() {
  const mode = getMode();
  return h('section', { class: 'card' },
    sectionTitle('Aparência'),
    h('div', { class: 'segmented', role: 'radiogroup', 'aria-label': 'Modo de cor' }, ...MODES.map((m) => h('button', {
      type: 'button', role: 'radio', 'aria-checked': mode === m, class: `seg${mode === m ? ' on' : ''}`,
      onClick: () => setMode(m),
    }, icon(m === 'auto' ? 'monitor' : m === 'claro' ? 'sun' : 'moon', 16), MODE_LABEL[m]))),
    h('p', { class: 'muted small' }, 'Automático segue o modo do seu aparelho. Esta escolha vale só neste aparelho.'));
}

function decorCard(d) {
  const rules = st.getRules();
  const eq = st.effectiveEquipped(d.level.level);
  return h('section', { class: 'card' },
    sectionTitle('Prêmios e decoração', h('span', { class: 'muted small' }, 'ganhe subindo de nível')),
    ...Object.entries(rules.rewardKinds).map(([kind, kindName]) => h('div', { class: 'decor-group' },
      h('h3', {}, kindName),
      h('div', { class: 'decor-grid' }, ...st.rewardsOfKind(kind).map((r) => {
        const unlocked = st.isUnlocked(r, d.level.level);
        const on = eq[kind] === r.id;
        const zone = r.zone ? rules.zones.find((z) => z.id === r.zone) : null;
        return h('button', {
          type: 'button', class: `decor decor-${kind}${on ? ' on' : ''}${unlocked ? '' : ' locked'}`,
          'aria-pressed': on, disabled: !unlocked,
          'aria-label': unlocked ? `${r.name}${on ? ' (em uso)' : ''}` : `${r.name}, bloqueado até o nível ${r.level}`,
          onClick: () => { st.equip(kind, r.id); toast(`${r.name} equipado!`); },
        }, rewardVisual(r, 40), h('span', { class: 'decor-name' }, r.name),
        zone && !unlocked ? h('span', { class: 'decor-zone' }, zone.name) : null,
        unlocked ? null : h('span', { class: 'decor-lock' }, icon('lock', 13), `Nv ${r.level}`));
      })))));
}

function syncCard() {
  const sync = st.getState().sync;
  const status = getSyncStatus();
  statusEl = h('p', { class: 'sync-status', 'data-kind': status.kind, role: 'status' }, status.message);
  const url = h('input', {
    class: 'input', type: 'url', inputmode: 'url', placeholder: 'http://192.168.0.10:8000', value: sync.serverUrl,
    autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false',
    onChange: (e) => st.setSyncSettings({ serverUrl: e.target.value.trim() }),
  });
  const token = h('input', {
    class: 'input', type: 'password', placeholder: '(opcional)', value: sync.token, autocomplete: 'off',
    onChange: (e) => st.setSyncSettings({ token: e.target.value.trim() }),
  });
  return h('section', { class: 'card' },
    sectionTitle('Sincronizar com o PC', icon('cloud', 20)),
    h('p', { class: 'muted small' }, 'Opcional. Rode python run.py --lan no computador e use o mesmo endereço aqui no celular. Sem servidor, tudo continua funcionando só neste aparelho.'),
    h('label', { class: 'field' }, h('span', {}, 'Endereço do servidor'), url),
    h('label', { class: 'field' }, h('span', {}, 'Token (se você definiu STUDYQUEST_TOKEN)'), token),
    statusEl,
    h('div', { class: 'row gap' },
      h('button', {
        class: 'btn', onClick: async () => {
          st.setSyncSettings({ serverUrl: url.value.trim(), token: token.value.trim() });
          try {
            const info = await testServer(url.value || location.origin);
            toast(`Servidor ok (v${info.version})${info.auth ? ' · exige token' : ''}`);
          } catch { toast('Não consegui falar com esse endereço.'); }
        },
      }, 'Testar'),
      h('button', {
        class: 'btn btn-primary grow', onClick: async () => {
          st.setSyncSettings({ serverUrl: url.value.trim(), token: token.value.trim() });
          const ok = await syncNow();
          if (ok) toast('Tudo sincronizado!');
        },
      }, 'Sincronizar agora')));
}

function dataCard() {
  const file = h('input', {
    type: 'file', accept: 'application/json,.json', class: 'sr-only', 'aria-label': 'Escolher arquivo de backup',
    onChange: async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      try {
        if (!confirm('Importar vai substituir os dados deste aparelho. Continuar?')) return;
        st.importData(await f.text());
        toast('Backup importado.');
      } catch { toast('Arquivo inválido.'); }
      e.target.value = '';
    },
  });
  return h('section', { class: 'card' },
    sectionTitle('Seus dados'),
    h('p', { class: 'muted small' }, 'Tudo fica salvo neste aparelho. Faça backup de vez em quando.'),
    h('div', { class: 'row gap wrap' },
      h('button', {
        class: 'btn', onClick: () => {
          const blob = new Blob([st.exportData()], { type: 'application/json' });
          const a = h('a', { href: URL.createObjectURL(blob), download: `studyquest-backup-${st.today()}.json` });
          document.body.append(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        },
      }, icon('download', 18), 'Exportar'),
      h('button', { class: 'btn', onClick: () => file.click() }, icon('upload', 18), 'Importar'),
      file,
      h('button', {
        class: 'btn btn-danger', onClick: () => {
          if (confirm('Apagar TODOS os dados deste aparelho? Isso não pode ser desfeito.')) {
            st.resetAll();
            location.hash = '#/inicio';
            location.reload();
          }
        },
      }, icon('trash', 18), 'Apagar tudo')));
}

export function render(root) {
  const d = st.derived();
  root.append(h('div', { class: 'page-head' }, h('h1', {}, 'Perfil')),
    identityCard(d), themesCard(), goalsCard(), appearanceCard(), decorCard(d), syncCard(), dataCard(),
    h('p', { class: 'muted small center' }, 'StudyQuest 2.0 · feito para estudar sem pressão'));
}
