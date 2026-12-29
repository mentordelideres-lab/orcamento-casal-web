// O mês em detalhe: contas com vencimento, parcelas, limites, previsão de fechamento, reserva e planilha.
// As contas saem do plano do ano (linhas com dia de vencimento). O que foi pago é um lançamento de verdade.
import { html, useState, Num, Icon, IconBtn, Check, Bar, cx, Sheet, Text, useDraft } from './ui.js';
import { get, write, cfg, patch, openSheet, closeSheet, toast } from './store.js';
import { MON, MONTHS, today, diff, fmt, cap, monthDays } from './dates.js';
import { brl, num, parseNum, spent, cash, uid } from './model.js';
import { CATS, catOf, plain, parcelaDe, financia } from './leitor.js';
import { nome } from './papel.js';
import { buzz } from './fx.js';

const p2 = n => String(n).padStart(2, '0'), nice = v => { const e = v >= 1000 ? 50 : v >= 100 ? 10 : 5; return Math.max(e, Math.round(v / e) * e); };
export const step = (m, n) => { const k = +m.slice(0, 4) * 12 + +m.slice(5) - 1 + n; return `${Math.floor(k / 12)}-${p2(k % 12 + 1)}`; };
export const nameM = (m, y = get().cfg.year) => MONTHS[+m.slice(5) - 1] + (+m.slice(0, 4) !== y ? ` de ${m.slice(0, 4)}` : '');
export const planCat = n => CATS.find(c => plain(c) === plain(n)) || catOf(n);
export const monthsWith = S => Object.keys(S.spend).filter(m => /^\d{4}-\d\d$/.test(m) && S.spend[m].rows?.length).sort();
const rowsOf = (S, m) => S.spend[m]?.rows || [], dim = m => monthDays(+m.slice(0, 4), +m.slice(5) - 1), r2 = v => Math.round(v * 100) / 100;

