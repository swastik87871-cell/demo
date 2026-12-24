// Business HQ: idea database, validation evidence (facts vs assumptions), experiments, knowledge library.
import { get, esc, on, $, fmtDate, badge, todayISO, openForm, crudTable, tabs, money } from '../ui.js';

const TABS = [['#/business', 'Ideas'], ['#/business/experiments', 'Experiments'], ['#/business/library', 'Business library'], ['#/business/learn', 'Learning']];
const LIB_KINDS = ['Business insight', 'Company', 'Business model', 'Industry', 'Founder', 'Case study', 'Marketing strategy', 'Sales approach', 'Failure lesson'];
const head = a => `<div class="page-head"><div><h1>Business HQ</h1><div class="sub">Understand how businesses really work. Test ideas cheaply. Separate facts from assumptions.</div></div></div>${tabs(TABS, a)}`;

export async function render(view, parts) {
  const t = parts[0] || '';
  if (t === 'idea') return idea(view, parts[1]);
  if (t === 'experiments') {
    view.innerHTML = head('#/business/experiments') + `<div class="panel" data-t></div>`;
    return crudTable($('[data-t]', view), 'experiments', { defaults: { start_date: todayISO() }, columns: ['hypothesis', 'idea_id', 'status', 'start_date', { key: 'cost', label: 'Cost', render: r => r.cost !== null ? money(r.cost) : '—' }, 'actual', 'decision'],
      empty: 'No experiments yet. A good experiment is small, cheap, has a clear hypothesis and a result you could not have predicted for sure.' });
  }
  if (t === 'library') {
    view.innerHTML = head('#/business/library') + `<div class="panel" data-t></div>`;
    return crudTable($('[data-t]', view), 'notes', { filter: { kind__in: LIB_KINDS.join(',') }, defaults: { kind: 'Company' }, lockDefaults: false,
      columns: ['title', 'kind', 'tags', 'content', 'updated_at'].map(c => c === 'updated_at' ? { key: c, label: 'Updated', render: r => fmtDate(r.updated_at.slice(0, 10)) } : c),
      formOpts: { lockDefaults: false }, empty: 'Store notes on companies, business models, founders, case studies and lessons from failures.' });
  }
  if (t === 'learn') {
    const cat = (await get('/data/skill_categories')).find(c => c.name.startsWith('Business'));
    view.innerHTML = head('#/business/learn') + `<div class="callout" style="margin-bottom:12px">Business learning uses the Skill Academy: track skills like <i>Unit economics</i> or <i>Customer discovery</i>, build a path, and record evidence (an analysis, an experiment, a case study note).</div><div class="panel" data-t></div>`;
    return crudTable($('[data-t]', view), 'skills', { filter: cat ? { category_id: cat.id } : {}, defaults: cat ? { category_id: cat.id } : {}, noAdd: false,
      columns: [{ key: 'name', label: 'Skill', render: r => `<a href="#/skills/skill/${r.id}">${esc(r.name)}</a>` }, 'tracking', 'current_level', 'target_level', 'next_action'],
      formOpts: { only: ['category_id', 'name', 'tracking', 'target_level', 'next_action', 'notes'] } });
  }
  const ideas = await get('/data/business_ideas');
  view.innerHTML = head('#/business') + `<div class="toolbar"><div class="grow"></div><button class="btn primary sm" data-new>+ Idea</button></div>
    ${ideas.length ? `<div class="grid g3">${ideas.map(i => `<a class="panel" href="#/business/idea/${i.id}" style="color:inherit;text-decoration:none"><div class="panel-head"><h2>${esc(i.name)}</h2>${badge(i.status, i.status === 'Validated' ? 'ok' : i.status === 'Rejected' ? 'bad' : '')}</div>
      <p class="small">${esc((i.problem || i.description || '').slice(0, 160))}</p><div class="muted small">${i.next_experiment ? 'Next: ' + esc(i.next_experiment) : 'No next experiment set'}</div></a>`).join('')}</div>`
      : `<div class="panel"><div class="empty-big"><h3>No business ideas yet</h3><p>Write ideas down when you notice a real problem people have. Each idea gets a validation log where every entry is marked as a fact, an assumption or an opinion.</p><button class="btn primary" data-new>Add an idea</button></div></div>`}`;
  on(view, '[data-new]', 'click', () => openForm('business_ideas', { onSaved: r => r && (location.hash = '#/business/idea/' + r.id) }));
}

