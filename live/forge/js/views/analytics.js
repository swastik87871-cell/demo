// Analytics & Reviews: daily / weekly / monthly reviews built only from stored records.
import { get, put, post, esc, on, $, fmtMin, fmtPct, fmtDate, badge, todayISO, addDays, barChart, lineChart, hBars, color } from '../ui.js';

function rangeFor(kind, anchor) {
  const d = new Date(anchor + 'T12:00:00');
  if (kind === 'day') return [anchor, anchor];
  if (kind === 'week') { const s = addDays(anchor, -((d.getDay() + 6) % 7)); return [s, addDays(s, 6)]; }
  const s = `${anchor.slice(0, 7)}-01`; const e = new Date(d.getFullYear(), d.getMonth() + 1, 0, 12);
  return [s, `${e.getFullYear()}-${String(e.getMonth() + 1).padStart(2, '0')}-${String(e.getDate()).padStart(2, '0')}`];
}

export async function render(view, parts, params) {
  const kind = params.range || 'week';
  const anchor = params.date || todayISO();
  const [start, end] = params.start && params.end ? [params.start, params.end] : rangeFor(kind, anchor);
  const a = await get(`/analytics/range?start=${start}&end=${end}`);
  const s = a.summary;
  const shift = n => kind === 'day' ? addDays(anchor, n) : kind === 'week' ? addDays(anchor, 7 * n) : (() => { const d = new Date(anchor + 'T12:00:00'); d.setMonth(d.getMonth() + n, 1); return d.toISOString().slice(0, 10); })();
  const link = (k, dt) => `#/analytics?range=${k}&date=${dt}`;
  const labels = a.per_day.map(p => kind === 'month' ? p.date.slice(8) : fmtDate(p.date, { weekday: true }).split(',')[0]);
  let review = null;
  if (kind === 'week') review = (await get(`/data/weekly_reviews?week_start=${start}`))[0] || null;

  view.innerHTML = `<div class="page-head"><div><h1>Analytics &amp; Reviews</h1><div class="sub">${fmtDate(start, { year: true })}${start !== end ? ' – ' + fmtDate(end, { year: true }) : ''} · ${s.days_with_data}/${s.days} day(s) with records</div></div>
    <div class="row"><a class="btn" href="${link(kind, shift(-1))}" aria-label="Previous">←</a><a class="btn" href="${link(kind, todayISO())}">Now</a><a class="btn" href="${link(kind, shift(1))}" aria-label="Next">→</a>
    ${['day', 'week', 'month'].map(k => `<a class="btn ${k === kind ? 'primary' : ''}" href="${link(k, anchor)}">${k === 'day' ? 'Daily' : k === 'week' ? 'Weekly' : 'Monthly'}</a>`).join('')}</div></div>

  ${s.days_with_data === 0 ? `<div class="callout" style="margin-bottom:16px">No records in this range. Reviews are built only from what you record: plan tasks, use the focus timer, log practice and learning sessions.</div>` : ''}
  <div class="stats" style="margin-bottom:16px">
    <div class="stat"><div class="v">${s.tasks_completed}<span class="of">/${s.tasks_planned}</span></div><div class="l">Tasks planned → completed</div></div>
    <div class="stat"><div class="v">${fmtPct(s.completion_pct)}</div><div class="l">Completion rate</div></div>
    <div class="stat"><div class="v">${s.tasks_incomplete.length}</div><div class="l">Left incomplete</div></div>
    <div class="stat"><div class="v">${s.tasks_deferred + s.tasks_abandoned}</div><div class="l">Deferred / abandoned</div></div>
    <div class="stat"><div class="v">${s.days_with_data ? fmtMin(s.study_min) : '<span class="nodata">no data</span>'}</div><div class="l">Study focus</div></div>
    <div class="stat"><div class="v">${s.days_with_data ? fmtMin(s.skill_min) : '<span class="nodata">no data</span>'}</div><div class="l">Skill development</div></div>
    <div class="stat"><div class="v">${s.days_with_data ? fmtMin(s.project_min) : '<span class="nodata">no data</span>'}</div><div class="l">Project work</div></div>
    ${kind !== 'day' ? `<div class="stat"><div class="v">${s.study_days}<span class="of">/${s.days}</span></div><div class="l">Days with study focus</div></div>` : ''}</div>

  <div class="grid g2">
    ${kind !== 'day' ? `<div class="panel"><h2>Planned vs completed tasks</h2>${barChart({ labels, series: [{ name: 'Planned', values: a.per_day.map(p => p.has_data ? p.planned : null), color: '#9aa3b5' }, { name: 'Completed', values: a.per_day.map(p => p.has_data ? p.completed : null), color: '#22a06b' }] })}<div class="muted small">· marks days with no records (not zero).</div></div>
    <div class="panel"><h2>Focus time per day</h2>${barChart({ labels, series: [{ name: 'Focus minutes', values: a.per_day.map(p => p.has_data ? p.focus_min : null) }], yFmt: v => v + 'm' })}</div>` : ''}
    <div class="panel"><h2>Where the time went</h2>${hBars(a.by_category.map(c => ({ label: `${c.category} (${c.sessions} session${c.sessions === 1 ? '' : 's'})`, value: c.minutes })), fmtMin)}<div class="muted small" style="margin-top:6px">Finished focus sessions only.</div></div>
    <div class="panel"><h2>Subject-wise effort</h2>${hBars(a.by_subject.filter(x => x.minutes).map(x => ({ label: x.name, value: x.minutes, color: x.color })), fmtMin)}</div>
    <div class="panel"><h2>Academic progress</h2><ul>${a.academic.verdict.map(v => `<li class="small">${esc(v)}</li>`).join('')}</ul>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Subject</th><th class="right">Lectures</th><th class="right">Questions</th><th class="right">Accuracy</th></tr></thead><tbody>${a.academic.subjects.map(x => `<tr><td>${esc(x.name)}</td><td class="right">${x.lectures_done}</td><td class="right">${x.attempted}</td><td class="right">${fmtPct(x.accuracy)}</td></tr>`).join('')}</tbody></table></div>
      ${a.academic.tests.length ? `<div class="small" style="margin-top:8px"><b>Tests:</b> ${a.academic.tests.map(t => `${esc(t.name)} ${t.pct}%`).join(', ')}</div>` : ''}</div>
    <div class="panel"><h2>Skills &amp; projects</h2>
      ${a.skills.length ? `<div class="small"><b>Learning time:</b> ${a.skills.map(x => `${esc(x.name)} ${fmtMin(x.minutes)}`).join(', ')}</div>` : '<div class="muted small">No learning sessions.</div>'}
      <div class="small" style="margin-top:6px"><b>Lessons completed:</b> ${a.lessons_done} · <b>Evidence added:</b> ${a.evidence.length ? a.evidence.map(e => `${esc(e.title)} (${esc(e.skill)})`).join(', ') : 'none'}</div>
      <div class="small" style="margin-top:6px"><b>Project progress:</b> ${a.projects.length ? a.projects.map(p => `${esc(p.name)}: ${p.tasks_done} task(s), ${p.ms_done} milestone(s)`).join('; ') : 'none in this range'}</div></div>
    ${a.habits.length ? `<div class="panel"><h2>Habit consistency</h2>${a.habits.map(h => `<div class="row between small" style="margin-bottom:4px"><span>${esc(h.name)}</span><span>${h.done}/${h.target} ${h.pct !== null ? '(' + h.pct + '%)' : ''}</span></div>`).join('')}</div>` : ''}
    <div class="panel"><h2>Incomplete &amp; repeatedly postponed</h2>
      ${s.tasks_incomplete.length ? `<div class="list">${s.tasks_incomplete.slice(0, 12).map(t => `<a class="li" href="#/planner/${t.date}"><span class="t">${esc(t.title)}<div class="meta">${fmtDate(t.date)}</div></span>${badge(t.status)}</a>`).join('')}</div>` : '<div class="empty">Nothing left incomplete.</div>'}
      ${a.repeated_deferrals.length ? `<h4 style="margin:10px 0 4px">Postponed 2+ times</h4>${a.repeated_deferrals.map(t => `<div class="small">${esc(t.title)} ×${t.defer_count}</div>`).join('')}` : ''}</div>
    ${a.goals.length ? `<div class="panel"><h2>Goals</h2>${a.goals.map(g => `<div class="row between small" style="margin-bottom:4px"><span>${esc(g.name)} <span class="muted">${esc(g.horizon)}</span></span>${badge(g.status, g.status === 'Achieved' ? 'ok' : '')}</div>`).join('')}</div>` : ''}
    ${a.obstacles.length ? `<div class="panel"><h2>Obstacles from your journal</h2>${a.obstacles.map(o => `<div class="small" style="margin-bottom:6px"><b>${fmtDate(o.date)}:</b> ${esc(o.challenges)}</div>`).join('')}</div>` : ''}
  </div>

  <div class="panel" style="margin-top:16px"><h2>Suggested priorities${kind === 'week' ? ' for next week' : ''}</h2>
    <ul>${a.recommendations.map(r => `<li>${esc(r)}</li>`).join('') || '<li class="muted">No rule-based suggestions: things look on track.</li>'}</ul>
    <div class="muted small">Rule-based, from your records (each suggestion names what triggered it). Not AI-generated. For a written summary, use the <a href="#/mentor">AI Mentor</a> if configured.</div></div>

  ${kind === 'week' ? `<div class="panel" style="margin-top:16px"><div class="panel-head"><h2>Your weekly review notes</h2><span class="muted small" data-st>${review ? 'Saved' : ''}</span></div>
    <div class="form">${[['went_well', 'What went well'], ['obstacles', 'Main obstacles'], ['next_priorities', 'Priorities for next week'], ['notes', 'Other notes']].map(([k, l]) => `<label class="f"><span>${l}</span><textarea name="${k}" rows="3">${esc(review ? review[k] || '' : '')}</textarea></label>`).join('')}</div>
    <button class="btn primary" data-savereview style="margin-top:10px">Save weekly review</button></div>` : ''}

  <details class="panel" style="margin-top:16px"><summary class="muted" style="cursor:pointer">How these numbers are calculated · inspect records</summary>
    <p class="small" style="margin-top:8px">${esc(a.method)} Completion rate = completed / (planned − abandoned). Range: ${esc(start)} to ${esc(end)}.</p>
    <div class="row"><a class="btn sm" href="#/planner/tasks?status=all">All tasks</a><a class="btn sm" href="#/calendar?view=week&date=${start}">Calendar</a><a class="btn sm" href="/api/export/csv/focus_sessions">Focus sessions (CSV)</a><a class="btn sm" href="/api/export/csv/practice_sessions">Practice (CSV)</a><a class="btn sm" href="/api/export/csv/tasks">Tasks (CSV)</a></div></details>`;

  on(view, '[data-savereview]', 'click', async () => {
    const data = Object.fromEntries([...view.querySelectorAll('textarea')].map(t => [t.name, t.value]));
    review = review ? await put(`/data/weekly_reviews/${review.id}`, data) : await post('/data/weekly_reviews', { week_start: start, ...data });
    $('[data-st]', view).textContent = 'Saved';
  });
}