// ---------- contas do mês ----------
const words = t => plain(t).split(' ').filter(w => w.length > 3 && !/^(conta|pagamento|pagto|debito|parcela|seguro|plano|mensal)$/.test(w));
export function bills(S, m) {
  const mi = +m.slice(5) - 1, near = [step(m, -1), m, step(m, 1)].flatMap(k => rowsOf(S, k)), used = new Set();
  const L = S.moneyL.filter(l => l.kind === 'out' && l.day && l.year === +m.slice(0, 4) && l.months.includes(mi)).map(l => ({ id: l.id, t: l.name, v: +(l.vals?.[mi] ?? l.amount) || 0, d: `${m}-${p2(Math.min(l.day, dim(m)))}`, since: l.dayAt || '', pay: near.find(r => r.b === l.id && r.bm === m) }));
  L.forEach(b => b.pay && used.add(b.pay.i));
  for (const b of L) if (!b.pay) { const w = words(b.t), r = near.find(r => r.k === 'out' && !r.b && !r.g && !used.has(r.i) && ((Math.abs(r.v - b.v) < .02 && Math.abs(diff(r.d, b.d)) <= 5) || (w.length && r.d.slice(0, 7) === m && Math.abs(diff(r.d, b.d)) <= 10 && Math.abs(r.v / b.v - 1) < .35 && w.some(x => plain(r.t).split(' ').includes(x))))); if (r) { used.add(r.i); b.pay = r; b.auto = true; } }
  L.forEach(b => { b.late = !b.pay && b.d < today() && b.d >= b.since; });
  return L.sort((a, b) => a.d < b.d ? -1 : 1);
}
// Vencidas (até 40 dias) e as que vencem nos próximos dias.
export function dueSoon(S, days = 5) { const n = today(), m = n.slice(0, 7); return [step(m, -1), m, step(m, 1)].flatMap(k => bills(S, k)).filter(b => b.late || (!b.pay && b.d >= n && diff(n, b.d) <= days)); }
export const whenDue = d => { const n = diff(today(), d); return n < 0 ? `venceu ${n === -1 ? 'ontem' : `há ${-n} dias`}` : n === 0 ? 'vence hoje' : n === 1 ? 'vence amanhã' : `vence em ${n} dias`; };
export function pay(b) {
  const S = get(), n = today(), m = b.d.slice(0, 7), k = n.slice(0, 7), d = k === m || diff(b.d, n) <= 40 && k > m ? n : b.d, at = d.slice(0, 7), r = { i: uid(), d, t: b.t, v: r2(b.v), k: 'out', c: S.cfg.rules?.[plain(b.t)] || planCat(b.t), b: b.id, bm: m };
  write([['spend', at, { rows: [r, ...rowsOf(S, at)].sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : 0) }]], `${b.t} paga: ${brl(b.v)}.`); buzz(12);
}
export function unpay(b) { const S = get(), at = b.pay.d.slice(0, 7), rows = rowsOf(S, at).filter(r => r.i !== b.pay.i); write([['spend', at, rows.length ? { rows } : null]], `${b.t} voltou para a pagar.`); }
export const BillLine = b => { return html`<li key=${b.id + b.d} class=${cx(b.pay && 'done', b.late && 'late')}><${Check} on=${!!b.pay} label=${b.pay ? `Desmarcar ${b.t}` : `Paguei ${b.t}`} onClick=${() => b.auto ? openSheet('gasto', { id: b.pay.i, m: b.pay.d.slice(0, 7) }) : b.pay ? unpay(b) : pay(b)}/><button type="button" onClick=${() => openSheet('money', { id: b.id })}><b>${b.t}</b><small>${b.pay ? (b.auto ? `Achei no extrato, dia ${+b.pay.d.slice(8)}` : `Paga dia ${+b.pay.d.slice(8)}`) : `Dia ${+b.d.slice(8)}${b.late || b.d >= today() ? ', ' + whenDue(b.d) : ''}`}</small></button><span>${brl(b.pay?.v ?? b.v)}</span></li>`; };
export function Contas({ m }) {
  const S = get(), y = S.cfg.year, inY = +m.slice(0, 4) === y, k = !inY && m === step(`${y}-01`, -1) ? `${y}-01` : m, ahead = k !== m, L = bills(S, k), todo = L.filter(b => !b.pay), late = todo.filter(b => b.late), sum = a => a.reduce((x, b) => x + b.v, 0), no = S.moneyL.filter(l => l.kind === 'out' && !l.day && l.months.length);
  if (!inY && !ahead) return null;
  return html`<section><div class="sh"><h2>${ahead ? 'Contas de janeiro' : 'Contas do mês'}</h2><button type="button" class="btn sm ghost" onClick=${() => openSheet('money', { preset: { kind: 'out', bill: true } })}><${Icon} n="mais" s=${16}/>Nova conta</button></div>
    ${L.length ? html`<p class="soft">${todo.length ? html`${ahead ? 'Já dá para se preparar:' : todo.length === 1 ? 'Falta pagar' : `Faltam ${todo.length}, somando`} <b class="ink">${brl(sum(todo))}</b>${late.length ? html`. <b class="ov">${late.length === 1 ? 'Uma venceu' : `${late.length} venceram`}</b>` : ''}.` : 'Tudo pago neste mês.'}</p><ul class="bills">${L.map(b => html`<${BillLine} ...${b}/>`)}</ul>` : html`<p class="soft">Diga o dia em que cada conta vence e o app avisa antes.</p>`}
    ${no.length ? html`<div class="row"><button type="button" class="btn sm ghost" onClick=${() => openSheet('dias', {})}>${L.length ? `Pôr o dia em mais ${no.length}` : 'Preencher os dias de vencimento'}</button></div>` : null}</section>`;
}
// Dá o dia de vencimento a várias contas de uma vez.
export function DiasSheet() {
  const S = get(), L = S.moneyL.filter(l => l.kind === 'out' && l.months.length), [f, set] = useDraft(() => ({ d: Object.fromEntries(L.map(l => [l.id, l.day || ''])) }));
  const save = () => { const ops = L.flatMap(l => { const d = Math.round(parseNum(f.d[l.id])), v = d >= 1 && d <= 31 ? d : 0; if (v === (l.day || 0)) return []; const { id, ...x } = l; return [['money', id, { ...x, day: v, dayAt: today() }]]; }); if (ops.length) write(ops, 'Vencimentos salvos.'); closeSheet(); };
  return html`<${Sheet} title="Dia de vencimento" tone="ver" onSubmit=${save} foot=${html`<button class="btn">Salvar</button>`}><p>Só para o que tem data certa. Mercado e lazer podem ficar sem dia.</p>${L.length ? html`<ul class="its">${L.map(l => html`<li key=${l.id}><div><b>${l.name}</b><small>${brl(l.amount)}</small></div><label class="vin">dia<input name=${'dia-' + l.id} inputmode="numeric" maxlength="2" aria-label=${`Dia em que vence ${l.name}`} value=${f.d[l.id]} onInput=${e => set({ d: { ...f.d, [l.id]: e.target.value } })}/></label></li>`)}</ul>` : html`<p class="soft">Ainda não há saídas no plano. Comece adicionando uma conta.</p><button type="button" class="btn" onClick=${() => openSheet('money', { preset: { kind: 'out', bill: true } })}>Adicionar conta</button>`}<//>`;
}

