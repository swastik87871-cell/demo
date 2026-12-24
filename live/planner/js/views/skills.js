// Skill Academy: catalogue, structured learning paths with checkpoints, sessions, evidence-gated levels.
import { S, get, put, post, esc, on, $, $$, linkOrText, safeUrl, fmtMin, fmtPct, fmtDate, badge, bar, todayISO, openForm, confirmDelete,
  crudTable, tabs, toast, modal, confirmDialog, promptDialog, examName } from '../ui.js';

const TABS = [['#/skills', 'Overview'], ['#/skills/catalogue', 'Skill catalogue'], ['#/skills/paths', 'Learning paths'],
  ['#/skills/sessions', 'Learning sessions'], ['#/skills/evidence', 'Evidence'], ['#/skills/resources', 'Resources']];
const LEVELS = ['Unfamiliar', 'Beginner', 'Developing', 'Intermediate', 'Advanced', 'Applied in Practice'];
const head = (active, sub = 'Learn → practise → build → prove') => `<div class="page-head"><div><h1>Skill Academy</h1><div class="sub">${sub}</div></div>
  <div class="row"><button class="btn" data-g="session">+ Learning session</button><button class="btn" data-g="evidence">+ Evidence</button></div></div>${tabs(TABS, active)}`;
function bindGlobal(view, rerender, defaults = {}) {
  on(view, '[data-g]', 'click', (e, t) => {
    if (t.dataset.g === 'session') openForm('learning_sessions', { defaults: { date: todayISO(), ...defaults }, lockDefaults: false, onSaved: rerender });
    else openForm('evidence', { defaults: { date: todayISO(), ...defaults }, lockDefaults: false, onSaved: rerender });
  });
}
const levelBar = (cur, target) => {
  const i = LEVELS.indexOf(cur), j = LEVELS.indexOf(target);
  return `<div class="row" style="gap:3px" title="${esc(cur)} → target ${esc(target)}">${LEVELS.map((l, k) => `<span style="flex:1;height:6px;border-radius:3px;background:${k <= i ? 'var(--accent)' : k <= j ? 'var(--accent-soft)' : 'var(--panel-2)'};border:1px solid var(--line)"></span>`).join('')}</div>`;
};

export async function render(view, parts) {
  const tab = parts[0] || '';
  if (tab === 'skill') return skillDetail(view, parts[1]);
  if (tab === 'path') return pathDetail(view, parts[1]);
  const fn = { '': overview, catalogue, paths, sessions, evidence, resources }[tab];
  if (!fn) { view.innerHTML = '<div class="empty">Unknown page</div>'; return; }
  await fn(view);
}