async function idea(view, id) {
  const [i, ev, ex, notes] = await Promise.all([get('/data/business_ideas/' + id), get(`/data/idea_evidence?idea_id=${id}`), get(`/data/experiments?idea_id=${id}`), get(`/data/notes?idea_id=${id}`)]);
  const rr = () => idea(view, id);
  const facts = ev.filter(e => e.certainty.startsWith('Fact')), assum = ev.filter(e => !e.certainty.startsWith('Fact'));
  const field = (l, v, warn) => `<div>${l}</div><div class="pre">${v ? esc(v) : '<span class="muted">—</span>'}${warn && v ? ' <span class="badge warn">assumption</span>' : ''}</div>`;
  const evLi = e => `<div class="li" data-id="${e.id}"><span class="t"><b>${esc(e.summary)}</b> ${badge(e.kind)}<div class="meta">${fmtDate(e.date)}${e.source ? ' · ' + esc(e.source) : ''}${e.details ? ' · ' + esc(e.details) : ''}</div></span><button class="btn ghost sm" data-evedit>Edit</button></div>`;
  view.innerHTML = `<div class="crumbs"><a href="#/business">Business HQ</a> › ${esc(i.name)}</div>
    <div class="page-head"><div><h1>${esc(i.name)}</h1><div class="sub">${badge(i.status)} ${esc(i.description || '')}</div></div><div class="row"><button class="btn" data-edit>Edit idea</button></div></div>
    <div class="grid g-main"><div class="stack">
      <div class="panel"><div class="panel-head"><h2>Validation log</h2><button class="btn sm primary" data-newev>+ Entry</button></div>
        <div class="grid g2"><div><h4 style="margin-bottom:6px">Facts (observed / sourced) · ${facts.length}</h4>${facts.length ? `<div class="list">${facts.map(evLi).join('')}</div>` : '<div class="empty">No verified facts yet.</div>'}</div>
        <div><h4 style="margin-bottom:6px">Assumptions &amp; opinions · ${assum.length}</h4>${assum.length ? `<div class="list">${assum.map(evLi).join('')}</div>` : '<div class="empty">None recorded.</div>'}</div></div></div>
      <div class="panel"><div class="panel-head"><h2>Experiments</h2><button class="btn sm" data-newex>+ Experiment</button></div>
        ${ex.length ? `<div class="list">${ex.map(x => `<div class="li" data-xid="${x.id}"><span class="t"><b>${esc(x.hypothesis)}</b> ${badge(x.status)} ${x.decision !== 'Undecided' ? badge(x.decision) : ''}<div class="meta">${x.method ? esc(x.method) + ' · ' : ''}expected: ${esc(x.expected || '—')} · actual: ${esc(x.actual || '—')}${x.cost !== null ? ' · ' + money(x.cost) : ''}</div></span><button class="btn ghost sm" data-exedit>Edit</button></div>`).join('')}</div>` : '<div class="empty">Design the smallest test that could prove the riskiest assumption wrong.</div>'}</div>
    </div><div class="stack">
      <div class="panel"><h2>Idea canvas</h2><div class="kv small">${field('Problem', i.problem)}${field('Target customer', i.target_customer)}${field('Solution', i.solution)}${field('Market assumptions', i.assumptions, true)}${field('Competitors', i.competitors)}${field('Revenue model', i.revenue_model)}${field('Estimated costs', i.estimated_costs)}${field('Resources needed', i.resources_needed)}${field('Main risks', i.risks)}${field('Next experiment', i.next_experiment)}</div></div>
      <div class="panel"><div class="panel-head"><h2>Notes</h2><button class="btn sm" data-newnote>+ Note</button></div>${notes.length ? `<div class="list">${notes.map(n => `<a class="li" href="#/knowledge/${n.id}">${esc(n.title)}</a>`).join('')}</div>` : '<div class="empty">None.</div>'}</div>
    </div></div>`;
  on(view, '[data-edit]', 'click', () => openForm('business_ideas', { row: i, onSaved: r => r ? rr() : (location.hash = '#/business') }));
  on(view, '[data-newev]', 'click', () => openForm('idea_evidence', { defaults: { idea_id: i.id, date: todayISO() }, onSaved: rr }));
  on(view, '[data-evedit]', 'click', (e, t) => openForm('idea_evidence', { row: ev.find(x => x.id === Number(t.closest('[data-id]').dataset.id)), onSaved: rr }));
  on(view, '[data-newex]', 'click', () => openForm('experiments', { defaults: { idea_id: i.id, start_date: todayISO() }, onSaved: rr }));
  on(view, '[data-exedit]', 'click', (e, t) => openForm('experiments', { row: ex.find(x => x.id === Number(t.closest('[data-xid]').dataset.xid)), onSaved: rr }));
  on(view, '[data-newnote]', 'click', () => openForm('notes', { defaults: { idea_id: i.id, kind: 'Business insight' }, onSaved: rr }));
}
