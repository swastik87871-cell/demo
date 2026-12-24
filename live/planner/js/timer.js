// Focus timer. Custom durations, pause/resume, optional breaks.
// The session row is created on the server at start; local state survives page reloads.
import { S, get, post, esc, toast, celebrate, modal, $, on, refRows, fmtMin } from './ui.js';

const KEY = 'planner.timer';
let tick = null;
const load = () => JSON.parse(localStorage.getItem(KEY) || 'null');
const save = st => st ? localStorage.setItem(KEY, JSON.stringify(st)) : localStorage.removeItem(KEY);

function elapsedMs(st) { return st.accMs + (st.runSince ? Date.now() - st.runSince : 0); }
const clock = ms => { const s = Math.max(0, Math.round(ms / 1000)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' : '') + String(m).padStart(2, '0') + ':' + String(x).padStart(2, '0'); };

export async function initTimer() {
  // Reconcile with server: a running session may exist without local state (other tab / cleared storage).
  const running = await get('/focus/running', { quiet: true }).catch(() => null);
  let st = load();
  if (running && (!st || st.id !== running.id)) {
    st = { id: running.id, label: running.label || running.task_title || 'Focus', plannedMin: running.planned_min,
      accMs: 0, runSince: new Date(running.started_at).getTime(), recovered: true, taskId: running.task_id };
    save(st);
  }
  if (!running && st && st.mode !== 'break') { save(null); st = null; }
  render();
  on($('#timer-dock'), '[data-t]', 'click', (e, t) => actions[t.dataset.t]());
}

function render() {
  const dock = $('#timer-dock');
  const st = load();
  clearInterval(tick); $('#qa-focus').textContent = '▶ Focus';
  if (!st) {
    dock.innerHTML = `<div class="timer"><div class="row between"><span class="lbl">Focus timer</span><span class="kbd">F</span></div>
      <button class="btn primary sm" data-t="start" style="width:100%;margin-top:6px">▶ Start focus</button></div>`;
    return;
  }
  const isBreak = st.mode === 'break';
  const cls = isBreak ? 'break' : st.runSince ? 'running' : 'paused';
  dock.innerHTML = `<div class="timer ${cls}">
    <div class="lbl" title="${esc(st.label)}">${isBreak ? 'Break' : esc(st.label)}</div>
    <div class="clock" data-clock>--:--</div>
    <div class="lbl muted" data-sub></div>
    <div class="row" style="margin-top:6px">${isBreak
      ? `<button class="btn sm" data-t="endBreak">End break</button>`
      : `${st.runSince ? `<button class="btn sm" data-t="pause">Pause</button>` : `<button class="btn sm" data-t="resume">Resume</button>`}<button class="btn sm primary" data-t="stop">Stop</button>`}</div>
    ${st.recovered ? '<div class="muted small" style="margin-top:4px">Recovered session: pauses before the reload are unknown.</div>' : ''}</div>`;
  const upd = () => {
    const s = load(); if (!s) return;
    const c = $('[data-clock]', dock), sub = $('[data-sub]', dock);
    if (s.mode === 'break') {
      const left = s.breakEnd - Date.now();
      c.textContent = clock(left); sub.textContent = 'remaining';
      if (left <= 0) { notify('Break over', 'Time to get back to work.'); save(null); render(); }
      return;
    }
    const el = elapsedMs(s);
    if (s.plannedMin) {
      const left = s.plannedMin * 60000 - el;
      c.textContent = left >= 0 ? clock(left) : '+' + clock(-left);
      sub.textContent = left >= 0 ? `of ${s.plannedMin} min · ${clock(el)} focused` : `over planned ${s.plannedMin} min`;
      if (left <= 0 && !s.notified) { s.notified = true; save(s); notify('Focus session complete', `${s.label}: ${s.plannedMin} minutes done. Stop the timer to record it.`); }
    } else { c.textContent = clock(el); sub.textContent = 'open-ended'; }
    document.title = `${c.textContent} · PLANNER OS`;
    $('#qa-focus').textContent = c.textContent;   // on a phone the timer itself is in the closed menu
  };
  upd();
  tick = setInterval(upd, 1000);
}

function notify(title, body) {
  toast(`${title}: ${body}`, 'ok', 10000);
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator(); o.frequency.value = 660; o.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.25);
  } catch { /* audio unavailable */ }
  if (S.settings?.notifications && 'Notification' in window && Notification.permission === 'granted') new Notification(title, { body });
}

