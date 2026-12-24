// Career HQ: directions, readiness, verified resume bank + draft, opportunities, interview practice.
import { get, put, esc, on, $, fmtDate, relDate, badge, bar, todayISO, openForm, crudTable, tabs, download, toast } from '../ui.js';

const TABS = [['#/career', 'Directions'], ['#/career/readiness', 'Readiness'], ['#/career/resume', 'Resume bank'], ['#/career/opportunities', 'Opportunities'], ['#/career/interview', 'Interview prep']];
const head = a => `<div class="page-head"><div><h1>Career HQ</h1><div class="sub">Explore widely, build real evidence, never invent anything.</div></div></div>${tabs(TABS, a)}`;

export async function render(view, parts) {
  const t = parts[0] || '';
  if (t === 'readiness') return readiness(view);
  if (t === 'resume') return resume(view);
  if (t === 'opportunities') {
    view.innerHTML = head('#/career/opportunities') + `<div class="callout warn" style="margin-bottom:12px">PLANNER OS cannot check whether an opportunity is still open. Confirm on the official site and record the date in “verified on”.</div><div class="panel" data-t></div>`;
    return crudTable($('[data-t]', view), 'opportunities', { columns: ['title', 'kind', 'organisation', { key: 'deadline', label: 'Deadline', render: r => r.deadline ? `${fmtDate(r.deadline, { year: true })} <span class="muted small">(${relDate(r.deadline)})</span>` : '—' }, 'status', 'verified_on', 'url'] });
  }
  if (t === 'interview') {
    view.innerHTML = head('#/career/interview') + '<div class="panel" data-t></div>';
    return crudTable($('[data-t]', view), 'interview_questions', {
      columns: ['category', 'question', 'answer', 'status', 'last_practised'],
      rowActions: r => `<button class="btn ghost sm" data-act="practised" title="Mark practised today">✓ Practised</button>`,
      onAction: async (a, r, reload) => { await put(`/data/interview_questions/${r.id}`, { last_practised: todayISO(), status: r.status === 'New' ? 'Practising' : r.status }); reload(); },
      empty: 'Add questions you expect (HR, behavioural, technical, aptitude), write your answer, and practise saying it aloud.' });
  }
  view.innerHTML = head('#/career') + `<p class="muted small">You don't need to pick one career now. Record directions you're curious about and what each really requires.</p><div class="panel" data-t></div>`;
  return crudTable($('[data-t]', view), 'career_paths', { columns: ['title', 'industry', 'interest', 'required_skills', 'questions'] });
}

async function readiness(view) {
  const [skills, projects, resumeItems, iq, items, opps] = await Promise.all([get('/data/skills?tracking=1'), get('/data/projects'), get('/data/resume_items'), get('/data/interview_questions'), get('/data/readiness_items'), get('/data/opportunities')]);
  const lv = ['Unfamiliar', 'Beginner', 'Developing', 'Intermediate', 'Advanced', 'Applied in Practice'];
  const tech = skills.filter(s => lv.indexOf(s.current_level) >= 3).length;
  const done = projects.filter(p => p.stage === 'Completed');
  const area = (l, v, note) => `<div class="stat"><div class="v">${v}</div><div class="l">${l}</div>${note ? `<div class="muted small">${note}</div>` : ''}</div>`;
  view.innerHTML = head('#/career/readiness') + `<div class="panel" style="margin-bottom:16px"><h2>Computed from your records</h2><div class="stats">
    ${area('Active skills', skills.length, `${tech} at Intermediate or above`)}${area('Completed projects', done.length, `${projects.filter(p => p.repo_url && p.stage === 'Completed').length} with a repository link`)}
    ${area('Verified resume items', resumeItems.filter(r => r.verified).length, `${resumeItems.filter(r => !r.verified).length} not yet verified`)}${area('Interview questions', `${iq.filter(q => q.status === 'Confident').length}/${iq.length}`, 'confident')}
    ${area('Applications', opps.filter(o => ['Applied', 'Interview', 'Accepted', 'Rejected'].includes(o.status)).length, `${opps.filter(o => o.status === 'Accepted').length} accepted`)}</div></div>
    <div class="panel" data-t></div>`;
  await crudTable($('[data-t]', view), 'readiness_items', { title: 'Readiness checklist', columns: ['area', 'item', 'status', 'notes'], empty: 'Add concrete items per area, e.g. “Resume: one page, reviewed by a teacher” or “Networking: talk to 2 people working in software”.' });
}

async function resume(view) {
  view.innerHTML = head('#/career/resume') + `<div class="callout" style="margin-bottom:12px">Store only true, verifiable entries. The draft uses <b>only items you tick as verified</b>, with exactly your wording: no invented marks, roles or results.</div>
    <div class="row" style="margin-bottom:12px"><button class="btn primary" data-draft>Generate resume draft</button></div><div data-out></div><div class="panel" data-t></div>`;
  on(view, '[data-draft]', 'click', async () => {
    const d = await get('/career/resume-draft');
    $('[data-out]', view).innerHTML = `<div class="panel" style="margin-bottom:16px"><div class="panel-head"><h2>Draft (Markdown)</h2><div class="row"><button class="btn sm" data-copy>Copy</button><button class="btn sm" data-dl>Download .md</button></div></div>
      <div class="muted small" style="margin-bottom:8px">${esc(d.note)} ${d.verified_items} verified item(s) used${d.unverified_items ? `, ${d.unverified_items} unverified left out` : ''}.</div><div class="md-out">${esc(d.markdown)}</div></div>`;
    $('[data-copy]', view).onclick = () => navigator.clipboard.writeText(d.markdown).then(() => toast('Copied', 'ok'));
    $('[data-dl]', view).onclick = () => download('resume-draft.md', d.markdown, 'text/markdown');
  });
  await crudTable($('[data-t]', view), 'resume_items', { columns: ['section', 'title', 'organisation', 'start_date', 'end_date', 'verified'] });
}
