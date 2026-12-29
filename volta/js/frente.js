// O que um extrato diz dos próximos meses: parcelas em andamento, contas que se repetem e o que está agendado.
// Parcela só vale com o número escrito. Conta que se repete é sugestão, e a pessoa marca o que quer levar.
import { html, Icon, Check, cx } from './ui.js';
import { today, fmt } from './dates.js';
import { brl, ALL } from './model.js';
import { plain, catOf, parcelaDe, ehFatura } from './leitor.js';
import { nome } from './papel.js';
import { step, nameM, COR, adiante } from './contas.js';
import { parcelas } from './parcelas.js';

const p2 = n => String(n).padStart(2, '0'), r2 = v => Math.round(v * 100) / 100, plu = (n, a, b) => `${n} ${n === 1 ? a : b}`;
const AUTO = /\b(deb(ito)?\.? ?(aut(om(atico)?)?|em conta|autorizado)|da\b(?= )|deb\.? ?cta)\b/, CONTA = /\b(aluguel|condominio|energia|enel|cemig|copel|cpfl|equatorial|celpe|coelba|cosern|energisa|light|agua|esgoto|sabesp|cagece|sanepar|copasa|embasa|comgas|internet|vivo|claro|tim|telefonica|seguro|unimed|hapvida|amil|bradesco saude|sulamerica|plano de saude|mensalidade|escola|colegio|faculdade|universidade|academia|smart ?fit|netflix|spotify|disney|globoplay|iptu|tarifa|cesta|pacote de? ?serv\w*|anuidade|previdencia|diarista)\b/;
const VAZIO = /\b(pix|ted|doc|transf\w*|enviad[oa]|para|pagto|pagamento|pago|pag|deb\w*|aut\w*|em|conta|cta|boleto|tit\w*|compra|cartao|visa|elo|rshop|int|internet banking|da|de|do)\b/g;
const chave = t => plain(t).replace(/\d+/g, ' ').replace(/[^a-z ]/g, ' ').replace(VAZIO, ' ').replace(/\s+/g, ' ').trim() || plain(t).replace(/[^a-z]+/g, ' ').trim();
const casa = (a, b) => { const x = chave(a).split(' ').filter(w => w.length > 2), y = chave(b).split(' '); return x.some(w => y.includes(w)); };

// Conta do dia 30 que caiu no dia 2, por causa do fim de semana, ainda é a do mês anterior.
const vira = ms => { for (const m of Object.keys(ms).sort()) { const a = step(m, -1), l = ms[m]; if (l.length < 2 || ms[a]) continue; const i = l.findIndex(r => +r.d.slice(8) < 5 && l.some(o => o !== r && +o.d.slice(8) > 20 && Math.abs(o.v / r.v - 1) < .4)); if (i >= 0) ms[a] = l.splice(i, 1); } };
const vezes = ds => { let b = ds[ds.length - 1]; for (const d of ds) if (ds.filter(x => x === d).length > ds.filter(x => x === b).length) b = d; return b; }; // o dia mais comum; no empate, o último