async function overview(view) {
  const o = await get('/skills/overview');
  const rerender = () => overview(view);
  view.innerHTML = head('#/skills') + (o.tracked.length ? `
    <div class="callout" style="margin-bottom:16px">${esc(examName())} comes first. Keep 1–3 skills active at a time and make steady progress rather than starting many.</div>
    <div class="grid g3">${o.tracked.map(s => `<div class="panel"><div class="panel-head"><a href="#/skills/skill/${s.id}"><h2>${esc(s.name)}</h2></a><span class="muted small">${esc(s.category)}</span></div>
      ${levelBar(s.current_level, s.target_level)}<div class="row between small" style="margin:6px 0 10px"><span><b>${esc(s.current_level)}</b></span><span class="muted">target: ${esc(s.target_level)}</span></div>
      <div class="kv small"><div>Time invested</div><div>${fmtMin(s.stats.time_invested_min)}</div><div>Lessons</div><div>${s.stats.lessons_done}/${s.stats.lessons_total}</div>
      <div>Exercises</div><div>${s.stats.exercises_done}/${s.stats.exercises_total}</div><div>Evidence</div><div>${s.stats.evidence_count + s.stats.checkpoints_passed} items · ${s.stats.projects_completed} project(s) done</div>
      <div>Last practice</div><div>${s.stats.last_practice ? fmtDate(s.stats.last_practice) : '<span class="muted">never</span>'}</div>
      <div>Next</div><div>${s.next_lesson ? esc(s.next_lesson.title) : esc(s.next_action || '') || '<span class="muted">—</span>'}</div></div></div>`).join('')}</div>
    <div class="grid g2" style="margin-top:16px">
      <div class="panel"><h2>Active learning paths</h2>${o.active_paths.length ? `<div class="list">${o.active_paths.map(p => `<a class="li" href="#/skills/path/${p.id}"><span class="t"><b>${esc(p.name)}</b><div class="meta">${esc(p.skill || '')} · ${p.lessons_done}/${p.lessons} lessons · ${p.checkpoints_passed}/${p.checkpoints} checkpoints</div></span><span style="width:100px">${bar(p.progress_pct)}</span></a>`).join('')}</div>` : '<div class="empty">No active paths. <a href="#/skills/paths">Create or start one.</a></div>'}
        <div class="muted small" style="margin-top:6px">${o.exercises_pending} practical exercise(s) pending.</div></div>
      <div class="panel"><h2>Recent learning</h2>${o.recent.length ? `<div class="list">${o.recent.map(r => `<div class="li"><span class="t">${esc(r.topic)}<div class="meta">${esc(r.skill)} · ${fmtDate(r.date)}</div></span><b>${fmtMin(r.duration_min)}</b></div>`).join('')}</div>` : '<div class="empty">No learning sessions recorded.</div>'}</div></div>`
    : `<div class="panel">${`<div class="empty-big"><h3>No skills selected yet</h3><p>Pick one or two skills from the catalogue to develop alongside your studies. A good first choice given your interests: <b>Python</b>, with the ready-made Python Development Path (11 modules with practical checkpoints).</p>
      <div class="row" style="justify-content:center"><button class="btn primary" data-py>Start the Python path</button><a class="btn" href="#/skills/catalogue">Browse the catalogue</a></div></div>`}</div>`);
  bindGlobal(view, rerender);
  on(view, '[data-py]', 'click', async () => { const p = await post('/templates/python-path', {}); location.hash = '#/skills/path/' + p.id; });
}

async function catalogue(view) {
  const [cats, skills] = await Promise.all([get('/data/skill_categories'), get('/data/skills')]);
  const rerender = () => catalogue(view);
  view.innerHTML = head('#/skills/catalogue', 'Categories are a menu, not a to-do list') + `
    <div class="toolbar"><input type="search" placeholder="Filter skills…" data-q style="width:220px"><div class="grow"></div><button class="btn sm" data-addcat>+ Category</button><button class="btn sm primary" data-addskill>+ Skill</button></div>
    <div class="grid g2">${cats.map(c => { const list = skills.filter(s => s.category_id === c.id); return `<div class="panel" data-cat>
      <div class="panel-head"><h2>${esc(c.name)}</h2><div class="row"><span class="muted small">${list.filter(s => s.tracking).length} active / ${list.length}</span><button class="btn ghost sm" data-editcat="${c.id}">Edit</button></div></div>
      <div class="list">${list.map(s => `<div class="li" data-id="${s.id}" data-name="${esc(s.name.toLowerCase())}"><label class="chk" title="Actively developing"><input type="checkbox" data-track aria-label="Track ${esc(s.name)}" ${s.tracking ? 'checked' : ''}></label>
        <a class="t" href="#/skills/skill/${s.id}">${esc(s.name)}</a>${s.current_level !== 'Unfamiliar' ? badge(s.current_level, 'accent') : ''}</div>`).join('') || '<div class="empty">No skills.</div>'}</div></div>`; }).join('')}</div>`;
  bindGlobal(view, rerender);
  on(view, '[data-track]', 'change', async (e, t) => {
    const n = skills.filter(s => s.tracking).length;
    if (t.checked && n >= 5 && !(await confirmDialog('Many active skills', `You already have ${n} active skills. With ${examName()} as the priority, adding more usually spreads time too thin. Add anyway?`, { okText: 'Add' }))) { t.checked = false; return; }
    await put(`/data/skills/${t.closest('[data-id]').dataset.id}`, { tracking: t.checked });
  });
  on(view, '[data-q]', 'input', (e, t) => $$('[data-name]', view).forEach(li => li.classList.toggle('hidden', !li.dataset.name.includes(t.value.toLowerCase()))));
  on(view, '[data-addcat]', 'click', () => openForm('skill_categories', { defaults: { sort_order: cats.length }, onSaved: rerender }));
  on(view, '[data-editcat]', 'click', (e, t) => openForm('skill_categories', { row: cats.find(c => c.id === Number(t.dataset.editcat)), onSaved: rerender }));
  on(view, '[data-addskill]', 'click', () => openForm('skills', { only: ['category_id', 'name', 'tracking', 'target_level', 'next_action', 'notes'], defaults: { tracking: 1 }, lockDefaults: false, onSaved: rerender }));
}

