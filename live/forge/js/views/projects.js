// Project Lab: stages board, milestones, tasks with subtasks/dependencies/blockers, documentation, skills & evidence.
import { S, get, put, post, del, esc, on, $, linkOrText, fmtMin, fmtPct, fmtDate, relDate, badge, bar, todayISO, openForm, confirmDelete,
  toast, promptDialog, confirmDialog } from '../ui.js';

const STAGES = ['Idea', 'Research', 'Planning', 'Development', 'Testing', 'Documentation', 'Completed', 'Archived'];
const DOCS = ['Problem statement', 'Research', 'Requirements', 'Architecture', 'Technologies', 'Development decisions', 'Bugs and solutions', 'Results', 'Lessons learned', 'Future improvements'];
const TASK_FIELDS = ['title', 'status', 'priority', 'scheduled_date', 'start_time', 'est_min', 'actual_min', 'deadline', 'milestone_id', 'parent_id', 'depends_on_id', 'blocker', 'description', 'notes'];

export async function render(view, parts) {
  if (parts[0]) return detail(view, parts[0], parts[1] || 'overview');
  const rows = await get('/projects/overview');
  const showArchived = localStorage.getItem('forge.showArchived') === '1';
  const stages = STAGES.filter(s => showArchived || s !== 'Archived');
  view.innerHTML = `<div class="page-head"><div><h1>Project Lab</h1><div class="sub">Turn knowledge into working things: idea → build → document → evidence</div></div>
    <div class="row"><label class="chk small"><input type="checkbox" data-arch ${showArchived ? 'checked' : ''}> Show archived</label><button class="btn primary" data-new>+ Project</button></div></div>
    ${rows.length ? `<div class="board">${stages.map(st => { const list = rows.filter(p => p.stage === st); return `<div class="col"><h3><span>${st}</span><span>${list.length}</span></h3>
      ${list.map(p => `<div class="card" data-open="${p.id}"><div class="row between"><b class="ellipsis">${esc(p.name)}</b>${badge(p.priority)}</div>
        <div class="muted small">${esc(p.category)}${p.target_date ? ' · due ' + fmtDate(p.target_date) : ''}</div>
        <div style="margin-top:6px">${bar(p.progress_pct, p.stage === 'Completed' ? 'ok' : '')}</div><div class="muted small">${p.tasks_done}/${p.tasks} tasks · ${p.milestones_done}/${p.milestones} milestones</div></div>`).join('')}</div>`; }).join('')}</div>`
      : `<div class="panel"><div class="empty-big"><h3>No projects yet</h3><p>A project converts what you learn into evidence of competence. Start small: something you can finish in 2–4 weeks next to your studies, like a marks analyser in Python or a JEE formula flash-card CLI.</p><button class="btn primary" data-new>Create your first project</button></div></div>`}`;
  on(view, '[data-new]', 'click', () => openForm('projects', { hide: ['completed_on'], onSaved: r => r && (location.hash = '#/projects/' + r.id) }));
  on(view, '[data-open]', 'click', (e, t) => location.hash = '#/projects/' + t.dataset.open);
  on(view, '[data-arch]', 'change', (e, t) => { localStorage.setItem('forge.showArchived', t.checked ? '1' : '0'); render(view, []); });
}

