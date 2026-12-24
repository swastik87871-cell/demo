// Academic HQ: subjects, chapters, lectures, practice, mistakes, tests, revision, backlog recovery, analytics.
import { S, get, put, post, esc, on, $, $$, linkOrText, ring, chips, celebrate, fmtMin, fmtPct, fmtDate, relDate, badge, bar, todayISO, addDays, openForm,
  confirmDelete, crudTable, tabs, toast, promptDialog, confirmDialog, modal, lineChart, barChart, hBars, color, qs, examName } from '../ui.js';

const TABS = [['#/academic', 'Chapters'], ['#/academic/syllabus', 'Syllabus tracker'], ['#/academic/revision', 'Revision'], ['#/academic/backlog', 'Backlog'],
  ['#/academic/tests', 'Tests'], ['#/academic/mistakes', 'Mistakes'], ['#/academic/analytics', 'Analytics'], ['#/academic/subjects', 'Subjects']];
const head = (active, sub = `${esc(examName())} & school: learning → practice → revision → tests`) =>
  `<div class="page-head"><div><h1>Academic HQ</h1><div class="sub">${sub}</div></div>
   <div class="row"><button class="btn" data-g="practice">+ Practice</button><button class="btn" data-g="test">+ Test</button><button class="btn primary" data-g="study">▶ Study</button></div></div>${tabs(TABS, active)}`;

function bindGlobal(view, rerender) {
  on(view, '[data-g]', 'click', (e, t) => {
    const g = t.dataset.g;
    if (g === 'practice') openForm('practice_sessions', { defaults: { date: todayISO() }, onSaved: rerender });
    else if (g === 'test') openForm('tests', { defaults: { date: todayISO() }, onSaved: rerender });
    else window.FORGE.startFocus({ category: 'Study' });
  });
}

export async function render(view, parts) {
  const tab = parts[0] || '';
  const fn = { '': chapters, chapter: chapterDetail, syllabus, revision, backlog, tests, mistakes, analytics, subjects }[tab];
  if (!fn) { view.innerHTML = '<div class="empty">Unknown page</div>'; return; }
  await fn(view, parts.slice(1));
}

