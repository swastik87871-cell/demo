// Keeps my GitHub page and the GitHub part of the front page fresh. It shows the saved copy first (github.json, renewed by a robot in this repo),
// then asks GitHub for anything newer, when the page opens and every 5 minutes after that.
(() => {
  const USER = 'swastik87871-cell', SITE = `https://${USER}.github.io/`, HIDE = [USER, USER + '.github.io', 'demo'], EVERY = 5 * 60e3;
  const NAME = { 'forge-os': 'FORGE OS', 'rank-compass': 'Rank Compass', 'mistake-log': 'Mistake Log', 'mistake-log-server': 'Mistake Log server', 'heat-risk': 'Heat Risk India', autosub: 'autosub' };
  const OPEN = { 'forge-os': SITE + 'demo/live/forge/' };   // the others are at SITE + their name
  const $ = q => document.querySelector(q), el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
  const title = n => NAME[n] || n.replace(/[-_]+/g, ' ').replace(/^./, c => c.toUpperCase()), day = d => new Date(d).toLocaleDateString('en-CA');
  const ago = d => { const s = (Date.now() - new Date(d)) / 1000, f = new Intl.RelativeTimeFormat('en', { numeric: 'auto' }); for (const [u, n] of [['year', 31536e3], ['month', 2592e3], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60]]) if (s >= n) return f.format(-Math.floor(s / n), u); return 'just now'; };
  const link = (href, text, cls) => { const a = el('a', text, cls); a.href = href; return a; }, time = d => { const t = el('time', ago(d)); t.dateTime = d; return t; };
  const from = r => ({ name: r.name, about: r.description || '', lang: r.language, pushed: r.pushed_at, made: r.created_at, stars: r.stargazers_count, url: r.html_url, open: OPEN[r.name] || r.homepage || (r.has_pages ? SITE + r.name + '/' : '') });
  let now = { repos: [], commits: [], days: {}, checked: 0 };
  const ask = async path => { const r = await fetch('https://api.github.com/' + path, { headers: { Accept: 'application/vnd.github+json' } }); if (!r.ok) throw Error(r.status); return r.json(); };
  const put = o => { try { localStorage.github = JSON.stringify(o); } catch { } }, got = () => { try { return JSON.parse(localStorage.github); } catch { } };

  // ---------- Drawing ----------
  const row = r => { const li = el('li'), a = link(r.open || r.url); a.append(el('b', title(r.name))); li.append(a, time(r.pushed)); if (r.about) li.append(el('span', r.about)); return li; };
  const draw = () => {
    const repos = now.repos.filter(r => !HIDE.includes(r.name)).sort((a, b) => b.pushed.localeCompare(a.pushed)); if (!repos.length) return;
    $('#feed')?.replaceChildren(...repos.slice(0, 4).map(row)); if ($('#fresh') && now.saved) $('#fresh').textContent = `This picture of my profile renews itself after I push code. Taken ${ago(now.saved)}.`;
    if (!$('#gh')) return;
    const langs = {}; repos.forEach(r => r.lang && (langs[r.lang] = (langs[r.lang] || 0) + 1)); const top = Object.entries(langs).sort((a, b) => b[1] - a[1])[0]?.[0];
    $('#gh').replaceChildren(`${repos.length} public projects, mostly in ${top}. I last pushed code ${ago(repos[0].pushed)}, to `, link(repos[0].open || repos[0].url, title(repos[0].name)), '.');
    $('#checked').textContent = now.checked ? 'Checked with GitHub ' + ago(now.checked) + '.' : 'Showing the saved copy from ' + ago(now.saved) + '.';
    // One square for each day. More light, more code
    const block = $('#block'), weeks = innerWidth < 761 ? 16 : 34, end = new Date(); end.setHours(12, 0, 0, 0); const first = new Date(end); first.setDate(end.getDate() - end.getDay() - (weeks - 1) * 7); const cells = [], max = Math.max(1, ...Object.values(now.days)); let total = 0, lit = 0;
    for (let d = new Date(first); d <= end; d.setDate(d.getDate() + 1)) { const n = now.days[day(d)] || 0; total += n; if (n) lit++; const b = el('i'); b.style.setProperty('--l', n ? (.34 + .66 * Math.sqrt(n / max)).toFixed(2) : 0); b.dataset.t = `${d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'long' })}: ${n ? n + (n > 1 ? ' commits' : ' commit') : 'nothing pushed'}`; if (n) b.className = 'lit'; cells.push(b); }
    block.style.setProperty('--w', weeks); block.replaceChildren(...cells); block.setAttribute('aria-label', `${total} commits on ${lit} days, from ${first.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })} until today`); $('#window').textContent = `${total} commits on ${lit} days. Press a square to see its day.`;
    $('#news').replaceChildren(...now.commits.slice(0, 8).map(c => { const li = el('li'), a = link(c.url); a.append(el('b', c.title)); li.append(a, time(c.at), el('span', title(c.repo))); return li; }));
    $('#repos').replaceChildren(...repos.map(r => { const li = el('li'), h = el('h3', title(r.name)), p = el('p', r.about), m = el('p', [r.lang, 'updated ' + ago(r.pushed), r.stars ? r.stars + (r.stars > 1 ? ' stars' : ' star') : ''].filter(Boolean).join(', '), 'tech'), acts = el('p', null, 'acts'); if (r.open) acts.append(link(r.open, 'Open it', 'btn small')); acts.append(link(r.url, 'See the code', 'btn line small')); li.append(h, p, m, acts); return li; }));
  };

  // ---------- Getting ----------
  const merge = (repos, commits) => { now.repos = repos.map(from); for (const c of commits) if (!now.commits.some(k => k.url === c.url)) { now.commits.push(c); const d = day(c.at); now.days[d] = (now.days[d] || 0) + 1; } now.commits.sort((a, b) => b.at.localeCompare(a.at)); now.checked = Date.now(); };
  const check = async () => {
    if (document.hidden) return; const old = got(); if (old && Date.now() - old.checked < EVERY - 5e3 && old.v === 2) { merge(old.repos, old.fresh); now.checked = old.checked; draw(); return; }
    try {
      const repos = (await ask(`users/${USER}/repos?per_page=100&sort=pushed`)).filter(r => !r.fork), newest = now.commits[0]?.at || '', fresh = []; // only repos pushed after the saved copy need a second question
      if ($('#gh')) for (const r of repos.filter(r => !HIDE.includes(r.name) && r.pushed_at > newest).slice(0, 3)) for (const c of await ask(`repos/${USER}/${r.name}/commits?per_page=30`).catch(() => [])) fresh.push({ repo: r.name, title: c.commit.message.split('\n')[0], at: c.commit.committer.date, url: c.html_url });
      const slim = repos.map(({ name, description, language, pushed_at, created_at, stargazers_count, html_url, homepage, has_pages }) => ({ name, description, language, pushed_at, created_at, stargazers_count, html_url, homepage, has_pages })); merge(slim, fresh); put({ v: 2, checked: now.checked, repos: slim, fresh }); draw();
    } catch { draw(); }   // GitHub is busy or offline: the saved copy stays
  };
  const block = $('#block'); if (block) { const say = e => { const t = e.target.dataset?.t; if (t) $('#window').textContent = t; }; block.addEventListener('pointerover', say); block.addEventListener('click', say); }
  fetch('github.json').then(r => r.json()).then(s => { now = { ...s, checked: 0 }; draw(); }).catch(() => { }).finally(() => { check(); setInterval(check, EVERY); setInterval(draw, 60e3); document.addEventListener('visibilitychange', check); });
})();
