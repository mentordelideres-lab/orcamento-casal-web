// Compras parceladas, mês a mês. Cada compra tem uma linha do tempo: a parcela 3 de setembro, a 4 de outubro...
// Junta o que a pessoa parcelou no app com o que veio escrito no extrato ou na fatura ("LOJA 03/10", "EMPRESTIMO PARC 05/24").
import { html, useState, useRef, Icon, IconBtn, cx } from './ui.js';
import { get, openSheet } from './store.js';
import { today, diff, cap, monthDays, fmt } from './dates.js';
import { brl } from './model.js';
import { plain, parcelaDe, financia } from './leitor.js';
import { nome } from './papel.js';
import { buzz } from './fx.js';
import { step, nameM, monthsWith } from './contas.js';

const p2 = n => String(n).padStart(2, '0'), r2 = v => Math.round(v * 100) / 100, plu = (n, a, b) => `${n} ${n === 1 ? a : b}`, soma = L => r2(L.reduce((a, x) => a + x.v, 0));
const diaEm = (m, d) => `${m}-${p2(Math.min(d, monthDays(+m.slice(0, 4), +m.slice(5) - 1)))}`, dist = (a, b) => (+a.slice(0, 4) - +b.slice(0, 4)) * 12 + +a.slice(5) - +b.slice(5);
// O banco às vezes muda o nome da loja de uma fatura para a outra ("MasterStore", "MasterStore MA").
const parente = (a, b) => a === b || a.startsWith(b + ' ') || b.startsWith(a + ' ') || (a.split(' ')[0].length > 4 && a.split(' ')[0] === b.split(' ')[0]);

// Uma entrada por compra: { t, of, v, dia, vi: { 3: { m, d, v, i } }, ult: última parcela vista, some: parou de aparecer }.
let memo = {};
export function compras(S) {
  const sig = Object.values(S.spend).map(d => d.rows); if (memo.n === today() && memo.s?.length === sig.length && sig.every((x, i) => x === memo.s[i])) return memo.L;
  const now = today().slice(0, 7), T = [], G = {}, lote = {}, ms = monthsWith(S), bate = (a, b, folga) => Math.abs(a - b) < .06 || (folga && Math.abs(a / b - 1) < .15);
  const poe = (c, x) => { c.vi[x.a] = { m: x.m, d: x.r.d, v: x.r.v, i: x.r.i }; if (!c.ult || x.a > c.ult) { c.ult = x.a; c.v = x.r.v; c.t = x.t; } if (x.r.o) c.o = x.r.o; if (x.r.cf) c.cf = x.r.cf; c.nk.add(x.k); if (x.r.im && !x.r.ex) c.im.add(x.r.im); };
  for (const m of ms) {
    let R = []; for (const r of S.spend[m].rows) { if (r.k !== 'out' || r.b) continue; if (r.g) { (G[r.g] ||= []).push(r); continue; } const q = parcelaDe(r); if (q) R.push({ r, m, a: q.a, of: q.of, t: nome(q.t), k: plain(q.t), ini: step(m, 1 - q.a), fin: financia(r.t) || q.of > 24 }); }
    const serve = (c, x) => c.of === x.of && !c.vi[x.a] && c.ex === !!x.r.ex; // primeiro a data da compra, que não muda; depois nome, valor e mês em que começou
    R = R.filter(x => { const c = x.r.o && T.find(c => serve(c, x) && c.o === x.r.o && bate(c.v, x.r.v) && [...c.nk].some(k => parente(k, x.k))); if (c) poe(c, x); return !c; });
    R = R.filter(x => { const c = T.find(c => serve(c, x) && c.nk.has(x.k) && Math.abs(dist(c.ini, x.ini)) <= 1 && bate(c.v, x.r.v, x.fin)); if (c) poe(c, x); return !c; });
    for (const x of R) { const c = { of: x.of, ini: x.ini, ex: !!x.r.ex, vi: {}, ult: 0, nk: new Set(), im: new Set(), k: `${x.k}|${x.of}|${x.r.i}` }; poe(c, x); T.push(c); }
  }
  // Fatura antiga não guardava o cartão: uma parcela que continua em outra fatura diz qual é.
  for (let v = 0; v < 3; v++) for (const c of T) { const cf = c.cf || [...c.im].map(i => lote[i]).find(Boolean); if (cf) { c.cf = cf; c.im.forEach(i => lote[i] ||= cf); } }
  const org = r => r.ex ? 'ex' : r.cf || lote[r.im] || '', tem = {}; for (const m of ms) if (m <= step(now, 1)) for (const r of S.spend[m].rows) if (!r.g && !r.b) (tem[org(r)] ||= new Set()).add(m);
  for (const c of T) { c.org = c.ex ? 'ex' : c.cf || ''; c.tem = tem[c.org] || new Set(); c.some = [...c.tem].filter(m => m > c.vi[c.ult].m).length > 1; c.dia = +c.vi[c.ult].d.slice(8); }
  for (const [g, a] of Object.entries(G)) { a.sort((x, y) => x.d < y.d ? -1 : 1); const vi = {}; a.forEach((r, j) => vi[j + 1] = { m: r.d.slice(0, 7), d: r.d, v: r.v, i: r.i }); T.push({ k: g, g, t: a[0].t, of: a.length, v: a[0].v, ult: a.length, vi, dia: +a[0].d.slice(8), tem: new Set() }); }
  memo = { s: sig, n: today(), L: T }; return T;
}
// Em que mês cai a parcela n. A que não foi vista sai da vizinha mais próxima. Sem mês: a compra parou de aparecer.
export function cai(c, n) {
  if (c.vi[n]) return c.vi[n]; if (n > c.ult) { if (c.some) return null; const u = c.vi[c.ult], m = step(u.m, n - c.ult); return { m, d: diaEm(m, c.dia), v: c.v, prev: true }; }
  const p = Object.keys(c.vi).map(Number).filter(k => k > n)[0], m = step(c.vi[p].m, n - p); return { m, d: diaEm(m, c.dia), v: c.vi[p].v, prev: true };
}
export const linha = c => Array.from({ length: c.of }, (_, j) => ({ n: j + 1, ...(cai(c, j + 1) || {}) })).filter(x => x.m);
// As parcelas de um mês, com o que ainda falta depois dele.
export const noMes = (S, m) => compras(S).flatMap(c => { const L = linha(c); return L.filter(x => x.m === m).map(x => { const dep = L.filter(y => y.n > x.n); return { ...x, c, dep, falta: soma(dep), fim: (dep[dep.length - 1] || x).m }; }); }).sort((a, b) => b.dep.length - a.dep.length || b.v - a.v);
// O que está em aberto hoje. at: as próximas, uma por mês, a partir da última que o app viu.
export function parcelas(S) {
  const n = today(), now = n.slice(0, 7), L = [];
  for (const c of compras(S)) {
    if (c.g) { const a = linha(c), left = a.filter(x => x.d > n), x = left[0] || a[0]; L.push({ k: c.g, t: c.t, v: c.v, of: c.of, paid: c.of - left.length, left: left.length, sum: soma(left), end: a[a.length - 1].d, at: [], m: x.m, i: x.i }); continue; }
    const u = c.vi[c.ult]; if (c.some || u.m > step(now, 1)) continue; const at = []; for (let j = c.ult + 1; j <= c.of; j++) { const x = cai(c, j); if (x.d >= n) at.push({ m: x.m, n: j, d: x.d }); }
    const falta = u.d > n ? 1 : 0, left = at.length + falta; L.push({ k: c.k, t: c.t, v: c.v, of: c.of, ex: c.ex, paid: c.of - left, visto: c.ult, left, sum: r2(left * c.v), end: diaEm(step(u.m, c.of - c.ult), c.dia), at, m: u.m, i: u.i });
  }
  return L.filter(x => x.left > 0).sort((a, b) => b.sum - a.sum);
}

