// Tarefas: lista com descrição, tema, prioridade e prazo; cada tarefa pode iniciar o cronômetro.
import { h, openSheet, toast } from '../dom.js';
import { fmtHM } from '../engine.js';
import { icon } from '../icons.js';
import * as st from '../state.js';
import { themeBadge, empty, dueInfo, PRIORITY } from './parts.js';

let filter = 'open'; // open | done | all
let themeFilter = null;

function sorted(tasks, today) {
  return tasks.sort((a, b) => {
    if (!!a.doneDate !== !!b.doneDate) return a.doneDate ? 1 : -1;
    if (a.doneDate) return a.doneDate < b.doneDate ? 1 : -1;
    const la = a.due && a.due < today ? 0 : 1;
    const lb = b.due && b.due < today ? 0 : 1;
    if (la !== lb) return la - lb;
    if ((a.due || '9') !== (b.due || '9')) return (a.due || '9') < (b.due || '9') ? -1 : 1;
    return PRIORITY[a.priority].order - PRIORITY[b.priority].order;
  });
}

function taskItem(t, d) {
  const due = dueInfo(t.due, d.today, !!t.doneDate);
  const spent = d.spentByTask[t.id] || 0;
  const busy = st.getState().timer.status !== 'idle';
  return h('li', { class: `task${t.doneDate ? ' done' : ''}${due && due.late ? ' late' : ''}` },
    h('button', {
      class: 'check', 'aria-pressed': !!t.doneDate,
      'aria-label': t.doneDate ? `Reabrir: ${t.title}` : `Concluir: ${t.title}`,
      onClick: () => {
        st.toggleTask(t.id);
        if (!t.doneDate) toast('Tarefa concluída!');
      },
    }, icon('check', 16)),
    h('button', { class: 'task-body', onClick: () => openTaskForm(t), 'aria-label': `Editar: ${t.title}` },
      h('span', { class: 'task-title' }, t.title),
      t.desc ? h('span', { class: 'task-desc' }, t.desc) : null,
      h('span', { class: 'meta' },
        themeBadge(st.themeById(t.themeId)),
        h('span', { class: `badge prio-${t.priority}` }, PRIORITY[t.priority].label),
        due ? h('span', { class: `badge${due.late ? ' badge-late' : ''}` }, icon('calendar', 14), due.text) : null,
        spent > 0 ? h('span', { class: 'badge' }, icon('clock', 14), fmtHM(spent)) : null)),
    t.doneDate ? null : h('button', {
      class: 'icon-btn', 'aria-label': `Estudar: ${t.title}`, disabled: busy, title: busy ? 'Conclua o estudo atual primeiro' : 'Iniciar cronômetro',
      onClick: () => {
        st.startTimer({ taskId: t.id, themeId: t.themeId || st.getState().timer.themeId });
        location.hash = '#/inicio';
      },
    }, icon('play', 18)));
}

export function render(root) {
  const d = st.derived();
  const all = st.visibleTasks();
  const shown = sorted(all.filter((t) => {
    if (filter === 'open' && t.doneDate) return false;
    if (filter === 'done' && !t.doneDate) return false;
    return !themeFilter || t.themeId === themeFilter;
  }), d.today);

  const seg = (value, label) => h('button', {
    class: `seg${filter === value ? ' on' : ''}`, 'aria-pressed': filter === value,
    onClick: () => { filter = value; rerender(); },
  }, label);

  root.append(
    h('div', { class: 'page-head' },
      h('h1', {}, 'Tarefas'),
      h('button', { class: 'btn btn-primary', onClick: () => openTaskForm(null) }, icon('plus', 18), 'Nova')),
    h('div', { class: 'segmented', role: 'group', 'aria-label': 'Filtrar tarefas' },
      seg('open', `Abertas (${all.filter((t) => !t.doneDate).length})`),
      seg('done', `Feitas (${all.filter((t) => t.doneDate).length})`),
      seg('all', 'Todas')),
    h('div', { class: 'chip-row scroll-x', role: 'group', 'aria-label': 'Filtrar por tema' },
      h('button', { class: `chip-btn${themeFilter === null ? ' on' : ''}`, 'aria-pressed': themeFilter === null, onClick: () => { themeFilter = null; rerender(); } }, 'Todos os temas'),
      ...st.userThemes().map((th) => h('button', {
        class: `chip-btn${themeFilter === th.id ? ' on' : ''}`, 'aria-pressed': themeFilter === th.id, style: { '--c': th.color },
        onClick: () => { themeFilter = themeFilter === th.id ? null : th.id; rerender(); },
      }, icon(th.icon, 15), th.name))),
    shown.length === 0
      ? empty(filter === 'done' ? 'flag' : 'list',
        filter === 'done' ? 'Nenhuma tarefa concluída ainda' : 'Nenhuma tarefa por aqui',
        filter === 'done' ? 'Conclua tarefas para vê-las aqui.' : 'Toque em “Nova” para criar sua primeira tarefa.')
      : h('ul', { class: 'task-list' }, ...shown.map((t) => taskItem(t, d))));
}

