// Command Centre: the one screen that answers "what now, am I progressing, what needs attention".
import { get, put, post, esc, on, fmtMin, fmtPct, fmtDate, relDate, badge, bar, ring, celebrate, collapsible, todayISO, openForm, S, toast, examName } from '../ui.js';

export async function render(view) {
  const day = todayISO();
  const d = await get('/dashboard?date=' + day);
  const p = d.progress;
  const greet = (() => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; })();
  const rest = d.remaining.filter(t => !t.is_top);   // top-3 tasks are listed separately above
  const studyPct = d.study_target_min ? Math.round(100 * p.study_focus_min / d.study_target_min) : null;
  const isEmpty = !p.planned && !d.academic.subjects.some(s => s.chapters) && !d.skills.tracked.length && !d.projects.length;

  const taskLi = t => `<div class="li ${t.status === 'Completed' ? 'done' : ''}" data-id="${t.id}">
      <input type="checkbox" data-done ${t.status === 'Completed' ? 'checked' : ''} aria-label="Complete">
      <div class="t"><div class="title ellipsis">${esc(t.title)}</div>
      <div class="meta">${esc(t.category)}${t.start_time ? ' · ' + esc(t.start_time) : ''}${t.est_min ? ' · ' + fmtMin(t.est_min) : ''}${t.link ? ' · ' + esc(t.link.name) : ''}</div></div>
      ${badge(t.priority)}<button class="btn ghost sm" data-focus title="Start focus on this task">▶</button></div>`;

  const prioCard = (label, t, cat) => `<div class="stat"><div class="l">${label}</div>${t
    ? `<div class="ellipsis" style="font-weight:600;margin-top:2px" title="${esc(t.title)}">${esc(t.title)}</div><div class="muted small">${t.est_min ? fmtMin(t.est_min) : 'no estimate'} · ${esc(t.priority)}</div>`
    : `<div class="muted small" style="margin-top:2px">Nothing planned. <a href="#" data-add-cat="${cat}">Add one</a></div>`}</div>`;

  const ac = d.academic;
  const subjects = ac.subjects.map(s => `<div><div class="row between small"><span><span class="dot" style="background:${esc(s.color)}"></span><b>${esc(s.name)}</b></span>
      <span class="muted">${s.completed}/${s.chapters} done · ${s.in_progress} active${s.backlog ? ` · <span style="color:var(--warn)">${s.backlog} backlog</span>` : ''}</span></div>
      ${bar(s.chapters ? Math.round(100 * s.completed / s.chapters) : 0, 'ok')}</div>`).join('');

  view.innerHTML = `
  <div class="page-head"><div><h1>${greet}${d.name ? ', ' + esc(d.name) : ''}</h1>
    <div class="sub">${esc(d.weekday)}, ${fmtDate(d.date, { year: true })}${d.days_to_exam !== null ? ` · <b>${d.days_to_exam}</b> days to ${esc(d.exam_goal)}` : ` · Goal: ${esc(d.exam_goal || '')} <a href="#/settings">(set exam date)</a>`}</div></div>
    <div class="row"><button class="btn" data-qa="review">Review today</button><button class="btn" data-qa="plan">Open planner</button></div></div>

  ${isEmpty ? `<div class="callout" style="margin-bottom:16px"><b>Welcome to PLANNER OS.</b> It is empty on purpose: nothing here is fake.
    Start with three steps: <a href="#/academic">add your ${esc(examName())} chapters</a> (one click per subject), <a href="#" data-qa="task">plan today's first task</a>,
    and press <span class="kbd">F</span> to start a focus session. Everything else fills in from what you record.</div>` : ''}
  ${d.missed_count ? `<div class="callout warn" style="margin-bottom:16px">${d.missed_count} task(s) from earlier days were not completed. <a href="#/planner">Decide what to do with them →</a></div>` : ''}

  <div class="grid g-main">
    <div class="stack">
      ${collapsible('d-today', "Today's priorities", `
        <div class="stats" style="margin-bottom:12px">${prioCard('Academic priority', d.academic_priority, 'Study')}${prioCard('Skill priority', d.skill_priority, 'Skill')}${prioCard('Project / personal', d.project_priority, 'Project')}</div>
        <h4 style="margin-bottom:4px">Top 3 ${d.top.length > 3 ? `<span class="badge warn">${d.top.length} marked: keep it to 3</span>` : ''}</h4>
        <div class="list" data-list>${d.top.length ? d.top.map(taskLi).join('') : `<div class="empty">No top priorities set. Mark up to 3 tasks as <b>Top-3</b> when planning.</div>`}</div>
        <h4 style="margin:12px 0 4px">Remaining today (${rest.length})</h4>
        <div class="list" data-list>${rest.map(taskLi).join('') || `<div class="empty">${p.planned ? 'Everything else is done.' : 'No tasks planned for today.'}</div>`}</div>`,
        { actions: `<button class="btn sm primary" data-qa="task">+ Task</button>` })}

      ${collapsible('d-progress', 'Daily progress', `<div class="rings" style="margin-bottom:14px">
          <div class="ring-card">${ring(p.completion_pct, { sub: 'Tasks completed' })}<span class="t"><b>Tasks done</b><span class="muted">${p.planned - p.abandoned ? `${p.completed} of ${p.planned - p.abandoned} planned today` : 'Nothing planned yet'}</span></span></div>
          <div class="ring-card">${ring(studyPct === null ? null : Math.min(100, studyPct), { sub: 'Study focus vs target', label: studyPct === null ? undefined : `${studyPct}<small>%</small>` })}<span class="t"><b>Study focus</b><span class="muted">${d.study_target_min ? `${fmtMin(p.study_focus_min)} of ${fmtMin(d.study_target_min)} target` : `${fmtMin(p.study_focus_min)} today · <a href="#/settings">set a target</a>`}</span></span></div></div>
        <div class="stats">
        <div class="stat"><div class="v">${p.open}</div><div class="l">Incomplete</div></div>
        <div class="stat"><div class="v" style="${d.overdue ? 'color:var(--bad)' : ''}">${d.overdue}</div><div class="l">Overdue</div></div>
        <div class="stat"><div class="v">${fmtMin(p.planned_min)}</div><div class="l">Planned time</div></div>
        <div class="stat"><div class="v">${fmtMin(p.actual_min)}</div><div class="l">Actual on tasks</div></div>
        <div class="stat"><div class="v">${fmtMin(p.focus_min)}</div><div class="l">All focus time</div></div></div>
        ${p.unestimated ? `<div class="muted small" style="margin-top:6px">${p.unestimated} task(s) have no time estimate, so planned time is understated.</div>` : ''}`)}

      ${collapsible('d-academic', 'Academic overview', `<div class="grid g2"><div class="stack">${subjects || '<div class="empty">No subjects.</div>'}</div>
        <div class="stack small">
          <div><b>In progress:</b> ${ac.in_progress.length ? ac.in_progress.map(c => `<a href="#/academic/chapter/${c.id}">${esc(c.name)}</a> ${badge(c.status)}`).join(', ') : '<span class="muted">none</span>'}</div>
          <div><b>Revision due today:</b> ${ac.revision_due.length ? ac.revision_due.map(r => `<a href="#/academic/chapter/${r.chapter_id}">${esc(r.chapter)}</a>`).join(', ') : '<span class="muted">none</span>'}</div>
          <div><b>Backlog:</b> ${ac.backlog_count ? `<a href="#/academic/backlog">${ac.backlog_count} chapter(s)</a>` : '<span class="muted">none</span>'}</div>
          <div><b>Upcoming exams:</b> ${ac.upcoming_tests.length ? ac.upcoming_tests.map(t => `${esc(t.name)} <span class="muted">(${relDate(t.date)})</span>`).join(', ') : '<span class="muted">none scheduled</span>'}</div>
          <div><b>Recent tests:</b> ${ac.recent_tests.length ? ac.recent_tests.slice(0, 3).map(t => `${esc(t.name)} <b>${t.pct !== null ? t.pct + '%' : '—'}</b>`).join(', ') : '<span class="muted">none recorded</span>'}</div>
        </div></div>`, { actions: `<a class="btn sm" href="#/academic">Open</a>` })}

      ${collapsible('d-skills', 'Skill development', d.skills.tracked.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Skill</th><th>Level</th><th>Time</th><th>Next</th></tr></thead><tbody>
        ${d.skills.tracked.map(s => `<tr><td><a href="#/skills/skill/${s.id}">${esc(s.name)}</a></td><td>${badge(s.current_level, 'accent')} <span class="muted small">→ ${esc(s.target_level)}</span></td>
        <td>${fmtMin(s.stats.time_invested_min)}</td><td class="small">${s.next_lesson ? `${esc(s.next_lesson.title)} <span class="muted">(${esc(s.next_lesson.path)})</span>` : esc(s.next_action || '') || '<span class="muted">set a next action</span>'}</td></tr>`).join('')}
        </tbody></table></div><div class="muted small" style="margin-top:6px">${d.skills.exercises_pending} practical exercise(s) pending in active paths.</div>`
        : `<div class="empty">No skills tracked yet. <a href="#/skills/catalogue">Choose 1–2 skills</a> to develop alongside ${esc(examName())} prep.</div>`,
        { actions: `<a class="btn sm" href="#/skills">Open</a>` })}

      ${collapsible('d-projects', 'Projects', d.projects.length ? `<div class="list">${d.projects.map(pr => `<div class="li"><div class="t"><a href="#/projects/${pr.id}"><b>${esc(pr.name)}</b></a> ${badge(pr.stage)}
        <div class="meta">${pr.next_milestone ? `Next: ${esc(pr.next_milestone.title)}${pr.next_milestone.due_date ? ' · ' + relDate(pr.next_milestone.due_date) : ''}` : 'No open milestone'}${pr.blocked ? ` · <span style="color:var(--bad)">${pr.blocked} blocked</span>` : ''}${pr.target_date ? ' · due ' + fmtDate(pr.target_date) : ''}</div></div>
        <div style="width:110px">${bar(pr.progress_pct)}<div class="muted small right">${fmtPct(pr.progress_pct)}</div></div></div>`).join('')}</div>`
        : `<div class="empty">No active projects. <a href="#/projects">Start one</a> when a skill needs practice.</div>`, { actions: `<a class="btn sm" href="#/projects">Open</a>` })}
    </div>

    <div class="stack">
      ${collapsible('d-attn', 'Needs attention', d.needs_attention.length ? `<div class="list">${d.needs_attention.map(a => `<a class="li" href="${a.route}"><span>⚑</span><span class="t">${esc(a.text)}</span></a>`).join('')}</div>` : `<div class="empty">Nothing urgent. Good.</div>`)}
      ${collapsible('d-deadlines', 'Next 7 days', d.deadlines.length ? `<div class="list">${d.deadlines.map(x => `<div class="li"><span class="t"><span class="ellipsis">${esc(x.title)}</span><div class="meta">${esc(x.kind)}</div></span><span class="small nowrap ${x.date === d.date ? 'badge warn' : 'muted'}">${relDate(x.date)}</span></div>`).join('')}</div>` : `<div class="empty">No deadlines in the next 7 days.</div>`)}
      ${collapsible('d-quick', 'Quick actions', `<div class="grid g2">
        <button class="btn" data-qa="task">+ Add task</button><button class="btn" data-qa="focus">▶ Focus timer</button>
        <button class="btn" data-qa="study">Study session</button><button class="btn" data-qa="learn">+ Learning session</button>
        <button class="btn" data-qa="chapter">Update a chapter</button><button class="btn" data-qa="project">+ Project</button>
        <button class="btn" data-qa="donework">Record done work</button><button class="btn" data-qa="note">+ Note</button>
        <button class="btn" data-qa="journal">Journal</button><button class="btn" data-qa="review">Review today</button></div>
        <div class="muted small" style="margin-top:8px">Shortcuts: <span class="kbd">N</span> task · <span class="kbd">F</span> focus · <span class="kbd">/</span> search · <span class="kbd">P</span> planner</div>`)}
      ${d.habits_today.length ? collapsible('d-habits', 'Habits today', `<div class="list">${d.habits_today.map(h => `<label class="li chk"><input type="checkbox" data-habit="${h.id}" ${h.done ? 'checked' : ''}> <span class="t">${esc(h.name)}</span></label>`).join('')}</div>`) : ''}
      ${collapsible('d-goals', 'Goals', d.goals.length ? `<div class="list">${d.goals.map(g => `<div class="li"><div class="t"><b>${esc(g.name)}</b><div class="meta">${esc(g.horizon)}${g.target_date ? ' · ' + fmtDate(g.target_date) : ''}${g.ms ? ` · ${g.ms_done}/${g.ms} milestones` : ''}</div></div>${badge(g.priority)}</div>`).join('')}</div>`
        : `<div class="empty">No active goals. <a href="#/life/goals">Set one short-term and one long-term goal.</a></div>`, { actions: `<a class="btn sm" href="#/life/goals">Open</a>` })}
      ${collapsible('d-month', 'This month', `<div class="stats">
        <div class="stat"><div class="v">${d.month_done.tasks_completed}</div><div class="l">Tasks done</div></div>
        <div class="stat"><div class="v">${d.month_done.chapters_completed}</div><div class="l">Chapters completed</div></div>
        <div class="stat"><div class="v">${d.month_done.lessons_done}</div><div class="l">Lessons done</div></div>
        <div class="stat"><div class="v">${d.month_done.evidence_added}</div><div class="l">Skill evidence</div></div>
        <div class="stat"><div class="v">${d.month_done.milestones_done}</div><div class="l">Milestones</div></div>
        <div class="stat"><div class="v">${d.month_done.goals_achieved}</div><div class="l">Goals achieved</div></div></div>
        <div class="muted small" style="margin-top:6px"><a href="#/analytics?range=month">Monthly review →</a></div>`)}
    </div>
  </div>`;

  const allTasks = [...d.top, ...d.remaining];
  on(view, '[data-done]', 'change', async (e, t) => {
    const id = Number(t.closest('[data-id]').dataset.id);
    try {
      await put(`/data/tasks/${id}`, { status: t.checked ? 'Completed' : 'Not Started' });
      const task = allTasks.find(x => x.id === id);
      if (t.checked && p.open === 1 && !['Completed', 'Abandoned', 'Deferred'].includes(task?.status)) celebrate('Every task planned for today is done!', t);
      render(view);
    } catch { t.checked = !t.checked; }
  });
  on(view, '[data-focus]', 'click', (e, t) => {
    const task = allTasks.find(x => x.id === Number(t.closest('[data-id]').dataset.id));
    window.FORGE.startFocus({ task_id: task.id, category: task.category, subject_id: task.subject_id, planned_min: task.est_min });
  });
  on(view, '[data-habit]', 'change', async (e, t) => { await post(`/habits/${t.dataset.habit}/toggle`, { date: day }); });
  on(view, '[data-add-cat]', 'click', (e, t) => { e.preventDefault(); window.FORGE.quickTask({ category: t.dataset.addCat }); });
  on(view, '[data-qa]', 'click', async (e, t) => {
    e.preventDefault();
    const a = t.dataset.qa;
    if (a === 'task') window.FORGE.quickTask();
    else if (a === 'focus') window.FORGE.startFocus();
    else if (a === 'study') window.FORGE.startFocus({ category: 'Study' });
    else if (a === 'learn') openForm('learning_sessions', { defaults: { date: day }, onSaved: () => toast('Learning session recorded', 'ok') });
    else if (a === 'chapter') location.hash = '#/academic';
    else if (a === 'project') openForm('projects', { onSaved: r => r && (location.hash = '#/projects/' + r.id) });
    else if (a === 'donework') window.FORGE.quickTask({ status: 'Completed', title: '' });
    else if (a === 'note') openForm('notes', { onSaved: r => r && (location.hash = '#/knowledge/' + r.id) });
    else if (a === 'journal') location.hash = '#/life/journal';
    else if (a === 'review') location.hash = '#/analytics?range=day';
    else if (a === 'plan') location.hash = '#/planner';
  });
}
