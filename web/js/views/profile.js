// Perfil: conta e tema literário, avatar, matérias, metas, tutorial, sincronização e dados.
import { h, toast } from '../dom.js';
import { icon } from '../icons.js';
import * as st from '../state.js';
import { syncNow, testServer, getSyncStatus, onSyncStatus, signup, login, logout } from '../sync.js';
import { MODES, MODE_LABEL, getMode, setMode } from '../mode.js';
import { applyTheme } from '../theme.js';
import { playSting } from '../audio.js';
import { isDark } from '../mode.js';
import { avatarEditor, textField, validateAccount, worldPicker } from './account.js';
import { accordionSection, avatarEl } from './parts.js';
import { openTutorial } from './tutorial.js';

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

function accountCard(d) {
  const p = st.getState().profile;
  const draft = { name: p.name, email: p.email, phone: p.phone };
  const box = h('div', { class: 'card-body hero-lite' });
  const paint = (errors = {}) => {
    const form = h('form', { class: 'account-form', novalidate: true, onSubmit: (e) => {
      e.preventDefault();
      const err = validateAccount(draft);
      if (Object.keys(err).length) { paint(err); const first = box.querySelector('[aria-invalid="true"]'); if (first) first.focus(); return; }
      st.setAccount(draft);
      toast('Dados salvos.');
      paint();
    } },
    textField({ id: 'acc-name', label: 'Apelido', error: errors.name, value: draft.name, maxlength: 24, autocomplete: 'nickname', onInput: (e) => { draft.name = e.target.value; } }),
    textField({ id: 'acc-email', label: 'E-mail (opcional)', hint: 'Só para você reconhecer a conta. Não enviamos mensagens.', error: errors.email, type: 'email', inputmode: 'email', value: draft.email, autocomplete: 'email', onInput: (e) => { draft.email = e.target.value; } }),
    textField({ id: 'acc-phone', label: 'Telefone (opcional)', error: errors.phone, type: 'tel', inputmode: 'tel', value: draft.phone, autocomplete: 'tel', onInput: (e) => { draft.phone = e.target.value; } }),
    h('button', { class: 'btn btn-primary', type: 'submit' }, 'Salvar dados'));
    box.replaceChildren(
      h('div', { class: 'hero-row' }, avatarEl(76), h('div', { class: 'grow' }, h('strong', {}, p.name || 'Estudante'), h('div', { class: 'muted small' }, `Nível ${d.level.level} · ${d.title}`))),
      form);
  };
  paint();
  return box;
}

function worldCard() {
  const p = st.getState().profile;
  const avatar = { ...p.avatar };
  const box = h('div', { class: 'card-body' });
  const paint = (worldId) => {
    box.replaceChildren(
      h('p', { class: 'muted small' }, 'Muda cores, cenários, personagens, relógio e trilha sonora. Seu progresso é mantido.'),
      worldPicker(worldId, (id) => {
        st.setAccount({ worldId: id });
        applyTheme(id, isDark());
        playSting(id);
        paint(id);
      }),
      h('h3', {}, 'Seu avatar'),
      avatarEditor(worldId, avatar, (a) => st.setAccount({ avatar: a })));
  };
  paint(p.worldId);
  return box;
}

function tutorialCard() {
  return h('div', { class: 'card-body' },
    h('p', { class: 'muted small' }, 'Um filme curto, com o seu avatar e a trilha sonora do seu tema, mostra como o app funciona.'),
    h('button', { class: 'btn', type: 'button', onClick: openTutorial }, icon('film', 18), 'Ver o tutorial'));
}

