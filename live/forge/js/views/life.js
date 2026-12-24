// Life Management: goals with milestones, habits (forgiving), journal, decision journal.
import { get, put, post, esc, on, $, $$, fmtDate, relDate, badge, bar, todayISO, addDays, openForm, crudTable, tabs, toast, fmtPct } from '../ui.js';

const TABS = [['#/life/goals', 'Goals'], ['#/life/habits', 'Habits'], ['#/life/journal', 'Journal'], ['#/life/decisions', 'Decision journal']];
const head = a => `<div class="page-head"><div><h1>Life Management</h1><div class="sub">Direction, consistency and reflection</div></div></div>${tabs(TABS, a)}`;

export async function render(view, parts) {
  const t = parts[0] || 'goals';
  if (t === 'habits') return habits(view);
  if (t === 'journal') return journal(view, parts[1]);
  if (t === 'decisions') {
    view.innerHTML = head('#/life/decisions') + `<p class="muted small">Record important decisions before you know how they turn out, then review them later. Judge the reasoning, not just the outcome.</p><div class="panel" data-t></div>`;
    return crudTable($('[data-t]', view), 'decisions', { defaults: { date: todayISO() }, columns: ['date', 'title', 'expected', 'review_on', 'actual', 'lessons'] });
  }
  return goals(view);
}

async function goals(view) {
  const gs = await get('/goals/overview');
  const rr = () => goals(view);
  const card = g => `<div class="panel" data-id="${g.id}"><div class="panel-head"><h2>${esc(g.name)}</h2><div class="row">${badge(g.priority)}${badge(g.status, g.status === 'Achieved' ? 'ok' : '')}<button class="btn ghost sm" data-edit>Edit</button></div></div>
    <div class="muted small">${esc(g.category)} · ${esc(g.horizon)}${g.target_date ? ` · by ${fmtDate(g.target_date, { year: true })} (${relDate(g.target_date)})` : ''}</div>
    ${g.description ? `<p class="small" style="margin-top:6px">${esc(g.description)}</p>` : ''}
    <div style="margin:8px 0">${bar(g.progress_pct, 'ok')}<span class="muted small">${g.progress_pct === null ? 'No milestones or tasks yet' : g.progress_pct + '% of milestones + linked tasks done'}</span></div>
    <div class="list">${g.milestones.map(m => `<label class="li chk ${m.done ? 'done' : ''}"><input type="checkbox" data-ms="${m.id}" ${m.done ? 'checked' : ''}><span class="t"><span class="title">${esc(m.title)}</span>${m.due_date ? `<div class="meta">${fmtDate(m.due_date)}</div>` : ''}</span></label>`).join('')}
      ${g.tasks.map(t => `<div class="li ${t.status === 'Completed' ? 'done' : ''}"><span class="t"><span class="title">${esc(t.title)}</span><div class="meta">task · ${esc(t.status)}</div></span></div>`).join('')}</div>
    <div class="row" style="margin-top:8px"><button class="btn sm" data-addms>+ Milestone</button><button class="btn sm" data-addtask>+ Task</button></div>
    ${g.obstacles ? `<p class="small muted" style="margin-top:8px"><b>Obstacles:</b> ${esc(g.obstacles)}</p>` : ''}</div>`;
  const groups = ['Short-term', 'Medium-term', 'Long-term'];
  const active = gs.filter(g => g.status === 'Active'), other = gs.filter(g => g.status !== 'Active');
  view.innerHTML = head('#/life/goals') + `<div class="toolbar"><div class="grow"></div><button class="btn primary sm" data-new>+ Goal</button></div>
    ${gs.length ? groups.map(h => { const l = active.filter(g => g.horizon === h); return l.length ? `<h3 style="margin:8px 0">${h}</h3><div class="grid g2" style="margin-bottom:14px">${l.map(card).join('')}</div>` : ''; }).join('')
      + (other.length ? `<details><summary class="muted" style="cursor:pointer;margin:10px 0">Achieved, paused and dropped (${other.length})</summary><div class="grid g2">${other.map(card).join('')}</div></details>` : '')
      : `<div class="panel"><div class="empty-big"><h3>No goals yet</h3><p>Write one short-term goal (e.g. “Finish Kinematics with 70%+ accuracy by end of month”) and one long-term goal (e.g. “JEE 2028”). Break each into milestones.</p><button class="btn primary" data-new>Add a goal</button></div></div>`}`;
  const gOf = t => gs.find(g => g.id === Number(t.closest('[data-id]').dataset.id));
  on(view, '[data-new]', 'click', () => openForm('goals', { onSaved: rr }));
  on(view, '[data-edit]', 'click', (e, t) => openForm('goals', { row: gOf(t), onSaved: rr }));
  on(view, '[data-addms]', 'click', (e, t) => openForm('milestones', { defaults: { goal_id: gOf(t).id }, hide: ['project_id', 'done', 'done_on', 'sort_order'], onSaved: rr }));
  on(view, '[data-addtask]', 'click', (e, t) => window.FORGE.quickTask({ goal_id: gOf(t).id, scheduled_date: null, title: '' }));
  on(view, '[data-ms]', 'change', async (e, t) => { await put(`/data/milestones/${t.dataset.ms}`, { done: t.checked }); rr(); });
}

