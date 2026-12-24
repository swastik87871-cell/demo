// Financial HQ: money records, budgets, savings goals and transparent calculators. Educational only:
// no bank connections, no payments, no investment recommendations.
import { get, esc, on, $, $$, fmtDate, badge, bar, todayISO, openForm, crudTable, tabs, money, barChart, hBars } from '../ui.js';

const TABS = [['#/finance', 'Overview'], ['#/finance/records', 'Income & expenses'], ['#/finance/budgets', 'Budgets'], ['#/finance/savings', 'Savings goals'], ['#/finance/calculators', 'Calculators']];
const head = a => `<div class="page-head"><div><h1>Financial HQ</h1><div class="sub">Financial literacy and simple money tracking. Educational, not financial advice.</div></div>
  <div class="row"><button class="btn" data-addtx="Income">+ Income</button><button class="btn primary" data-addtx="Expense">+ Expense</button></div></div>${tabs(TABS, a)}`;
function bindTx(view, rr) { on(view, '[data-addtx]', 'click', (e, t) => openForm('transactions', { defaults: { date: todayISO(), kind: t.dataset.addtx }, onSaved: rr })); }

export async function render(view, parts) {
  const t = parts[0] || '';
  const rr = () => render(view, parts);
  if (t === 'records') { view.innerHTML = head('#/finance/records') + '<div class="panel" data-t></div>'; bindTx(view, rr); return crudTable($('[data-t]', view), 'transactions', { defaults: { date: todayISO() }, columns: ['date', 'kind', 'amount', 'category', 'note'] }); }
  if (t === 'budgets') { view.innerHTML = head('#/finance/budgets') + '<div class="panel" data-t></div>'; bindTx(view, rr); return crudTable($('[data-t]', view), 'budgets', { defaults: { month: todayISO().slice(0, 7) }, columns: ['month', 'category', 'limit_amount'], empty: 'Set a monthly limit for categories you want to watch. Category names must match the expense categories.' }); }
  if (t === 'savings') return savings(view, rr);
  if (t === 'calculators') return calculators(view);
  const month = sessionStorage.getItem('planner.finMonth') || todayISO().slice(0, 7);
  const s = await get('/finance/summary?month=' + month);
  view.innerHTML = head('#/finance') + `<div class="row" style="margin-bottom:12px"><label class="small">Month <input type="month" value="${month}" data-month></label></div>
    ${s.has_data ? `<div class="stats" style="margin-bottom:16px"><div class="stat"><div class="v">${money(s.income)}</div><div class="l">Income</div></div><div class="stat"><div class="v">${money(s.expense)}</div><div class="l">Expenses</div></div>
      <div class="stat"><div class="v" style="color:${s.net < 0 ? 'var(--bad)' : 'var(--ok)'}">${money(s.net)}</div><div class="l">Net</div></div><div class="stat"><div class="v">${s.income ? Math.round(100 * s.net / s.income) + '%' : '—'}</div><div class="l">Savings rate</div></div></div>
    <div class="grid g2"><div class="panel"><h2>Spending by category</h2>${s.by_category.map(c => `<div style="margin-bottom:8px"><div class="row between small"><span>${esc(c.category)}</span><span>${money(c.total)}${c.budget ? ` / ${money(c.budget)}` : ''}</span></div>${c.budget ? bar(Math.round(100 * c.total / c.budget), c.total > c.budget ? '' : 'ok') + (c.total > c.budget ? '<span class="small" style="color:var(--bad)">over budget</span>' : '') : bar(Math.round(100 * c.total / (s.expense || 1)))}</div>`).join('') || '<div class="empty">No expenses this month.</div>'}</div>
      <div class="panel"><h2>Monthly trend</h2>${barChart({ labels: s.trend.map(x => x.month), series: [{ name: 'Income', values: s.trend.map(x => x.income), color: '#22a06b' }, { name: 'Expense', values: s.trend.map(x => x.expense), color: '#e5484d' }], yFmt: v => '₹' + v })}</div></div>`
      : `<div class="panel"><div class="empty-big"><h3>No money records for ${esc(month)}</h3><p>Record pocket money, earnings and spending to see where your money goes. Nothing connects to a bank; you enter everything yourself.</p></div></div>`}`;
  bindTx(view, rr);
  on(view, '[data-month]', 'change', (e, t) => { sessionStorage.setItem('planner.finMonth', t.value); rr(); });
}