// ------------------------------------------------------------------ chapters overview
async function chapters(view) {
  const subjects = await get('/data/subjects?archived=0');
  const sel = Number(localStorage.getItem('planner.subject')) || subjects[0]?.id;
  const subj = subjects.find(s => s.id === sel) || subjects[0];
  const rerender = () => chapters(view);
  if (!subj) {
    view.innerHTML = head('#/academic') + `<div class="panel">${`<div class="empty-big"><h3>No subjects</h3><p>Add your subjects (or run the welcome setup again from Settings) to begin.</p><a class="btn primary" href="#/academic/subjects">Manage subjects</a></div>`}</div>`;
    bindGlobal(view, rerender); return;
  }
  const rows = await get('/academic/chapters?subject_id=' + subj.id);
  const statusFilter = localStorage.getItem('planner.chFilter') || 'all';
  const shown = rows.filter(c => statusFilter === 'all' || (statusFilter === 'backlog' ? c.in_backlog && c.status !== 'Completed' : c.status === statusFilter));
  const counts = {}; rows.forEach(c => counts[c.status] = (counts[c.status] || 0) + 1);
  const done = counts.Completed || 0;
  const avgProg = rows.length ? Math.round(rows.reduce((a, c) => a + c.stats.progress_pct, 0) / rows.length) : null;

  view.innerHTML = head('#/academic') + `
    <div class="row" style="margin-bottom:14px">${subjects.map(s => `<button class="btn ${s.id === subj.id ? 'primary' : ''}" data-subj="${s.id}"><span class="dot" style="background:${esc(s.color)}"></span>${esc(s.name)}</button>`).join('')}</div>
    <div class="stats" style="margin-bottom:14px">
      <div class="stat"><div class="v">${done}<span class="of">/${rows.length}</span></div><div class="l">Chapters completed</div></div>
      ${['Learning', 'Practice', 'Revision', 'Needs Improvement', 'Not Started'].map(s => `<div class="stat"><div class="v">${counts[s] || 0}</div><div class="l">${s}</div></div>`).join('')}
      <div class="stat"><div class="v">${fmtPct(avgProg)}</div><div class="l">Average chapter progress</div></div></div>
    <div class="panel">
      <div class="toolbar"><h2 class="grow">${esc(subj.name)} chapters</h2>
        <select data-filter>${[['all', 'All chapters'], ['backlog', 'Backlog only'], ...S.schema.entities.chapters.fields.find(f => f.name === 'status').options.map(o => [o, o])].map(([k, l]) => `<option value="${k}" ${k === statusFilter ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <button class="btn sm" data-tpl>Add from chapter list</button><button class="btn sm primary" data-add>+ Chapter</button></div>
      ${!rows.length ? `<div class="empty-big"><h3>No ${esc(subj.name)} chapters yet</h3><p>Import the standard chapter list for ${esc(examName())} (you choose which chapters), or add chapters one by one. Check the names against the current official syllabus.</p>
        <button class="btn primary" data-tpl>Choose from chapter list</button></div>`
      : `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Chapter</th><th>Class</th><th>Status</th><th style="width:140px">Progress</th><th class="right">Lectures</th><th class="right">Questions</th><th class="right">Accuracy</th><th>Revision</th><th></th></tr></thead><tbody>
        ${shown.map(c => `<tr data-id="${c.id}"><td><a href="#/academic/chapter/${c.id}"><b>${esc(c.name)}</b></a>${c.in_backlog && c.status !== 'Completed' ? ' ' + badge('Backlog', 'warn') : ''}</td>
          <td>${esc(c.class_level || '')}</td><td>${badge(c.status, c.status === 'Completed' ? 'ok' : c.status === 'Needs Improvement' ? 'bad' : '')}</td>
          <td>${bar(c.stats.progress_pct, c.status === 'Completed' ? 'ok' : '')}<span class="muted small">${c.stats.progress_pct}%</span></td>
          <td class="right">${c.stats.lectures_total ? `${c.stats.lectures_done}/${c.stats.lectures_total}` : '<span class="muted">—</span>'}</td>
          <td class="right">${c.stats.attempted || '<span class="muted">—</span>'}${c.target_questions ? `<span class="muted">/${c.target_questions}</span>` : ''}</td>
          <td class="right">${c.stats.accuracy !== null ? c.stats.accuracy + '%' : '<span class="muted">—</span>'}</td>
          <td class="small">${c.stats.revisions_due ? badge(c.stats.revisions_due + ' due', 'warn') : c.stats.revisions_done ? `${c.stats.revisions_done} done` : '<span class="muted">—</span>'}</td>
          <td class="actions"><button class="btn ghost sm" data-study title="Start study session">▶</button><a class="btn ghost sm" href="#/academic/chapter/${c.id}">Open</a></td></tr>`).join('')}
        </tbody></table></div>${!shown.length ? '<div class="empty">No chapters match this filter.</div>' : ''}
        <div class="muted small" style="margin-top:8px">Progress = ${esc(rows[0]?.stats.progress_method || '')} A chapter can only be marked Completed when all requirements are met.</div>`}
    </div>`;
  bindGlobal(view, rerender);
  on(view, '[data-subj]', 'click', (e, t) => { localStorage.setItem('planner.subject', t.dataset.subj); rerender(); });
  on(view, '[data-filter]', 'change', (e, t) => { localStorage.setItem('planner.chFilter', t.value); rerender(); });
  on(view, '[data-add]', 'click', () => openForm('chapters', { defaults: { subject_id: subj.id, sort_order: rows.length }, hide: ['status', 'sort_order'], onSaved: rerender }));
  on(view, '[data-study]', 'click', (e, t) => { const c = rows.find(r => r.id === Number(t.closest('tr').dataset.id)); window.FORGE.startFocus({ category: 'Study', subject_id: subj.id, label: c.name }); });
  on(view, '[data-tpl]', 'click', async () => {
    const tpl = await get('/templates/jee-chapters');
    const names = Object.keys(tpl);
    const key = names.includes(subj.name) ? subj.name : null;
    const existing = new Set(rows.map(r => r.name.toLowerCase()));
    const m = modal({
      title: `Chapter list${key ? ' · ' + key : ''}`, size: 'wide',
      body: `${!key ? `<label class="f" style="margin-bottom:10px">Template: <select data-k>${names.map(n => `<option>${n}</option>`).join('')}</select></label>` : ''}
        <p class="muted small">Tick the chapters to add to <b>${esc(subj.name)}</b>. Already-added chapters are greyed out. Verify against the current official syllabus; you can rename or delete chapters later.</p>
        <div class="row" style="margin-bottom:8px"><button class="btn sm" data-all>Select all</button><button class="btn sm" data-none>Select none</button></div>
        <div data-list class="grid g2"></div>`,
      footer: `<button class="btn" data-close>Cancel</button><button class="btn primary" data-imp>Add selected</button>`,
    });
    const fill = k => { $('[data-list]', m.el).innerHTML = tpl[k].map(([cls, n]) => { const ex = existing.has(n.toLowerCase()); return `<label class="chk ${ex ? 'muted' : ''}"><input type="checkbox" value="${esc(n)}" ${ex ? 'disabled' : 'checked'}> ${esc(n)} <span class="muted small">(${cls})</span></label>`; }).join(''); };
    let cur = key || names[0]; fill(cur);
    $('[data-k]', m.el)?.addEventListener('change', e => { cur = e.target.value; fill(cur); });
    $('[data-all]', m.el).onclick = () => $$('[data-list] input:not(:disabled)', m.el).forEach(i => i.checked = true);
    $('[data-none]', m.el).onclick = () => $$('[data-list] input', m.el).forEach(i => i.checked = false);
    $('[data-imp]', m.el).onclick = async () => {
      const sel = $$('[data-list] input:checked:not(:disabled)', m.el).map(i => i.value);
      if (!sel.length) return toast('Nothing selected', 'warn');
      const r = await post('/templates/jee-chapters', { subject_id: subj.id, template: cur, names: sel });
      m.close(); toast(`Added ${r.added} chapter(s)`, 'ok'); rerender();
    };
  });
}

// ------------------------------------------------------------------ syllabus tick sheet (one class / level at a time)
const TICKS = [['lecture_done', 'Lecture'], ['notes_completed', 'Notes'], ['dpp_done', 'DPP'], ['pyq_done', 'PYQ'],
  ['test_done', 'Test'], ['revision_done', 'Revision']];
const ticked = c => TICKS.filter(([k]) => c[k]).length;
const tickPct = list => list.length ? Math.round(100 * list.reduce((a, c) => a + ticked(c), 0) / (list.length * TICKS.length)) : null;
const fullyTicked = list => list.filter(c => ticked(c) === TICKS.length).length;

async function syllabus(view) {
  const [subjects, allChs, tpl] = await Promise.all([get('/data/subjects?archived=0'), get('/data/chapters'), get('/templates/jee-chapters')]);
  // Filters are remembered in this browser, so the sheet opens the way it was left.
  const opt = (() => { try { return JSON.parse(localStorage.getItem('planner.tracker')) || {}; } catch { return {}; } })();
  const keep = () => localStorage.setItem('planner.tracker', JSON.stringify(opt));
  const subjNames = new Set(subjects.map(s => s.name));
  const inUse = c => allChs.some(x => x.class_level === c) || Object.entries(tpl).some(([k, l]) => subjNames.has(k) && l.some(([x]) => x === c));
  const levels = ['11', '12', 'Other'].filter(inUse);
  if (!levels.includes(opt.cls)) opt.cls = levels[0] || '11';
  const cls = opt.cls, clsName = c => c === 'Other' ? (examName() === 'CA' ? 'Foundation' : 'Other chapters') : `Class ${c}`;
  const chs = allChs.filter(c => c.class_level === cls);
  const have = new Set(chs.map(c => `${c.subject_id}|${c.name.toLowerCase()}`));
  const missing = subjects.map(s => [s, (tpl[s.name] || []).filter(([c, n]) => c === cls && !have.has(`${s.id}|${n.toLowerCase()}`)).map(([, n]) => n)])
    .filter(([, names]) => names.length);
  const nMissing = missing.reduce((a, [, n]) => a + n.length, 0);
  const bySubj = id => chs.filter(c => c.subject_id === id);
  const withChapters = subjects.filter(s => bySubj(s.id).length);
  if (opt.subject && !withChapters.some(s => s.id === opt.subject)) opt.subject = null;

  const ringSub = list => `${fullyTicked(list)}/${list.length} chapters fully ticked`;
  const ringCard = (key, title, list, dot = '') => `<button type="button" class="ring-card ring-btn" data-ring="${key}" data-subj="${key === 'all' ? '' : key}" title="Show ${esc(title)}">
      ${ring(tickPct(list), { size: 76, sub: title })}<span class="t"><b>${dot}${esc(title)}</b><span class="muted" data-ring-sub>${ringSub(list)}</span></span></button>`;
  const progHtml = c => `${bar(Math.round(100 * ticked(c) / TICKS.length), ticked(c) === TICKS.length ? 'ok' : '')}<span class="muted small">${ticked(c)}/${TICKS.length}</span>`;

  view.innerHTML = head('#/academic/syllabus', `${esc(examName())} syllabus: tick each step as you finish it`) + `
    ${levels.length > 1 ? `<div class="chips" role="group" aria-label="Class" style="margin-bottom:14px">${levels.map(c => `<button type="button" class="chip ${c === cls ? 'on' : ''}" data-cls="${c}" aria-pressed="${c === cls}">${clsName(c)}</button>`).join('')}</div>` : ''}
    ${nMissing ? `<div class="callout accent" style="margin-bottom:16px"><div class="row between"><span><b>${nMissing}</b> ${clsName(cls)} chapter(s) from the standard list are not in your tracker yet.</span>
      <button class="btn sm primary" data-addall>Add all ${clsName(cls)} chapters</button></div>
      <div class="muted small" style="margin-top:4px">Check the names against the current official syllabus. You can rename or delete chapters later.</div></div>` : ''}
    ${chs.length ? `<div class="panel" style="margin-bottom:16px"><div class="rings">
      ${withChapters.map(s => ringCard(s.id, s.name, bySubj(s.id), `<span class="dot" style="background:${esc(s.color)}"></span>`)).join('')}
      ${ringCard('all', 'All ' + clsName(cls), chs)}</div></div>
    <div class="toolbar">
      <div class="chips" role="group" aria-label="Filter chapters">
        <button type="button" class="chip" data-subj="">All subjects</button>
        ${withChapters.map(s => `<button type="button" class="chip" data-subj="${s.id}">${esc(s.name)} <span class="n">${bySubj(s.id).length}</span></button>`).join('')}
        <button type="button" class="chip" data-open>Unfinished only</button></div>
      <div class="grow"></div>
      <input type="search" placeholder="Find a chapter…" data-q value="${esc(opt.q || '')}" style="width:210px" aria-label="Find a chapter"></div>
    <div data-tables></div>` : nMissing ? '' : `<div class="panel"><div class="empty-big"><h3>No ${clsName(cls)} chapters</h3><p>Add chapters on the Chapters tab and set their Class.</p><a class="btn primary" href="#/academic">Open Chapters</a></div></div>`}
    <div class="muted small" style="margin-top:4px">Ticks are your own checklist. Marking a chapter <b>Completed</b> still needs the recorded lectures, practice and revision on its chapter page.</div>`;

  const syncFilters = () => {
    $$('[data-subj]', view).forEach(el => { const on = (el.dataset.subj ? Number(el.dataset.subj) : null) === (opt.subject || null); el.classList.toggle('on', on); el.setAttribute('aria-pressed', on); });
    $$('[data-open]', view).forEach(el => { el.classList.toggle('on', !!opt.open); el.setAttribute('aria-pressed', !!opt.open); });
  };
  const drawTables = () => {
    const box = $('[data-tables]', view);
    if (!box) return;
    const q = (opt.q || '').trim().toLowerCase();
    const shown = withChapters.filter(s => !opt.subject || s.id === opt.subject);
    box.innerHTML = shown.map(s => {
      const rows = bySubj(s.id).filter(c => (!opt.open || ticked(c) < TICKS.length) && (!q || c.name.toLowerCase().includes(q)));
      return `<div class="panel" style="margin-bottom:14px"><div class="panel-head"><h2><span><span class="dot" style="background:${esc(s.color)}"></span>${esc(s.name)}</span></h2>
        <span class="muted small">${rows.length} of ${bySubj(s.id).length} shown</span></div>
        ${rows.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Chapter</th>${TICKS.map(([, l]) => `<th style="text-align:center">${l}</th>`).join('')}<th style="width:130px">Ticked</th><th>Status</th></tr></thead><tbody>
        ${rows.map(c => `<tr data-id="${c.id}"><td><a href="#/academic/chapter/${c.id}">${esc(c.name)}</a></td>
          ${TICKS.map(([k, l]) => `<td style="text-align:center"><input type="checkbox" data-tick="${k}" ${c[k] ? 'checked' : ''} aria-label="${l}: ${esc(c.name)}"></td>`).join('')}
          <td data-prog>${progHtml(c)}</td>
          <td>${badge(c.status, c.status === 'Completed' ? 'ok' : c.status === 'Needs Improvement' ? 'bad' : '')}</td></tr>`).join('')}
        </tbody></table></div>` : `<div class="empty">${opt.open && !q ? 'Every chapter here is fully ticked. Brilliant.' : 'No chapter matches your search.'}</div>`}</div>`;
    }).join('');
  };
  const setRing = (key, list) => {
    const card = $(`[data-ring="${key}"]`, view), fg = card && $('.ring-fg', card);
    if (!fg) return;
    const p = tickPct(list), c = parseFloat(fg.style.getPropertyValue('--c'));
    fg.style.strokeDashoffset = (c * (1 - p / 100)).toFixed(1);
    fg.classList.toggle('full', p >= 100);
    $('.ring-v', card).innerHTML = `${p}<small>%</small>`;
    $('[data-ring-sub]', card).textContent = ringSub(list);
  };
  syncFilters();
  drawTables();

  bindGlobal(view, () => syllabus(view));
  on(view, '[data-cls]', 'click', (e, t) => { opt.cls = t.dataset.cls; opt.subject = null; keep(); syllabus(view); });
  on(view, '[data-subj]', 'click', (e, t) => { opt.subject = t.dataset.subj ? Number(t.dataset.subj) : null; keep(); syncFilters(); drawTables(); });
  on(view, '[data-open]', 'click', () => { opt.open = !opt.open; keep(); syncFilters(); drawTables(); });
  let typing;
  on(view, '[data-q]', 'input', (e, t) => { clearTimeout(typing); typing = setTimeout(() => { opt.q = t.value; keep(); drawTables(); }, 120); });
  on(view, '[data-tick]', 'change', async (e, t) => {
    const c = chs.find(x => x.id === Number(t.closest('tr').dataset.id)), k = t.dataset.tick;
    const before = ticked(c);
    const apply = v => { c[k] = v; t.checked = !!v; $('[data-prog]', t.closest('tr')).innerHTML = progHtml(c); setRing(c.subject_id, bySubj(c.subject_id)); setRing('all', chs); };
    apply(t.checked ? 1 : 0);   // instant feedback; the save runs in the background
    t.classList.remove('pop'); void t.offsetWidth; t.classList.add('pop');
    try { await put('/data/chapters/' + c.id, { [k]: c[k] }); }
    catch { apply(c[k] ? 0 : 1); return; }
    if (before < TICKS.length && ticked(c) === TICKS.length) {
      const subj = subjects.find(s => s.id === c.subject_id), list = bySubj(c.subject_id);
      celebrate(fullyTicked(list) === list.length ? `Every ${subj.name} chapter is fully ticked!` : `${c.name}: all ${TICKS.length} steps ticked.`, t);
    }
  });
  on(view, '[data-addall]', 'click', async (e, t) => {
    t.disabled = true;
    let added = 0;
    try { for (const [s, names] of missing) added += (await post('/templates/jee-chapters', { subject_id: s.id, template: s.name, names })).added; }
    finally { if (added) toast(`Added ${added} ${clsName(cls)} chapter(s)`, 'ok'); syllabus(view); }
  });
}

