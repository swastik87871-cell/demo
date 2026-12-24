// Settings, backup / restore / import / export, data location.
import { S, get, put, post, esc, on, $, $$, toast, chips, confirmDialog, download, modal, fmtDate } from '../ui.js';

const ACCENTS = [['indigo', 'Indigo', '#6366f1', '#9b5cff'], ['ocean', 'Ocean', '#0284c7', '#6366f1'], ['emerald', 'Emerald', '#059669', '#0d9488'],
  ['sunset', 'Sunset', '#ea580c', '#db2777'], ['rose', 'Rose', '#e11d48', '#9333ea']];

export async function render(view) {
  const [st, snaps, meta] = await Promise.all([get('/settings'), get('/backup/snapshots'), get('/meta')]);
  const num = (k, l, help = '') => `<label class="f"><span>${l}</span><input type="number" min="0" max="1440" name="${k}" value="${esc(st[k])}">${help ? `<small>${help}</small>` : ''}</label>`;
  view.innerHTML = `<div class="page-head"><div><h1>Settings &amp; Backup</h1><div class="sub">FORGE OS ${esc(meta.version)} · schema v${meta.schema_version}</div></div></div>
  <div class="grid g2">
    <div class="panel"><h2>Profile &amp; goals</h2><form class="form" data-f>
      <label class="f"><span>Your name</span><input name="name" value="${esc(st.name)}"></label>
      <label class="f"><span>Main exam goal</span><input name="exam_goal" value="${esc(st.exam_goal)}"></label>
      <label class="f"><span>Exam date</span><input type="date" name="exam_date" value="${esc(st.exam_date)}"><small>Enter the official date once announced. FORGE OS does not guess it.</small></label>
      ${num('daily_study_target_min', 'Daily study target (min)')}${num('daily_capacity_min', 'Daily planning capacity (min)', 'Warns when a day has more planned than this.')}
      ${num('backlog_daily_min', 'Backlog recovery minutes / day')}
      <label class="f"><span>Revision intervals (days)</span><input name="revision_intervals" value="${esc((st.revision_intervals || []).join(', '))}"><small>Default spacing for revision 1, 2, 3… Adjust to what works for you.</small></label>
      ${num('focus_default_min', 'Default focus length (min)')}${num('short_break_min', 'Short break (min)')}${num('long_break_min', 'Long break (min)')}
      <div class="f full"><span>Notifications</span><label class="chk"><input type="checkbox" name="notifications" ${st.notifications ? 'checked' : ''}> Show desktop notifications (timer end, items needing attention)</label>
        <small>Only works while FORGE OS is open in a browser tab, and only after you allow notifications in the browser. Nothing runs in the background when the tab is closed.</small></div>
    </form><button class="btn primary" data-save style="margin-top:12px">Save settings</button></div>

    <div class="stack">
      <div class="panel"><h2>Appearance</h2>
        <div class="f"><span class="small muted" style="font-weight:600">Theme</span>${chips('ui_theme', [['dark', 'Dark'], ['light', 'Light']], document.documentElement.dataset.theme, { label: 'Theme' })}</div>
        <div class="f" style="margin-top:14px"><span class="small muted" style="font-weight:600">Accent colour</span>
          <div class="swatches" role="group" aria-label="Accent colour">${ACCENTS.map(([k, l, a, b]) => `<button type="button" class="swatch" data-accent="${k}" title="${l}" aria-label="${l}" aria-pressed="${k === document.documentElement.dataset.accent}" style="background:linear-gradient(135deg, ${a}, ${b})"></button>`).join('')}</div></div>
        <p class="muted small" style="margin-top:12px">Changes apply instantly.</p>
        <button class="btn sm" data-welcome style="display:none">Run the welcome setup again</button></div>
      <div class="panel"><h2>Backup &amp; export</h2>
        <p class="small muted">This is a sample, so your changes last until you close the page. On your own laptop, FORGE OS keeps everything in one file there.</p>
        <div class="row" style="margin-bottom:10px"><button class="btn primary" data-json>Download full backup (JSON)</button><button class="btn" data-snap style="display:none">Create snapshot now</button></div>
        <h4 style="display:none">Import / restore from a JSON backup</h4>
        <div style="display:none"><input type="file" accept=".json,application/json" data-file></div>
        <div data-imp style="margin-top:8px"></div>
        <h4 style="margin:14px 0 6px">CSV export (opens in Excel)</h4>
        <div class="row">${Object.entries(S.schema.entities).map(([k, v]) => `<a class="btn ghost sm" href="/api/export/csv/${k}">${esc(v.label)}</a>`).join('')}</div></div>
      <div class="panel" style="display:none"><h2>Database snapshots</h2><p class="small muted">Copies of the database file in the <code>backups</code> folder. Created manually, before every import or restore, and before schema upgrades.</p>
        ${snaps.length ? `<div class="tbl-wrap" style="max-height:280px;overflow:auto"><table class="tbl"><thead><tr><th>File</th><th>Size</th><th>Modified</th><th></th></tr></thead><tbody>${snaps.map(s => `<tr><td class="small mono">${esc(s.name)}</td><td class="small">${s.size_kb} KB</td><td class="small">${esc(s.modified.replace('T', ' '))}</td><td class="actions">${s.name.endsWith('.db') ? `<button class="btn sm" data-restore="${esc(s.name)}">Restore</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">No snapshots yet.</div>'}</div>
      <div class="panel" style="display:none"><h2>Data location</h2><div class="kv small"><div>Database</div><div class="mono">${esc(meta.db_path)}</div><div>Backups folder</div><div class="mono">${esc(meta.backup_dir)}</div></div></div>
      <div class="panel" style="display:none"><h2>AI Mentor</h2><p class="small">${meta.ai.configured ? `Configured: <b>${esc(meta.ai.provider)}</b> · model <code>${esc(meta.ai.model)}</code>.` : 'Not configured. FORGE OS works fully without it. To enable, copy <code>.env.example</code> to <code>.env</code>, add a provider, API key and model, then restart.'}</p>
        <p class="muted small">API keys stay in the local <code>.env</code> file and are only used by the local server; they are never sent to the browser.</p></div>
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
  on(view, '[data-welcome]', 'click', async () => (await import('../welcome.js')).openWelcome());
  on(view, '[data-json]', 'click', async () => {
    const data = await get('/backup/export');
    download(`forge-os-backup-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`, JSON.stringify(data, null, 1));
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
        Merge only adds records that are missing here; it does not change your settings or records you already have, and skips duplicates. Both take a safety snapshot first.</p>`;
    on(out, '[data-mode]', 'click', async (ev, b) => {
      const mode = b.dataset.mode;
      if (mode === 'replace' && !(await confirmDialog('Replace all data?', 'All current records will be replaced by this backup. A safety snapshot is taken first.', { okText: 'Replace', danger: true }))) return;
      const r = await post('/backup/import?mode=' + mode, { data });
      const ins = Object.values(r.inserted).reduce((a, b) => a + b, 0), sk = Object.values(r.skipped_existing).reduce((a, b) => a + b, 0);
      modal({ title: 'Import complete', size: 'narrow', body: `<p>${ins} record(s) imported${sk ? `, ${sk} skipped because they already exist` : ''}.</p><p class="muted small">Safety snapshot: ${esc(r.safety_snapshot)}</p>`, footer: '<button class="btn primary" data-close>OK</button>', onClose: () => location.reload() });
    });
  });
}
