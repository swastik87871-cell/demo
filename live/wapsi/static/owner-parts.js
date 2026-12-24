import { api, closeSheet, icon, toast } from './common.js';
// What the owner's pages share: who is signed in (S.me), which place is open (S.B), and the usual page pieces.
export const S = { me: null, B: null, find: '', draw: async () => { } };
export const head = (title, sub = '', btn = '') => `<header class="title"><div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${btn ? `<div class="acts">${btn}</div>` : ''}</header>`;
export const card = (title, body, side = '', kind = '') => `<section class="card ${kind}"><div class="cap"><h2>${title}</h2>${side}</div>${body}</section>`;
export const none = (say, i = 'check', btn = '') => `<div class="empty">${icon(i)}<p>${say}</p>${btn}</div>`;
export const form = (name, title, body, btn = 'Save', more = '') => `<form data-form="${name}">${title ? `<h2>${title}</h2>` : ''}${body}<p class="err" role="alert"></p><div class="acts"><button class="btn go">${btn}</button>${more}</div></form>`;
export const area = (label, name, value, attrs = '', help = '') => `<label class="f"><span>${label}</span><textarea name="${name}" ${attrs}>${value}</textarea>${help ? `<small>${help}</small>` : ''}</label>`;
export const since = n => n === null ? 'Never visited' : n === 0 ? 'Today' : n === 1 ? 'Yesterday' : `${n} days ago`;
export const many = (n, one, more) => `${n} ${n === 1 ? one : more}`;
export const post = async (path, body, say) => { await api(path, body); closeSheet(); if (say) toast(say); await S.draw(); };
export const fromNow = (at, opt) => new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', ...opt }).format(at * 1000);
export const paidBy = '<fieldset class="f"><legend>Paid by</legend><div class="pills">' + [['cash', 'Cash'], ['upi', 'UPI'], ['card', 'Card']].map(([k, say], i) => `<label class="pill"><input type="radio" name="method" value="${k}" ${i ? '' : 'checked'}>${say}</label>`).join('') + '</div></fieldset>';
