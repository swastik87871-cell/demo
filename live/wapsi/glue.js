// Lets Wapsi's own pages work without a server: addresses, requests and links go through the page around this frame.
(() => {
  if (parent === window || !parent.live) { location.replace('index.html'); return; }
  const FILES = { '/app': 'owner', '/kitchen': 'kitchen', '/t/': 'menu', '/b/': 'book', '/c/': 'book', '/u/': 'book', '/r/': 'rate', '/f/': 'rate', '/bill/': 'bill', '/s/': 'site' };
  const path = new URLSearchParams(location.search).get('at') || '/', real = window.fetch.bind(window);
  const say = (title, words) => { const d = document.createElement('dialog'); d.className = 'sheet small'; d.innerHTML = '<h2></h2><p></p><div class="acts"><button type="button" class="btn go">OK</button></div>'; d.querySelector('h2').textContent = title; const p = d.querySelector('p'); p.style.whiteSpace = 'pre-wrap'; p.textContent = words; d.querySelector('button').onclick = () => d.close(); d.onclose = () => d.remove(); document.body.append(d); d.showModal(); };
  function go(to) {
    to = String(to);
    if (to.startsWith('/')) { const [p, hash] = to.split('#'), k = Object.keys(FILES).find(k => k.endsWith('/') ? p.startsWith(k) : p === k); location.href = (k ? FILES[k] : 'home') + '.html?at=' + encodeURIComponent(p) + (hash ? '#' + hash : ''); return; }
    if (to.startsWith('https://wa.me/') || to.startsWith('mailto:')) { const u = new URL(to), words = u.searchParams.get('text') || u.searchParams.get('body') || ''; return say('Nothing is sent from this sample', words ? 'In the real app, this message opens ready to send:\n\n' + words : 'In the real app, this opens WhatsApp or email.'); }
    if (/^(tel|upi):/.test(to)) return say('This is a sample', 'In the real app, this opens the phone or the payment app. The people here are made up.');
    if (/^https:/.test(to)) window.top.open(to, '_blank', 'noopener');
  }
  window.WHERE = { path, go, set href(to) { go(to); } };
  window.open = to => { go(to); return null; };
  try { Object.defineProperty(navigator, 'share', { value: undefined }); } catch { }
  window.fetch = async (url, o = {}) => { if (!String(url).startsWith('/api')) return real(url, o); const d = await parent.live.call((o.method || 'GET').toUpperCase(), url, { ...(o.headers || {}) }, o.body ?? null); return new Response(d.status === 204 ? null : d.body, { status: d.status, headers: d.head }); };
  addEventListener('click', e => { const a = e.target.closest?.('a[href]'); if (!a) return; const to = a.getAttribute('href'); if (to.startsWith('#') || to.startsWith('blob:') || a.download) return; e.preventDefault(); go(to); }, true);
  // Photos somebody adds while trying it live in the sample's database
  const photo = async i => { const s = i.getAttribute('src'); if (!s?.startsWith('/photo/')) return; i.removeAttribute('src'); const d = await parent.live.call('GET', s); if (d.status === 200) i.src = URL.createObjectURL(new Blob([d.body], { type: 'image/jpeg' })); };
  new MutationObserver(l => { for (const m of l) for (const n of m.addedNodes) if (n.nodeType === 1) { if (n.matches('img')) photo(n); n.querySelectorAll('img[src^="/photo/"]').forEach(photo); } }).observe(document, { childList: true, subtree: true });
})();
