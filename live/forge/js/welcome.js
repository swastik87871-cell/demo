// First-run welcome: four quick choices that set FORGE OS up for a new student.
// Nothing is invented: it only saves what the student picks. Everything can be changed later in Settings.
import { S, get, put, post, esc, $, $$, modal, chips, celebrate } from './ui.js';

const SKILL_PICKS = ['Python', 'Data structures and algorithms', 'HTML and CSS', 'Machine learning fundamentals',
  'English communication', 'Public speaking', 'Time management', 'Critical thinking', 'Learning how to learn', 'Budgeting'];
const EXAMS = ['JEE 2027', 'JEE 2028', 'JEE 2029'];
const HOURS = [240, 300, 360, 420, 480];
const FOCUS = [25, 45, 60, 90];
const hrs = m => `${m / 60} h`;

export async function openWelcome() {
  const [tpl, subjects, chapters, skills] = await Promise.all([get('/templates/jee-chapters'), get('/data/subjects?archived=0'),
    get('/data/chapters'), get('/data/skills')]);
  const have = new Set(chapters.map(c => `${c.subject_id}|${c.name.toLowerCase()}`));
  const missing = cls => subjects.flatMap(s => (tpl[s.name] || []).filter(([c, n]) => c === cls && !have.has(`${s.id}|${n.toLowerCase()}`))
    .map(([, n]) => ({ s, n })));
  const total = cls => subjects.reduce((a, s) => a + (tpl[s.name] || []).filter(([c]) => c === cls).length, 0);
  const picks = SKILL_PICKS.map(n => skills.find(s => s.name === n)).filter(Boolean);
  const st = {
    step: 0, name: S.settings.name || '',
    exam: EXAMS.includes(S.settings.exam_goal) ? S.settings.exam_goal : 'Other', examOther: EXAMS.includes(S.settings.exam_goal) ? '' : S.settings.exam_goal || '',
    examDate: S.settings.exam_date || '',
    classes: new Set(missing('11').length ? ['11'] : []),
    target: S.settings.daily_study_target_min || 360, focus: S.settings.focus_default_min || 45,
    skills: new Set(picks.filter(s => s.tracking).map(s => s.id)),
  };
  let finished = false;

  const m = modal({
    title: 'Welcome to FORGE OS',
    body: `<div class="welcome"><div class="steps">${'<i></i>'.repeat(4)}</div><div data-pane></div></div>`,
    footer: `<button class="btn ghost" data-skip style="margin-right:auto">Skip setup</button><button class="btn" data-back>Back</button><button class="btn primary" data-next>Next</button>`,
    // Closing the window counts as "skip": it will not pop up again (Settings can run it again).
    onClose: () => {
      if (finished) window.FORGE.refresh();   // show the new chapters and targets on whatever page is open
      else put('/settings', { onboarded: true }, { quiet: true }).then(r => { S.settings = r; }).catch(() => {});
    },
  });
  const pane = $('[data-pane]', m.el), next = $('[data-next]', m.el), back = $('[data-back]', m.el), skip = $('[data-skip]', m.el);

  const panes = [
    () => `<div class="hero">Let's set up your study space</div>
      <p class="lead">FORGE OS is private: everything you enter is saved in a database on this computer, not online. Four quick choices and you're ready.</p>
      <div class="form" style="grid-template-columns:1fr">
        <label class="f"><span>What should FORGE OS call you?</span><input name="name" value="${esc(st.name)}" placeholder="Your first name" maxlength="40" autocomplete="given-name"></label>
        <div class="f"><span>Which exam are you preparing for?</span>${chips('exam', [...EXAMS, 'Other'].map(x => [x, x]), st.exam, { label: 'Exam' })}
          <input name="exam_other" value="${esc(st.examOther)}" placeholder="e.g. JEE 2030, BITSAT 2028" maxlength="40" ${st.exam === 'Other' ? '' : 'hidden'} style="margin-top:8px"></div>
        <label class="f"><span>Exam date (optional)</span><input type="date" name="exam_date" value="${esc(st.examDate)}">
          <small>Add it once it is officially announced. FORGE OS never guesses it; with a date, the Command Centre counts the days down.</small></label>
      </div>`,
    () => `<div class="hero">Load your syllabus</div>
      <p class="lead">Pick the JEE chapter lists to add. For every chapter you can then tick Lecture, Notes, DPP, PYQ, Test and Revision.</p>
      <div class="pick-cards">${['11', '12'].map(cls => {
        const left = missing(cls).length, all = total(cls);
        return left ? `<button type="button" class="pick-card" data-cls="${cls}" aria-pressed="${st.classes.has(cls)}"><b>Class ${cls}</b><span>${left === all ? `${all} chapters` : `${left} of ${all} chapters not added yet`} · Physics, Chemistry, Maths</span></button>`
          : `<button type="button" class="pick-card" disabled aria-pressed="true"><b>Class ${cls}</b><span>Already in your tracker (${all} chapters)</span></button>`;
      }).join('')}</div>
      <p class="muted small" style="margin-top:12px">Chapter names follow NCERT / JEE Main. Check them against the current official NTA syllabus; you can rename or delete any chapter later.</p>`,
    () => `<div class="hero">Your daily rhythm</div>
      <p class="lead">These set your targets. The planner warns you when a day holds more than you can do, so plans stay realistic.</p>
      <div class="q">How many hours do you want to study each day?</div>
      ${chips('target', [...new Set([...HOURS, st.target])].sort((a, b) => a - b).map(v => [v, hrs(v)]), st.target, { label: 'Daily study target' })}
      <div class="q">How long should one focus session be?</div>
      ${chips('focus', [...new Set([...FOCUS, st.focus])].sort((a, b) => a - b).map(v => [v, `${v} min`]), st.focus, { label: 'Focus session length' })}`,
    () => `<div class="hero">Grow a skill alongside JEE <span class="muted" style="font-size:15px;font-weight:600">(optional)</span></div>
      <p class="lead">Pick one or two to track in the Skill Academy. Academics stay first: a skill only gets the time you give it.</p>
      <div class="chips">${picks.map(s => `<button type="button" class="chip ${st.skills.has(s.id) ? 'on' : ''}" data-skill="${s.id}" aria-pressed="${st.skills.has(s.id)}">${esc(s.name)}</button>`).join('')}</div>
      <p class="muted small" data-note style="margin-top:12px"></p>`,
  ];

  const readPane = () => {
    const v = n => $(`[name="${n}"]`, pane);
    if (st.step === 0) {
      st.name = v('name').value; st.examDate = v('exam_date').value; st.examOther = v('exam_other').value;
      st.exam = $('[name=exam]:checked', pane)?.value || st.exam;
    }
    if (st.step === 2) {
      st.target = Number($('[name=target]:checked', pane)?.value) || st.target;
      st.focus = Number($('[name=focus]:checked', pane)?.value) || st.focus;
    }
  };
  const skillNote = () => {
    const n = st.skills.size, note = $('[data-note]', pane);
    if (note) note.textContent = n > 2 ? `${n} selected. Two at most keeps JEE the priority; you can add more later.` : n ? `${n} selected.` : 'None selected: that is fine, you can choose later.';
  };
  const draw = () => {
    $$('.steps i', m.el).forEach((b, i) => b.classList.toggle('on', i <= st.step));
    pane.innerHTML = `<div class="pane">${panes[st.step]()}</div>`;
    back.hidden = st.step === 0;
    next.textContent = st.step === panes.length - 1 ? 'Finish setup' : 'Next';
    if (st.step === 3) skillNote();
    $('input[type=text],input:not([type]),input[name=name]', pane)?.focus();
  };

  pane.addEventListener('change', e => {
    if (e.target.name === 'exam') { const o = $('[name=exam_other]', pane); o.hidden = e.target.value !== 'Other'; if (!o.hidden) o.focus(); }
  });
  pane.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input[type=text],input:not([type])')) { e.preventDefault(); next.click(); } });
  pane.addEventListener('click', e => {
    const card = e.target.closest('[data-cls]'), chip = e.target.closest('[data-skill]');
    if (card) {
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
    if (st.step < panes.length - 1) { st.step++; draw(); return; }
    next.disabled = back.disabled = skip.disabled = true;
    next.textContent = 'Setting up…';
    try {
      const exam = st.exam === 'Other' ? (st.examOther.trim() || 'JEE') : st.exam;
      S.settings = await put('/settings', { name: st.name.trim(), exam_goal: exam, exam_date: st.examDate,
        daily_study_target_min: st.target, focus_default_min: st.focus, onboarded: true });
      let added = 0;
      for (const cls of st.classes) {
        for (const s of subjects) {
          const names = missing(cls).filter(x => x.s.id === s.id).map(x => x.n);
          if (names.length) added += (await post('/templates/jee-chapters', { subject_id: s.id, template: s.name, names })).added;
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
    pane.innerHTML = `<div class="pane" style="text-align:center;padding:8px 0 4px">
      <div class="hero">You're all set${st.name.trim() ? ', ' + esc(st.name.trim()) : ''}!</div>
      <p class="lead">Here is what FORGE OS saved:</p>
      <div class="list" style="text-align:left;max-width:420px;margin:0 auto 6px">
        <div class="li"><span class="t">Chapters added</span><b>${added}</b></div>
        <div class="li"><span class="t">Daily study target</span><b>${hrs(st.target)}</b></div>
        <div class="li"><span class="t">Focus session</span><b>${st.focus} min</b></div>
        <div class="li"><span class="t">Skills tracked</span><b>${tracked.length ? esc(tracked.join(', ')) : 'none yet'}</b></div></div>
      <p class="muted small">Press <span class="kbd">?</span> any time to see keyboard shortcuts.</p></div>`;
    $('.modal-f', m.el).innerHTML = `<button class="btn" data-go="#/">Go to Command Centre</button><button class="btn primary" data-go="#/academic/syllabus">Open the Class 11 tracker</button>`;
    $$('[data-go]', m.el).forEach(b => b.addEventListener('click', () => { location.hash = b.dataset.go; m.close(); }));
    celebrate(null, $('.hero', pane));
  }
  draw();
}