async function savings(view, rr) {
  const goals = await get('/data/savings_goals');
  view.innerHTML = head('#/finance/savings') + `<div class="toolbar"><div class="grow"></div><button class="btn primary sm" data-new>+ Savings goal</button></div>
    ${goals.length ? `<div class="grid g3">${goals.map(g => { const p = g.target_amount ? Math.round(100 * g.saved_amount / g.target_amount) : 0; const months = g.target_date ? Math.max(1, Math.round((new Date(g.target_date) - new Date()) / (30.44 * 864e5))) : null; const need = months ? (g.target_amount - g.saved_amount) / months : null;
      return `<div class="panel" data-id="${g.id}"><div class="panel-head"><h2>${esc(g.name)}</h2>${badge(g.kind)}</div>${bar(p, 'ok')}<div class="small" style="margin-top:6px"><b>${money(g.saved_amount)}</b> of ${money(g.target_amount)} (${p}%)</div>
      ${g.target_date ? `<div class="muted small">By ${fmtDate(g.target_date, { year: true })}${need > 0 ? ` · needs about ${money(Math.ceil(need))}/month` : ''}</div>` : ''}<button class="btn sm" data-edit style="margin-top:8px">Update</button></div>`; }).join('')}</div>`
      : `<div class="panel"><div class="empty-big"><h3>No savings goals</h3><p>Common first goals: a small emergency fund, a laptop upgrade, or exam and college application fees.</p></div></div>`}`;
  bindTx(view, rr);
  on(view, '[data-new]', 'click', () => openForm('savings_goals', { onSaved: rr }));
  on(view, '[data-edit]', 'click', (e, t) => openForm('savings_goals', { row: goals.find(g => g.id === Number(t.closest('[data-id]').dataset.id)), onSaved: rr }));
}

