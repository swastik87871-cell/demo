// First-run welcome: a few quick questions that set PLANNER OS up for a new student (JEE, NEET, CA or any goal).
// Nothing is invented: it only saves what the student picks. Everything can be changed later in Settings.
import { S, get, put, post, esc, $, $$, modal, chips, celebrate, toast } from './ui.js';

const SKILL_PICKS = ['Python', 'Data structures and algorithms', 'HTML and CSS', 'Machine learning fundamentals',
  'English communication', 'Public speaking', 'Time management', 'Critical thinking', 'Learning how to learn', 'Self-discipline'];
const FAMILIES = [['JEE', 'JEE', 'Engineering · Physics, Chemistry, Maths'], ['NEET', 'NEET', 'Medical · Physics, Chemistry, Biology'],
  ['CA', 'CA Foundation', 'Accounts, Law, Maths & Stats, Economics'], ['Other', 'Something else', 'Type your own goal']];
const THIS_YEAR = new Date().getFullYear();
const YEARS = [1, 2, 3, 4, 5].map(i => String(THIS_YEAR + i - (new Date().getMonth() < 6 ? 1 : 0)));
const STAGES = { JEE: [['11', 'Class 11'], ['12', 'Class 12'], ['drop', 'Dropper / repeater']], NEET: [['11', 'Class 11'], ['12', 'Class 12'], ['drop', 'Dropper / repeater']],
  CA: [['Other', 'Preparing for Foundation']] };
const LEVELS = { JEE: [['11', 'Class 11'], ['12', 'Class 12']], NEET: [['11', 'Class 11'], ['12', 'Class 12']], CA: [['Other', 'Foundation']] };
const HOURS = [180, 240, 300, 360, 420, 480];
const FOCUS = [25, 45, 60, 90];
const AI_TYPES = [['off', 'Not now'], ['anthropic', 'Claude (Anthropic)'], ['openai', 'OpenAI-compatible']];
const hrs = m => `${m / 60} h`;

