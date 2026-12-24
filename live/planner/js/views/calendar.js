// Calendar: month / week / day views of tasks, tests, revisions, deadlines, goals and blocks.
import { get, esc, on, $, todayISO, addDays, isoDate, fmtDate, badge } from '../ui.js';

const KINDS = { task: 'Tasks', deadline: 'Deadlines', test: 'Tests & exams', revision: 'Revisions', project: 'Project due', milestone: 'Milestones', goal: 'Goals', opportunity: 'Opportunities', block: 'Time blocks' };

export async function render(view, parts, params) {
  const mode = params.view || 'month';
  const anchor = params.date || todayISO();
  const hidden = new Set(JSON.parse(localStorage.getItem('planner.calHidden') || '["block"]'));
  let start, end, title;
  const a = new Date(anchor + 'T12:00:00');
  if (mode === 'month') {
    const first = new Date(a.getFullYear(), a.getMonth(), 1, 12);
    const s = new Date(first); s.setDate(1 - ((first.getDay() + 6) % 7));
    start = isoDate(s); end = addDays(start, 41);
    title = a.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  } else if (mode === 'week') {
    const s = new Date(a); s.setDate(a.getDate() - ((a.getDay() + 6) % 7));
    start = isoDate(s); end = addDays(start, 6);
    title = `Week of ${fmtDate(start, { year: true })}`;
  } else { start = end = anchor; title = fmtDate(anchor, { weekday: true, year: true }); }
  const data = await get(`/calendar?start=${start}&end=${end}`);
  const evs = data.events.filter(e => !hidden.has(e.kind));
  const byDay = {};
  evs.forEach(e => (byDay[e.date] = byDay[e.date] || []).push(e));
  const isDone = e => ['Completed', 'Done', 'Taken', 'Achieved', 'Finished'].includes(e.status);
  const evHtml = e => `<a class="ev ${e.kind} ${isDone(e) ? 'done' : ''}" href="${esc(e.route)}" title="${esc(e.title)}">${e.time ? `<b>${esc(e.time)}</b> ` : ''}${esc(e.title)}</a>`;
  const step = { month: m => { const d = new Date(a); d.setMonth(d.getMonth() + m, 1); return isoDate(d); }, week: m => addDays(anchor, 7 * m), day: m => addDays(anchor, m) }[mode];
  const link = (date, v = mode) => `#/calendar?view=${v}&date=${date}`;

  let body;
  if (mode === 'month') {
    const month = a.getMonth();
    body = `<div class="cal">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<div class="dow">${d}</div>`).join('')}
      ${Array.from({ length: 42 }, (_, i) => { const d = addDays(start, i); const list = byDay[d] || [];
        return `<div class="day ${new Date(d + 'T12:00:00').getMonth() !== month ? 'other' : ''} ${d === todayISO() ? 'today' : ''}" data-day="${d}">
          <span class="n">${Number(d.slice(8))}</span> <span class="cnt">${list.length ? list.length : ''}</span>
          ${list.slice(0, 4).map(evHtml).join('')}${list.length > 4 ? `<div class="muted small">+${list.length - 4} more</div>` : ''}</div>`; }).join('')}</div>`;
  } else {
    const days = mode === 'week' ? Array.from({ length: 7 }, (_, i) => addDays(start, i)) : [anchor];
    body = `<div class="stack">${days.map(d => `<div class="panel"><div class="panel-head"><h2>${fmtDate(d, { weekday: true })}${d === todayISO() ? ' · today' : ''}</h2>
      <a class="btn sm" href="#/planner/${d}">Open in planner</a></div>
      ${(byDay[d] || []).length ? `<div class="list">${byDay[d].map(e => `<a class="li" href="${esc(e.route)}"><span class="badge">${esc(KINDS[e.kind] || e.kind)}</span><span class="t ${isDone(e) ? 'muted' : ''}">${e.time ? `<b>${esc(e.time)}</b> ` : ''}${esc(e.title)}</span>${e.status ? badge(e.status) : ''}</a>`).join('')}</div>` : '<div class="empty">Nothing scheduled.</div>'}</div>`).join('')}</div>`;
  }

  view.innerHTML = `<div class="page-head"><div><h1>Calendar</h1><div class="sub">${esc(title)}</div></div>
    <div class="row"><a class="btn" href="${link(step(-1))}" aria-label="Previous">←</a><a class="btn" href="${link(todayISO())}">Today</a><a class="btn" href="${link(step(1))}" aria-label="Next">→</a>
    ${['month', 'week', 'day'].map(v => `<a class="btn ${v === mode ? 'primary' : ''}" href="${link(anchor, v)}">${v[0].toUpperCase() + v.slice(1)}</a>`).join('')}</div></div>
    <div class="row small" style="margin-bottom:12px">${Object.entries(KINDS).map(([k, l]) => `<label class="chk"><input type="checkbox" data-kind="${k}" ${hidden.has(k) ? '' : 'checked'}><span class="ev ${k}" style="margin:0">${l}</span></label>`).join('')}</div>
    ${body}`;
  on(view, '[data-kind]', 'change', (e, t) => {
    t.checked ? hidden.delete(t.dataset.kind) : hidden.add(t.dataset.kind);
    localStorage.setItem('planner.calHidden', JSON.stringify([...hidden]));
    render(view, parts, params);
  });
  on(view, '.cal .day', 'click', (e, t) => { if (!e.target.closest('a')) location.hash = link(t.dataset.day, 'day'); });
}
