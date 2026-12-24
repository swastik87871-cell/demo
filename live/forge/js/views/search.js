// Full search results page.
import { get, esc } from '../ui.js';

export async function render(view, parts, params) {
  const q = params.q || '';
  const rows = q ? await get('/search?q=' + encodeURIComponent(q)) : [];
  const groups = {};
  rows.forEach(r => (groups[r.label] = groups[r.label] || []).push(r));
  view.innerHTML = `<div class="page-head"><div><h1>Search</h1><div class="sub">${rows.length} result(s) for “${esc(q)}”</div></div></div>
    ${Object.entries(groups).map(([label, list]) => `<div class="panel" style="margin-bottom:12px"><h2>${esc(label)} (${list.length})</h2><div class="list">${list.map(r => `<a class="li" href="${esc(r.route)}"><span class="t"><b>${esc(r.title)}</b>${r.snippet ? `<div class="meta">${esc(r.snippet)}</div>` : ''}</span></a>`).join('')}</div></div>`).join('')
      || `<div class="empty">${q.length < 2 ? 'Type at least 2 characters in the search box.' : 'Nothing found.'}</div>`}`;
}