async function detail(view, id, tab) {
  const p = await get(`/projects/${id}/detail`);
  const rerender = () => detail(view, id, tab);
  const top = p.tasks.filter(t => !t.parent_id);
  const subs = pid => p.tasks.filter(t => t.parent_id === pid);
  const msName = Object.fromEntries(p.milestones.map(m => [m.id, m.title]));
  const taskName = Object.fromEntries(p.tasks.map(t => [t.id, t.title]));
  const taskRow = (t, depth = 0) => `<div class="task-item p-${esc(t.priority)} ${t.status === 'Completed' ? 'done' : ''}" data-id="${t.id}" style="margin-left:${depth * 24}px;margin-bottom:6px">
      <input type="checkbox" data-tdone ${t.status === 'Completed' ? 'checked' : ''} style="margin-top:3px" aria-label="Complete">
      <div class="grow"><div class="title">${esc(t.title)} ${t.status !== 'Not Started' && t.status !== 'Completed' ? badge(t.status) : ''}</div>
      <div class="meta">${t.milestone_id ? esc(msName[t.milestone_id] || '') + ' · ' : ''}est ${t.est_min ? fmtMin(t.est_min) : '—'} · actual ${fmtMin(t.actual_total_min)}${t.deadline ? ' · due ' + relDate(t.deadline) : ''}${t.scheduled_date ? ' · planned ' + fmtDate(t.scheduled_date) : ''}
      ${t.depends_on_id ? ` · after “${esc(taskName[t.depends_on_id] || '#' + t.depends_on_id)}”` : ''}${t.blocker ? ` · <span style="color:var(--bad)">blocked: ${esc(t.blocker)}</span>` : ''}</div></div>
      <div class="acts"><button class="btn ghost sm" data-tsub title="Add subtask">+ sub</button><button class="btn ghost sm" data-tfocus title="Focus">▶</button><button class="btn ghost sm" data-tedit>Edit</button></div></div>
      ${subs(t.id).map(s => taskRow(s, depth + 1)).join('')}`;
  const tabLink = (k, l) => `<a href="#/projects/${p.id}/${k}" class="${tab === k ? 'active' : ''}">${l}</a>`;

  let body = '';
  if (tab === 'overview') body = `<div class="grid g-main"><div class="stack">
    <div class="panel"><div class="panel-head"><h2>Milestones</h2><button class="btn sm" data-newms>+ Milestone</button></div>
      ${p.milestones.length ? `<div class="list">${p.milestones.map(m => `<div class="li ${m.done ? 'done' : ''}" data-ms="${m.id}"><input type="checkbox" data-msdone aria-label="Done: ${esc(m.title)}" ${m.done ? 'checked' : ''}><span class="t"><span class="title">${esc(m.title)}</span><div class="meta">${m.done ? 'done ' + fmtDate(m.done_on) : m.due_date ? 'due ' + fmtDate(m.due_date) + ' (' + relDate(m.due_date) + ')' : 'no date'} · ${p.tasks.filter(t => t.milestone_id === m.id && t.status === 'Completed').length}/${p.tasks.filter(t => t.milestone_id === m.id).length} tasks</div></span><button class="btn ghost sm" data-msedit>Edit</button></div>`).join('')}</div>`
        : '<div class="empty">Milestones are checkpoints you can see working (e.g. “CLI reads a CSV of marks”). Progress is based on them once added.</div>'}</div>
    <div class="panel"><div class="panel-head"><h2>Tasks</h2><button class="btn sm primary" data-newtask>+ Task</button></div>
      ${top.length ? top.map(t => taskRow(t)).join('') : '<div class="empty">Break the next milestone into tasks of 30–90 minutes.</div>'}</div>
  </div><div class="stack">
    <div class="panel"><h2>Progress</h2>${bar(p.progress_pct, p.stage === 'Completed' ? 'ok' : '')}<div class="small" style="margin-top:6px"><b>${fmtPct(p.progress_pct)}</b> <span class="muted">(${esc(p.progress_method)})</span></div>
      <div class="kv small" style="margin-top:8px"><div>Tasks</div><div>${p.tasks_done}/${p.tasks}</div><div>Estimated</div><div>${fmtMin(p.est_min)}</div><div>Actual time</div><div>${fmtMin(p.actual_min)}</div></div></div>
    <div class="panel"><h2>Details</h2><div class="kv small">
      <div>Objective</div><div class="pre">${esc(p.objective || '—')}</div><div>Problem</div><div class="pre">${esc(p.problem || '—')}</div>
      <div>Technologies</div><div>${(p.technologies || '').split(',').filter(x => x.trim()).map(x => `<span class="tag">${esc(x.trim())}</span>`).join('') || '—'}</div>
      <div>Dates</div><div>${p.start_date ? fmtDate(p.start_date, { year: true }) : '—'} → ${p.target_date ? fmtDate(p.target_date, { year: true }) : '—'}${p.completed_on ? ` · completed ${fmtDate(p.completed_on, { year: true })}` : ''}</div>
      <div>Repository</div><div>${p.repo_url ? linkOrText(p.repo_url) : '—'}</div>
      <div>Demo</div><div>${p.demo_url ? `${linkOrText(p.demo_url)} <span class="muted">(link recorded by you, not verified)</span>` : '—'}</div></div>
      ${p.notes ? `<p class="pre small" style="margin-top:8px">${esc(p.notes)}</p>` : ''}</div>
    <div class="panel"><div class="panel-head"><h2>Skills practised</h2><button class="btn sm" data-addskill>+ Skill</button></div>
      ${p.skills.length ? `<div class="list">${p.skills.map(s => `<div class="li" data-link="${s.link_id}"><a class="t" href="#/skills/skill/${s.id}">${esc(s.name)}</a>${badge(s.current_level, 'accent')}<button class="btn ghost sm" data-unlink title="Unlink">✕</button></div>`).join('')}</div>
        <div class="muted small" style="margin-top:6px">When this project reaches <b>Completed</b>, it counts toward these skills' level requirements.</div>` : '<div class="empty">Link the skills this project develops.</div>'}</div>
    <div class="panel"><div class="panel-head"><h2>Evidence from this project</h2><button class="btn sm" data-addev>+ Evidence</button></div>
      ${p.evidence.length ? `<div class="list">${p.evidence.map(e => `<div class="li"><span class="t">${esc(e.title)}<div class="meta">${esc(e.skill)} · ${esc(e.kind)}</div></span></div>`).join('')}</div>` : '<div class="empty">None recorded.</div>'}</div>
    <div class="panel"><div class="panel-head"><h2>Resources &amp; notes</h2><div class="row"><button class="btn sm" data-addres>+ Resource</button><button class="btn sm" data-addnote>+ Note</button></div></div>
      ${[...p.resources.map(r => `<div class="li"><span class="t">${r.url ? `<a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(r.title)}</a>` : esc(r.title)}</span>${badge(r.kind)}</div>`), ...p.notes.map(n => `<a class="li" href="#/knowledge/${n.id}"><span class="t">${esc(n.title)}</span>${badge(n.kind)}</a>`)].join('') || '<div class="empty">None.</div>'}</div>
  </div></div>`;
  else body = `<div class="panel"><div class="panel-head"><h2>Project documentation</h2><div class="row"><span class="muted small" data-saved></span><button class="btn sm" data-export>Export as Markdown</button><button class="btn primary sm" data-savedocs>Save</button></div></div>
    <p class="muted small">Write as you go, not at the end. A documented project is far stronger evidence than a repository alone.</p>
    <div class="form">${DOCS.map(d => `<label class="f full"><span>${esc(d)}</span><textarea data-doc="${esc(d)}" rows="${['Problem statement', 'Results', 'Lessons learned'].includes(d) ? 4 : 3}">${esc(p.docs[d]?.content || '')}</textarea></label>`).join('')}</div></div>`;

  view.innerHTML = `<div class="crumbs"><a href="#/projects">Project Lab</a> › ${esc(p.name)}</div>
    <div class="page-head"><div><h1>${esc(p.name)}</h1><div class="sub">${esc(p.category)} · ${badge(p.priority)} ${p.description ? '· ' + esc(p.description) : ''}</div></div>
    <div class="row"><select data-stage aria-label="Stage">${STAGES.map(s => `<option ${s === p.stage ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <button class="btn" data-edit>Edit</button><button class="btn" data-focus>▶ Work on it</button></div></div>
    <nav class="tabs">${tabLink('overview', 'Overview')}${tabLink('docs', 'Documentation')}</nav>${body}`;

  const taskOf = t => p.tasks.find(x => x.id === Number(t.closest('[data-id]').dataset.id));
  const msOf = t => p.milestones.find(m => m.id === Number(t.closest('[data-ms]').dataset.ms));
  on(view, '[data-stage]', 'change', async (e, t) => {
    if (t.value === 'Completed') {
      const open = p.tasks.filter(x => !['Completed', 'Abandoned'].includes(x.status)).length + p.milestones.filter(m => !m.done).length;
      if (open && !(await confirmDialog('Mark completed?', `${open} task(s)/milestone(s) are still open. Mark the project completed anyway?`, { okText: 'Mark completed' }))) { t.value = p.stage; return; }
    }
    await put(`/data/projects/${p.id}`, { stage: t.value });
    if (t.value === 'Completed' && p.skills.length) toast(`Completed. It now counts toward ${p.skills.map(s => s.name).join(', ')}. Add evidence or a resume item if it is worth showing.`, 'ok', 8000);
    rerender();
  });
  on(view, '[data-edit]', 'click', () => openForm('projects', { row: p, onSaved: r => r ? rerender() : (location.hash = '#/projects') }));
  on(view, '[data-focus]', 'click', () => window.FORGE.startFocus({ category: 'Project', project_id: p.id, label: p.name }));
  on(view, '[data-newms]', 'click', () => openForm('milestones', { defaults: { project_id: p.id, sort_order: p.milestones.length }, hide: ['goal_id', 'done', 'done_on'], onSaved: rerender }));
  on(view, '[data-msedit]', 'click', (e, t) => openForm('milestones', { row: msOf(t), hide: ['goal_id'], onSaved: rerender }));
  on(view, '[data-msdone]', 'change', async (e, t) => { await put(`/data/milestones/${msOf(t).id}`, { done: t.checked }); rerender(); });
  const taskForm = (row, defaults = {}) => openForm('tasks', { row, defaults: { project_id: p.id, category: 'Project', ...defaults }, only: TASK_FIELDS, onSaved: rerender });
  on(view, '[data-newtask]', 'click', () => taskForm(null));
  on(view, '[data-tsub]', 'click', (e, t) => { const par = taskOf(t); taskForm(null, { parent_id: par.id, milestone_id: par.milestone_id || undefined }); });
  on(view, '[data-tedit]', 'click', (e, t) => taskForm(taskOf(t)));
  on(view, '[data-tfocus]', 'click', (e, t) => { const x = taskOf(t); window.FORGE.startFocus({ task_id: x.id, category: 'Project', project_id: p.id, planned_min: x.est_min }); });
  on(view, '[data-tdone]', 'change', async (e, t) => { try { await put(`/data/tasks/${taskOf(t).id}`, { status: t.checked ? 'Completed' : 'Not Started' }); rerender(); } catch { t.checked = !t.checked; } });
  on(view, '[data-addskill]', 'click', async () => {
    const skills = (await get('/data/skills')).filter(s => !p.skills.some(x => x.id === s.id));
    const r = await promptDialog('Link a skill', [{ name: 's', label: 'Skill', type: 'select', options: skills.sort((a, b) => b.tracking - a.tracking || a.name.localeCompare(b.name)).map(s => ({ value: s.id, label: s.name + (s.tracking ? ' (active)' : '') })) }], { okText: 'Link' });
    if (r) { await post('/data/project_skills', { project_id: p.id, skill_id: r.s }); rerender(); }
  });
  on(view, '[data-unlink]', 'click', async (e, t) => { await del(`/data/project_skills/${t.closest('[data-link]').dataset.link}`); rerender(); });
  on(view, '[data-addev]', 'click', () => {
    if (!p.skills.length) return toast('Link a skill first.', 'warn');
    openForm('evidence', { defaults: { project_id: p.id, date: todayISO(), kind: 'Project', skill_id: p.skills[0].id }, lockDefaults: false, onSaved: rerender });
  });
  on(view, '[data-addres]', 'click', () => openForm('resources', { defaults: { project_id: p.id }, onSaved: rerender }));
  on(view, '[data-addnote]', 'click', () => openForm('notes', { defaults: { project_id: p.id }, onSaved: rerender }));
  const docVals = () => Object.fromEntries([...view.querySelectorAll('[data-doc]')].map(x => [x.dataset.doc, x.value]));
  let dirty = false;
  on(view, '[data-doc]', 'input', () => { dirty = true; $('[data-saved]', view).textContent = 'Unsaved changes'; });
  on(view, '[data-savedocs]', 'click', async () => { await put(`/projects/${p.id}/docs`, docVals()); dirty = false; $('[data-saved]', view).textContent = 'Saved ' + new Date().toLocaleTimeString(); toast('Documentation saved', 'ok'); });
  on(view, '[data-export]', 'click', () => {
    const v = docVals();
    const md = `# ${p.name}\n\n${p.description || ''}\n\n` + DOCS.filter(d => v[d]?.trim()).map(d => `## ${d}\n\n${v[d].trim()}\n`).join('\n') + (p.repo_url ? `\nRepository: ${p.repo_url}\n` : '');
    import('../ui.js').then(u => u.download(`${p.name.replace(/[^\w-]+/g, '-')}-README.md`, md, 'text/markdown'));
  });
  if (tab === 'docs') {
    const guard = e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', guard);
    // Leaving the page inside the app auto-saves, so typed documentation is never lost.
    const leave = () => {
      window.removeEventListener('beforeunload', guard); window.removeEventListener('hashchange', leave);
      if (dirty) put(`/projects/${p.id}/docs`, docVals()).then(() => toast('Documentation auto-saved', 'ok'));
    };
    window.addEventListener('hashchange', leave);
  }
}