// ---------- parcelas ----------
// Junta o que a pessoa parcelou no app com o que veio escrito no extrato ou na fatura ("LOJA 03/10", "EMPRESTIMO PARC 05/24").
// at: as próximas, uma por mês, a partir da última que o app viu.
const diaEm = (m, d) => `${m}-${p2(Math.min(d, dim(m)))}`;
export function parcelas(S) {
  const n = today(), now = n.slice(0, 7), G = {}, L = [];
  for (const m of Object.keys(S.spend)) for (const r of rowsOf(S, m)) if (r.g) (G[r.g] ||= []).push(r);
  for (const a of Object.values(G)) { a.sort((x, y) => x.d < y.d ? -1 : 1); const left = a.filter(r => r.d > n); L.push({ k: a[0].g, t: a[0].t, v: a[0].v, of: a.length, paid: a.length - left.length, left: left.length, sum: left.reduce((s, r) => s + r.v, 0), end: a[a.length - 1].d, at: [], m: (left[0] || a[0]).d.slice(0, 7), i: (left[0] || a[0]).i }); }
  const ms = monthsWith(S).filter(m => m <= step(now, 1)), T = []; // cada origem (extrato ou cartão) conta com os seus dois últimos meses: a fatura de um cartão não esconde a do outro
  const org = r => r.ex ? 'ex' : r.cf || ''; for (const og of new Set(ms.flatMap(m => rowsOf(S, m).map(org)))) { const ex = og === 'ex', meus = ms.filter(m => rowsOf(S, m).some(r => org(r) === og && !r.g && !r.b)); for (const m of meus.slice(-2)) for (const r of rowsOf(S, m)) { if (r.g || r.k !== 'out' || org(r) !== og) continue; const q = parcelaDe(r); if (!q) continue; const fin = financia(r.t) || q.of > 24, ini = step(m, 1 - q.a), k = plain(q.t);
    const o = T.find(o => o.k === k && o.of === q.of && o.m !== m && o.a !== q.a && (fin ? Math.abs(diff(o.ini + '-15', ini + '-15')) < 45 && Math.abs(o.v / r.v - 1) < .15 : Math.abs(o.v - r.v) < .06)), x = { k, t: q.t, v: r.v, a: q.a, of: q.of, ini, m, i: r.i, d: r.d, day: +r.d.slice(8), ex }; if (!o) T.push(x); else if (q.a > o.a) Object.assign(o, x); } }
  for (const x of T) { const at = []; for (let j = 1; j <= x.of - x.a; j++) { const m = step(x.m, j), d = diaEm(m, x.day); if (d >= n) at.push({ m, n: x.a + j, d }); } const falta = x.d > n ? 1 : 0; L.push({ ...x, t: nome(x.t), k: `${x.k}|${x.of}|${x.ini}|${x.v}|${x.i}`, paid: x.of - at.length - falta, visto: x.a, left: at.length + falta, sum: (at.length + falta) * x.v, end: diaEm(step(x.m, x.of - x.a), x.day), at }); }
  return L.filter(x => x.left > 0).sort((a, b) => b.sum - a.sum);
}
// ---------- o que já está comprometido em um mês ----------
// Só entra o que tem número: parcela, conta com vencimento e lançamento com data marcada. Mercado e lazer ficam de fora.
export function adiante(S, m, P = parcelas(S)) {
  const n = today(), y = S.cfg.year, L = [];
  for (const r of rowsOf(S, m)) if (r.k === 'out' && r.d > n) { const q = r.g ? { t: r.t, a: +(r.p || '').split('/')[0], of: +(r.p || '').split('/')[1] } : parcelaDe(r); L.push({ k: q ? 'parcela' : 'agendado', t: r.g ? r.t : nome(q?.t || r.t), v: r.v, d: r.d, n: q?.a, of: q?.of, go: ['gasto', { id: r.i, m }] }); }
  const B = +m.slice(0, 4) > y ? segue(S, m) : bills(S, m).filter(b => !b.pay);
  for (const x of P) for (const a of x.at) if (a.m === m && !B.some(b => Math.abs(b.v - x.v) < .02 && words(b.t).some(w => plain(x.t).includes(w)))) L.push({ k: 'parcela', t: x.t, v: x.v, d: a.d, n: a.n, of: x.of, prev: true, go: ['gasto', { id: x.i, m: x.m }] });
  for (const b of B) L.push({ k: 'conta', t: b.t, v: b.v, d: b.d, late: b.late, go: ['money', { id: b.id }] });
  L.sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : b.v - a.v); const sum = k => r2(L.filter(x => !k || x.k === k).reduce((a, x) => a + x.v, 0));
  return { m, L, total: sum(), parcela: sum('parcela'), conta: sum('conta'), agendado: sum('agendado') };
}
// Depois do ano do plano, a conta que se repete o ano todo continua.
const segue = (S, m) => S.moneyL.filter(l => l.kind === 'out' && l.day && l.year === S.cfg.year && (l.fx || l.months.length === 12) && l.months.includes(11)).map(l => ({ id: l.id, t: l.name, v: +(l.vals?.[11] ?? l.amount) || 0, d: diaEm(m, l.day) }));
export const rendaDe = (S, m) => { const y = S.cfg.year, p = +m.slice(0, 4) === y ? cash(S.moneyL)[+m.slice(5) - 1].in : 0; return p || avg(monthsWith(S).filter(k => k < today().slice(0, 7)).slice(-3).map(k => spent({ rows: rowsOf(S, k) }).in).filter(Boolean)); };
const quantos = x => x.n ? `parcela ${x.n} de ${x.of}, ${x.of - x.n ? `${x.of - x.n === 1 ? 'fica 1' : `ficam ${x.of - x.n}`} depois` : 'a última'}` : x.k === 'conta' ? 'conta do mês' : 'agendado';
export const Item = x => html`<li key=${x.t + x.d + x.v + (x.n || '')}><button type="button" onClick=${() => openSheet(...x.go)}><time>${+x.d.slice(8)}</time><span><b>${x.t}</b><small>${quantos(x)}</small></span><b>${brl(x.v, x.v % 1 ? 2 : 0)}</b></button></li>`;
export const COR = [['parcela', 'Parcelas', 'fa'], ['conta', 'Contas', 'fb'], ['agendado', 'Agendados', 'fc']];
export function Adiante({ m, go }) { // os próximos meses, um por linha
  const S = get(), now = today().slice(0, 7), [ab, setAb] = useState(null), [tudo, setT] = useState(false), P = parcelas(S), M = Array.from({ length: 12 }, (_, i) => adiante(S, step(now, i + 1), P)), tem = M.some(x => x.total > 0), semDia = S.moneyL.some(l => l.kind === 'out' && l.day);
  if (!tem) return monthsWith(S).length ? html`<section class="adi"><h2>Próximos meses</h2><p class="soft">Ainda não há parcelas nem contas com vencimento. Elas aparecem aqui quando você traz um extrato ou uma fatura com parcelas, ou diz o dia de cada conta.</p><div class="row"><button type="button" class="btn sm ghost" onClick=${() => openSheet('money', { preset: { kind: 'out', bill: true } })}>Adicionar conta</button><button type="button" class="btn sm ghost" onClick=${() => openSheet('gasto', {})}>Anotar compra parcelada</button></div></section>` : null;
  const V = M.slice(0, tudo ? 12 : 6), top = Math.max(1, ...V.map(x => x.total)), renda = rendaDe(S, V[0].m), K = COR.filter(([k]) => V.some(x => x[k] > 0));
  return html`<section class="adi"><h2>Próximos meses</h2><p class="soft">O que já tem data para sair${renda ? html`. ${cap(nameM(V[0].m))} começa com <b class="ink">${Math.round(V[0].total / renda * 100)}%</b> da renda comprometida` : ''}. ${semDia ? 'Mercado, lazer e outros gastos do dia a dia não entram.' : 'Diga o dia das contas da casa para elas entrarem aqui também.'}</p>
    ${K.length > 1 ? html`<ul class="flg">${K.map(([k, t, c]) => html`<li key=${k}><i class=${c}></i>${t}</li>`)}</ul>` : null}
    <ul class="adl">${V.map(x => html`<li key=${x.m}><button type="button" aria-expanded=${ab === x.m ? 'true' : 'false'} disabled=${!x.total} onClick=${() => { buzz(4); setAb(ab === x.m ? null : x.m); }}><span>${cap(nameM(x.m))}</span><i class="adb" role="img" aria-label=${K.filter(([k]) => x[k]).map(([k, t]) => `${t}: ${brl(x[k])}`).join('; ') || 'nada marcado'}>${K.map(([k, t, c]) => x[k] > 0 ? html`<u class=${c} title=${`${t}: ${brl(x[k])}`} style=${{ width: `${x[k] / top * 100}%` }}></u>` : null)}</i><b>${x.total ? brl(x.total) : 'nada'}</b>${x.total ? html`<${Icon} n="dir" s=${16}/>` : html`<span></span>`}</button>
      ${ab === x.m ? html`<div class="adx"><ul class="adi2">${x.L.map(Item)}</ul>${go && x.m !== m ? html`<button type="button" class="mini" onClick=${() => go(x.m)}>Abrir ${nameM(x.m)}</button>` : null}</div>` : null}</li>`)}</ul>
    <button type="button" class="btn sm ghost" onClick=${() => setT(!tudo)}>${tudo ? 'Ver seis meses' : 'Ver doze meses'}</button></section>`;
}
export function Parcelas() {
  const L = parcelas(get()), sum = L.reduce((a, x) => a + x.sum, 0), per = adiante(get(), step(today().slice(0, 7), 1), L).parcela; if (!L.length) return null;
  return html`<section><div class="sh"><h2>Parcelas em aberto</h2></div><p class="soft"><b class="ink">${brl(sum)}</b> já comprometidos${per ? html`, ${brl(per)} no mês que vem` : ''}.</p><ul class="parc">${L.map(x => html`<li key=${x.k}><button type="button" onClick=${() => openSheet('gasto', { id: x.i, m: x.m })}><b>${x.t}</b><span>${brl(x.v, 2)}</span><i class="pd" role="img" aria-label=${`${x.paid} de ${x.of} pagas`}>${Array.from({ length: Math.min(24, x.of) }, (_, i) => html`<u class=${i < x.paid / x.of * Math.min(24, x.of) ? 'on' : ''}></u>`)}</i><small>${x.paid} de ${x.of} pagas, ${x.left === 1 ? 'falta 1' : `faltam ${x.left}`}: ${brl(x.sum)} até ${nameM(x.end.slice(0, 7))}${x.visto && x.paid > x.visto ? `. Conta pela data: a última que vi foi a ${x.visto}, em ${nameM(x.m)}` : ''}</small></button></li>`)}</ul></section>`;
}