// ---------- tela ----------
const curto = m => / de /.test(nameM(m)) ? `${cap(nameM(m).slice(0, 3))}/${m.slice(2, 4)}` : cap(nameM(m));
const estado = (x, c, n) => x.d > n ? `prevista para ${fmt.short(x.d)}` : !x.prev ? 'paga' : c.tem.has(x.m) ? `não está ${c.ex ? 'no extrato' : 'na fatura'}` : `previsão, falta ${c.ex ? 'o extrato' : 'a fatura'}`;
function Compra({ x, m, go }) {
  const [ab, setAb] = useState(false), [td, setTd] = useState(false), n = today(), { c } = x, L = linha(c), N = Math.min(24, c.of), pos = Math.ceil(x.n / c.of * N), est = estado(x, c, n);
  return html`<li><button type="button" aria-expanded=${ab ? 'true' : 'false'} onClick=${() => { buzz(4); setAb(!ab); }}><b>${c.t}</b><span>${brl(x.v, 2)}<${Icon} n="dir" s=${16}/></span>
      <i class="pd" role="img" aria-label=${`Parcela ${x.n} de ${c.of}`}>${Array.from({ length: N }, (_, i) => html`<u class=${i + 1 < pos ? 'on' : i + 1 === pos ? 'on ja' : ''}></u>`)}</i>
      <small><b class="ink">Parcela ${x.n} de ${c.of}</b>${x.dep.length ? `, ${x.dep.length === 1 ? 'falta 1' : `faltam ${x.dep.length}`}: ${brl(x.falta, 2)} até ${nameM(x.fim)}` : x.n < c.of ? '. Não apareceu mais depois' : ', a última'}</small>${x.prev && x.d <= n ? html`<small class="pv">${cap(est)}</small>` : null}</button>
    ${ab ? html`<div class="pab"><ol>${(td || L.length <= 13 ? L : L.slice(...(a => [a, a + 10])(Math.max(0, Math.min(L.length - 10, L.findIndex(y => y.n === x.n) - 3))))).map(y => html`<li key=${y.n} class=${cx(y.n === x.n && 'aq')}><button type="button" aria-current=${y.n === x.n ? 'true' : null} aria-label=${`Ir para ${nameM(y.m)}`} onClick=${() => go(y.m)}><span>${y.n} de ${c.of}</span><span>${cap(nameM(y.m))}<small>${estado(y, c, n)}</small></span><b>${brl(y.v, 2)}</b></button></li>`)}</ol>${L.length > 13 && !td ? html`<button type="button" class="mini" onClick=${() => setTd(true)}>Ver as ${L.length} parcelas</button>` : null}
      <p class="soft">Compra de ${brl(soma(L), 2)}${c.o ? `, feita em ${fmt.shortY(c.o)}` : ''}.</p>${x.i ? html`<button type="button" class="mini" onClick=${() => openSheet('gasto', { id: x.i, m: x.m })}>Abrir este lançamento</button>` : null}</div>` : null}</li>`;
}
export function Parcelas({ m, go }) {
  const S = get(), [tudo, setT] = useState(false), sec = useRef(null), T = compras(S); if (!T.length) return null;
  const n = today(), L = noMes(S, m), tot = soma(L), dep = soma([...new Map(L.map(x => [x.c, { v: 0 }])).keys()].map(c => ({ v: soma(linha(c).filter(y => y.m > m)) }))), fim = L.reduce((a, x) => x.fim > a ? x.fim : a, m), ult = L.filter(x => x.n === x.c.of).length, nov = L.filter(x => x.n === 1).length;
  const falta = L.filter(x => x.prev && x.d <= n), M = {}; T.forEach(c => linha(c).forEach(y => { (M[y.m] ||= []).push(y); })); const ks = Object.keys(M).sort(), de = [ks[0], step(m, -5)].sort()[1], K = []; for (let k = de > m ? m : de; k <= [ks[ks.length - 1], step(m, 6)].sort()[0] || k === m; k = step(k, 1)) K.push(k); const top = Math.max(1, ...K.map(k => soma(M[k] || [])));
  const vai = k => { go(k); requestAnimationFrame(() => requestAnimationFrame(() => sec.current?.scrollIntoView({ block: 'start' }))); }, prox = ks.find(k => k > m), ant = ks.filter(k => k < m).pop();
  return html`<section class="pcs" ref=${sec}><div class="sh"><h2>Parcelas de ${nameM(m)}</h2><div class="pnv"><${IconBtn} n="esq" label="Parcelas do mês anterior" onClick=${() => vai(step(m, -1))}/><${IconBtn} n="dir" label="Parcelas do próximo mês" onClick=${() => vai(step(m, 1))}/></div></div>
    ${L.length ? html`<p class="soft"><b class="ink">${brl(tot, 2)}</b> em ${plu(L.length, 'parcela', 'parcelas')}. ${dep ? html`Depois de ${nameM(m)} ainda faltam <b class="ink">${brl(dep, 2)}</b>, até ${nameM(fim)}.` : 'Nenhuma continua depois deste mês.'}${nov ? ` ${nov === 1 ? 'Uma começa' : `${nov} começam`} neste mês.` : ''}${ult ? ` ${ult === 1 ? 'Uma termina' : `${ult} terminam`} neste mês.` : ''}</p>
      ${falta.length && falta.length < L.length ? html`<p class="soft">${brl(soma(falta), 2)} deste total é previsão: ${falta.length === 1 ? 'uma parcela não está' : `${falta.length} parcelas não estão`} nas faturas ou extratos que você trouxe.</p>` : falta.length ? html`<p class="soft">Tudo aqui é previsão: falta trazer a fatura ou o extrato deste mês.</p>` : null}
      <ul class="parc">${L.map(x => html`<${Compra} key=${x.c.k + x.n + m} x=${x} m=${m} go=${vai}/>`)}</ul>` : html`<p class="soft">Nenhuma parcela em ${nameM(m)}.</p>${prox || ant ? html`<div class="row"><button type="button" class="btn sm ghost" onClick=${() => vai(prox || ant)}>Ver ${nameM(prox || ant)}</button></div>` : null}`}
    ${ks.length > 1 ? html`<button type="button" class="btn sm ghost" aria-expanded=${tudo ? 'true' : 'false'} onClick=${() => setT(!tudo)}>${tudo ? 'Fechar o mês a mês' : 'Ver o total mês a mês'}</button>${tudo ? html`<ul class="adl pmm">${K.map(k => { const v = soma(M[k] || []), q = (M[k] || []).length; return html`<li key=${k}><button type="button" aria-current=${k === m ? 'true' : null} onClick=${() => vai(k)}><span>${curto(k)}<small>${q ? plu(q, 'parcela', 'parcelas') : 'nenhuma'}</small></span><i class="adb" aria-hidden="true">${v ? html`<u class="fa" style=${{ width: `${v / top * 100}%` }}></u>` : null}</i><b>${v ? brl(v) : 'nada'}</b><${Icon} n="dir" s=${16}/></button></li>`; })}</ul>` : null}` : null}</section>`;
}
