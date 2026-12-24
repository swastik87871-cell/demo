// Daily Planner: flexible time blocks, planned vs actual, missed-task decisions, task list.
import { get, put, post, esc, on, $, celebrate, fmtMin, fmtPct, fmtDate, relDate, badge, bar, todayISO, addDays, openForm,
  confirmDelete, crudTable, tabs, toast, promptDialog, confirmDialog, qs } from '../ui.js';

const TASK_FORM = ['title', 'category', 'priority', 'status', 'scheduled_date', 'start_time', 'est_min', 'actual_min', 'deadline',
  'is_top', 'description', 'blocker', 'notes', 'subject_id', 'chapter_id', 'skill_id', 'lesson_id', 'project_id', 'milestone_id',
  'goal_id', 'parent_id', 'depends_on_id'];

export async function render(view, parts) {
  if (parts[0] === 'tasks') return renderTasks(view);
  const day = /^\d{4}-\d{2}-\d{2}$/.test(parts[0] || '') ? parts[0] : todayISO();
  const [p, missed, goals] = await Promise.all([get('/planner/day?date=' + day), get('/planner/missed?date=' + todayISO()), get('/data/goals?status=Active')]);
  const s = p.summary;
  const timed = p.tasks.filter(t => t.start_time);
  const untimed = p.tasks.filter(t => !t.start_time);
  const items = [...timed.map(t => ({ time: t.start_time, t })), ...p.blocks.map(b => ({ time: b.start_time, b }))]
    .sort((a, b) => a.time.localeCompare(b.time));
  const endTime = (start, mins) => { const [h, m] = start.split(':').map(Number); const x = h * 60 + m + (mins || 30); return `${String(Math.floor(x / 60) % 24).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; };
  const taskHtml = t => `<div class="task-item p-${esc(t.priority)} ${t.status === 'Completed' ? 'done' : ''}" data-id="${t.id}">
      <input type="checkbox" data-done ${t.status === 'Completed' ? 'checked' : ''} aria-label="Complete" style="margin-top:3px">
      <div class="grow"><div class="title">${t.is_top ? '★ ' : ''}${esc(t.title)}</div>
        <div class="meta">${esc(t.category)} ${badge(t.priority)} ${t.status !== 'Not Started' && t.status !== 'Completed' ? badge(t.status) : ''}
        · planned ${t.est_min ? fmtMin(t.est_min) : '<i>no estimate</i>'} · actual ${fmtMin(t.actual_total_min)}
        ${t.start_time ? ` · ${esc(t.start_time)}–${endTime(t.start_time, t.est_min)}` : ''}
        ${t.link ? ` · ${esc(t.link.name)}` : ''}${t.deadline ? ` · due ${relDate(t.deadline)}` : ''}${t.blocker ? ` · <span style="color:var(--bad)">blocked: ${esc(t.blocker)}</span>` : ''}${t.defer_count ? ` · postponed ×${t.defer_count}` : ''}</div></div>
      <div class="acts">
        ${t.status !== 'Completed' ? `<button class="btn ghost sm" data-a="focus" title="Start focus">▶</button>` : ''}
        ${!t.start_time && t.status !== 'Completed' ? `<button class="btn ghost sm" data-a="slot" title="Put in the first free time slot">⏱</button><button class="btn ghost sm" data-a="up" title="Move up">↑</button>` : ''}
        ${t.status !== 'Completed' ? `<button class="btn ghost sm" data-a="defer" title="Move to tomorrow">→</button>` : ''}
        <button class="btn ghost sm" data-a="dup" title="Duplicate">⧉</button>
        <button class="btn ghost sm" data-a="edit">Edit</button></div></div>`;

  view.innerHTML = `
  <div class="page-head"><div><h1>Daily Planner</h1><div class="sub">${fmtDate(day, { weekday: true, year: true })} · ${relDate(day)}</div></div>
    <div class="row"><button class="btn" data-nav="-1" aria-label="Previous day">←</button><input type="date" value="${day}" data-date aria-label="Day">
      <button class="btn" data-nav="0">Today</button><button class="btn" data-nav="1" aria-label="Next day">→</button></div></div>
  ${tabs([['#/planner', 'Day plan'], ['#/planner/tasks', 'All tasks']], '#/planner')}

  ${missed.length && day === todayISO() ? `<div class="panel" style="margin-bottom:16px;border-color:var(--warn)"><div class="panel-head"><h2>Missed tasks (${missed.length})</h2>
    <span class="muted small">Nothing is auto-completed or auto-moved. Decide for each.</span></div><div class="list">
    ${missed.map(t => `<div class="li" data-id="${t.id}"><div class="t"><b>${esc(t.title)}</b> ${badge(t.priority)}<div class="meta">was planned ${fmtDate(t.scheduled_date)} (${relDate(t.scheduled_date)})${t.defer_count ? ` · postponed ×${t.defer_count}` : ''}${t.link ? ' · ' + esc(t.link.name) : ''}</div></div>
      <button class="btn sm" data-m="today">Today</button><button class="btn sm" data-m="pick">Pick date</button><button class="btn sm" data-m="done">Was done</button>
      <button class="btn sm" data-m="unschedule" title="Keep in task list without a date">Unschedule</button><button class="btn sm danger" data-m="skip">Skip</button></div>`).join('')}</div></div>` : ''}

  <div class="stats" style="margin-bottom:16px">
    <div class="stat"><div class="v">${s.completed}<span class="of">/${s.planned - s.abandoned}</span></div><div class="l">Completed</div></div>
    <div class="stat"><div class="v">${fmtPct(s.completion_pct)}</div><div class="l">Completion</div></div>
    <div class="stat"><div class="v">${fmtMin(s.planned_min)}<span class="of"> / ${fmtMin(p.capacity_min)}</span></div><div class="l">Planned vs capacity</div></div>
    <div class="stat"><div class="v">${fmtMin(s.actual_min)}</div><div class="l">Actual on tasks</div></div>
    <div class="stat"><div class="v">${fmtMin(s.focus_min)}</div><div class="l">Focus time</div></div>
    <div class="stat"><div class="v">${s.deferred + s.abandoned}</div><div class="l">Deferred / skipped</div></div></div>
  ${s.planned_min > p.capacity_min ? `<div class="callout warn" style="margin-bottom:16px">This day has ${fmtMin(s.planned_min)} planned, more than your capacity of ${fmtMin(p.capacity_min)}. Move or drop something so the plan stays realistic.</div>` : ''}

  <div class="grid g-main">
    <div class="stack">
      <div class="panel"><div class="panel-head"><h2>Schedule</h2><div class="row">
        <button class="btn sm" data-add="block">+ Time block</button><button class="btn sm primary" data-add="task">+ Task</button></div></div>
        ${items.length ? `<div class="timeline">${items.map(it => `<div class="slot"><div class="time">${esc(it.time)}</div><div>${it.t ? taskHtml(it.t)
          : `<div class="block-item row between" data-block="${it.b.id}"><span><b>${esc(it.b.kind)}</b> ${esc(it.b.label || '')} <span class="muted small">${esc(it.b.start_time)}–${esc(it.b.end_time)}</span></span><span><button class="btn ghost sm" data-b="edit">Edit</button></span></div>`}</div></div>`).join('')}</div>`
          : `<div class="empty">No timed items. Give tasks a start time, or add blocks for school, coaching, meals and breaks. Untimed tasks are fine too.</div>`}
      </div>
      <div class="panel"><div class="panel-head"><h2>Anytime today (${untimed.length})</h2><span class="muted small">Ordered by priority, then your order</span></div>
        <div class="stack">${untimed.map(taskHtml).join('') || '<div class="empty">No untimed tasks.</div>'}</div></div>
    </div>
    <div class="stack">
      <div class="panel"><div class="panel-head"><h2>Goals</h2><a class="btn sm" href="#/life/goals">Open</a></div>
        ${goals.length ? `<div class="list">${goals.map(g => `<div class="li"><div class="t"><b>${esc(g.name)}</b><div class="meta">${esc(g.horizon)}${g.target_date ? ' · due ' + relDate(g.target_date) : ''}</div></div>${badge(g.priority)}</div>`).join('')}</div>`
          : '<div class="empty">No active goals. <a href="#/life/goals">Set one.</a></div>'}</div>
      <div class="panel"><h2>Planned vs actual</h2>
        ${p.tasks.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Task</th><th class="right">Plan</th><th class="right">Actual</th><th>Status</th></tr></thead><tbody>
        ${p.tasks.map(t => `<tr><td class="clip" title="${esc(t.title)}">${esc(t.title)}</td><td class="right">${t.est_min ? fmtMin(t.est_min) : '—'}</td><td class="right">${t.actual_total_min ? fmtMin(t.actual_total_min) : '—'}</td><td>${badge(t.status)}</td></tr>`).join('')}
        </tbody></table></div><div class="muted small" style="margin-top:6px">Actual = minutes you entered + finished focus sessions linked to the task.</div>` : '<div class="empty">Nothing planned.</div>'}</div>
      <div class="panel"><div class="panel-head"><h2>Focus sessions</h2><button class="btn sm" data-add="focus">▶ Start</button></div>
        ${p.focus.length ? `<div class="list">${p.focus.map(f => `<div class="li"><div class="t"><div class="ellipsis">${esc(f.task_title || f.label || f.category)}</div><div class="meta">${esc(f.started_at.slice(11, 16))}${f.ended_at ? '–' + esc(f.ended_at.slice(11, 16)) : ''} · ${esc(f.category)}${f.notes ? ' · ' + esc(f.notes) : ''}</div></div>${f.status === 'Finished' ? `<b>${fmtMin(f.actual_min)}</b>` : badge(f.status)}</div>`).join('')}</div>
        <div class="muted small" style="margin-top:6px">Total focused: <b>${fmtMin(s.focus_min)}</b></div>` : '<div class="empty">No focus sessions on this day.</div>'}</div>
    </div>
  </div>`;

  const rerender = () => render(view, [day]);
  const taskOf = el => p.tasks.find(t => t.id === Number(el.closest('[data-id]').dataset.id));
  on(view, '[data-nav]', 'click', (e, t) => { const n = Number(t.dataset.nav); location.hash = '#/planner/' + (n ? addDays(day, n) : todayISO()); });
  on(view, '[data-date]', 'change', (e, t) => t.value && (location.hash = '#/planner/' + t.value));
  on(view, '[data-add]', 'click', (e, t) => {
    if (t.dataset.add === 'task') openForm('tasks', { defaults: { scheduled_date: day }, lockDefaults: false, only: TASK_FORM, onSaved: rerender });
    else if (t.dataset.add === 'block') openForm('day_blocks', { defaults: { date: day }, onSaved: rerender });
    else window.FORGE.startFocus();
  });
  on(view, '[data-done]', 'change', async (e, t) => {
    const task = taskOf(t);
    try {
      if (t.checked && !task.est_min && !task.actual_total_min) {
        const r = await promptDialog('How long did it take?', [{ name: 'm', label: 'Actual minutes (optional)', type: 'number', value: '' }], { okText: 'Complete' });
        if (r === null) { t.checked = false; return; }
        await put(`/data/tasks/${task.id}`, { status: 'Completed', ...(r.m ? { actual_min: r.m } : {}) });
      } else await put(`/data/tasks/${task.id}`, { status: t.checked ? 'Completed' : 'Not Started' });
      if (t.checked && day === todayISO() && s.open === 1 && !['Completed', 'Abandoned', 'Deferred'].includes(task.status)) celebrate("That's everything planned for today. Great work!", t);
      rerender();
    } catch { t.checked = !t.checked; }
  });
  on(view, '[data-a]', 'click', async (e, t) => {
    const task = taskOf(t), a = t.dataset.a;
    if (a === 'edit') openForm('tasks', { row: task, only: TASK_FORM, onSaved: rerender });
    else if (a === 'focus') window.FORGE.startFocus({ task_id: task.id, category: task.category, subject_id: task.subject_id, skill_id: task.skill_id, project_id: task.project_id, planned_min: task.est_min });
    else if (a === 'defer') { await put(`/data/tasks/${task.id}`, { scheduled_date: addDays(day, 1), start_time: null, defer_count: (task.defer_count || 0) + 1 }); toast('Moved to tomorrow', 'ok'); rerender(); }
    else if (a === 'dup') { await post(`/tasks/${task.id}/duplicate`, {}); rerender(); }
    else if (a === 'slot') {
      const r = await get(`/planner/suggest-slot?${qs({ date: day, duration: task.est_min || 30 })}`);
      if (!r.time) return toast('No free slot between 06:00 and 22:00.', 'warn');
      if (await confirmDialog('Schedule task', `First free slot for <b>${esc(task.title)}</b> (${fmtMin(task.est_min || 30)}) is <b>${r.time}</b>. Use it?`, { okText: 'Schedule' })) {
        await put(`/data/tasks/${task.id}`, { start_time: r.time }); rerender();
      }
    } else if (a === 'up') {
      const i = untimed.indexOf(task);
      if (i > 0) {
        const order = [...untimed]; order.splice(i, 1); order.splice(i - 1, 0, task);
        await Promise.all(order.map((x, k) => put(`/data/tasks/${x.id}`, { sort_order: k }, { quiet: true })));
        rerender();
      }
    }
  });
  on(view, '[data-b]', 'click', (e, t) => openForm('day_blocks', { row: p.blocks.find(b => b.id === Number(t.closest('[data-block]').dataset.block)), onSaved: rerender }));
  on(view, '[data-m]', 'click', async (e, t) => {
    const id = Number(t.closest('[data-id]').dataset.id), a = t.dataset.m;
    let date = null;
    if (a === 'pick') {
      const r = await promptDialog('Reschedule to', [{ name: 'd', label: 'Date', type: 'date', value: addDays(todayISO(), 1) }]);
      if (!r || !r.d) return;
      date = r.d;
    }
    if (a === 'skip' && !(await confirmDialog('Skip task?', 'It will be marked <b>Abandoned</b> (kept in history, not counted as planned).', { okText: 'Skip' }))) return;
    await post(`/tasks/${id}/resolve`, { action: a === 'today' || a === 'pick' ? 'reschedule' : a, date: a === 'today' ? todayISO() : date });
    rerender();
  });
}

async function renderTasks(view) {
  const status = new URLSearchParams(location.hash.split('?')[1] || '').get('status') || 'open';
  view.innerHTML = `<div class="page-head"><div><h1>Daily Planner</h1><div class="sub">Every task across all modules</div></div></div>
    ${tabs([['#/planner', 'Day plan'], ['#/planner/tasks', 'All tasks']], '#/planner/tasks')}
    <div class="row" style="margin-bottom:10px">${[['open', 'Open'], ['unscheduled', 'Unscheduled'], ['Completed', 'Completed'], ['Deferred', 'Deferred'], ['Abandoned', 'Abandoned'], ['all', 'All']]
      .map(([k, l]) => `<a class="btn sm ${k === status ? 'primary' : ''}" href="#/planner/tasks?status=${k}">${l}</a>`).join('')}</div>
    <div class="panel" data-t></div>`;
  const filter = status === 'open' ? { status__in: 'Not Started,In Progress' } : status === 'unscheduled' ? { scheduled_date: 'null', status__in: 'Not Started,In Progress,Deferred' }
    : status === 'all' ? {} : { status };
  await crudTable($('[data-t]', view), 'tasks', {
    // Newest first, so the most recent tasks are never the ones cut off in a very long list.
    filter, order: status === 'Completed' ? 'completed_at desc' : status === 'open' || status === 'unscheduled' ? undefined : 'created_at desc',
    empty: status === 'all' ? 'No tasks yet. Add one with + Task.' : `No ${status.toLowerCase()} tasks.`,
    columns: ['title', 'category', 'priority', 'status', 'scheduled_date', 'deadline', 'est_min', { key: 'actual_min', label: 'Actual (manual)', f: { type: 'int', name: 'actual_min' } }],
    formOpts: { only: TASK_FORM, lockDefaults: false },
    rowActions: r => r.status !== 'Completed' ? `<button class="btn ghost sm" data-act="today" title="Schedule for today">Today</button>` : '',
    onAction: async (a, r, reload) => { if (a === 'today') { await put(`/data/tasks/${r.id}`, { scheduled_date: todayISO(), status: 'Not Started' }); reload(); } },
  });
}