function themesCard() {
  const p = st.getState().profile;
  return h('div', { class: 'card-body' },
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
  return h('div', { class: 'card-body' },
    field('Meta de estudo por dia (min)', 'Preenche o anel do cronômetro.', h('input', {
      class: 'input', type: 'number', inputmode: 'numeric', min: 5, max: 1440, step: 5, value: p.dailyGoalMin,
      onChange: (e) => st.setProfile({ dailyGoalMin: num(e.target.value, 5, 1440, p.dailyGoalMin) }),
    })),
    field('Mínimo para manter a ofensiva (min)', 'Quanto estudar no dia para a ofensiva contar.', h('input', {
      class: 'input', type: 'number', inputmode: 'numeric', min: 1, max: 600, step: 1, value: p.minStreakMin,
      onChange: (e) => st.setProfile({ minStreakMin: num(e.target.value, 1, 600, p.minStreakMin) }),
    })),
    h('div', { class: 'field' }, h('span', {}, 'Ritmo de subida de nível'),
      h('div', { class: 'segmented', role: 'radiogroup', 'aria-label': 'Ritmo de subida de nível' }, ...st.getRules().paces.map((pc) => h('button', {
        type: 'button', role: 'radio', 'aria-checked': p.hoursPerLevel === pc.step, class: `seg${p.hoursPerLevel === pc.step ? ' on' : ''}`,
        onClick: () => st.setProfile({ hoursPerLevel: pc.step }),
      }, pc.name))),
      h('small', { class: 'muted' }, 'O ritmo muda quando os itens de nível chegam. Itens com horas fixas (como "20 h de estudo") não mudam. Trocar o ritmo recalcula seu nível atual.')));
}

function appearanceCard() {
  const mode = getMode();
  return h('div', { class: 'card-body' },
    h('div', { class: 'segmented', role: 'radiogroup', 'aria-label': 'Modo de cor' }, ...MODES.map((m) => h('button', {
      type: 'button', role: 'radio', 'aria-checked': mode === m, class: `seg${mode === m ? ' on' : ''}`,
      onClick: () => setMode(m),
    }, icon(m === 'auto' ? 'monitor' : m === 'claro' ? 'sun' : 'moon', 16), MODE_LABEL[m]))),
    h('p', { class: 'muted small' }, 'Automático segue o modo do seu aparelho. Esta escolha vale só neste aparelho.'));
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
  const invite = h('input', {
    class: 'input', type: 'password', placeholder: '(opcional)', value: sync.token, autocomplete: 'off',
    onChange: (e) => st.setSyncSettings({ token: e.target.value.trim() }),
  });
  const logged = Boolean(sync.authToken);
  const member = h('input', {
    class: 'input', placeholder: 'seu-usuario', value: sync.memberId, autocomplete: 'username',
    autocapitalize: 'off', spellcheck: 'false', disabled: logged,
  });
  const pass = h('input', {
    class: 'input', type: 'password', placeholder: 'sua senha', autocomplete: 'current-password', disabled: logged,
  });
  const saveServer = () => st.setSyncSettings({ serverUrl: url.value.trim(), token: invite.value.trim() });
  return h('div', { class: 'card-body' },
    h('p', { class: 'muted small' }, 'Opcional. Aponte para o servidor hospedado (ou rode python run.py --lan no computador) e entre com seu usuário. Sem servidor, tudo continua funcionando só neste aparelho.'),
    h('label', { class: 'field' }, h('span', {}, 'Endereço do servidor'), url),
    h('label', { class: 'field' }, h('span', {}, 'Código de convite (se o servidor pedir)'), invite),
    logged
      ? h('p', { class: 'muted small' }, `Conectado como `, h('strong', {}, sync.memberId), '.')
      : h('div', {},
          h('label', { class: 'field' }, h('span', {}, 'Usuário'), member),
          h('label', { class: 'field' }, h('span', {}, 'Senha'), pass)),
    statusEl,
    h('div', { class: 'row gap wrap' },
      h('button', {
        class: 'btn', onClick: async () => {
          saveServer();
          try {
            const info = await testServer(url.value || location.origin);
            toast(`Servidor ok (v${info.version})${info.signupInviteRequired ? ' · exige convite pra criar conta' : ''}`);
          } catch { toast('Não consegui falar com esse endereço.'); }
        },
      }, 'Testar'),
      logged
        ? h('button', { class: 'btn', style: { flex: '1 1 150px' }, onClick: () => { logout(); } }, 'Sair da conta')
        : h('button', {
            class: 'btn', onClick: async () => {
              saveServer();
              try { await signup(member.value.trim(), pass.value); toast('Conta criada — já sincronizando.'); await syncNow(); }
              catch (err) { toast(err.message || 'Não foi possível criar a conta.'); }
            },
          }, 'Criar conta'),
      logged
        ? h('button', {
            class: 'btn btn-primary', style: { flex: '1 1 150px' }, onClick: async () => {
              const ok = await syncNow();
              if (ok) toast('Tudo sincronizado!');
            },
          }, 'Sincronizar agora')
        : h('button', {
            class: 'btn btn-primary', style: { flex: '1 1 150px' }, onClick: async () => {
              saveServer();
              try { await login(member.value.trim(), pass.value); toast('Login feito — já sincronizando.'); await syncNow(); }
              catch (err) { toast(err.message || 'Não foi possível entrar.'); }
            },
          }, 'Entrar')));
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
  return h('div', { class: 'card-body' },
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
  root.append(
    h('div', { class: 'page-head' }, h('h1', {}, 'Perfil')),
    h('p', { class: 'muted small' }, 'Toque em cada seção para abrir. Só o essencial aparece de início.'),
    accordionSection('Conta', 'user', accountCard(d), { open: true }),
    accordionSection('Tema literário e avatar', 'book', worldCard()),
    accordionSection('Meus temas', 'list', themesCard()),
    accordionSection('Metas e níveis', 'flag', goalsCard()),
    accordionSection('Aparência', 'sun', appearanceCard()),
    accordionSection('Tutorial', 'film', tutorialCard()),
    accordionSection('Sincronizar com o PC', 'cloud', syncCard()),
    accordionSection('Seus dados', 'download', dataCard()),
    h('p', { class: 'muted small center' }, 'Scriba Quest 3.0 · feito para estudar sem pressão'));
}
