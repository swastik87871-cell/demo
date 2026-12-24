import { $, $$ } from './common.js';
// A place's website works without this file. With it, the menu can be searched and the page shows which part you are reading.
const tools = $('#tools');
if (tools) {
  const find = $('#find'), veg = $('#veg'), dishes = $$('#card li').map(li => [li, li.dataset.find, li.dataset.veg === '1']); tools.hidden = false; veg.closest('.pill').hidden = dishes.every(d => d[2]) || !dishes.some(d => d[2]);
  const show = () => {
    const words = find.value.toLowerCase().split(/\s+/).filter(Boolean); for (const [li, say, v] of dishes) li.hidden = !words.every(w => say.includes(w)) || veg.checked && !v;
    for (const g of $$('#card .group')) { g.hidden = !$('li:not([hidden])', g); $(`.tabs a[href="#${g.id}"]`).hidden = g.hidden; } $('#none').hidden = !!$('#card li:not([hidden])');
  };
  find.oninput = veg.onchange = show; show();  // a browser may bring back what was typed before a reload
}
for (const [bar, line] of [[$('.tabs'), 190], [$('.bar nav'), 300]]) {
  if (!bar) continue; const links = $$('a[href^="#"]', bar); let was;
  const mark = () => {
    const on = links.findLast(a => { const t = $(a.getAttribute('href')); return t && !t.hidden && t.getBoundingClientRect().top < line && t.getBoundingClientRect().bottom > 0; }); if (on === was) return; was = on;
    links.forEach(a => a === on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); if (on && bar.scrollWidth > bar.clientWidth) bar.scrollTo({ left: on.offsetLeft - 16, behavior: 'smooth' });
  };
  let due; addEventListener('scroll', () => { due ??= requestAnimationFrame(() => { due = null; mark(); }); }, { passive: true }); mark();
}
// On a phone, the buttons at the bottom wait until the ones at the top have scrolled away.
const dock = $('.dock'), top = $('.hero .acts');
if (dock && top) new IntersectionObserver(([e]) => dock.classList.toggle('off', e.isIntersecting)).observe(top);