async function skillDetail(view, id) {
  const s = await get(`/skills/${id}/detail`);
  const st = s.stats;
  const rerender = () => skillDetail(view, id);
  view.innerHTML = head('#/skills', `<a href="#/skills/catalogue">${esc(s.category.name)}</a> › ${esc(s.name)}`) + `
  <div class="page-head" style="margin-top:-4px"><div><h1>${esc(s.name)}</h1><div class="sub">${s.tracking ? 'Actively developing' : 'Not active'} · target ${esc(s.target_level)}</div></div>
    <div class="row"><select data-level aria-label="Current level">${LEVELS.map(l => `<option ${l === s.current_level ? 'selected' : ''} ${LEVELS.indexOf(l) > LEVELS.indexOf(st.max_level) ? 'disabled' : ''}>${l}</option>`).join('')}</select>
      <button class="btn" data-edit>Edit</button><button class="btn" data-focus>▶ Practise</button></div></div>
  <div class="grid g-main"><div class="stack">
    <div class="stats"><div class="stat"><div class="v">${fmtMin(st.time_invested_min)}</div><div class="l">Time invested</div></div>
      <div class="stat"><div class="v">${st.lessons_done}<span class="of">/${st.lessons_total}</span></div><div class="l">Lessons</div></div>
      <div class="stat"><div class="v">${st.exercises_done}<span class="of">/${st.exercises_total}</span></div><div class="l">Exercises</div></div>
      <div class="stat"><div class="v">${st.evidence_count + st.checkpoints_passed}</div><div class="l">Evidence items</div></div>
      <div class="stat"><div class="v">${st.projects_completed}<span class="of">/${st.projects_linked}</span></div><div class="l">Projects completed</div></div>
      <div class="stat"><div class="v">${st.last_practice ? fmtDate(st.last_practice) : '—'}</div><div class="l">Last practice</div></div></div>
    <div class="panel"><div class="panel-head"><h2>Evidence of ability</h2><button class="btn sm primary" data-new="evidence">+ Evidence</button></div>
      ${s.evidence.length ? `<div class="list">${s.evidence.map(e => `<div class="li" data-id="${e.id}"><span class="t"><b>${esc(e.title)}</b> ${badge(e.kind)}<div class="meta">${fmtDate(e.date)}${e.project ? ' · project: ' + esc(e.project) : ''}${e.description ? ' · ' + esc(e.description) : ''}</div></span>${safeUrl(e.url) ? `<a class="btn ghost sm" href="${esc(e.url)}" target="_blank" rel="noopener noreferrer">Link</a>` : e.url ? `<span class="badge" title="${esc(e.url)}">File</span>` : ''}<button class="btn ghost sm" data-row="evidence">Edit</button></div>`).join('')}</div>`
        : '<div class="empty">No evidence yet. Evidence = something that works: a solved exercise, a working program, a passed checkpoint, a project.</div>'}</div>
    <div class="panel"><div class="panel-head"><h2>Learning paths</h2><button class="btn sm" data-newpath>+ Path</button></div>
      ${s.paths.length ? `<div class="list">${s.paths.map(p => `<a class="li" href="#/skills/path/${p.id}"><span class="t"><b>${esc(p.name)}</b> ${badge(p.status)}<div class="meta">${p.lessons_done}/${p.lessons} lessons · ${p.checkpoints_passed}/${p.checkpoints} checkpoints</div></span><span style="width:100px">${bar(p.progress_pct)}</span></a>`).join('')}</div>` : '<div class="empty">No path for this skill.</div>'}</div>
    <div class="panel"><div class="panel-head"><h2>Learning sessions</h2><button class="btn sm primary" data-new="learning_sessions">+ Session</button></div>
      ${s.sessions.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Date</th><th>Topic</th><th>Activity</th><th class="right">Time</th><th>Learned / struggled</th><th></th></tr></thead><tbody>${s.sessions.map(x => `<tr data-id="${x.id}"><td class="nowrap">${fmtDate(x.date)}</td><td>${esc(x.topic)}</td><td class="small">${esc(x.activity)}</td><td class="right">${fmtMin(x.duration_min)}</td><td class="small">${esc(x.learned || '')}${x.struggled ? `<div class="muted">Struggled: ${esc(x.struggled)}</div>` : ''}</td><td class="actions"><button class="btn ghost sm" data-row="learning_sessions">Edit</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">No sessions recorded.</div>'}</div>
  </div><div class="stack">
    <div class="panel"><h2>Level requirements</h2><p class="small muted">Levels are earned with recorded evidence, not by ticking lessons. Your records support up to <b>${esc(st.max_level)}</b>.</p>
      <ul class="check-list">${st.criteria.map(c => `<li class="${c.met ? 'met' : 'unmet'}"><span class="ic">${c.met ? '✓' : '○'}</span><span><b>${esc(c.level)}</b> <span class="muted small">${esc(c.rule)}</span></span></li>`).join('')}</ul></div>
    <div class="panel"><div class="panel-head"><h2>Projects using this skill</h2><button class="btn sm" data-linkproj>Link project</button></div>
      ${s.projects.length ? `<div class="list">${s.projects.map(p => `<a class="li" href="#/projects/${p.id}"><span class="t">${esc(p.name)}</span>${badge(p.stage)}</a>`).join('')}</div>` : '<div class="empty">Link a project to practise this skill for real.</div>'}</div>
    <div class="panel"><h2>Next action</h2><p>${esc(s.next_action || '') || '<span class="muted">Not set.</span>'}</p>${s.notes ? `<p class="pre small muted">${esc(s.notes)}</p>` : ''}</div>
    <div class="panel"><div class="panel-head"><h2>Resources</h2><button class="btn sm" data-new="resources">+ Resource</button></div>
      ${s.resources.length ? `<div class="list">${s.resources.map(r => `<div class="li" data-id="${r.id}"><span class="t">${r.url ? linkOrText(r.url, r.title) : esc(r.title)}<div class="meta">${esc(r.kind)} · ${esc(r.status)}${r.checked_on ? ' · checked ' + fmtDate(r.checked_on) : ''}</div></span><button class="btn ghost sm" data-row="resources">Edit</button></div>`).join('')}</div>` : '<div class="empty">No resources saved.</div>'}</div>
    <div class="panel"><div class="panel-head"><h2>Notes</h2><button class="btn sm" data-new="notes">+ Note</button></div>${s.notes.length ? `<div class="list">${s.notes.map(n => `<a class="li" href="#/knowledge/${n.id}">${esc(n.title)}</a>`).join('')}</div>` : '<div class="empty">No notes.</div>'}</div>
  </div></div>`;
  bindGlobal(view, rerender, { skill_id: s.id });
  const pools = { evidence: s.evidence, learning_sessions: s.sessions, resources: s.resources };
  on(view, '[data-new]', 'click', (e, t) => openForm(t.dataset.new, { defaults: { skill_id: s.id, ...(t.dataset.new !== 'resources' && t.dataset.new !== 'notes' ? { date: todayISO() } : {}) }, onSaved: rerender }));
  on(view, '[data-row]', 'click', (e, t) => openForm(t.dataset.row, { row: pools[t.dataset.row].find(r => r.id === Number(t.closest('[data-id]').dataset.id)), onSaved: rerender }));
  on(view, '[data-level]', 'change', async (e, t) => { try { await put(`/data/skills/${s.id}`, { current_level: t.value }); rerender(); } catch { t.value = s.current_level; } });
  on(view, '[data-edit]', 'click', () => openForm('skills', { row: s, hide: ['current_level'], onSaved: r => r ? rerender() : (location.hash = '#/skills/catalogue') }));
  on(view, '[data-focus]', 'click', () => window.FORGE.startFocus({ category: 'Skill', skill_id: s.id, label: s.name }));
  on(view, '[data-newpath]', 'click', () => openForm('learning_paths', { defaults: { skill_id: s.id }, onSaved: r => r && (location.hash = '#/skills/path/' + r.id) }));
  on(view, '[data-linkproj]', 'click', async () => {
    const projects = await get('/data/projects');
    if (!projects.length) return toast('Create a project in Project Lab first.', 'warn');
    const r = await promptDialog('Link project', [{ name: 'p', label: 'Project', type: 'select', options: projects.map(p => ({ value: p.id, label: p.name })) }], { okText: 'Link' });
    if (r) { await post('/data/project_skills', { project_id: r.p, skill_id: s.id }); rerender(); }
  });
}

async function paths(view) {
  const rows = await get('/data/learning_paths');
  const prog = await Promise.all(rows.map(p => get(`/paths/${p.id}/detail`)));
  view.innerHTML = head('#/skills/paths') + `<div class="toolbar"><div class="grow"></div><button class="btn sm" data-py>Add Python Development Path</button><button class="btn sm primary" data-new>+ Learning path</button></div>
    ${rows.length ? `<div class="grid g3">${prog.map(p => `<a class="panel" href="#/skills/path/${p.id}" style="color:inherit;text-decoration:none"><div class="panel-head"><h2>${esc(p.name)}</h2>${badge(p.status)}</div>
      <div class="muted small">${esc(p.skill?.name || 'No skill linked')} · ${esc(p.difficulty)}${p.est_hours ? ' · ~' + p.est_hours + ' h' : ''}</div>
      <p class="small" style="margin:8px 0">${esc(p.objective || '')}</p>${bar(p.progress_pct)}<div class="muted small">${p.lessons_done}/${p.lessons} lessons · ${p.checkpoints_passed}/${p.checkpoints} checkpoints · ${fmtPct(p.progress_pct)}</div></a>`).join('')}</div>`
      : `<div class="panel"><div class="empty-big"><h3>No learning paths</h3><p>A path is a sequence of modules and lessons, with practical checkpoints you must pass before moving on.</p></div></div>`}`;
  bindGlobal(view, () => paths(view));
  on(view, '[data-new]', 'click', () => openForm('learning_paths', { onSaved: r => r && (location.hash = '#/skills/path/' + r.id) }));
  on(view, '[data-py]', 'click', async () => { const p = await post('/templates/python-path', {}); location.hash = '#/skills/path/' + p.id; });
}

async function pathDetail(view, id) {
  const p = await get(`/paths/${id}/detail`);
  const rerender = () => pathDetail(view, id);
  view.innerHTML = head('#/skills/paths', `<a href="#/skills/paths">Learning paths</a> › ${esc(p.name)}`) + `
  <div class="page-head" style="margin-top:-4px"><div><h1>${esc(p.name)}</h1><div class="sub">${p.skill ? `<a href="#/skills/skill/${p.skill.id}">${esc(p.skill.name)}</a> · ` : ''}${esc(p.difficulty)}${p.est_hours ? ' · ~' + p.est_hours + ' hours' : ''} · ${badge(p.status)}</div></div>
    <div class="row"><button class="btn" data-editpath>Edit path</button><button class="btn primary" data-addmod>+ Module</button></div></div>
  <div class="grid g-main"><div class="stack">
    ${p.modules.map((m, i) => `<div class="panel ${m.locked ? 'locked' : ''}" data-mod="${m.id}"><div class="panel-head"><h2>${i + 1}. ${esc(m.title)} ${m.locked ? '<span class="badge">🔒 locked</span>' : ''}</h2>
      <div class="row"><button class="btn ghost sm" data-addles>+ Lesson</button><button class="btn ghost sm" data-editmod>Edit</button></div></div>
      ${m.lessons.length ? `<div class="list">${m.lessons.map(l => `<div class="li ${l.done ? 'done' : ''}" data-les="${l.id}"><input type="checkbox" data-lesdone aria-label="Done: ${esc(l.title)}" ${l.done ? 'checked' : ''} ${m.locked && !l.done ? 'disabled title="Pass the previous checkpoint first"' : ''}>
        <span class="t"><span class="title">${esc(l.title)}</span> ${l.kind !== 'Lesson' ? badge(l.kind, 'accent') : ''}<div class="meta">${l.est_min ? fmtMin(l.est_min) : ''}${l.completed_on ? ' · done ' + fmtDate(l.completed_on) : ''}${l.resource_url ? ' · ' + linkOrText(l.resource_url, 'resource') : ''}</div></span>
        <button class="btn ghost sm" data-lesfocus title="Study this lesson">▶</button><button class="btn ghost sm" data-editles>Edit</button></div>`).join('')}</div>` : '<div class="empty">No lessons in this module.</div>'}
      ${m.checkpoint ? `<div class="callout ${m.checkpoint_passed ? 'ok' : 'warn'}" style="margin-top:10px"><b>Practical checkpoint:</b> ${esc(m.checkpoint)}
        ${m.checkpoint_passed ? `<div class="small">Passed. Evidence: ${esc(m.checkpoint_evidence)}</div>` : `<div class="row" style="margin-top:6px"><button class="btn sm primary" data-pass>Record working result</button><span class="muted small">Later modules stay locked until this is passed.</span></div>`}</div>` : ''}
    </div>`).join('') || '<div class="panel"><div class="empty">No modules yet. Add modules in order; give important ones a practical checkpoint.</div></div>'}
  </div><div class="stack">
    <div class="panel"><h2>Progress</h2>${bar(p.progress_pct)}<div class="small" style="margin-top:6px">${p.lessons_done}/${p.lessons} lessons · ${p.checkpoints_passed}/${p.checkpoints} checkpoints · <b>${fmtPct(p.progress_pct)}</b></div><div class="muted small">${esc(p.progress_method)}</div></div>
    <div class="panel"><h2>About</h2><div class="kv small"><div>Objective</div><div class="pre">${esc(p.objective || '—')}</div><div>Prerequisites</div><div class="pre">${esc(p.prerequisites || '—')}</div><div>Completion criteria</div><div class="pre">${esc(p.completion_criteria || '—')}</div></div></div>
    <div class="panel"><div class="panel-head"><h2>Sessions on this path</h2><button class="btn sm" data-sess>+ Session</button></div>${p.sessions.length ? `<div class="list">${p.sessions.map(x => `<div class="li"><span class="t">${esc(x.topic)}<div class="meta">${fmtDate(x.date)}</div></span>${fmtMin(x.duration_min)}</div>`).join('')}</div>` : '<div class="empty">None yet.</div>'}</div>
  </div></div>`;
  bindGlobal(view, rerender, { skill_id: p.skill_id, path_id: p.id });
  const modOf = t => p.modules.find(m => m.id === Number(t.closest('[data-mod]').dataset.mod));
  const lesOf = t => modOf(t).lessons.find(l => l.id === Number(t.closest('[data-les]').dataset.les));
  on(view, '[data-editpath]', 'click', () => openForm('learning_paths', { row: p, onSaved: r => r ? rerender() : (location.hash = '#/skills/paths') }));
  on(view, '[data-addmod]', 'click', () => openForm('path_modules', { defaults: { path_id: p.id, sort_order: p.modules.length + 1 }, hide: ['checkpoint_passed', 'checkpoint_evidence'], onSaved: rerender }));
  on(view, '[data-editmod]', 'click', (e, t) => openForm('path_modules', { row: modOf(t), onSaved: rerender }));
  on(view, '[data-addles]', 'click', (e, t) => { const m = modOf(t); openForm('lessons', { defaults: { module_id: m.id, sort_order: m.lessons.length + 1 }, hide: ['done', 'completed_on'], onSaved: rerender }); });
  on(view, '[data-editles]', 'click', (e, t) => openForm('lessons', { row: lesOf(t), onSaved: rerender }));
  on(view, '[data-lesdone]', 'change', async (e, t) => { try { await put(`/data/lessons/${lesOf(t).id}`, { done: t.checked }); rerender(); } catch { t.checked = !t.checked; } });
  on(view, '[data-lesfocus]', 'click', (e, t) => window.FORGE.startFocus({ category: 'Skill', skill_id: p.skill_id, label: lesOf(t).title }));
  on(view, '[data-sess]', 'click', () => openForm('learning_sessions', { defaults: { date: todayISO(), skill_id: p.skill_id, path_id: p.id }, lockDefaults: false, onSaved: rerender }));
  on(view, '[data-pass]', 'click', async (e, t) => {
    const m = modOf(t);
    const r = await promptDialog('Record checkpoint result', [{ name: 'ev', label: 'What did you build, and where is it? (link, file path or description)', type: 'textarea', value: '', full: true }], { okText: 'Mark passed' });
    if (!r || !r.ev.trim()) return r && toast('Describe the working result to pass the checkpoint.', 'warn');
    await put(`/data/path_modules/${m.id}`, { checkpoint_passed: true, checkpoint_evidence: r.ev });
    if (p.skill_id && await confirmDialog('Add as skill evidence?', `Also record this as evidence for <b>${esc(p.skill?.name || 'the skill')}</b>? (Passed checkpoints already count toward levels; this adds a visible record.)`, { okText: 'Add evidence' }))
      await post('/data/evidence', { skill_id: p.skill_id, kind: 'Working program', title: `Checkpoint: ${m.title}`, date: todayISO(), description: r.ev });
    rerender();
  });
}

async function sessions(view) {
  view.innerHTML = head('#/skills/sessions') + '<div class="panel" data-t></div>';
  bindGlobal(view, () => sessions(view));
  await crudTable($('[data-t]', view), 'learning_sessions', { defaults: { date: todayISO() }, columns: ['date', 'skill_id', 'topic', 'activity', 'duration_min', 'learned', 'struggled', 'next_step'] });
}
async function evidence(view) {
  view.innerHTML = head('#/skills/evidence') + '<div class="panel" data-t></div>';
  bindGlobal(view, () => evidence(view));
  await crudTable($('[data-t]', view), 'evidence', { defaults: { date: todayISO() }, columns: ['date', 'skill_id', 'kind', 'title', 'project_id', 'url'], empty: 'No evidence recorded. Evidence is what lets a skill level rise.' });
}
async function resources(view) {
  view.innerHTML = head('#/skills/resources') + `<div class="callout" style="margin-bottom:12px">PLANNER OS stores links you add; it does not check whether a resource is free, current or reliable. Record what you verified in “Cost / access” and “Last checked on”.</div><div class="panel" data-t></div>`;
  bindGlobal(view, () => resources(view));
  await crudTable($('[data-t]', view), 'resources', { columns: ['title', 'kind', 'url', 'skill_id', 'subject_id', 'status', 'cost_note', 'checked_on'] });
}