// ------------------------------------------------------------------ chapter detail
async function chapterDetail(view, [id]) {
  const c = await get('/academic/chapter/' + id);
  const st = c.stats;
  const rerender = () => chapterDetail(view, [id]);
  const statuses = S.schema.entities.chapters.fields.find(f => f.name === 'status').options;
  const sec = (title, inner, actions = '') => `<div class="panel"><div class="panel-head"><h2>${title}</h2><div class="row">${actions}</div></div>${inner}</div>`;
  const pendingLec = c.lectures.filter(l => !l.completed).length;

  view.innerHTML = head('#/academic', `<a href="#/academic">${esc(c.subject.name)}</a> › ${esc(c.name)}`) + `
  <div class="page-head" style="margin-top:-4px"><div><h1>${esc(c.name)}</h1><div class="sub">${esc(c.subject.name)}${c.class_level ? ' · Class ' + esc(c.class_level) : ''} · ${esc(c.syllabus_status)}${c.in_backlog ? ' · ' + badge('In backlog', 'warn') : ''}</div></div>
    <div class="row"><label class="small muted">Status</label><select data-status>${statuses.map(s => `<option ${s === c.status ? 'selected' : ''}>${s}</option>`).join('')}</select>
    <button class="btn" data-edit>Chapter settings</button><button class="btn primary" data-study>▶ Study this</button></div></div>
  ${c.suggested_status !== c.status ? `<div class="callout" style="margin-bottom:14px">Based on your records, this chapter looks like <b>${esc(c.suggested_status)}</b>. <button class="btn sm" data-apply-sug>Set status to ${esc(c.suggested_status)}</button></div>` : ''}
  <div class="grid g-main">
    <div class="stack">
      <div class="stats">
        <div class="stat"><div class="v">${st.progress_pct}%</div><div class="l">Chapter progress</div></div>
        <div class="stat"><div class="v">${st.lectures_done}<span class="of">/${st.lectures_total || '—'}</span></div><div class="l">Lectures</div></div>
        <div class="stat"><div class="v">${st.attempted}<span class="of">${c.target_questions ? '/' + c.target_questions : ''}</span></div><div class="l">Questions attempted</div></div>
        <div class="stat"><div class="v">${fmtPct(st.accuracy)}</div><div class="l">Accuracy (${st.correct} ✓ / ${st.incorrect} ✗)</div></div>
        <div class="stat"><div class="v">${st.revisions_done}</div><div class="l">Revisions done ${st.revisions_due ? `· <b style="color:var(--warn)">${st.revisions_due} due</b>` : ''}</div></div>
        <div class="stat"><div class="v">${st.mistakes_open}</div><div class="l">Open mistakes</div></div></div>

      ${sec(`Lectures <span class="muted small">${pendingLec} pending</span>`, c.lectures.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th></th><th>#</th><th>Title</th><th>Duration</th><th>Source</th><th>Done on</th><th></th></tr></thead><tbody>
        ${c.lectures.map(l => `<tr data-id="${l.id}"><td><input type="checkbox" data-lec ${l.completed ? 'checked' : ''} aria-label="Completed"></td><td>${esc(l.number ?? '')}</td><td>${esc(l.title)}${l.notes ? `<div class="muted small">${esc(l.notes)}</div>` : ''}</td><td>${l.duration_min ? fmtMin(l.duration_min) : ''}</td><td class="small">${esc(l.source || '')}</td><td class="small">${l.completed_on ? fmtDate(l.completed_on) : ''}</td><td class="actions"><button class="btn ghost sm" data-row="lectures">Edit</button></td></tr>`).join('')}
        </tbody></table></div>` : `<div class="empty">No lectures yet. Add them one at a time, or several at once (e.g. "Lecture 1…12").${c.lectures_planned ? ` You planned ${c.lectures_planned}.` : ''}</div>`,
        `<button class="btn sm" data-bulk>+ Several</button><button class="btn sm primary" data-new="lectures">+ Lecture</button>`)}

      ${sec('Practice', c.practice.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Date</th><th>Source</th><th>Topic</th><th class="right">Att.</th><th class="right">✓</th><th class="right">✗</th><th class="right">Skip</th><th class="right">Acc.</th><th class="right">Time</th><th></th></tr></thead><tbody>
        ${c.practice.map(p => `<tr data-id="${p.id}"><td class="nowrap">${fmtDate(p.date)}</td><td>${esc(p.source || '')}</td><td class="small">${esc(p.topic || '')}</td><td class="right">${p.attempted}</td><td class="right">${p.correct}</td><td class="right">${p.incorrect}</td><td class="right">${p.unattempted}</td><td class="right">${p.attempted ? Math.round(100 * p.correct / p.attempted) + '%' : '—'}</td><td class="right">${p.time_min ? fmtMin(p.time_min) : ''}</td>
          <td class="actions"><button class="btn ghost sm" data-mis="${p.id}" title="Log the questions you got wrong">+ Mistakes</button><button class="btn ghost sm" data-row="practice_sessions">Edit</button></td></tr>`).join('')}
        </tbody></table></div>` : '<div class="empty">No practice recorded. A chapter is not complete until it has been practised.</div>',
        `<button class="btn sm primary" data-new="practice_sessions">+ Practice session</button>`)}

      ${sec(`Mistakes &amp; incorrect questions <span class="muted small">${st.mistakes_open} open</span>`, c.mistakes.length ? `<div class="list">${c.mistakes.map(m => `<div class="li" data-id="${m.id}"><input type="checkbox" data-resolve ${m.resolved ? 'checked' : ''} title="Re-solved correctly">
        <div class="t ${m.resolved ? 'muted' : ''}"><b>${esc(m.question_ref)}</b> ${badge(m.mistake_type)}<div class="meta">${esc(m.description || '')}${m.correct_approach ? ' → ' + esc(m.correct_approach) : ''}${m.revisit_on ? ` · re-attempt ${relDate(m.revisit_on)}` : ''}</div></div><button class="btn ghost sm" data-row="mistakes">Edit</button></div>`).join('')}</div>`
        : '<div class="empty">No mistakes logged. Logging wrong questions is the fastest way to find weak areas.</div>', `<button class="btn sm" data-new="mistakes">+ Mistake</button>`)}

      ${sec('Revision schedule', `${c.revisions.length ? `<div class="list">${c.revisions.map(r => `<div class="li" data-id="${r.id}"><div class="t"><b>Revision ${r.revision_no}</b> ${badge(r.kind)} ${r.focus ? esc(r.focus) : ''}
        <div class="meta">${r.done_on ? `done ${fmtDate(r.done_on)}${r.quality ? ' · ' + esc(r.quality) : ''}` : `due ${fmtDate(r.due_date)} (${relDate(r.due_date)})`}</div></div>
        ${r.done_on ? badge('Done', 'ok') : `<button class="btn sm" data-revdone>Mark done</button>`}<button class="btn ghost sm" data-row="revisions">Edit</button></div>`).join('')}</div>` : '<div class="empty">No revisions scheduled.</div>'}
        <div class="muted small" style="margin-top:8px">Intervals: ${esc((S.settings.revision_intervals || []).join(', '))} days (change in <a href="#/settings">Settings</a> or per schedule). They are a starting point, not a universal rule.</div>`,
        `<button class="btn sm" data-new="revisions">+ Manual</button><button class="btn sm primary" data-sched>Schedule revisions</button>`)}

      ${sec('Tests covering this chapter', c.tests.length ? `<div class="list">${c.tests.map(t => `<div class="li"><span class="t"><b>${esc(t.name)}</b> <span class="muted small">${fmtDate(t.date)} · ${esc(t.kind)}</span></span>${t.marks !== null && t.max_marks ? `<b>${t.marks}/${t.max_marks}</b> (${Math.round(100 * t.marks / t.max_marks)}%)` : badge(t.status)}</div>`).join('')}</div>` : '<div class="empty">No tests linked to this chapter.</div>',
        `<button class="btn sm" data-new="tests">+ Test</button>`)}
    </div>
    <div class="stack">
      <div class="panel"><h2>Completion requirements</h2><ul class="check-list">${st.requirements.map(r => `<li class="${r.met ? 'met' : 'unmet'}"><span class="ic">${r.met ? '✓' : '○'}</span><span>${esc(r.label)}${r.detail ? ` <span class="muted small">(${esc(r.detail)})</span>` : ''}</span></li>`).join('')}</ul>
        <div class="muted small" style="margin-top:6px">${st.ready_to_complete ? 'All requirements met: you can mark this chapter Completed.' : 'Watching lectures alone does not complete a chapter.'}</div></div>
      <div class="panel"><div class="panel-head"><h2>Topics</h2><button class="btn sm" data-new="topics">+ Topic</button></div>
        ${c.topics.length ? `<div class="list">${c.topics.map(t => `<div class="li" data-id="${t.id}"><span class="t">${esc(t.name)}</span>${badge(t.status, t.status === 'Weak' ? 'bad' : t.status === 'Understood' ? 'ok' : '')}<button class="btn ghost sm" data-row="topics">Edit</button></div>`).join('')}</div>` : '<div class="empty">Optional: break the chapter into topics to track weak ones.</div>'}</div>
      <div class="panel"><h2>Notes &amp; weak areas</h2><div class="small"><b>Notes completed:</b> ${c.notes_completed ? 'Yes' : 'No'} · <b>Concepts:</b> ${esc(c.concepts_understood)}</div>
        ${c.weak_topics ? `<p class="pre small" style="margin-top:8px"><b>Weak topics:</b> ${esc(c.weak_topics)}</p>` : ''}${c.personal_notes ? `<p class="pre small"><b>Notes:</b> ${esc(c.personal_notes)}</p>` : ''}
        <button class="btn sm" data-edit style="margin-top:6px">Edit</button></div>
      <div class="panel"><div class="panel-head"><h2>Tasks</h2><button class="btn sm" data-task>+ Task</button></div>
        ${c.tasks.length ? `<div class="list">${c.tasks.map(t => `<div class="li ${t.status === 'Completed' ? 'done' : ''}"><span class="t"><span class="title">${esc(t.title)}</span><div class="meta">${t.scheduled_date ? fmtDate(t.scheduled_date) : 'unscheduled'} · ${esc(t.category)}</div></span>${badge(t.status)}</div>`).join('')}</div>` : '<div class="empty">No tasks (assignments, DPPs…) linked.</div>'}</div>
      <div class="panel"><div class="panel-head"><h2>Resources</h2><button class="btn sm" data-new="resources">+ Resource</button></div>
        ${c.resources.length ? `<div class="list">${c.resources.map(r => `<div class="li" data-id="${r.id}"><span class="t">${r.url ? linkOrText(r.url, r.title) : esc(r.title)}<div class="meta">${esc(r.kind)}</div></span><button class="btn ghost sm" data-row="resources">Edit</button></div>`).join('')}</div>` : '<div class="empty">No resources saved.</div>'}</div>
      <div class="panel"><div class="panel-head"><h2>Knowledge notes</h2><button class="btn sm" data-new="notes">+ Note</button></div>
        ${c.notes.length ? `<div class="list">${c.notes.map(n => `<a class="li" href="#/knowledge/${n.id}"><span class="t">${esc(n.title)}</span>${badge(n.kind)}</a>`).join('')}</div>` : '<div class="empty">Formula sheets, concept notes…</div>'}</div>
      <div class="panel"><button class="btn danger sm" data-delch>Delete chapter</button></div>
    </div></div>`;

  bindGlobal(view, rerender);
  const defaults = { chapter_id: c.id };
  const pools = { lectures: c.lectures, practice_sessions: c.practice, mistakes: c.mistakes, revisions: c.revisions, topics: c.topics, resources: c.resources };
  on(view, '[data-new]', 'click', (e, t) => {
    const ent = t.dataset.new;
    const extra = { lectures: { number: c.lectures.length + 1 }, practice_sessions: { date: todayISO() }, mistakes: { date: todayISO(), revisit_on: addDays(todayISO(), 3) },
      revisions: { due_date: todayISO(), revision_no: c.revisions.length + 1 }, tests: { date: todayISO(), subject_id: c.subject_id }, topics: { sort_order: c.topics.length } }[ent] || {};
    openForm(ent, { defaults: { ...defaults, ...extra }, onSaved: rerender });
  });
  on(view, '[data-row]', 'click', (e, t) => {
    const ent = t.dataset.row; const rid = Number(t.closest('[data-id]').dataset.id);
    openForm(ent, { row: pools[ent].find(r => r.id === rid), onSaved: rerender });
  });
  on(view, '[data-lec]', 'change', async (e, t) => { try { await put(`/data/lectures/${t.closest('[data-id]').dataset.id}`, { completed: t.checked }); rerender(); } catch { t.checked = !t.checked; } });
  on(view, '[data-resolve]', 'change', async (e, t) => { await put(`/data/mistakes/${t.closest('[data-id]').dataset.id}`, { resolved: t.checked }); rerender(); });
  on(view, '[data-revdone]', 'click', async (e, t) => {
    const r = await promptDialog('Revision done', [{ name: 'quality', label: 'How did it go?', type: 'select', options: ['Easy', 'OK', 'Hard'], value: 'OK' }, { name: 'notes', label: 'Notes (optional)', type: 'textarea', value: '' }], { okText: 'Mark done' });
    if (!r) return;
    await put(`/data/revisions/${t.closest('[data-id]').dataset.id}`, { done_on: todayISO(), quality: r.quality, notes: r.notes });
    if (r.quality === 'Hard' && await confirmDialog('Add an extra revision?', 'It felt hard. Schedule a <b>Difficult concept</b> revision in 3 days?', { okText: 'Schedule' }))
      await post('/data/revisions', { chapter_id: c.id, kind: 'Difficult concept', revision_no: c.revisions.length + 1, due_date: addDays(todayISO(), 3) });
    rerender();
  });
  on(view, '[data-sched]', 'click', async () => {
    const r = await promptDialog('Schedule revisions', [
      { name: 'start', label: 'Count days from', type: 'date', value: todayISO(), help: 'Usually the day you finished learning or practising the chapter.' },
      { name: 'iv', label: 'Intervals (days, comma separated)', value: (S.settings.revision_intervals || [1, 7, 21, 45]).join(', '), help: 'Adjust per chapter: harder chapters may need shorter gaps.' }], { okText: 'Create schedule' });
    if (!r) return;
    const iv = r.iv.split(',').map(x => parseInt(x.trim(), 10)).filter(Boolean);
    const out = await post(`/academic/chapter/${c.id}/schedule-revisions`, { start: r.start, intervals: iv });
    toast(`${out.created.length} revision(s) scheduled`, 'ok'); rerender();
  });
  on(view, '[data-status]', 'change', async (e, t) => {
    try {
      await put(`/data/chapters/${c.id}`, { status: t.value }, { quiet: true });
      if (t.value === 'Completed') celebrate(`${c.name} completed. Its revisions keep it fresh.`, t); else toast('Status updated', 'ok');
      rerender();
    }
    catch (ex) {
      t.value = c.status;
      modal({ title: 'Not complete yet', size: 'narrow', body: `<p>${esc(ex.message.split('Still needed:')[0])}</p>${ex.details?.unmet ? `<ul>${ex.details.unmet.map(u => `<li>${esc(u)}</li>`).join('')}</ul>` : ''}<p class="muted small">Record the missing work first. This keeps "Completed" meaningful.</p>`, footer: '<button class="btn primary" data-close>OK</button>' });
    }
  });
  on(view, '[data-apply-sug]', 'click', async () => { try { await put(`/data/chapters/${c.id}`, { status: c.suggested_status }); rerender(); } catch { } });
  on(view, '[data-edit]', 'click', () => openForm('chapters', { row: c, hide: ['status'], onSaved: r => r ? rerender() : (location.hash = '#/academic') }));
  on(view, '[data-study]', 'click', () => window.FORGE.startFocus({ category: 'Study', subject_id: c.subject_id, label: c.name }));
  on(view, '[data-task]', 'click', () => window.FORGE.quickTask({ chapter_id: c.id, subject_id: c.subject_id, category: 'Study', title: '' }));
  on(view, '[data-delch]', 'click', async () => { if (await confirmDelete('chapters', c)) location.hash = '#/academic'; });
  on(view, '[data-mis]', 'click', (e, t) => openForm('mistakes', { defaults: { chapter_id: c.id, practice_session_id: Number(t.dataset.mis), date: todayISO(), revisit_on: addDays(todayISO(), 3) }, onSaved: rerender }));
  on(view, '[data-bulk]', 'click', async () => {
    const r = await promptDialog('Add several lectures', [
      { name: 'from', label: 'From lecture no.', type: 'number', value: c.lectures.length + 1 },
      { name: 'to', label: 'To lecture no.', type: 'number', value: Math.max(c.lectures.length + 1, c.lectures_planned || c.lectures.length + 5) },
      { name: 'dur', label: 'Typical duration (min, optional)', type: 'number', value: '' },
      { name: 'src', label: 'Source (optional)', value: '' }], { okText: 'Add lectures' });
    if (!r) return;
    const from = parseInt(r.from, 10), to = parseInt(r.to, 10);
    if (!(from > 0 && to >= from && to - from < 100)) return toast('Enter a valid range (max 100 lectures).', 'error');
    for (let n = from; n <= to; n++) await post('/data/lectures', { chapter_id: c.id, number: n, title: `Lecture ${n}`, duration_min: r.dur || null, source: r.src || null }, { quiet: true });
    toast(`Added ${to - from + 1} lectures`, 'ok'); rerender();
  });
}

// ------------------------------------------------------------------ revision manager
async function revision(view) {
  const today = todayISO();
  const [due, upcoming, misDue, done] = await Promise.all([
    get(`/data/revisions?${qs({ done_on: 'null', due_date__lte: today, order: 'due_date' })}`),
    get(`/data/revisions?${qs({ done_on: 'null', due_date__gt: today, due_date__lte: addDays(today, 14), order: 'due_date' })}`),
    get(`/data/mistakes?${qs({ resolved: 0, revisit_on__lte: today, order: 'revisit_on' })}`),
    get(`/data/revisions?${qs({ done_on__notnull: 1, order: 'done_on desc', limit: 15 })}`)]);
  const chap = Object.fromEntries((await get('/data/chapters')).map(c => [c.id, c.name]));
  const rerender = () => revision(view);
  const li = r => `<div class="li" data-id="${r.id}"><div class="t"><a href="#/academic/chapter/${r.chapter_id}"><b>${esc(chap[r.chapter_id])}</b></a> · Revision ${r.revision_no} ${badge(r.kind)}${r.focus ? ' · ' + esc(r.focus) : ''}
    <div class="meta">${r.done_on ? 'done ' + fmtDate(r.done_on) + (r.quality ? ' · ' + esc(r.quality) : '') : `due ${fmtDate(r.due_date)} (${relDate(r.due_date)})`}</div></div>
    ${r.done_on ? '' : `<button class="btn sm" data-done>Done</button><button class="btn ghost sm" data-later title="Move 2 days later">+2d</button>`}</div>`;
  view.innerHTML = head('#/academic/revision') + `<div class="grid g2">
    <div class="panel"><h2>Due &amp; overdue (${due.length})</h2>${due.length ? `<div class="list">${due.map(li).join('')}</div>` : '<div class="empty">Nothing due. </div>'}</div>
    <div class="panel"><h2>Incorrect questions to re-attempt (${misDue.length})</h2>${misDue.length ? `<div class="list">${misDue.map(m => `<div class="li" data-mid="${m.id}"><div class="t"><b>${esc(m.question_ref)}</b> ${badge(m.mistake_type)}<div class="meta"><a href="#/academic/chapter/${m.chapter_id}">${esc(chap[m.chapter_id])}</a>${m.correct_approach ? ' · ' + esc(m.correct_approach) : ''}</div></div><button class="btn sm" data-solved>Solved now</button><button class="btn ghost sm" data-again>Still wrong</button></div>`).join('')}</div>` : '<div class="empty">No incorrect questions due for re-attempt.</div>'}</div>
    <div class="panel"><h2>Next 14 days (${upcoming.length})</h2>${upcoming.length ? `<div class="list">${upcoming.map(li).join('')}</div>` : '<div class="empty">Nothing scheduled. Open a chapter and use <b>Schedule revisions</b>.</div>'}</div>
    <div class="panel"><h2>Recently revised</h2>${done.length ? `<div class="list">${done.map(li).join('')}</div>` : '<div class="empty">No revisions recorded yet.</div>'}</div></div>`;
  bindGlobal(view, rerender);
  on(view, '[data-done]', 'click', async (e, t) => {
    const r = await promptDialog('Revision done', [{ name: 'quality', label: 'How did it go?', type: 'select', options: ['Easy', 'OK', 'Hard'], value: 'OK' }], { okText: 'Mark done' });
    if (!r) return; await put(`/data/revisions/${t.closest('[data-id]').dataset.id}`, { done_on: todayISO(), quality: r.quality }); rerender();
  });
  on(view, '[data-later]', 'click', async (e, t) => { await put(`/data/revisions/${t.closest('[data-id]').dataset.id}`, { due_date: addDays(todayISO(), 2) }); rerender(); });
  on(view, '[data-solved]', 'click', async (e, t) => { await put(`/data/mistakes/${t.closest('[data-mid]').dataset.mid}`, { resolved: true }); rerender(); });
  on(view, '[data-again]', 'click', async (e, t) => { await put(`/data/mistakes/${t.closest('[data-mid]').dataset.mid}`, { revisit_on: addDays(todayISO(), 4) }); toast('Re-attempt scheduled in 4 days', 'ok'); rerender(); });
}

// ------------------------------------------------------------------ backlog
async function backlog(view) {
  const b = await get('/academic/backlog');
  const rerender = () => backlog(view);
  const allCh = await get('/data/chapters?in_backlog=0&status__ne=Completed');
  view.innerHTML = head('#/academic/backlog') + `
  <div class="grid g-main"><div class="stack">
    <div class="panel"><div class="panel-head"><h2>Backlogged chapters (${b.chapters.length})</h2>
      <div class="row"><select data-addbl><option value="">+ Add chapter to backlog…</option>${allCh.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></div></div>
      ${b.chapters.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Chapter</th><th>Priority</th><th class="right">Lectures left</th><th class="right">Practice left</th><th class="right">Est. hours</th><th></th></tr></thead><tbody>
      ${b.chapters.map(c => `<tr data-id="${c.id}"><td><a href="#/academic/chapter/${c.id}"><b>${esc(c.name)}</b></a> <span class="muted small">${esc(c.subject)}</span></td><td>${badge(c.backlog_priority)}</td>
        <td class="right">${c.stats.lectures_pending}</td><td class="right">${c.stats.practice_pending ?? '—'}</td>
        <td class="right">${c.estimated_hours ?? '<span class="muted">set</span>'}${c.estimate_is_auto && c.estimated_hours ? ' <span class="muted small" title="Auto: pending lectures × avg length + 3 min per pending question">auto</span>' : ''}</td>
        <td class="actions"><button class="btn ghost sm" data-bledit>Edit</button><button class="btn ghost sm" data-blrm title="Remove from backlog">✕</button></td></tr>`).join('')}</tbody></table></div>`
      : '<div class="empty">No chapters in backlog. If you fall behind, add chapters here and plan a realistic recovery.</div>'}</div>

    <div class="panel"><h2>Recovery planner</h2>
      <p class="muted small">Spreads backlog work over days with a <b>fixed daily cap</b> so current chapters keep their time. It only proposes; nothing is created until you apply it.</p>
      <div class="row"><label class="small">Start <input type="date" data-rs value="${todayISO()}"></label>
        <label class="small">Minutes / day <input type="number" data-rm value="${b.daily_minutes}" min="15" max="300" style="width:80px"></label>
        <label class="chk small"><input type="checkbox" data-rsun checked> Keep Sundays free</label>
        <button class="btn primary sm" data-plan>Generate plan</button></div>
      <div data-planout style="margin-top:12px"></div></div>
  </div><div class="stack">
    <div class="panel"><h2>Pending work</h2><div class="stats">
      <div class="stat"><div class="v">${b.pending_lectures.length}</div><div class="l">Lectures not done</div></div>
      <div class="stat"><div class="v">${b.pending_practice.reduce((a, p) => a + p.pending, 0)}</div><div class="l">Practice questions short of target</div></div>
      <div class="stat"><div class="v">${b.pending_assignments.length}</div><div class="l">Assignments open</div></div>
      <div class="stat"><div class="v">${b.pending_revisions.length}</div><div class="l">Overdue revisions</div></div>
      <div class="stat"><div class="v">${b.pending_tests.length}</div><div class="l">Tests not recorded</div></div></div></div>
    <div class="panel"><h2>Practice below target</h2>${b.pending_practice.length ? `<div class="list">${b.pending_practice.map(p => `<a class="li" href="#/academic/chapter/${p.id}"><span class="t">${esc(p.name)} <span class="muted small">${esc(p.subject)}</span></span><b>${p.pending}</b></a>`).join('')}</div>` : '<div class="empty">None (set a practice target per chapter to track this).</div>'}</div>
    <div class="panel"><div class="panel-head"><h2>Assignments</h2><button class="btn sm" data-asg>+ Assignment</button></div>${b.pending_assignments.length ? `<div class="list">${b.pending_assignments.map(t => `<div class="li"><span class="t">${esc(t.title)}<div class="meta">${t.deadline ? 'due ' + relDate(t.deadline) : 'no deadline'}</div></span>${badge(t.priority)}</div>`).join('')}</div>` : '<div class="empty">No open assignments.</div>'}</div>
    <div class="panel"><h2>Scheduled tests in the past</h2>${b.pending_tests.length ? `<div class="list">${b.pending_tests.map(t => `<div class="li"><span class="t">${esc(t.name)} <span class="muted small">${fmtDate(t.date)}</span></span><a class="btn sm" href="#/academic/tests">Record result</a></div>`).join('')}</div>` : '<div class="empty">None.</div>'}</div>
  </div></div>`;
  bindGlobal(view, rerender);
  const chOf = t => b.chapters.find(c => c.id === Number(t.closest('tr').dataset.id));
  on(view, '[data-addbl]', 'change', async (e, t) => { if (t.value) { await put(`/data/chapters/${t.value}`, { in_backlog: true }); rerender(); } });
  on(view, '[data-blrm]', 'click', async (e, t) => { await put(`/data/chapters/${chOf(t).id}`, { in_backlog: false }); rerender(); });
  on(view, '[data-bledit]', 'click', (e, t) => openForm('chapters', { row: chOf(t), only: ['in_backlog', 'backlog_priority', 'backlog_hours', 'lectures_planned', 'target_questions'], title: 'Backlog details', onSaved: rerender }));
  on(view, '[data-asg]', 'click', () => window.FORGE.quickTask({ category: 'Assignment', title: '' }));
  let plan = null;
  on(view, '[data-plan]', 'click', async () => {
    plan = await post('/academic/recovery-plan', { start: $('[data-rs]', view).value, daily_min: Number($('[data-rm]', view).value), days_off: $('[data-rsun]', view).checked ? [6] : [] });
    const out = $('[data-planout]', view);
    if (!plan.sessions.length) { out.innerHTML = `<div class="empty">${plan.unestimated.length ? `These chapters need an hour estimate first: ${esc(plan.unestimated.join(', '))}` : 'Nothing to plan.'}</div>`; return; }
    out.innerHTML = `<div class="callout ok" style="margin-bottom:8px">${fmtMin(plan.total_minutes)} of backlog at ${plan.daily_minutes} min/day → finishes around <b>${fmtDate(plan.finish_date, { year: true })}</b>.</div>
      ${plan.unestimated.length ? `<div class="callout warn" style="margin-bottom:8px">Not included (no estimate): ${esc(plan.unestimated.join(', '))}</div>` : ''}
      <div class="tbl-wrap" style="max-height:320px;overflow:auto"><table class="tbl"><thead><tr><th>Date</th><th>Chapter</th><th class="right">Minutes</th></tr></thead><tbody>${plan.sessions.map(s => `<tr><td>${fmtDate(s.date, { weekday: true })}</td><td>${esc(s.chapter)} <span class="muted small">${esc(s.subject)}</span></td><td class="right">${s.minutes}</td></tr>`).join('')}</tbody></table></div>
      <div class="row" style="margin-top:8px"><button class="btn primary" data-apply>Create ${plan.sessions.length} tasks</button><span class="muted small">${esc(plan.note)}</span></div>`;
  });
  on(view, '[data-apply]', 'click', async () => {
    if (!(await confirmDialog('Apply recovery plan', `Create <b>${plan.sessions.length}</b> study tasks in your planner?`, { okText: 'Create tasks' }))) return;
    const r = await post('/academic/recovery-apply', { sessions: plan.sessions });
    toast(`Created ${r.created} tasks`, 'ok'); rerender();
  });
}

// ------------------------------------------------------------------ tests
async function tests(view) {
  const rows = await get('/data/tests?status=Taken&order=date');
  const scored = rows.filter(t => t.marks !== null && t.max_marks);
  view.innerHTML = head('#/academic/tests') + `
    <div class="panel" style="margin-bottom:16px"><h2>Score trend</h2>${lineChart({ labels: scored.map(t => fmtDate(t.date)), series: [{ name: 'Score %', values: scored.map(t => Math.round(1000 * t.marks / t.max_marks) / 10) }], max: 100, yFmt: v => v + '%' })}
      <div class="muted small">Percentage of maximum marks for each scored test. Tests differ in difficulty, so compare similar tests.</div></div>
    <div class="panel" data-t></div>`;
  bindGlobal(view, () => tests(view));
  await crudTable($('[data-t]', view), 'tests', {
    defaults: { date: todayISO() }, order: 'date desc',
    columns: ['date', 'name', 'kind', 'status', 'subject_id', { key: 'score', label: 'Score', render: r => r.marks !== null && r.max_marks ? `<b>${r.marks}/${r.max_marks}</b> <span class="muted">(${Math.round(100 * r.marks / r.max_marks)}%)</span>` : '—' },
      { key: 'acc', label: 'Accuracy', render: r => r.attempted ? Math.round(100 * (r.correct || 0) / r.attempted) + '%' : '—' }, 'weak_areas'],
    rowActions: r => `<button class="btn ghost sm" data-act="mistake" title="Log a mistake from this test">+ Mistake</button>`,
    onAction: (a, r, reload) => { if (a === 'mistake') openForm('mistakes', { defaults: { test_id: r.id, chapter_id: r.chapter_id || undefined, date: r.date, revisit_on: addDays(todayISO(), 3) }, lockDefaults: false, onSaved: reload }); },
    onChange: () => tests(view),
  });
}

// ------------------------------------------------------------------ mistakes
async function mistakes(view) {
  const all = await get('/data/mistakes');
  const types = {}; all.forEach(m => types[m.mistake_type] = (types[m.mistake_type] || 0) + 1);
  const byChapter = {}; all.filter(m => !m.resolved).forEach(m => byChapter[m.chapter_id] = (byChapter[m.chapter_id] || 0) + 1);
  const chap = Object.fromEntries((await get('/data/chapters')).map(c => [c.id, c.name]));
  view.innerHTML = head('#/academic/mistakes') + `<div class="grid g2" style="margin-bottom:16px">
    <div class="panel"><h2>Mistake types (all time)</h2>${hBars(Object.entries(types).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: k, value: v })))}</div>
    <div class="panel"><h2>Open mistakes by chapter</h2>${hBars(Object.entries(byChapter).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => ({ label: chap[k] || '#' + k, value: v })))}</div></div>
    <div class="panel" data-t></div>`;
  bindGlobal(view, () => mistakes(view));
  await crudTable($('[data-t]', view), 'mistakes', {
    defaults: { date: todayISO(), revisit_on: addDays(todayISO(), 3) },
    columns: ['date', 'chapter_id', 'question_ref', 'mistake_type', 'description', 'revisit_on', 'resolved'],
    empty: 'No mistakes logged yet. Log wrong questions from practice and tests; repeated types reveal what to fix.',
    onChange: () => mistakes(view),
  });
}

// ------------------------------------------------------------------ analytics
async function analytics(view) {
  const weeks = Number(localStorage.getItem('planner.acWeeks') || 8);
  const end = todayISO(), start = addDays(end, -(weeks * 7 - 1));
  const a = await get(`/academic/analytics?start=${start}&end=${end}`);
  const wl = a.weekly.map(w => fmtDate(w.week));
  view.innerHTML = head('#/academic/analytics') + `
    <div class="row" style="margin-bottom:12px"><span class="muted small">Range: ${fmtDate(a.start, { year: true })} – ${fmtDate(a.end, { year: true })}</span>
      ${[4, 8, 12, 26].map(w => `<button class="btn sm ${w === weeks ? 'primary' : ''}" data-w="${w}">${w} weeks</button>`).join('')}</div>
    <div class="panel" style="margin-bottom:16px"><h2>Am I actually improving, or just spending time?</h2><ul>${a.verdict.map(v => `<li>${esc(v)}</li>`).join('')}</ul>
      <div class="muted small">Based only on recorded practice sessions, tests and focus sessions. Weeks with fewer than 10 questions are excluded from the accuracy comparison.</div></div>
    <div class="grid g2">
      <div class="panel"><h2>Weekly practice accuracy</h2>${lineChart({ labels: wl, series: [{ name: 'Accuracy %', values: a.weekly.map(w => w.accuracy) }], max: 100, yFmt: v => v + '%' })}</div>
      <div class="panel"><h2>Weekly questions &amp; study time</h2>${barChart({ labels: wl, series: [{ name: 'Questions attempted', values: a.weekly.map(w => w.attempted) }, { name: 'Study focus (hours)', values: a.weekly.map(w => Math.round(w.study_min / 6) / 10) }] })}</div>
      <div class="panel"><h2>Subject-wise effort &amp; accuracy</h2><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Subject</th><th class="right">Focus</th><th class="right">Lectures done</th><th class="right">Questions</th><th class="right">Accuracy</th></tr></thead><tbody>
        ${a.subjects.map(s => `<tr><td><span class="dot" style="background:${esc(s.color)}"></span>${esc(s.name)}</td><td class="right">${fmtMin(s.focus_min)}</td><td class="right">${s.lectures_done}</td><td class="right">${s.attempted}</td><td class="right">${fmtPct(s.accuracy)}</td></tr>`).join('')}</tbody></table></div></div>
      <div class="panel"><h2>Revision consistency</h2>${barChart({ labels: wl, series: [{ name: 'Due', values: a.weekly.map(w => w.revisions_due), color: '#9aa3b5' }, { name: 'Done', values: a.weekly.map(w => w.revisions_done), color: '#22a06b' }] })}</div>
      <div class="panel"><h2>Test scores</h2>${lineChart({ labels: a.tests.map(t => fmtDate(t.date)), series: [{ name: 'Score %', values: a.tests.map(t => t.pct) }], max: 100, yFmt: v => v + '%' })}</div>
      <div class="panel"><h2>Mistake types in range</h2>${hBars(a.mistake_types.map(m => ({ label: m.mistake_type, value: m.n })))}</div>
    </div>`;
  bindGlobal(view, () => analytics(view));
  on(view, '[data-w]', 'click', (e, t) => { localStorage.setItem('planner.acWeeks', t.dataset.w); analytics(view); });
}

// ------------------------------------------------------------------ subjects
async function subjects(view) {
  view.innerHTML = head('#/academic/subjects') + `<div class="panel" data-t></div>
    <p class="muted small" style="margin-top:8px">Archive a subject to hide it without losing its records. Deleting a subject deletes its chapters and their records.</p>`;
  bindGlobal(view, () => subjects(view));
  await crudTable($('[data-t]', view), 'subjects', { columns: ['name', { key: 'color', label: 'Colour', render: r => `<span class="dot" style="background:${esc(r.color)}"></span>${esc(r.color)}` }, 'sort_order', 'archived'], search: false });
}