// rows: saídas do arquivo. Junta com o que já está no app para contar em quantos meses cada uma apareceu.
export function fixos(S, rows) {
  const G = {}, add = (r, novo) => { const k = chave(r.t); if (!k) return; const g = G[k] ||= { k, ms: {}, novo: false }; (g.ms[r.d.slice(0, 7)] ||= []).push(r); g.novo ||= novo; };
  rows.forEach(r => add(r, true)); Object.values(S.spend).forEach(d => (d.rows || []).forEach(r => { if (r.k === 'out' && !r.g && !r.b && !parcelaDe(r)) add(r, false); }));
  const out = [], ult = rows.reduce((a, r) => r.d > a ? r.d : a, '').slice(0, 7);
  for (const g of Object.values(G)) {
    if (!g.novo) continue; vira(g.ms); const M = Object.keys(g.ms).sort(), L = M.map(m => g.ms[m]), u = L[L.length - 1], r = u[0], um = L.every(l => new Set(l.map(x => x.v + x.d)).size === 1), vs = L.map(l => l[0].v), v = r.v, c = r.c || catOf(r.t), p = plain(r.t);
    if (!um || M[M.length - 1] < step(ult, -1)) continue;
    const igual = vs.every(x => Math.abs(x / v - 1) < .002), perto = vs.every(x => Math.abs(x / v - 1) < .4), auto = AUTO.test(p), conta = CONTA.test(p) || c === 'Casa e contas' || c === 'Assinaturas';
    const avulso = /^(Mercado|Comer fora|Transporte|Compras|Lazer e viagens|Pets)$/.test(c) || (c === 'Saúde' && !conta); if (avulso && !auto && !conta) continue; // toda ida ao mercado se repete, mas não é conta
    const seguidos = M.length > 1 && M.slice(1).every((m, i) => m <= step(M[i], 2)), visto = seguidos && (igual || (perto && (auto || conta))); if (!visto && !((auto || conta) && M.length === 1)) continue;
    const l = S.moneyL.find(l => l.kind === 'out' && l.months.length && Math.abs((l.amount || 0) / v - 1) < .4 && (plain(l.name) === plain(nome(r.t)) || casa(l.name, r.t)));
    if (l?.day) continue; // já está nas contas com vencimento
    out.push({ k: g.k, t: nome(r.t), v: r2(igual ? v : vs.reduce((a, b) => a + b, 0) / vs.length), varia: !igual, day: vezes(L.map(l => +l[0].d.slice(8))), n: M.length, visto, auto, linha: l?.id || '', raw: r.t });
  }
  return out.sort((a, b) => b.visto - a.visto || b.v - a.v);
}
const desde = ult => { const a = step(today().slice(0, 7), -1); return ult > a ? ult : a; }; // extrato antigo: o que vem começa no mês de hoje
const mesesDe = (y, ult) => { const a = +ult.slice(0, 4), m = +ult.slice(5) - 1; return y > a ? ALL : y === a ? ALL.filter(i => i > m) : []; };
export function leFrente(S, go) { // go: itens marcados na conferência
  const out = go.filter(x => x.K === 'gasto' && x.k === 'out' && x.ex), n = today(), ult = go.reduce((a, x) => x.d <= n && x.d > a ? x.d : a, '').slice(0, 7) || n.slice(0, 7), par = [], solto = [];
  for (const x of out) { const q = parcelaDe(x); if (!q) { if (!x.ag && !ehFatura(x.t)) solto.push(x); continue; } const k = plain(q.t), o = par.find(o => o.k === k && o.of === q.of && (o.a - q.a === (+o.d.slice(0, 4) - +x.d.slice(0, 4)) * 12 + +o.d.slice(5, 7) - +x.d.slice(5, 7)) && o.a !== q.a); if (!o) par.push({ ...q, k, t: nome(q.t), v: x.v, d: x.d }); else if (q.a > o.a) Object.assign(o, { a: q.a, v: x.v, d: x.d }); }
  par.sort((a, b) => (b.of - b.a) * b.v - (a.of - a.a) * a.v);
  return { ult, par, fixo: mesesDe(S.cfg.year, desde(ult)).length ? fixos(S, solto) : [], ag: out.filter(x => x.ag && !parcelaDe(x)).sort((a, b) => a.d < b.d ? -1 : 1), de: out.length };
}
export function gravaFixos(S, F, on, uid) { // contas marcadas viram linha do plano, com dia de vencimento
  const y = S.cfg.year, months = mesesDe(y, desde(F.ult)), at = Date.now();
  return F.fixo.filter(x => on(x)).map((x, i) => { const o = x.linha && S.raw.money[x.linha]; return o ? ['money', x.linha, { ...o, day: x.day, dayAt: today() }] : ['money', uid() + 'f' + i, { kind: 'out', name: x.t, amount: x.v, months, year: y, day: x.day, dayAt: today(), fx: 1, at: at + i }]; });
}
const curtoM = m => / de /.test(nameM(m)) ? `${nameM(m).slice(0, 3)}/${m.slice(2, 4)}` : nameM(m);
const marcado = (f, x) => f.fix?.[x.k] ?? (x.visto || x.auto);
export const escolhe = f => x => marcado(f, x);
export function Repete({ F, f, set }) { const on = escolhe(f); return F.fixo.length ? html`<h4><i class="fb"></i>Contas que se repetem</h4><p class="soft">Marque as que saem todo mês. Elas entram nas suas contas com o dia de vencimento.</p><ul class="prvl cx">${F.fixo.map(x => { const s = on(x); return html`<li key=${x.k} class=${cx(!s && 'off')}><${Check} on=${s} label=${`${x.t} se repete todo mês`} onClick=${() => set({ fix: { ...(f.fix || {}), [x.k]: !s } })}/><div><b>${x.t}</b><small>dia ${x.day}, ${x.visto ? `apareceu em ${x.n} meses` : x.auto ? 'débito automático' : 'só vi uma vez: confirme'}${x.varia ? ', valor médio' : ''}</small></div><span><b>${brl(x.v, 2)}</b></span></li>`; })}</ul>` : null; }
export function Previa({ F, f, set, fatura }) {
  const on = escolhe(f), M = Array.from({ length: 6 }, (_, i) => step(desde(F.ult), i + 1)).map((m, i) => ({ m, parcela: F.par.reduce((a, x) => a + (step(x.d.slice(0, 7), x.of - x.a) >= m ? x.v : 0), 0), conta: F.fixo.filter(on).reduce((a, x) => a + x.v, 0), agendado: F.ag.filter(x => x.d.slice(0, 7) === m).reduce((a, x) => a + x.v, 0) })).map(x => ({ ...x, t: x.parcela + x.conta + x.agendado })), top = Math.max(...M.map(x => x.t)), viva = F.par.filter(x => x.a < x.of), fim = F.par.length - viva.length;
  if (!F.de) return null; const nada = !viva.length && !F.fixo.length && !F.ag.length;
  return html`<section class="prv" aria-label="O que vem nos próximos meses"><h3>O que vem nos próximos meses</h3>
    ${nada ? html`<p>Este extrato não traz parcela numerada, conta que se repete nem lançamento agendado. Por isso não dá para dizer quanto dos próximos meses já está comprometido.</p>` : null}
    ${top > 0 ? html`<ul class="adl prvm">${M.map(x => html`<li key=${x.m}><div><span>${curtoM(x.m)}</span><i class="adb" aria-hidden="true">${COR.map(([k, , c]) => x[k] > 0 ? html`<u class=${c} style=${{ width: `${x[k] / top * 100}%` }}></u>` : null)}</i><b>${x.t ? brl(x.t) : 'nada'}</b></div></li>`)}</ul>` : null}
    ${viva.length ? html`<h4><i class="fa"></i>Parcelas</h4>${F.ult < desde(F.ult) ? html`<p class="soft">Contadas até ${nameM(F.ult)}, o último mês deste extrato.</p>` : null}<ul class="prvl">${viva.map(x => html`<li key=${x.k + x.d}><div><b>${x.t}</b><small>${plu(x.a, 'paga', 'pagas')} de ${x.of}, ${x.of - x.a === 1 ? 'falta 1' : `faltam ${x.of - x.a}`}, até ${nameM(step(x.d.slice(0, 7), x.of - x.a))}</small><i class="pd" aria-hidden="true">${Array.from({ length: Math.min(24, x.of) }, (_, i) => html`<u class=${i < x.a / x.of * Math.min(24, x.of) ? 'on' : ''}></u>`)}</i></div><span><b>${brl(x.v, 2)}</b><small>ainda ${brl((x.of - x.a) * x.v)}</small></span></li>`)}</ul>` : null}${fim ? html`<p class="soft">${plu(fim, 'parcelamento terminou', 'parcelamentos terminaram')} neste extrato.</p>` : null}
    <${Repete} F=${F} f=${f} set=${set}/>
    ${F.ag.length ? html`<h4><i class="fc"></i>Agendados</h4><ul class="prvl">${F.ag.map(x => html`<li key=${x.t + x.d}><div><b>${nome(x.t)}</b><small>dia ${+x.d.slice(8)} de ${nameM(x.d.slice(0, 7))}</small></div><span><b>${brl(x.v, 2)}</b></span></li>`)}</ul>` : null}
    <${Pagas} P=${fatura}/></section>`;
}

