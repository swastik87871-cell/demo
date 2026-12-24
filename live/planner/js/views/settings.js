// Settings, backup / restore / import / export, data location.
import { S, get, put, post, esc, on, $, $$, toast, chips, confirmDialog, download, modal, fmtDate } from '../ui.js';

const PAGES = [['calendar', 'Calendar'], ['skills', 'Skill Academy'], ['projects', 'Project Lab'], ['life', 'Goals & Habits'],
  ['knowledge', 'Knowledge Centre'], ['career', 'Career HQ'], ['business', 'Business HQ'], ['finance', 'Financial HQ']];
const ACCENTS = [['indigo', 'Indigo', '#6366f1', '#9b5cff'], ['ocean', 'Ocean', '#0284c7', '#6366f1'], ['emerald', 'Emerald', '#059669', '#0d9488'],
  ['sunset', 'Sunset', '#ea580c', '#db2777'], ['rose', 'Rose', '#e11d48', '#9333ea']];

export async function render(view) {
  const [st, snaps, meta] = await Promise.all([get('/settings'), get('/backup/snapshots'), get('/meta')]);
  const lastAuto = snaps.filter(x => x.name.startsWith('auto-')).sort((a, b) => b.modified.localeCompare(a.modified))[0];
  const ai = meta.ai;
  const num = (k, l, help = '') => `<label class="f"><span>${l}</span><input type="number" min="0" max="1440" name="${k}" value="${esc(st[k])}">${help ? `<small>${help}</small>` : ''}</label>`;
  view.innerHTML = `<div class="page-head"><div><h1>Settings &amp; Backup</h1><div class="sub">PLANNER OS ${esc(meta.version)} · schema v${meta.schema_version}</div></div></div>
  <div class="grid g2">
    <div class="panel"><h2>Profile &amp; goals</h2><form class="form" data-f>
      <label class="f"><span>Your name</span><input name="name" value="${esc(st.name)}"></label>
      <label class="f"><span>Main exam goal</span><input name="exam_goal" value="${esc(st.exam_goal)}"></label>
      <label class="f"><span>Exam date</span><input type="date" name="exam_date" value="${esc(st.exam_date)}"><small>Enter the official date once announced. PLANNER OS does not guess it.</small></label>
      ${num('daily_study_target_min', 'Daily study target (min)')}${num('daily_capacity_min', 'Daily planning capacity (min)', 'Warns when a day has more planned than this.')}
      ${num('backlog_daily_min', 'Backlog recovery minutes / day')}
      <label class="f"><span>Revision intervals (days)</span><input name="revision_intervals" value="${esc((st.revision_intervals || []).join(', '))}"><small>Default spacing for revision 1, 2, 3… Adjust to what works for you.</small></label>
      ${num('focus_default_min', 'Default focus length (min)')}${num('short_break_min', 'Short break (min)')}${num('long_break_min', 'Long break (min)')}
      <div class="f full"><span>Notifications</span><label class="chk"><input type="checkbox" name="notifications" ${st.notifications ? 'checked' : ''}> Show desktop notifications (timer end, items needing attention)</label>
        <small>Only works while PLANNER OS is open in a browser tab, and only after you allow notifications in the browser. Nothing runs in the background when the tab is closed.</small></div>
    </form><button class="btn primary" data-save style="margin-top:12px">Save settings</button></div>

    <div class="stack">
      <div class="panel"><h2>Appearance</h2>
        <div class="f"><span class="small muted" style="font-weight:600">Theme</span>${chips('ui_theme', [['dark', 'Dark'], ['light', 'Light']], document.documentElement.dataset.theme, { label: 'Theme' })}</div>
        <div class="f" style="margin-top:14px"><span class="small muted" style="font-weight:600">Accent colour</span>
          <div class="swatches" role="group" aria-label="Accent colour">${ACCENTS.map(([k, l, a, b]) => `<button type="button" class="swatch" data-accent="${k}" title="${l}" aria-label="${l}" aria-pressed="${k === document.documentElement.dataset.accent}" style="background:linear-gradient(135deg, ${a}, ${b})"></button>`).join('')}</div></div>
        <p class="muted small" style="margin-top:12px">Changes apply instantly and are saved, so a new browser opens the same way.</p>
        <button class="btn sm" data-welcome style="margin-top:4px">Run the welcome setup again</button></div>
      <div class="panel"><h2>Pages in the menu</h2>
        <p class="small muted">Untick what you don't use to keep the menu short. Hiding a page never deletes its data; tick it again to bring it back.</p>
        <div class="grid g2" data-pages>${PAGES.map(([k, l]) => `<label class="chk"><input type="checkbox" value="${k}" ${(st.hidden_modules || []).includes(k) ? '' : 'checked'}> ${l}</label>`).join('')}</div></div>
      <div class="panel" style="display:none"><h2>Automatic backup</h2>
        <p class="small muted">While PLANNER OS is running it saves a copy of your database in the backups folder: at startup and then hourly checks, once per day or week. Older automatic copies are removed; manual and safety copies are never removed.</p>
        <div class="f"><span class="small muted" style="font-weight:600">How often</span>${chips('auto_backup', [['daily', 'Every day'], ['weekly', 'Every week'], ['off', 'Off']], st.auto_backup || 'off', { label: 'Automatic backup' })}</div>
        <label class="f" style="margin-top:10px;max-width:220px"><span>Automatic copies to keep</span><input type="number" min="1" max="60" name="auto_backup_keep" value="${esc(st.auto_backup_keep)}"></label>
        <p class="small" style="margin-top:8px">${lastAuto ? `Last automatic backup: <b>${esc(lastAuto.modified.replace('T', ' '))}</b>` : 'No automatic backup yet.'}</p>
        <p class="muted small">Copies on the same disk do not protect against a dead laptop: now and then, also download a JSON backup to a pen drive or cloud folder.</p></div>
      <div class="panel"><h2>Backup &amp; export</h2>
        <p class="small muted">Your plan is saved in this browser only. Clearing the browser deletes it, so download a backup now and then.</p>
        <div class="row" style="margin-bottom:10px"><button class="btn primary" data-json>Download full backup (JSON)</button><button class="btn" data-snap style="display:none">Create snapshot now</button></div>
        <h4 style="margin:10px 0 6px">Import / restore from a JSON backup</h4>
        <div class="row"><input type="file" accept=".json,application/json" data-file></div>
        <div data-imp style="margin-top:8px"></div>
        <h4 style="margin:14px 0 6px">CSV export (opens in Excel)</h4>
        <div class="row">${Object.entries(S.schema.entities).map(([k, v]) => `<a class="btn ghost sm" href="/api/export/csv/${k}">${esc(v.label)}</a>`).join('')}</div></div>
      <div class="panel" style="display:none"><h2>Database snapshots</h2><p class="small muted">Copies of the database file in the <code>backups</code> folder. Created manually, before every import or restore, and before schema upgrades.</p>
        ${snaps.length ? `<div class="tbl-wrap" style="max-height:280px;overflow:auto"><table class="tbl"><thead><tr><th>File</th><th>Size</th><th>Modified</th><th></th></tr></thead><tbody>${snaps.map(s => `<tr><td class="small mono">${esc(s.name)}</td><td class="small">${s.size_kb} KB</td><td class="small">${esc(s.modified.replace('T', ' '))}</td><td class="actions">${s.name.endsWith('.db') ? `<button class="btn sm" data-restore="${esc(s.name)}">Restore</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">No snapshots yet.</div>'}</div>
      <div class="panel" style="display:none"><h2>Data location</h2><div class="kv small"><div>Database</div><div class="mono">${esc(meta.db_path)}</div><div>Backups folder</div><div class="mono">${esc(meta.backup_dir)}</div></div></div>
      <div class="panel" style="display:none"><h2>AI Mentor</h2>
        <p class="small">${ai.configured ? `<span class="badge ok">On</span> <b>${esc(ai.provider)}</b> · model <code>${esc(ai.model)}</code>${ai.has_key ? ' · key saved' : ''}` : 'Off. PLANNER OS works fully without it.'}</p>
        <form class="form" data-ai style="grid-template-columns:1fr">
          <label class="f"><span>AI type</span><select name="provider">${[['anthropic', 'Claude (Anthropic)'], ['openai', 'OpenAI-compatible (OpenAI, Gemini, Groq, Ollama…)']].map(([k, l]) => `<option value="${k}" ${ai.provider === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
          <label class="f"><span>Model name</span><input name="model" value="${esc(ai.model)}" placeholder="e.g. claude-haiku-5-5"></label>
          <label class="f"><span>Service address (only for OpenAI-compatible services other than OpenAI)</span><input name="base_url" value="${esc(ai.base_url || '')}" placeholder="https://… or http://localhost:11434/v1"></label>
          <label class="f"><span>API key</span><input type="password" name="api_key" autocomplete="off" placeholder="${ai.has_key ? 'Saved. Leave blank to keep it' : 'Paste your key'}"></label>
        </form>
        <div class="row" style="margin-top:10px"><button class="btn primary" data-aisave>${ai.configured ? 'Save changes' : 'Switch on'}</button>${ai.configured ? '<button class="btn danger" data-aioff>Switch off and forget key</button>' : ''}</div>
        <p class="muted small">The key is written only to the local <code>.env</code> file and used by the local server; it is never sent back to the browser. Paid usage may apply, billed by your provider.</p></div>
    </div></div>`;

  on(view, '[data-save]', 'click', async () => {
    const f = Object.fromEntries(new FormData($('[data-f]', view)));
    const body = { ...f, notifications: !!$('[name=notifications]', view).checked,
      revision_intervals: f.revision_intervals.split(',').map(x => parseInt(x.trim(), 10)).filter(x => !isNaN(x)) };
    S.settings = await put('/settings', body);
    if (S.settings.notifications && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission();
    toast('Settings saved', 'ok');
  });
  on(view, '[name=ui_theme]', 'change', async (e, t) => { window.FORGE.applyTheme(t.value); S.settings = await put('/settings', { theme: t.value }); });
  on(view, '[data-accent]', 'click', async (e, t) => {
    window.FORGE.applyAccent(t.dataset.accent);
    $$('[data-accent]', view).forEach(b => b.setAttribute('aria-pressed', b === t));
    S.settings = await put('/settings', { accent: t.dataset.accent });
  });
  on(view, '[data-pages] input', 'change', async () => {
    S.settings = await put('/settings', { hidden_modules: $$('[data-pages] input', view).filter(i => !i.checked).map(i => i.value) });
    window.FORGE.refresh();   // redraws the menu
  });
  on(view, '[name=auto_backup]', 'change', async (e, t) => { S.settings = await put('/settings', { auto_backup: t.value }); toast(t.value === 'off' ? 'Automatic backup is off' : 'Automatic backup is on', 'ok'); render(view); });
  on(view, '[name=auto_backup_keep]', 'change', async (e, t) => { S.settings = await put('/settings', { auto_backup_keep: t.value }); toast('Saved', 'ok'); render(view); });
  on(view, '[data-aisave]', 'click', async () => {
    S.meta.ai = await put('/ai/config', Object.fromEntries(new FormData($('[data-ai]', view))));
    toast('AI mentor is on', 'ok'); render(view);
  });
  on(view, '[data-aioff]', 'click', async () => {
    if (!(await confirmDialog('Switch off the AI mentor?', 'This removes the AI settings and the saved key from the <code>.env</code> file on this computer. Nothing else changes.', { okText: 'Switch off', danger: true }))) return;
    S.meta.ai = await put('/ai/config', { enabled: false });
    toast('AI mentor is off', 'ok'); render(view);
  });
  on(view, '[data-welcome]', 'click', async () => (await import('../welcome.js')).openWelcome());
  on(view, '[data-json]', 'click', async () => {
    const data = await get('/backup/export');
    download(`planner-os-backup-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`, JSON.stringify(data, null, 1));
    toast('Backup downloaded. Keep it somewhere safe.', 'ok');
  });
  on(view, '[data-snap]', 'click', async () => { const r = await post('/backup/snapshot'); toast('Snapshot created: ' + r.file, 'ok'); render(view); });
  on(view, '[data-restore]', 'click', async (e, t) => {
    if (!(await confirmDialog('Restore snapshot?', `This replaces <b>all current data</b> with <code>${esc(t.dataset.restore)}</code>. A safety snapshot of the current data is taken first, so you can undo this.`, { okText: 'Restore', danger: true }))) return;
    const r = await post('/backup/restore', { name: t.dataset.restore });
    toast(`Restored. Safety copy: ${r.safety_snapshot}`, 'ok', 8000);
    setTimeout(() => location.reload(), 800);
  });
  on(view, '[data-file]', 'change', async (e, t) => {
    const out = $('[data-imp]', view);
    const file = t.files[0]; if (!file) return;
    let data;
    try { data = JSON.parse(await file.text()); } catch { out.innerHTML = '<div class="callout bad">That file is not valid JSON.</div>'; return; }
    const v = await post('/backup/validate', data);
    if (!v.valid) { out.innerHTML = `<div class="callout bad"><b>Backup failed validation. Nothing imported.</b><ul>${v.errors.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`; return; }
    const total = Object.values(v.tables).reduce((a, b) => a + b, 0);
    out.innerHTML = `<div class="callout ok">Valid backup from ${esc(data.exported_at || 'unknown date')} with ${total} records.</div>
      <div class="row" style="margin-top:8px"><button class="btn danger" data-mode="replace">Replace all data</button><button class="btn" data-mode="merge">Merge (add missing records)</button></div>
      <p class="muted small"><b>Moving to a new laptop, or restoring everything? Choose Replace:</b> it loads every record and your settings from the backup.
        Merge only adds records that are missing here; it does not change your settings or records you already have, and skips duplicates. Download a backup of what you have now first.</p>`;
    on(out, '[data-mode]', 'click', async (ev, b) => {
      const mode = b.dataset.mode;
      if (mode === 'replace' && !(await confirmDialog('Replace all data?', 'All current records will be replaced by this backup. This cannot be undone here, so download a backup of what you have now first.', { okText: 'Replace', danger: true }))) return;
      const r = await post('/backup/import?mode=' + mode, { data });
      const ins = Object.values(r.inserted).reduce((a, b) => a + b, 0), sk = Object.values(r.skipped_existing).reduce((a, b) => a + b, 0);
      modal({ title: 'Import complete', size: 'narrow', body: `<p>${ins} record(s) imported${sk ? `, ${sk} skipped because they already exist` : ''}.</p>`, footer: '<button class="btn primary" data-close>OK</button>', onClose: () => location.reload() });
    });
  });
}
