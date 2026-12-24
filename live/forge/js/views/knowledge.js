// Knowledge Centre: searchable notes with tags and links to subjects, chapters, skills, projects and ideas.
import { S, get, put, post, esc, on, $, linkOrText, fmtDate, badge, openForm, confirmDelete, refMap, toast } from '../ui.js';

export async function render(view, parts, params) {
  const notes = await get('/data/notes?limit=5000');
  const kinds = S.schema.entities.notes.fields.find(f => f.name === 'kind').options;
  const tags = [...new Set(notes.flatMap(n => (n.tags || '').split(',').map(t => t.trim().toLowerCase()).filter(Boolean)))].sort();
  const state = { q: params.q || '', tag: params.tag || '', kind: params.kind || '' };
  const sel = parts[0] ? notes.find(n => n.id === Number(parts[0])) : null;
  const maps = { subjects: await refMap('subjects'), chapters: await refMap('chapters'), skills: await refMap('skills'), projects: await refMap('projects'), business_ideas: await refMap('business_ideas') };
  view.innerHTML = `<div class="page-head"><div><h1>Knowledge Centre</h1><div class="sub">${notes.length} notes · your searchable second brain</div></div><button class="btn primary" data-new>+ Note</button></div>
  <div class="grid g-side">
    <div class="panel"><input type="search" placeholder="Search notes…" data-q value="${esc(state.q)}" style="width:100%;margin-bottom:8px">
      <div class="row" style="margin-bottom:8px"><select data-kind style="flex:1"><option value="">All types</option>${kinds.map(k => `<option ${k === state.kind ? 'selected' : ''}>${k}</option>`).join('')}</select></div>
      ${tags.length ? `<div style="margin-bottom:8px">${tags.map(t => `<a href="#" class="tag" data-tag="${esc(t)}" style="${t === state.tag ? 'background:var(--accent);color:#fff' : ''}">#${esc(t)}</a>`).join(' ')}</div>` : ''}
      <div class="list" data-list></div></div>
    <div class="panel" data-detail>${sel ? '' : `<div class="empty-big"><h3>${notes.length ? 'Select a note' : 'No notes yet'}</h3><p>Store concepts, formula sheets, book notes, technical explanations, business insights and personal lessons. Link notes to chapters, skills or projects so they appear there too.</p></div>`}</div></div>`;
  const list = () => {
    const q = state.q.toLowerCase();
    const rows = notes.filter(n => (!state.kind || n.kind === state.kind) && (!state.tag || (n.tags || '').toLowerCase().split(',').map(t => t.trim()).includes(state.tag))
      && (!q || [n.title, n.content, n.tags].some(x => (x || '').toLowerCase().includes(q))));
    $('[data-list]', view).innerHTML = rows.map(n => `<a class="li" href="#/knowledge/${n.id}" style="${sel && sel.id === n.id ? 'background:var(--accent-soft)' : ''}"><span class="t"><b class="ellipsis">${esc(n.title)}</b><div class="meta">${esc(n.kind)} · ${fmtDate(n.updated_at.slice(0, 10))}</div></span></a>`).join('') || '<div class="empty">No matching notes.</div>';
  };
  list();
  if (sel) {
    const links = [['subject_id', 'subjects', '#/academic'], ['chapter_id', 'chapters', '#/academic/chapter/'], ['skill_id', 'skills', '#/skills/skill/'], ['project_id', 'projects', '#/projects/'], ['idea_id', 'business_ideas', '#/business/idea/']]
      .filter(([k]) => sel[k]).map(([k, m, r]) => `<a class="tag" href="${r}${r.endsWith('/') ? sel[k] : ''}">${esc(maps[m][sel[k]] || '')}</a>`).join('');
    $('[data-detail]', view).innerHTML = `<div class="panel-head"><div><h2>${esc(sel.title)}</h2><div class="muted small">${badge(sel.kind)} ${(sel.tags || '').split(',').filter(t => t.trim()).map(t => `<span class="tag">#${esc(t.trim())}</span>`).join('')} · updated ${esc(sel.updated_at.replace('T', ' ').slice(0, 16))}</div></div>
      <div class="row"><button class="btn sm" data-edit>Edit</button><button class="btn sm danger" data-del>Delete</button></div></div>
      ${links ? `<div class="small" style="margin-bottom:10px">Linked: ${links}</div>` : ''}${sel.url ? `<p>${linkOrText(sel.url)}</p>` : ''}
      <div class="pre" style="line-height:1.65">${esc(sel.content || '') || '<span class="muted">Empty note.</span>'}</div>`;
  }
  let t;
  on(view, '[data-q]', 'input', (e, el) => { clearTimeout(t); t = setTimeout(() => { state.q = el.value; list(); }, 150); });
  on(view, '[data-kind]', 'change', (e, el) => { state.kind = el.value; list(); });
  on(view, '[data-tag]', 'click', (e, el) => { e.preventDefault(); state.tag = state.tag === el.dataset.tag ? '' : el.dataset.tag; render(view, parts, { ...state }); });
  on(view, '[data-new]', 'click', () => openForm('notes', { wide: true, onSaved: r => r && (location.hash = '#/knowledge/' + r.id) }));
  on(view, '[data-edit]', 'click', () => openForm('notes', { row: sel, wide: true, onSaved: r => r ? render(view, parts, state) : (location.hash = '#/knowledge') }));
  on(view, '[data-del]', 'click', async () => { if (await confirmDelete('notes', sel)) location.hash = '#/knowledge'; });
}