// ---------------------------------------------------------------- calculators
const CALCS = [
  { id: 'si', name: 'Simple interest', inputs: [['p', 'Principal (₹)', 10000], ['r', 'Annual rate (%)', 7], ['t', 'Time (years)', 3]],
    calc: ({ p, r, t }) => { const i = p * r * t / 100; return [['Interest', money(i)], ['Total amount', money(p + i)]]; },
    formula: 'SI = P × R × T / 100;  Amount = P + SI', assume: 'Interest is calculated only on the original principal.' },
  { id: 'ci', name: 'Compound interest', inputs: [['p', 'Principal (₹)', 10000], ['r', 'Annual rate (%)', 7], ['t', 'Time (years)', 5], ['n', 'Compounding per year', 4]],
    calc: ({ p, r, t, n }) => { const a = p * Math.pow(1 + r / 100 / n, n * t); return [['Final amount', money(a)], ['Interest earned', money(a - p)]]; },
    formula: 'A = P × (1 + R/(100·n))^(n·T)', assume: 'Constant rate; no withdrawals, fees or taxes.' },
  { id: 'emi', name: 'Loan EMI & total repayment', inputs: [['p', 'Loan amount (₹)', 500000], ['r', 'Annual interest rate (%)', 9], ['m', 'Tenure (months)', 60]],
    calc: ({ p, r, m }) => { const i = r / 1200; const emi = i ? p * i * Math.pow(1 + i, m) / (Math.pow(1 + i, m) - 1) : p / m; return [['Monthly EMI', money(emi)], ['Total repayment', money(emi * m)], ['Total interest', money(emi * m - p)]]; },
    formula: 'EMI = P × i × (1+i)^n / ((1+i)^n − 1),  i = annual rate / 12 / 100,  n = months', assume: 'Fixed rate reducing-balance loan; processing fees, insurance and prepayments are not included.' },
  { id: 'sg', name: 'Savings growth (monthly deposits)', inputs: [['d', 'Monthly deposit (₹)', 1000], ['r', 'Expected annual return (%)', 6], ['y', 'Years', 5], ['s', 'Starting amount (₹)', 0]],
    calc: ({ d, r, y, s }) => { const i = r / 1200, n = y * 12; const fv = s * Math.pow(1 + i, n) + (i ? d * (Math.pow(1 + i, n) - 1) / i : d * n); return [['Final value', money(fv)], ['Total deposited', money(s + d * n)], ['Growth', money(fv - s - d * n)]]; },
    formula: 'FV = S(1+i)^n + D × ((1+i)^n − 1) / i,  i = rate/12/100', assume: 'Returns are an assumption, not a prediction. Real returns vary and can be negative; deposits at month end.' },
  { id: 'inf', name: 'Inflation-adjusted value', inputs: [['a', 'Amount today (₹)', 100000], ['r', 'Inflation rate (%/yr)', 6], ['y', 'Years', 10]],
    calc: ({ a, r, y }) => { const f = Math.pow(1 + r / 100, y); return [['Cost of the same things in future', money(a * f)], ['Today\'s amount, in today\'s value after Y years', money(a / f)]]; },
    formula: 'Future cost = A × (1 + r)^Y;  Real value = A / (1 + r)^Y', assume: 'A constant average inflation rate; actual inflation differs by year and by item (education often rises faster).' },
  { id: 'profit', name: 'Revenue, gross & net profit, margin', inputs: [['units', 'Units sold', 100], ['price', 'Price per unit (₹)', 200], ['cogs', 'Direct cost per unit (₹)', 120], ['opex', 'Other expenses (₹)', 3000]],
    calc: ({ units, price, cogs, opex }) => { const rev = units * price, gp = rev - units * cogs, np = gp - opex; return [['Revenue', money(rev)], ['Gross profit', money(gp)], ['Gross margin', rev ? (100 * gp / rev).toFixed(1) + '%' : '—'], ['Net profit', money(np)], ['Net margin', rev ? (100 * np / rev).toFixed(1) + '%' : '—']]; },
    formula: 'Revenue = units × price;  Gross profit = Revenue − units × direct cost;  Net profit = Gross profit − other expenses;  Margin = profit / revenue', assume: 'Taxes, refunds and unpaid invoices are ignored. Profit is not the same as cash in hand.' },
  { id: 'be', name: 'Break-even point', inputs: [['fixed', 'Fixed costs (₹)', 20000], ['price', 'Price per unit (₹)', 250], ['var', 'Variable cost per unit (₹)', 150]],
    calc: ({ fixed, price, var: v }) => { const cm = price - v; if (cm <= 0) return [['Result', 'Price must exceed variable cost, otherwise you never break even.']]; const u = fixed / cm; return [['Contribution per unit', money(cm)], ['Break-even units', Math.ceil(u).toLocaleString('en-IN')], ['Break-even revenue', money(Math.ceil(u) * price)]]; },
    formula: 'Break-even units = Fixed costs / (Price − Variable cost per unit)', assume: 'Costs and price stay constant at all volumes.' },
];
function calculators(view) {
  view.innerHTML = head('#/finance/calculators') + `<div class="callout" style="margin-bottom:14px">Calculators show the formula and assumptions behind every result. They are learning tools, not financial advice or predictions.</div>
    <div class="grid g2">${CALCS.map(c => `<div class="panel" data-calc="${c.id}"><h2>${esc(c.name)}</h2>
      <div class="form" style="margin-bottom:10px">${c.inputs.map(([k, l, v]) => `<label class="f"><span>${esc(l)}</span><input type="number" step="any" data-k="${k}" value="${v}"></label>`).join('')}</div>
      <div data-out class="kv small"></div><div class="formula" style="margin-top:10px">${esc(c.formula)}</div><div class="muted small" style="margin-top:6px">Assumptions: ${esc(c.assume)}</div></div>`).join('')}</div>`;
  bindTx(view, () => calculators(view));
  const run = el => {
    const c = CALCS.find(x => x.id === el.dataset.calc);
    const v = Object.fromEntries($$('[data-k]', el).map(i => [i.dataset.k, parseFloat(i.value)]));
    const bad = Object.entries(v).find(([, x]) => !isFinite(x) || x < 0);
    $('[data-out]', el).innerHTML = bad ? `<div style="grid-column:1/-1;color:var(--bad)">Enter non-negative numbers in every field.</div>` : c.calc(v).map(([k, x]) => `<div>${esc(k)}</div><div><b>${esc(x)}</b></div>`).join('');
  };
  $$('[data-calc]', view).forEach(run);
  on(view, '[data-k]', 'input', (e, t) => run(t.closest('[data-calc]')));
}
