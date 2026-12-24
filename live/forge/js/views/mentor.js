// Optional AI Mentor. Shows exactly what data is sent, labels output as unverified, never saves automatically.
import { S, get, post, esc, on, $, toast } from '../ui.js';

const NEEDS_TEXT = { explain: 'Which concept? (e.g. "Why is work done by friction negative?")', practice: 'Topic and level (e.g. "5 JEE Main level questions on projectile motion")',
  breakdown: 'The goal or project to break down', review_notes: 'Paste your notes', business: 'Describe the idea', interview: 'The question and your draft answer', free: 'Your question' };

export async function render(view) {
  const meta = await get('/meta');
  const modes = meta.ai_modes;
  view.innerHTML = `<div class="page-head"><div><h1>AI Mentor <span class="badge">optional</span></h1><div class="sub">Help with planning, reflection and learning. Suggestions only; you decide what to save.</div></div></div>
    ${!meta.ai.configured ? `<div class="callout" style="margin-bottom:16px"><b>Not configured.</b> Everything else in FORGE OS works without AI. To enable: copy <code>.env.example</code> to <code>.env</code> in the FORGE OS folder, set
      <code>FORGE_AI_PROVIDER</code> (anthropic or openai), <code>FORGE_AI_API_KEY</code> and <code>FORGE_AI_MODEL</code>, then restart FORGE OS. Paid API usage may apply, billed by your provider.</div>` : ''}
    <div class="grid g-main"><div class="panel"><form data-f class="form" style="grid-template-columns:1fr">
      <label class="f"><span>What do you want help with?</span><select name="mode">${Object.entries(modes).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select></label>
      <label class="f"><span data-plabel>Your message</span><textarea name="prompt" rows="5"></textarea></label>
      <div class="muted small" data-hint></div>
      <button class="btn primary" data-ask ${meta.ai.configured ? '' : 'disabled'} type="submit">Ask mentor</button></form>
      <div data-out style="margin-top:16px"></div></div>
    <div class="panel"><h2>Ground rules</h2><ul class="small"><li>The mentor only sees the data shown under “Data sent”. It cannot read anything else.</li><li>It never changes or deletes your records. Copy what is useful into a task or note yourself.</li>
      <li>AI output can be wrong. Check facts, formulas and answers against your books or teachers.</li><li>Planning suggestions are kept within your daily capacity setting.</li></ul></div></div>`;
  const upd = () => {
    const m = $('[name=mode]', view).value;
    $('[data-plabel]', view).textContent = NEEDS_TEXT[m] || 'Anything to add (optional)';
    $('[data-hint]', view).textContent = ['plan_day', 'weekly_summary', 'missed_patterns'].includes(m) ? 'Your relevant FORGE OS records (tasks, focus time, missed tasks) will be included automatically. You will see exactly what was sent.' : 'Only your message is sent.';
  };
  upd();
  on(view, '[name=mode]', 'change', upd);
  on(view, '[data-f]', 'submit', async e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData($('[data-f]', view)));
    const out = $('[data-out]', view);
    out.innerHTML = '<div class="loading">Thinking…</div>';
    try {
      const r = await post('/ai/ask', { mode: f.mode, prompt: f.prompt }, { quiet: true });
      out.innerHTML = `<div class="callout ai"><div class="row between"><span class="badge">${esc(r.label)}</span><span class="muted small">${esc(r.provider)} · ${esc(r.model)}</span></div>
        <div class="pre" style="margin-top:10px;line-height:1.6">${esc(r.text)}</div>
        <div class="row" style="margin-top:10px"><button class="btn sm" data-copy>Copy</button><button class="btn sm" data-note>Save as note…</button></div></div>
        <details style="margin-top:10px"><summary class="muted small" style="cursor:pointer">Data sent to the AI</summary><div class="md-out" style="margin-top:6px">${esc(r.context_sent || '(only your message)')}</div></details>`;
      $('[data-copy]', out).onclick = () => navigator.clipboard.writeText(r.text).then(() => toast('Copied', 'ok'));
      $('[data-note]', out).onclick = () => import('../ui.js').then(u => u.openForm('notes', { defaults: { title: 'AI: ' + (f.prompt || modes[f.mode]).slice(0, 60), content: `[AI-generated, unverified: ${r.model}]\n\n${r.text}`, kind: 'Note', tags: 'ai' }, lockDefaults: false }));
    } catch (ex) { out.innerHTML = `<div class="callout bad">${esc(ex.message)}</div>`; }
  });
}