export async function startFocus(preset = {}) {
  if (load() && load().mode !== 'break') { innerWidth > 820 ? toast('A focus session is already running.', 'warn') : setTimeout(() => $('#sidebar').classList.add('open')); return; }
  const tasks = (await get(`/data/tasks?${new URLSearchParams({ status__in: 'Not Started,In Progress', order: 'scheduled_date' })}`));
  const subjects = await refRows('subjects');
  const skills = (await refRows('skills')).filter(s => s.tracking);
  const projects = (await refRows('projects')).filter(p => !['Completed', 'Archived'].includes(p.stage));
  const cats = S.schema.entities.tasks.fields.find(f => f.name === 'category').options;
  const def = S.settings.focus_default_min || 45;
  const opt = (rows, sel, lab = r => r.label) => rows.map(r => `<option value="${r.id}" ${String(sel) === String(r.id) ? 'selected' : ''}>${esc(lab(r))}</option>`).join('');
  const m = modal({
    title: 'Start focus session', size: 'narrow',
    body: `<form class="form" style="grid-template-columns:1fr">
      <label class="f"><span>Task (optional)</span><select name="task_id"><option value="">— no task —</option>${opt(tasks, preset.task_id, t => `${t.title}${t.scheduled_date ? ' · ' + t.scheduled_date : ''}`)}</select></label>
      <label class="f"><span>Or a label</span><input name="label" value="${esc(preset.label || '')}" placeholder="e.g. Rotational motion problems"></label>
      <div class="row"><label class="f grow"><span>Category</span><select name="category">${cats.map(c => `<option ${c === (preset.category || 'Study') ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
      <label class="f grow"><span>Subject</span><select name="subject_id"><option value="">—</option>${opt(subjects, preset.subject_id)}</select></label></div>
      <div class="row"><label class="f grow"><span>Skill</span><select name="skill_id"><option value="">—</option>${opt(skills, preset.skill_id)}</select></label>
      <label class="f grow"><span>Project</span><select name="project_id"><option value="">—</option>${opt(projects, preset.project_id)}</select></label></div>
      <label class="f"><span>Duration (minutes, blank = open-ended)</span><input name="planned_min" type="number" min="1" max="600" value="${preset.planned_min ?? def}"></label>
      <div class="row">${[25, 45, 60, 90].map(n => `<button type="button" class="btn sm" data-min="${n}">${n}m</button>`).join('')}</div>
      <button hidden></button></form>`,
    footer: `<button class="btn" data-close>Cancel</button><button class="btn primary" data-go>▶ Start</button>`,
  });
  on(m.el, '[data-min]', 'click', (e, t) => { $('[name=planned_min]', m.el).value = t.dataset.min; });
  $('[name=task_id]', m.el).addEventListener('change', e => {
    const t = tasks.find(x => String(x.id) === e.target.value);
    if (t) { $('[name=category]', m.el).value = t.category; if (t.subject_id) $('[name=subject_id]', m.el).value = t.subject_id; if (t.est_min) $('[name=planned_min]', m.el).value = Math.min(t.est_min, 180); }
  });
  const go = async e => {
    e && e.preventDefault();
    const f = Object.fromEntries(new FormData($('form', m.el)));
    const task = tasks.find(x => String(x.id) === f.task_id);
    const body = { task_id: f.task_id || null, category: f.category, subject_id: f.subject_id || null, skill_id: f.skill_id || null,
      project_id: f.project_id || null, label: f.label || (task ? task.title : f.category), planned_min: f.planned_min || null };
    const row = await post('/focus/start', body);
    save({ id: row.id, label: body.label, plannedMin: Number(f.planned_min) || null, accMs: 0, runSince: Date.now(), taskId: row.task_id });
    m.close(); render();
    if (S.settings?.notifications && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission();
  };
  $('[data-go]', m.el).addEventListener('click', go);
  $('form', m.el).addEventListener('submit', go);
}

const actions = {
  start: () => startFocus(),
  pause() { const s = load(); s.accMs = elapsedMs(s); s.runSince = null; save(s); render(); },
  resume() { const s = load(); s.runSince = Date.now(); save(s); render(); },
  async stop() {
    const s = load(); const mins = Math.round(elapsedMs(s) / 60000);
    const m = modal({
      title: 'Finish focus session', size: 'narrow',
      body: `<p>You focused for <b>${fmtMin(mins)}</b>${s.plannedMin ? ` of ${s.plannedMin} planned` : ''} (paused time excluded).</p>
        <form class="form" style="grid-template-columns:1fr">
        <label class="f"><span>Minutes to record (correct it if you were distracted)</span><input name="actual" type="number" min="0" value="${mins}"></label>
        <label class="f"><span>Notes (what got done)</span><textarea name="notes" rows="2"></textarea></label>
        ${s.taskId ? `<label class="chk"><input type="checkbox" name="complete"> Mark the task as completed</label>` : ''}
        <label class="f"><span>Then take a break</span><select name="brk"><option value="0">No break</option><option value="${S.settings.short_break_min || 5}" selected>Short break (${S.settings.short_break_min || 5} min)</option><option value="${S.settings.long_break_min || 15}">Long break (${S.settings.long_break_min || 15} min)</option></select></label></form>`,
      footer: `<button class="btn danger" data-ab style="margin-right:auto">Discard session</button><button class="btn" data-close>Keep going</button><button class="btn primary" data-fin>Save session</button>`,
    });
    const finish = async abandon => {
      const f = Object.fromEntries(new FormData($('form', m.el)));
      const saved = await post(`/focus/${s.id}/stop`, { actual_min: Number(f.actual) || 0, notes: f.notes, complete_task: !!f.complete && !abandon, abandon });
      m.close();
      const brk = Number(f.brk);
      save(!abandon && brk ? { mode: 'break', breakEnd: Date.now() + brk * 60000 } : null);
      document.title = 'PLANNER OS';
      render();
      // The server caps minutes at the real elapsed time, so report what it actually saved.
      if (abandon) toast('Session discarded (kept as abandoned, not counted).', 'ok');
      else if (saved.actual_min >= 25) celebrate(`${saved.actual_min} focused minutes recorded. Well done.`);
      else toast(`Recorded ${saved.actual_min} focus minute${saved.actual_min === 1 ? '' : 's'}.`, 'ok');
      window.dispatchEvent(new Event('forge:refresh'));
    };
    $('[data-fin]', m.el).addEventListener('click', () => finish(false));
    $('[data-ab]', m.el).addEventListener('click', () => finish(true));
  },
  endBreak() { save(null); document.title = 'PLANNER OS'; render(); },
};