// Os filtros são só visuais: pedir um novo desenho à tela atual.
function rerender() {
  window.dispatchEvent(new Event('studyquest:rerender'));
}

/** Formulário de criação/edição (task = null para criar). */
export function openTaskForm(task) {
  const themes = st.userThemes();
  const draft = {
    title: task ? task.title : '',
    desc: task ? task.desc : '',
    themeId: task ? task.themeId : (st.getState().timer.themeId || themes[0].id),
    priority: task ? task.priority : 'media',
    due: task ? task.due || '' : '',
  };

  openSheet((close) => {
    const title = h('input', {
      class: 'input', type: 'text', maxlength: 120, value: draft.title, placeholder: 'Ex.: Resolver lista de MDC e MMC',
      onInput: (e) => { draft.title = e.target.value; },
    });
    const desc = h('textarea', {
      class: 'textarea', rows: 4, maxlength: 2000, placeholder: 'Detalhes: capítulos, páginas, exercícios, links…',
      onInput: (e) => { draft.desc = e.target.value; },
    }, draft.desc);
    const theme = h('select', { class: 'select', onChange: (e) => { draft.themeId = e.target.value || null; } },
      h('option', { value: '' }, 'Sem tema'),
      ...st.getRules().themes.map((th) => h('option', { value: th.id, selected: th.id === draft.themeId }, th.name)));
    const prio = h('div', { class: 'segmented', role: 'radiogroup', 'aria-label': 'Prioridade' });
    const drawPrio = () => {
      prio.replaceChildren(...['baixa', 'media', 'alta'].map((p) => h('button', {
        type: 'button', role: 'radio', 'aria-checked': draft.priority === p, class: `seg${draft.priority === p ? ' on' : ''}`,
        onClick: () => { draft.priority = p; drawPrio(); },
      }, PRIORITY[p].label)));
    };
    drawPrio();
    const due = h('input', { class: 'input', type: 'date', value: draft.due, onChange: (e) => { draft.due = e.target.value; } });

    const save = () => {
      if (!draft.title.trim()) {
        toast('Dê um título para a tarefa.');
        title.focus();
        return;
      }
      const data = { title: draft.title.trim(), desc: draft.desc.trim(), themeId: draft.themeId || null, priority: draft.priority, due: draft.due || null };
      if (task) st.updateTask(task.id, data);
      else st.addTask(data);
      close();
      toast(task ? 'Tarefa atualizada.' : 'Tarefa criada!');
    };

    return h('form', { class: 'form', onSubmit: (e) => { e.preventDefault(); save(); } },
      h('label', { class: 'field' }, h('span', {}, 'Título'), title),
      h('label', { class: 'field' }, h('span', {}, 'Descrição'), desc),
      h('label', { class: 'field' }, h('span', {}, 'Tema'), theme),
      h('div', { class: 'field' }, h('span', {}, 'Prioridade'), prio),
      h('label', { class: 'field' }, h('span', {}, 'Prazo (opcional)'), due),
      h('div', { class: 'row gap' },
        task ? h('button', {
          type: 'button', class: 'btn btn-danger', 'aria-label': 'Excluir tarefa',
          onClick: () => {
            if (confirm('Excluir esta tarefa? Os estudos já registrados continuam salvos.')) {
              st.deleteTask(task.id);
              close();
              toast('Tarefa excluída.');
            }
          },
        }, icon('trash', 18)) : null,
        h('button', { type: 'button', class: 'btn', onClick: close }, 'Cancelar'),
        h('button', { type: 'submit', class: 'btn btn-primary grow' }, task ? 'Salvar' : 'Criar tarefa')));
  }, { title: task ? 'Editar tarefa' : 'Nova tarefa' });
}