// ---------- como o mês fecha ----------
const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
export function closing(S, m) {
  const n = today(), now = n.slice(0, 7), y = S.cfg.year, inY = +m.slice(0, 4) === y, plan = inY ? cash(S.moneyL)[+m.slice(5) - 1] : { in: 0, out: 0 }, R = rowsOf(S, m), X = spent({ rows: R }), B = bills(S, m), paidIds = new Set(B.filter(b => b.pay).map(b => b.pay.i));
  const past = monthsWith(S).filter(k => k < m).slice(-3), P = past.map(k => rowsOf(S, k)), D = dim(m), day = m === now ? +n.slice(8) : m < now ? D : 0;
  const reps = L => L.reduce((o, r) => { const k = plain(r.t); o[k] = (o[k] || 0) + 1; return o; }, {}), sum = L => L.reduce((a, r) => a + r.v, 0);
  // Repete: parcela, conta com vencimento, ou algo que aparece uma vez por mês com valor parecido.
  const rep = (rows, prev) => { const c = reps(rows); return r => r.g || r.b || parcelaDe(r) || paidIds.has(r.i) || (c[plain(r.t)] === 1 && (prev ? prev.some(o => o.k === 'out' && plain(o.t) === plain(r.t) && Math.abs(o.v / r.v - 1) < .3) : r.c === 'Casa e contas')); };
  const outs = R.filter(r => r.k === 'out'), isF = rep(R, P[P.length - 1]), fixed = sum(outs.filter(isF)), O = spent({ rows: R.filter(r => r.d <= n) }), varNow = sum(outs.filter(r => r.d <= n && !isF(r)));
  const frente = m < now ? null : adiante(S, m), due = frente ? frente.total : 0, vPast = avg(P.map((rows, i) => sum(rows.filter(r => r.k === 'out' && !rep(rows, i ? P[i - 1] : P[1])(r))))), rate = day >= 7 ? varNow / day : vPast / D;
  const rest = m < now ? 0 : m === now ? rate * (D - day) : vPast || Math.max(0, plan.out - due), inc = m < now ? X.in : Math.max(X.in, plan.in || avg(P.map(r => spent({ rows: r }).in))), out = O.out + (m < now ? 0 : due + rest);
  return { inc, out, spent: O.out, due: m < now ? 0 : due, rest, fixed, vari: X.out - fixed, left: inc - out, closed: m < now, day, D, any: X.n > 0 || B.length > 0 || plan.out > 0, rough: m === now && day < 7 && !past.length };
}
export function Fecha({ m }) { // uma barra: a renda do mês, do que já foi ao que sobra
  const S = get(), c = closing(S, m), M = nameM(m, S.cfg.year); if (!c.any || !(c.inc > 0) || !(c.out > 0)) return null;
  const top = Math.max(c.inc, c.out), P = [['a', c.closed ? 'Saiu' : 'Já saiu', c.spent], ['b', 'Contas e parcelas a pagar', c.due], ['c', 'Dia a dia até o fim do mês', c.rest], ['d', c.closed ? 'Sobrou' : 'Deve sobrar', Math.max(0, c.left)]].filter(x => x[2] >= 1), f = c.fixed / (c.fixed + c.vari || 1);
  return html`<section class="fecha"><h2>${c.closed ? `${cap(M)} fechou com ` : `${cap(M)} deve fechar com `}<span class=${c.left < 0 ? 'ov' : ''}><${Num} v=${Math.abs(c.left)} f=${brl} from=${Math.abs(c.left)}/> ${c.left < 0 ? 'faltando' : 'sobrando'}</span></h2>
    <div class="fbar" role="img" aria-label=${P.map(x => `${x[1]}: ${brl(x[2])}`).join('; ')}>${P.map(([k, t, v]) => html`<i key=${k} class=${'f' + k} style=${{ flex: v / top }} title=${`${t}: ${brl(v)}`}></i>`)}${c.left < 0 ? html`<u style=${{ left: `${c.inc / top * 100}%` }}><span>o que entra</span></u>` : null}</div>
    <ul class="flg">${P.map(([k, t, v]) => html`<li key=${k}><i class=${'f' + k}></i>${t}<b>${brl(v)}</b></li>`)}</ul>
    <p class="soft">${verdict(c)}${c.fixed > 0 && c.spent > 0 ? ` Do que saiu, ${Math.round(f * 100)}% são contas que se repetem e ${100 - Math.round(f * 100)}% são do dia a dia.` : ''}${c.rough ? ' Ainda é cedo no mês, a conta melhora com os dias.' : ''}</p></section>`;
}
const verdict = c => { const r = c.left / c.inc; return c.left < 0 ? (c.closed ? 'Saiu mais do que entrou.' : c.rest > 0 ? `Para fechar no zero, o dia a dia precisa cair ${brl(Math.min(c.rest, -c.left) / Math.max(1, c.D - c.day))} por dia até o fim do mês.` : 'As contas passam do que entra.') : r >= .2 ? 'Mês folgado. Bom momento para guardar uma parte.' : r >= .08 ? 'Fecha bem, com alguma folga.' : 'Fecha justo. Um imprevisto já aperta.'; };
// O que mudou de um mês para o outro. No mês corrente, compara até o mesmo dia.
export function Mudou({ m, onCat }) {
  const S = get(), pm = step(m, -1), fut = m > today().slice(0, 7), cur = m === today().slice(0, 7), D = cur ? +today().slice(8) : 31, f = k => spent({ rows: rowsOf(S, k).filter(r => +r.d.slice(8) <= D) }).cats, a = f(pm), b = f(m); if (fut || !Object.keys(a).length || !Object.keys(b).length) return null;
  const L = [...new Set([...Object.keys(a), ...Object.keys(b)])].map(c => ({ c, d: (b[c] || 0) - (a[c] || 0) })).filter(x => Math.abs(x.d) >= 10).sort((x, y) => Math.abs(y.d) - Math.abs(x.d)).slice(0, 6).sort((x, y) => y.d - x.d), mx = Math.max(1, ...L.map(x => Math.abs(x.d))); if (!L.length) return null;
  return html`<section><h2>O que mudou de ${MONTHS[+pm.slice(5) - 1]} para cá</h2>${cur && D < dim(m) ? html`<p class="soft">Comparando até o dia ${D} dos dois meses.</p>` : null}<ul class="mud">${L.map(x => html`<li key=${x.c}><button type="button" onClick=${() => onCat(x.c)}><span>${x.c}</span><i class=${x.d > 0 ? 'mais' : 'menos'}><u style=${{ width: `${Math.abs(x.d) / mx * 50}%` }}></u></i><b>${x.d > 0 ? '+' : '−'}${brl(Math.abs(x.d))}</b></button></li>`)}</ul></section>`;
}