export async function openWelcome() {
  const [subjects, chapters, skills, ...tpls] = await Promise.all([get('/data/subjects'), get('/data/chapters'), get('/data/skills'),
    ...['JEE', 'NEET', 'CA'].map(x => get('/templates/jee-chapters?exam=' + x))]);
  const TPL = { JEE: tpls[0], NEET: tpls[1], CA: tpls[2] };
  const sname = Object.fromEntries(subjects.map(s => [s.id, s.name.toLowerCase()]));
  const have = new Set(chapters.map(c => `${sname[c.subject_id]}|${c.name.toLowerCase()}`));
  // Chapters of one class / level in the chosen exam's lists that are not in the tracker yet.
  const missing = (fam, cls) => Object.entries(TPL[fam] || {}).flatMap(([subj, list]) =>
    list.filter(([c, n]) => c === cls && !have.has(`${subj.toLowerCase()}|${n.toLowerCase()}`)).map(([, n]) => ({ subj, n })));
  const total = (fam, cls) => Object.values(TPL[fam] || {}).reduce((a, l) => a + l.filter(([c]) => c === cls).length, 0);
  const picks = SKILL_PICKS.map(n => skills.find(s => s.name === n)).filter(Boolean);

  const [g0, y0] = String(S.settings.exam_goal || '').split(' ');
  const fam0 = FAMILIES.some(f => f[0] === g0) && g0 !== 'Other' ? g0 : (S.settings.exam_goal ? 'Other' : 'JEE');
  const st = {
    step: 0, name: S.settings.name || '',
    fam: fam0, year: YEARS.includes(y0) ? y0 : YEARS[1], other: fam0 === 'Other' ? S.settings.exam_goal || '' : '',
    examDate: S.settings.exam_date || '', stage: '11', classes: new Set(),
    target: S.settings.daily_study_target_min || 360, focus: S.settings.focus_default_min || 45,
    backup: S.settings.auto_backup || 'daily', ai: S.meta?.ai?.configured ? 'keep' : 'off', aiModel: '', aiUrl: '', aiKey: '',
    skills: new Set(picks.filter(s => s.tracking).map(s => s.id)),
  };
  const goal = () => st.fam === 'Other' ? st.other.trim() : `${st.fam} ${st.year}`;
  const short = () => st.fam === 'Other' ? (st.other.trim().split(' ')[0] || 'your exam') : st.fam;
  const levels = () => LEVELS[st.fam] || [];
  const defaultClasses = () => new Set(st.fam === 'CA' ? ['Other'] : st.stage === '11' ? ['11'] : ['11', '12']);
  let finished = false;

  const m = modal({
    title: 'Welcome to PLANNER OS',
    body: `<div class="welcome"><div class="steps">${'<i></i>'.repeat(5)}</div><div data-pane></div></div>`,
    footer: `<button class="btn ghost" data-skip style="margin-right:auto">Skip setup</button><button class="btn" data-back>Back</button><button class="btn primary" data-next>Next</button>`,
    // Closing the window counts as "skip": it will not pop up again (Settings can run it again).
    onClose: () => {
      if (finished) location.reload();   // the menu, subjects and syllabus all depend on the new goal
      else put('/settings', { onboarded: true }, { quiet: true }).then(r => { S.settings = r; }).catch(() => {});
    },
  });
  const pane = $('[data-pane]', m.el), next = $('[data-next]', m.el), back = $('[data-back]', m.el), skip = $('[data-skip]', m.el);

  const panes = [
    () => `<div class="hero">Let's set up your study space</div>
      <p class="lead">PLANNER OS is private: everything you enter is saved in this browser on this device, and is not sent anywhere. A few quick questions and you're ready.</p>
      <div class="form" style="grid-template-columns:1fr">
        <label class="f"><span>What should PLANNER OS call you?</span><input name="name" value="${esc(st.name)}" placeholder="Your first name" maxlength="40" autocomplete="given-name"></label>
        <div class="f"><span>What are you preparing for?</span>
          <div class="pick-cards">${FAMILIES.map(([k, l, d]) => `<button type="button" class="pick-card" data-fam="${k}" aria-pressed="${st.fam === k}"><b>${l}</b><span>${d}</span></button>`).join('')}</div>
          <input name="other" value="${esc(st.other)}" placeholder="e.g. BITSAT 2028, CUET 2027, Class 10 boards" maxlength="40" ${st.fam === 'Other' ? '' : 'hidden'} style="margin-top:8px"></div>
        <div class="f" data-yearbox ${st.fam === 'Other' ? 'hidden' : ''}><span>Which year is your attempt?</span>${chips('year', YEARS.map(y => [y, y]), st.year, { label: 'Exam year' })}</div>
        <label class="f"><span>Exam date (optional)</span><input type="date" name="exam_date" value="${esc(st.examDate)}">
          <small>Add it once it is officially announced. PLANNER OS never guesses it; with a date, the Command Centre counts the days down.</small></label>
      </div>`,
    () => STAGES[st.fam] ? `<div class="hero">Load your ${esc(short())} syllabus</div>
      ${st.fam !== 'CA' ? `<div class="q">Where are you right now?</div>${chips('stage', STAGES[st.fam], st.stage, { label: 'Current class' })}` : ''}
      <p class="lead" style="margin-top:12px">Pick the chapter lists to add. For every chapter you can then tick Lecture, Notes, DPP, PYQ, Test and Revision.</p>
      <div class="pick-cards">${levels().map(([cls, label]) => {
        const left = missing(st.fam, cls).length, all = total(st.fam, cls);
        return left ? `<button type="button" class="pick-card" data-cls="${cls}" aria-pressed="${st.classes.has(cls)}"><b>${label}</b><span>${left === all ? `${all} chapters` : `${left} of ${all} chapters not added yet`} · ${esc(Object.keys(TPL[st.fam]).join(', '))}</span></button>`
          : `<button type="button" class="pick-card" disabled aria-pressed="true"><b>${label}</b><span>Already in your tracker (${all} chapters)</span></button>`;
      }).join('')}</div>
      <p class="muted small" style="margin-top:12px">${st.fam === 'CA' ? 'Chapter names follow the ICAI Foundation study material.' : 'Chapter names follow NCERT.'} Check them against the current official syllabus; you can rename or delete any chapter later.</p>`
      : `<div class="hero">Your subjects</div>
      <p class="lead">PLANNER OS has ready-made chapter lists for JEE, NEET and CA Foundation. For <b>${esc(goal() || 'your goal')}</b>, add your own subjects in
        <b>Academic HQ → Subjects</b>, then chapters one by one, or pick from any ready-made list that fits (Physics, Chemistry, Maths, Biology, Accounts…).</p>`,
    () => `<div class="hero">Your daily rhythm</div>
      <p class="lead">These set your targets. The planner warns you when a day holds more than you can do, so plans stay realistic.</p>
      <div class="q">How many hours do you want to study each day?</div>
      ${chips('target', [...new Set([...HOURS, st.target])].sort((a, b) => a - b).map(v => [v, hrs(v)]), st.target, { label: 'Daily study target' })}
      <div class="q">How long should one focus session be?</div>
      ${chips('focus', [...new Set([...FOCUS, st.focus])].sort((a, b) => a - b).map(v => [v, `${v} min`]), st.focus, { label: 'Focus session length' })}`,
    () => `<div class="hero">Keep your data safe</div>
      <p class="lead">Your plan is saved in this browser only. Clearing the browser deletes it. Now and then, open Settings and press Download full backup.</p><div style="display:none"><div class="q">Backup</div>
      ${chips('backup', [['daily', 'Every day'], ['weekly', 'Every week'], ['off', 'Off']], st.backup, { label: 'Automatic backup' })}
      <p class="muted small">A copy of your database goes into the <code>backups</code> folder when PLANNER OS is running. The newest 7 are kept. You can restore any of them from Settings.</p>
      <div class="q" style="margin-top:16px">Switch on the AI mentor? <span class="muted small">(optional)</span></div>
      ${chips('ai', [...(st.ai === 'keep' ? [['keep', 'Keep current']] : []), ...AI_TYPES], st.ai, { label: 'AI mentor' })}
      <div data-aibox ${['off', 'keep'].includes(st.ai) ? 'hidden' : ''} class="form" style="grid-template-columns:1fr;margin-top:10px">
        <label class="f"><span>Model name</span><input name="ai_model" value="${esc(st.aiModel)}" placeholder="${st.ai === 'anthropic' ? 'claude-haiku-5-5' : 'e.g. gpt-5-mini, gemini-2.5-flash, llama3.2'}"></label>
        <label class="f" data-urlbox ${st.ai === 'openai' ? '' : 'hidden'}><span>Service address (leave blank for OpenAI)</span><input name="ai_url" value="${esc(st.aiUrl)}" placeholder="e.g. https://generativelanguage.googleapis.com/v1beta/openai or http://localhost:11434/v1"></label>
        <label class="f"><span>API key</span><input type="password" name="ai_key" value="${esc(st.aiKey)}" autocomplete="off" placeholder="Paste the key from your provider's website">
          <small>Saved only in the <code>.env</code> file on this computer and never shown in the browser again. Paid usage may apply, billed by your provider. Not needed for a program on this computer such as Ollama.</small></label></div>
      <p class="muted small" style="margin-top:8px">The mentor explains concepts, makes practice questions and suggests what to study next from your syllabus progress. It never changes your data, and its answers are marked unverified.</p></div>`,
    () => `<div class="hero">Grow a skill alongside ${esc(short())} <span class="muted" style="font-size:15px;font-weight:600">(optional)</span></div>
      <p class="lead">Pick one or two to track in the Skill Academy. Studies stay first: a skill only gets the time you give it.</p>
      <div class="chips">${picks.map(s => `<button type="button" class="chip ${st.skills.has(s.id) ? 'on' : ''}" data-skill="${s.id}" aria-pressed="${st.skills.has(s.id)}">${esc(s.name)}</button>`).join('')}</div>
      <p class="muted small" data-note style="margin-top:12px"></p>`,
  ];

  const readPane = () => {
    const v = n => $(`[name="${n}"]`, pane);
    const pick = n => $(`[name=${n}]:checked`, pane)?.value;
    if (st.step === 0) { st.name = v('name').value; st.examDate = v('exam_date').value; st.other = v('other').value; st.year = pick('year') || st.year; }
    if (st.step === 2) { st.target = Number(pick('target')) || st.target; st.focus = Number(pick('focus')) || st.focus; }
    if (st.step === 3) {
      st.backup = pick('backup') || st.backup; st.ai = pick('ai') || st.ai;
      st.aiModel = v('ai_model').value.trim(); st.aiUrl = v('ai_url').value.trim(); st.aiKey = v('ai_key').value.trim();
    }
  };
  const skillNote = () => {
    const n = st.skills.size, note = $('[data-note]', pane);
    if (note) note.textContent = n > 2 ? `${n} selected. Two at most keeps ${short()} the priority; you can add more later.` : n ? `${n} selected.` : 'None selected: that is fine, you can choose later.';
  };
  const draw = () => {
    $$('.steps i', m.el).forEach((b, i) => b.classList.toggle('on', i <= st.step));
    pane.innerHTML = `<div class="pane">${panes[st.step]()}</div>`;
    back.hidden = st.step === 0;
    next.textContent = st.step === panes.length - 1 ? 'Finish setup' : 'Next';
    if (st.step === 4) skillNote();
    $('input[name=name]', pane)?.focus();
  };

  pane.addEventListener('change', e => {
    const t = e.target;
    if (t.name === 'stage') {
      st.stage = t.value; st.classes = defaultClasses();
      $$('[data-cls]:not(:disabled)', pane).forEach(c => c.setAttribute('aria-pressed', st.classes.has(c.dataset.cls)));
    }
    if (t.name === 'ai') {
      $('[data-aibox]', pane).hidden = ['off', 'keep'].includes(t.value);
      $('[data-urlbox]', pane).hidden = t.value !== 'openai';
      $('[name=ai_model]', pane).placeholder = t.value === 'anthropic' ? 'claude-haiku-5-5' : 'e.g. gpt-5-mini, gemini-2.5-flash, llama3.2';
    }
  });
  pane.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input:not([type=checkbox]):not([type=radio])')) { e.preventDefault(); next.click(); } });
  pane.addEventListener('click', e => {
    const fam = e.target.closest('[data-fam]'), card = e.target.closest('[data-cls]'), chip = e.target.closest('[data-skill]');
    if (fam) {
      st.fam = fam.dataset.fam; st.classes = defaultClasses();
      $$('[data-fam]', pane).forEach(b => b.setAttribute('aria-pressed', b === fam));
      const o = $('[name=other]', pane); o.hidden = st.fam !== 'Other'; if (!o.hidden) o.focus();
      $('[data-yearbox]', pane).hidden = st.fam === 'Other';
    }
    if (card && !card.disabled) {
      const on = !st.classes.has(card.dataset.cls);
      on ? st.classes.add(card.dataset.cls) : st.classes.delete(card.dataset.cls);
      card.setAttribute('aria-pressed', on);
    }
    if (chip) {
      const id = Number(chip.dataset.skill), on = !st.skills.has(id);
      on ? st.skills.add(id) : st.skills.delete(id);
      chip.classList.toggle('on', on); chip.setAttribute('aria-pressed', on);
      skillNote();
    }
  });
  back.addEventListener('click', () => { readPane(); st.step--; draw(); });
  skip.addEventListener('click', () => m.close());   // onClose saves "onboarded"
  next.addEventListener('click', async () => {
    readPane();
    if (st.step === 0 && !goal()) { toast('Type your goal, e.g. "BITSAT 2028".', 'warn'); $('[name=other]', pane).focus(); return; }
    if (st.step === 0 && !st.classes.size) st.classes = defaultClasses();
    if (st.step === 3 && !['off', 'keep'].includes(st.ai)) {
      // Checked now, so a wrong key or model can be fixed on this step.
      next.disabled = true;
      try { S.meta.ai = await put('/ai/config', { provider: st.ai, model: st.aiModel, base_url: st.aiUrl, api_key: st.aiKey }); st.aiKey = ''; }
      catch { return; } finally { next.disabled = false; }
    }
    if (st.step < panes.length - 1) { st.step++; draw(); return; }
    next.disabled = back.disabled = skip.disabled = true;
    next.textContent = 'Setting up…';
    try {
      S.settings = await put('/settings', { name: st.name.trim(), exam_goal: goal(), exam_date: st.examDate, auto_backup: st.backup,
        daily_study_target_min: st.target, focus_default_min: st.focus, onboarded: true });
      let added = 0;
      if (STAGES[st.fam]) {
        await post('/setup/subjects', { exam: st.fam });
        const subs = await get('/data/subjects?archived=0');
        for (const [subj, list] of Object.entries(TPL[st.fam])) {
          const s = subs.find(x => x.name.toLowerCase() === subj.toLowerCase());
          const names = [...st.classes].flatMap(cls => missing(st.fam, cls).filter(x => x.subj === subj).map(x => x.n));
          if (s && names.length) added += (await post('/templates/jee-chapters', { subject_id: s.id, template: subj, names })).added;
        }
      }
      const tracked = [];
      for (const s of picks) {
        const want = st.skills.has(s.id);
        if (want !== !!s.tracking) await put(`/data/skills/${s.id}`, { tracking: want ? 1 : 0 });
        if (want) tracked.push(s.name);
      }
      finished = true;
      showDone(added, tracked);
    } catch {
      next.disabled = back.disabled = skip.disabled = false;   // the error toast explains; let them retry
      next.textContent = 'Finish setup';
    }
  });

  function showDone(added, tracked) {
    $$('.steps i', m.el).forEach(b => b.classList.add('on'));
    const ai = S.meta?.ai?.configured ? `on (${esc(S.meta.ai.model)})` : 'off';
    pane.innerHTML = `<div class="pane" style="text-align:center;padding:8px 0 4px">
      <div class="hero">You're all set${st.name.trim() ? ', ' + esc(st.name.trim()) : ''}!</div>
      <p class="lead">Here is what PLANNER OS saved:</p>
      <div class="list" style="text-align:left;max-width:420px;margin:0 auto 6px">
        <div class="li"><span class="t">Goal</span><b>${esc(goal())}</b></div>
        <div class="li"><span class="t">Chapters added</span><b>${added}</b></div>
        <div class="li"><span class="t">Daily study target</span><b>${hrs(st.target)}</b></div>
        <div class="li"><span class="t">Focus session</span><b>${st.focus} min</b></div>
        <div class="li" style="display:none"><span class="t">Automatic backup</span><b>${{ daily: 'every day', weekly: 'every week', off: 'off' }[st.backup]}</b></div>
        <div class="li" style="display:none"><span class="t">AI mentor</span><b>${ai}</b></div>
        <div class="li"><span class="t">Skills tracked</span><b>${tracked.length ? esc(tracked.join(', ')) : 'none yet'}</b></div></div>
      <p class="muted small">Press <span class="kbd">?</span> any time to see keyboard shortcuts.</p></div>`;
    $('.modal-f', m.el).innerHTML = `<button class="btn" data-go="#/">Go to Command Centre</button><button class="btn primary" data-go="#/academic/syllabus">Open the syllabus tracker</button>`;
    $$('[data-go]', m.el).forEach(b => b.addEventListener('click', () => { location.hash = b.dataset.go; m.close(); }));
    celebrate(null, $('.hero', pane));
  }
  draw();
}
