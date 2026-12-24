// Runs one of my Python projects inside the visitor's browser, in the background, so the page stays smooth.
// The project's own code does the work. There is no server: the database lives in this browser's memory.
import { loadPyodide } from 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/pyodide.mjs';

let py, answer, file, queue = Promise.resolve();
const tell = (step, at) => postMessage({ step, at });

async function boot({ bundle, packages, saved, fresh }) {
  tell('Getting Python ready', .12);
  const python = loadPyodide({ packages }).then(p => { tell('Starting the app', .72); return p; });
  const app = await (await fetch(bundle)).json(); py = await python; const FS = py.FS;
  for (const [name, text] of Object.entries(app.files)) { const at = '/app/' + name; FS.mkdirTree(at.slice(0, at.lastIndexOf('/'))); FS.writeFile(at, text); }
  FS.mkdirTree('/data'); file = app.database; if (saved && file) FS.writeFile(file, saved);
  py.globals.set('RESTORED', !!saved); py.globals.set('SITE', self.location.origin); await py.runPythonAsync(app.start); answer = py.globals.get('answer');
  if (fresh) await keep(); tell('Ready', 1);
}
const keep = async () => { if (!file) return; const bytes = py.FS.readFile(file); postMessage({ keep: bytes }, [bytes.buffer]); };

function ask({ id, method, path, headers, body, save }) {
  const out = answer(method, path, JSON.stringify(headers || {}), body ? new Uint8Array(body) : new Uint8Array()), [status, head, data] = out.toJs({ create_proxies: false }); out.destroy();
  const bytes = data.slice(); postMessage({ id, status, head, body: bytes.buffer }, [bytes.buffer]); if (save) keep();
}
onmessage = ({ data }) => {
  queue = queue.then(() => data.boot ? boot(data.boot) : ask(data)).catch(e => { console.error(e); postMessage(data.boot ? { failed: String(e.message || e) } : { id: data.id, status: 500, head: [['Content-Type', 'application/json']], body: new TextEncoder().encode(JSON.stringify({ error: 'This copy of the app ran into a problem. Reload the page to start again.' })).buffer }); });
};