// Pagamentos de fatura no extrato: quais já têm as compras aqui e quais ainda não. P: [{ d, v, ok }]
export function Pagas({ P }) {
  if (!P?.length) return null; const f = P.filter(x => !x.ok), n = P.length, ok = n - f.length;
  return html`<div class="note pgs"><p><b>${plu(n, 'pagamento de fatura', 'pagamentos de fatura')} no extrato.</b> ${ok ? `${ok === n ? (n === 1 ? 'As compras dele já estão aqui' : 'As compras de todos já estão aqui') : `${ok} já ${ok === 1 ? 'tem' : 'têm'} as compras aqui`}, então não ${ok === 1 ? 'conta' : 'contam'} duas vezes.` : ''} ${f.length ? `${ok ? (f.length === 1 ? 'Falta esta fatura' : 'Faltam estas faturas') : 'Traga também a fatura'}: ${ok && f.length > 1 ? 'nelas' : 'é nela que'} estão as compras e as parcelas do cartão. Até lá, ${f.length === 1 ? 'ela conta' : 'cada uma conta'} como um valor só.` : ''}</p>${f.length ? html`<ul>${f.slice(-24).map(x => html`<li key=${x.d + x.v}><span>paga em ${fmt.shortY(x.d)}</span><b>${brl(x.v, 2)}</b></li>`)}</ul>` : null}</div>`;
}
// Como ficam os próximos meses com o que está sendo trazido. S já com os lançamentos novos.
export function Vem({ S }) {
  const P = parcelas(S), M = Array.from({ length: 6 }, (_, i) => adiante(S, step(today().slice(0, 7), i + 1), P)), top = Math.max(...M.map(x => x.total)); if (!P.length && !top) return null; const show = P.slice(0, 8);
  return html`<section class="prv" aria-label="O que vem nos próximos meses"><h3>O que vem nos próximos meses</h3>
    ${top > 0 ? html`<ul class="adl prvm">${M.map(x => html`<li key=${x.m}><div><span>${curtoM(x.m)}</span><i class="adb" aria-hidden="true">${COR.map(([k, , c]) => x[k] > 0 ? html`<u class=${c} style=${{ width: `${x[k] / top * 100}%` }}></u>` : null)}</i><b>${x.total ? brl(x.total) : 'nada'}</b></div></li>`)}</ul>` : null}
    ${P.length ? html`<h4><i class="fa"></i>Parcelas em aberto</h4><ul class="prvl">${show.map(x => html`<li key=${x.k}><div><b>${x.t}</b><small>${x.paid} de ${x.of} pagas, ${x.left === 1 ? 'falta 1' : `faltam ${x.left}`}, até ${nameM(x.end.slice(0, 7))}</small></div><span><b>${brl(x.v, 2)}</b><small>ainda ${brl(x.sum)}</small></span></li>`)}</ul>${P.length > 8 ? html`<p class="soft">E mais ${P.length - 8}, que você vê em Dinheiro.</p>` : null}` : null}</section>`;
}