// ---------- limites por categoria ----------
export const limitsOf = S => ({ ...Object.fromEntries(S.goalsL.filter(g => g.kind === 'cap' && g.status === 'active').map(g => [g.cat, g.max])), ...(S.cfg.limits || {}) });
export function LimitesSheet() {
  const S = get(), now = today().slice(0, 7), has = monthsWith(S), ms = (has.some(m => m < now) ? has.filter(m => m < now) : has).slice(-3), A = {}; ms.forEach(m => Object.entries(spent(S.spend[m]).cats).forEach(([c, v]) => { A[c] = (A[c] || 0) + v / ms.length; }));
  const lim = limitsOf(S), C = [...new Set([...Object.keys(A).sort((a, b) => A[b] - A[a]), ...Object.keys(lim), ...CATS])], [f, set] = useDraft(() => ({ v: Object.fromEntries(Object.entries(lim).map(([c, v]) => [c, num(v, 0)])) })), tot = C.reduce((a, c) => a + parseNum(f.v[c] || ''), 0);
  const save = () => { const L = Object.fromEntries(C.map(c => [c, parseNum(f.v[c] || '')]).filter(x => x[1] > 0)), ops = S.goalsL.filter(g => g.kind === 'cap' && g.status === 'active' && L[g.cat] && L[g.cat] !== g.max).map(g => ['goals', g.id, { ...S.raw.goals[g.id], max: L[g.cat] }]); write([['settings', 'main', { ...(S.raw.settings.main || {}), limits: L }], ...ops], 'Limites salvos.'); closeSheet(); };
  return html`<${Sheet} title="Limite por categoria" tone="ver" onSubmit=${save} foot=${html`<button class="btn">Salvar${tot ? `, ${brl(tot)} no total` : ''}</button>`}><p>Quanto cada categoria pode gastar por mês. O app mostra quanto ainda cabe e avisa quando passar. Deixe em branco o que não quer limitar.</p>${ms.length ? html`<div class="row"><button type="button" class="btn sm ghost" onClick=${() => set({ v: Object.fromEntries(Object.entries(A).map(([c, v]) => [c, num(nice(v), 0)])) })}>Usar minha média</button><button type="button" class="btn sm ghost" onClick=${() => set({ v: Object.fromEntries(Object.entries(A).map(([c, v]) => [c, num(nice(v * .9), 0)])) })}>Média menos 10%</button></div>` : null}
    <ul class="its">${C.map((c, i) => html`<li key=${c}><div><b>${c}</b>${A[c] ? html`<small>${ms.length > 1 ? 'média de' : 'gastou'} ${brl(A[c])}</small>` : null}</div><label class="vin">R$<input name=${'lim-' + i} inputmode="decimal" aria-label=${`Limite por mês em ${c}`} value=${f.v[c] || ''} onInput=${e => set({ v: { ...f.v, [c]: e.target.value } })}/></label></li>`)}</ul><//>`;
}