async function habits(view) {
  const g = await get('/habits/grid?days=28');
  const rr = () => habits(view);
  const days = Array.from({ length: 28 }, (_, i) => addDays(g.start, i));
  view.innerHTML = head('#/life/habits') + `<div class="toolbar"><span class="muted small grow">Missing a day is normal. What matters is coming back. Targets are days per week, not perfect streaks.</span><button class="btn primary sm" data-new>+ Habit</button></div>
    ${g.habits.length ? `<div class="panel"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Habit</th><th>Last 7 days</th>${days.map(d => `<th style="padding:2px;text-align:center" title="${d}">${new Date(d + 'T12:00').getDate()}</th>`).join('')}<th></th></tr></thead><tbody>
      ${g.habits.map(h => `<tr data-id="${h.id}" class="${h.active ? '' : 'muted'}"><td><b>${esc(h.name)}</b>${h.streak > 1 ? `<div class="muted small">${h.streak}-day run</div>` : ''}</td><td class="nowrap">${h.last_7}/${h.target_per_week} ${h.last_7 >= h.target_per_week ? badge('on target', 'ok') : ''}</td>
        ${days.map(d => `<td style="padding:2px"><button class="hcell ${h.dates.includes(d) ? 'on' : ''} ${d === todayISO() ? 'today' : ''}" data-d="${d}" title="${d}" aria-label="${esc(h.name)} ${d}"></button></td>`).join('')}
        <td class="actions"><button class="btn ghost sm" data-edit>Edit</button></td></tr>`).join('')}</tbody></table></div></div>`
      : `<div class="panel"><div class="empty-big"><h3>No habits yet</h3><p>Start with 2–3 that support your goals: daily study block, sleep by 11 pm, 20 minutes reading, planning tomorrow each evening.</p></div></div>`}`;
  on(view, '[data-new]', 'click', () => openForm('habits', { onSaved: rr }));
  on(view, '[data-edit]', 'click', (e, t) => openForm('habits', { row: g.habits.find(h => h.id === Number(t.closest('tr').dataset.id)), onSaved: rr }));
  on(view, '[data-d]', 'click', async (e, t) => { if (t.dataset.d > todayISO()) return toast('Cannot log future days.', 'warn'); const r = await post(`/habits/${t.closest('tr').dataset.id}/toggle`, { date: t.dataset.d }); t.classList.toggle('on', r.done); });
}

async function journal(view, dateArg) {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(dateArg || '') ? dateArg : todayISO();
  const [rows, recent] = await Promise.all([get('/data/journal?date=' + day), get('/data/journal?limit=30')]);
  const e = rows[0] || null;
  const fields = [['reflection', 'Daily reflection', 'How did today go?'], ['wins', 'Wins', 'What went well, however small?'], ['challenges', 'Challenges', 'What got in the way?'], ['lessons', 'Lessons', 'What would you do differently?'],
    ['ideas', 'Ideas', ''], ['observations', 'Personal observations', 'Energy, mood, focus, sleep…'], ['tomorrow', "Tomorrow's priorities", 'The 1–3 things that matter most tomorrow']];
  view.innerHTML = head('#/life/journal') + `<div class="grid g-main"><div class="panel"><div class="panel-head"><h2>${fmtDate(day, { weekday: true, year: true })}</h2>
    <div class="row"><a class="btn sm" href="#/life/journal/${addDays(day, -1)}">←</a><input type="date" value="${day}" data-date aria-label="Day"><a class="btn sm" href="#/life/journal/${addDays(day, 1)}">→</a></div></div>
    <p class="muted small">This stays on this page and is never sent anywhere. ${e ? 'Last saved ' + esc(e.updated_at.replace('T', ' ').slice(0, 16)) : 'Not written yet.'}</p>
    <form class="form" data-form>${fields.map(([k, l, ph]) => `<label class="f full"><span>${l}</span><textarea name="${k}" rows="3" placeholder="${esc(ph)}">${esc(e ? e[k] || '' : '')}</textarea></label>`).join('')}</form>
    <div class="row" style="margin-top:12px"><button class="btn primary" data-save>Save entry</button>${e ? '<button class="btn" data-plan>Turn tomorrow\'s priorities into tasks</button>' : ''}<span class="muted small" data-st></span></div></div>
    <div class="panel"><h2>Recent entries</h2>${recent.length ? `<div class="list">${recent.map(r => `<a class="li" href="#/life/journal/${r.date}"><span class="t">${fmtDate(r.date, { weekday: true })}<div class="meta ellipsis">${esc((r.wins || r.reflection || '').slice(0, 80))}</div></span></a>`).join('')}</div>` : '<div class="empty">No entries yet.</div>'}</div></div>`;
  let dirty = false;
  on(view, 'textarea', 'input', () => { dirty = true; $('[data-st]', view).textContent = 'Unsaved'; });
  const save = async () => {
    const data = Object.fromEntries(new FormData($('[data-form]', view)));
    const saved = e ? await put(`/data/journal/${e.id}`, data) : await post('/data/journal', { date: day, ...data });
    dirty = false; $('[data-st]', view).textContent = 'Saved'; toast('Journal saved', 'ok', 2000);
    if (!e) journal(view, day);
    return saved;
  };
  on(view, '[data-save]', 'click', save);
  on(view, '[data-date]', 'change', (ev, t) => t.value && (location.hash = '#/life/journal/' + t.value));
  on(view, '[data-plan]', 'click', async () => {
    const lines = ($('[name=tomorrow]', view).value || '').split('\n').map(s => s.replace(/^[-*\d.)\s]+/, '').trim()).filter(Boolean);
    if (!lines.length) return toast("Write tomorrow's priorities first, one per line.", 'warn');
    for (const l of lines.slice(0, 5)) await post('/data/tasks', { title: l, scheduled_date: addDays(day, 1), priority: 'High', is_top: lines.length <= 3 }, { quiet: true });
    toast(`Created ${Math.min(5, lines.length)} task(s) for ${fmtDate(addDays(day, 1))}`, 'ok');
  });
  const leave = () => { window.removeEventListener('hashchange', leave); if (dirty) save(); };
  window.addEventListener('hashchange', leave);
}