// ---------- reserva de emergência, em meses de vida ----------
export function reserve(S) {
  const now = today().slice(0, 7), has = monthsWith(S).filter(m => m < now).slice(-3), g = S.goalsAll.find(g => g.status === 'active' && g.area === 'dinheiro' && g.kind === 'number' && /R\$/.test(g.unit) && /reserva/i.test(g.title)), D = !g && S.dreamsL.find(d => /reserva/i.test(d.name)), R = S.cfg.reserve || {}, real = avg(has.map(m => spent(S.spend[m]).out)), plan = avg(cash(S.moneyL).map(x => x.out)), cost = R.cost || Math.round(real || plan);
  return { g, D, cost, own: !!R.cost, real: !!real, have: g ? g.now : D ? D.saved : R.have || 0, goal: R.months || 6 };
}
export function Reserva() {
  const S = get(), r = reserve(S), n = r.cost ? r.have / r.cost : 0, miss = Math.max(0, r.goal * r.cost - r.have), t = Math.floor(n * 10) / 10;
  if (!r.cost) return html`<section><h2>Reserva de emergência</h2><p class="soft">Com seus gastos ou o plano do ano, o app calcula quantos meses a sua reserva aguenta.</p><button type="button" class="btn sm ghost" onClick=${() => openSheet('reserva', {})}>Dizer quanto gasto por mês</button></section>`;
  return html`<section class="resv"><div><h2>Reserva de emergência</h2><p class="big"><${Num} v=${t} f=${v => num(v, 1)} from=${t}/><small>${t === 1 ? ' mês' : ' meses'}</small></p><p class="soft">Se a renda parasse hoje, <b class="ink">${brl(r.have)}</b> pagariam ${t >= 1 ? `${num(t, 1)} ${t < 2 ? 'mês' : 'meses'}` : `${Math.floor(n * 30)} dias`} da sua vida, que custa ${brl(r.cost)} por mês${r.own ? '' : r.real ? ', pela média do que você gastou' : ', pelo seu plano'}. ${miss ? `Faltam ${brl(miss)} para ${r.goal} meses.` : 'Meta alcançada.'}</p></div>
    <div class="cells" role="img" aria-label=${`${num(t, 1)} de ${r.goal} meses`}>${Array.from({ length: r.goal }, (_, i) => html`<i key=${i}><u style=${{ height: `${Math.max(0, Math.min(1, n - i)) * 100}%` }}></u><span>${i + 1}</span></i>`)}</div>
    <div class="row"><button type="button" class="btn sm" onClick=${() => openSheet('reserva', {})}>Atualizar</button>${r.g ? html`<button type="button" class="btn sm ghost" onClick=${() => openSheet('goal', { id: r.g.id })}>Ver a meta</button>` : null}</div></section>`;
}
export function ReservaSheet() {
  const S = get(), r = reserve(S), [f, set] = useDraft(() => ({ have: r.have ? num(r.have, 2) : '', cost: r.cost ? num(r.cost, 0) : '', months: r.goal })), cost = parseNum(f.cost), have = parseNum(f.have);
  const save = () => { const auto = !r.own && Math.abs(cost - r.cost) < 1, R = { months: f.months, have, ...(auto ? {} : { cost }) }; const ops = [['settings', 'main', { ...(S.raw.settings.main || {}), reserve: R }]]; if (r.g) { const { id, ...g } = S.raw.goals[r.g.id]; ops.push(['goals', r.g.id, { ...g, now: have, ...(have !== g.now ? { log: [...(g.log || []), { d: today(), v: have }].slice(-200) } : {}) }]); } if (r.D) { const { id, ...d } = r.D; ops.push(['dreams', id, { ...d, saved: have }]); } write(ops, 'Reserva atualizada.'); closeSheet(); };
  return html`<${Sheet} title="Reserva de emergência" tone="ver" onSubmit=${save} foot=${html`<button class="btn">Salvar</button>`}><div class="g2"><${Text} label="Quanto tenho guardado (R$)" inputmode="decimal" value=${f.have} onInput=${v => set({ have: v })} placeholder="0"/><${Text} label="Meu custo por mês (R$)" inputmode="decimal" value=${f.cost} onInput=${v => set({ cost: v })} placeholder="4.000"/></div>
    <div class="fld wide"><span class="lb">Quero estar coberto por</span><div class="chips">${[3, 6, 9, 12].map(n => html`<button type="button" class=${cx('chip', f.months === n && 'on')} aria-pressed=${f.months === n ? 'true' : 'false'} onClick=${() => set({ months: n })}>${n} meses</button>`)}</div><small>Costuma-se usar 6 meses para renda fixa e 12 para quem trabalha por conta própria.</small></div>${cost > 0 ? html`<p class="note">A sua meta é <b>${brl(cost * f.months)}</b>.${have < cost * f.months ? ` Faltam ${brl(cost * f.months - have)}.` : ''}</p>` : null}<//>`;
}

export const csv = S => { const q = s => `"${String(s ?? '').replace(/"/g, '""').replace(/^([=+\-@\t])/, "'$1")}"`; return '\uFEFF' + ['Data;Descrição;Categoria;Tipo;Valor;Parcela', ...monthsWith(S).flatMap(m => rowsOf(S, m)).sort((a, b) => a.d < b.d ? -1 : 1).map(r => [r.d.split('-').reverse().join('/'), q(r.t), q(r.c), r.k === 'in' ? 'Entrada' : 'Saída', (r.k === 'in' ? r.v : -r.v).toFixed(2).replace('.', ','), r.p ? q(r.p) : ''].join(';'))].join('\r\n'); };
