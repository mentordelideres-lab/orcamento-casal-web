// Como cada tipo de meta aparece e é preenchido: rotina, lista, pessoas, dívidas, limite de gasto e número.
import { html, useState, useRef, Num, Icon, IconBtn, Bar, cx, Text, Pick, Seg, Field, useWidth } from './ui.js';
import { get, patch, put, write, openSheet, toast } from './store.js';
import { today, addDays, diff, weekDays, weekStart, fmt, MON, MONTHS, WD, cap } from './dates.js';
import { areaColor, planN, doneN, wantN, lateBy, lastOf, owed, perMonth, payoff, brl, num, parseNum, uid, progress } from './model.js';
import { wayOf, WAYS } from './jeitos.js';
import { CATS } from './leitor.js';
import { sunrise, burst, buzz } from './fx.js';

const nn = (c, [a, b]) => `${c} ${c === 1 ? a : b}`, days = n => n === 0 ? 'hoje' : n === 1 ? 'ontem' : `há ${n} dias`;
export const noun = g => wayOf(g).noun || ['vez', 'vezes'];

// ---------- rotina ----------
export function toggleMark(g, d) { // marca no hábito ligado à meta, se houver; senão, na própria meta
  const S = get(), H = g.$?.H || [], on = (g.$?.D || []).includes(d), ops = [];
  if (H.length) { const h = { ...(S.days[d]?.h || {}) }; if (on) H.forEach(x => { h[x.id] = 0; }); else h[H[0].id] = 1; ops.push(['days', d, { ...(S.days[d] || {}), h }]); }
  if (!H.length || g.marks?.[d]) { const m = { ...(g.marks || {}) }; if (on) delete m[d]; else m[d] = 1; ops.push(['goals', g.id, { ...g, marks: m }]); }
  write(ops); buzz(10);
}
const spanOf = (g, n) => { const t = today(); if (g.by === 'm') { const k = +t.slice(0, 4) * 12 + +t.slice(5, 7) - 1 - n, m = `${Math.floor(k / 12)}-${String(k % 12 + 1).padStart(2, '0')}`; return [`${m}-01`, `${m}-31`, MON[k % 12]]; } const a = addDays(weekStart(t), -7 * n); return [a, addDays(a, 6), fmt.short(a)]; };
const inSpan = (g, n) => { const [a, b] = spanOf(g, n); return (g.$?.D || []).filter(d => d >= a && d <= b).length; };
function Freq({ g }) {
  const t = today(), on = (g.$?.D || []).includes(t), c = inSpan(g, 0), early = t < g.start, N = Array.from({ length: 12 }, (_, i) => 11 - i).map(n => ({ n, c: inSpan(g, n), s: spanOf(g, n) }));
  return html`<b><${Num} v=${c}/><small> de ${g.per}</small></b><div class="wks" role="img" aria-label=${`${g.by === 'm' ? 'Últimos 12 meses' : 'Últimas 12 semanas'}: ${N.map(x => x.c).join(', ')}`}>${N.map(x => html`<i key=${x.n} class=${cx(x.c >= g.per && 'ok', !x.n && 'now')} title=${`${g.by === 'm' ? cap(x.s[2]) : `Semana de ${x.s[2]}`}: ${nn(x.c, noun(g))}`}><u style=${{ height: `${Math.min(100, x.c / g.per * 100)}%` }}></u></i>`)}</div>
    <div class="gx"><small>${g.by === 'm' ? 'neste mês' : 'nesta semana'}${doneN(g) ? `, ${doneN(g)} no total` : ''}</small><button type="button" class=${cx('btn sm', on ? '' : 'ghost')} aria-pressed=${on ? 'true' : 'false'} disabled=${early} onClick=${e => { if (!on) burst(e.currentTarget, areaColor(g.area)); toggleMark(g, t); }}><${Icon} n="ok" s=${16}/>${on ? 'Feito hoje' : 'Fiz hoje'}</button></div>`;
}
function FreqDetail({ g }) {
  const t = today(), a = addDays(weekStart(t), -28), D = g.$?.D || [], tot = planN(g);
  return html`<div><div class="sh"><h3>As últimas cinco semanas</h3><span class="capn">${nn(doneN(g), noun(g))} de ${tot} no plano todo</span></div><div class="cal5" style=${{ '--c': areaColor(g.area) }}>${WD.map(w => html`<span aria-hidden="true">${w[0].toUpperCase()}</span>`)}${Array.from({ length: 35 }, (_, i) => { const d = addDays(a, i), on = D.includes(d), no = d > t || d < g.start; return html`<button type="button" key=${d} class=${cx(on && 'on', d === t && 'now')} disabled=${no} aria-pressed=${on ? 'true' : 'false'} aria-label=${fmt.day(d)} onClick=${() => toggleMark(g, d)}>${+d.slice(8)}</button>`; })}</div><p class="soft">${g.$?.H?.length ? `Ligada ao hábito ${g.$.H.map(h => h.title).join(' e ')}: marcar em Hoje conta aqui.` : 'Toque em um dia para marcar.'}</p></div>`;
}
// ---------- lista com três estados ----------
const cycle = (g, i) => { const it = g.items.map(x => x.id === i.id ? { ...x, s: (x.s + 1) % 3, ...(x.s === 1 ? { d: today() } : {}) } : x); patch('goals', g.id, { items: it }); if (i.s === 1 && it.filter(x => x.s === 2).length === wantN(g)) sunrise(); };
function Shelf({ g }) {
  const w = wayOf(g), st = w.st || ['a fazer', 'fazendo', 'feito'], I = [...(g.items || [])].sort((a, b) => b.s - a.s), done = I.filter(i => i.s === 2).length, cur = I.filter(i => i.s === 1), gap = Math.max(0, Math.min(40, wantN(g)) - I.length), H = i => 58 + (i.t.length * 7) % 30;
  return html`<b><${Num} v=${done}/><small> de ${wantN(g) || 0}</small></b><div class="shelf">${I.slice(0, 40).map(i => html`<button type="button" key=${i.id} class=${'s' + i.s} style=${{ height: `${H(i)}px` }} aria-label=${`${i.t}: ${st[i.s]}. Tocar muda para ${st[(i.s + 1) % 3]}`} title=${`${i.t} (${st[i.s]})`} onClick=${e => { if (i.s === 1) burst(e.currentTarget, areaColor(g.area)); cycle(g, i); }}><i></i></button>`)}${Array.from({ length: gap }, (_, k) => html`<span key=${'v' + k} class="vz" style=${{ height: `${60 + (k * 13) % 24}px` }}></span>`)}</div>
    <div class="gx"><small>${cur.length ? `${cap(st[1])}: ${cur.slice(0, 2).map(i => i.t).join(', ')}${cur.length > 2 ? '…' : ''}` : I.length ? `${I.filter(i => i.s === 0).length} ${st[0]}` : 'Ainda sem itens'}</small><button type="button" class="btn sm ghost" onClick=${() => openSheet('goal', { id: g.id })}>${I.length ? 'Ver lista' : 'Montar lista'}</button></div>`;
}
export function ItemsEdit({ g, P }) {
  const w = wayOf(g), st = w.st || ['a fazer', 'fazendo', 'feito'], I = g.items || [], [v, set] = useState(''), S = get(), books = w.id === 'ap-lista' ? S.listsL.filter(l => /livro|curso|ler/i.test(l.name)).flatMap(l => l.items.filter(i => !i.done).map(i => i.text)) : [];
  const add = t => { const L = t.split('\n').map(x => x.trim()).filter(Boolean); if (L.length) P({ items: [...I, ...L.map((t, k) => ({ id: uid() + k, t: t.slice(0, 120), s: 0 }))] }); set(''); }, sug = [...(w.sug || []), ...books].filter(s => !I.some(i => i.t.toLowerCase() === s.toLowerCase())).slice(0, 8);
  return html`<div class="fld wide"><span class="lb">${w.id ? w.t : 'Itens'}${I.length ? ` (${I.length})` : ''}</span>${I.length ? html`<ul class="its">${I.map(i => html`<li key=${i.id} class=${i.s === 2 ? 'done' : ''}><button type="button" class=${'stt s' + i.s} aria-label=${`${i.t}: ${st[i.s]}. Tocar muda`} onClick=${() => P({ items: I.map(x => x.id === i.id ? { ...x, s: (x.s + 1) % 3, ...(x.s === 1 ? { d: today() } : {}) } : x) })}>${st[i.s]}</button><b>${i.t}</b><${IconBtn} n="lixo" s=${18} label=${`Tirar ${i.t}`} onClick=${() => P({ items: I.filter(x => x.id !== i.id) })}/></li>`)}</ul>` : null}
    <div class="row addr"><input name="novo-item" autocomplete="off" aria-label=${w.item || 'Novo item'} placeholder=${w.item || 'Novo item'} value=${v} onInput=${e => set(e.target.value)} onPaste=${e => { const t = e.clipboardData?.getData('text/plain') || ''; if (t.includes('\n')) { e.preventDefault(); add(t); } }} onKeyDown=${e => { if (e.key === 'Enter') { e.preventDefault(); add(v); } }}/><button type="button" class="btn sm" onClick=${() => add(v)}>Adicionar</button></div>
    ${sug.length ? html`<div class="chips">${sug.map(s => html`<button type="button" class="chip" onClick=${() => add(s)}><${Icon} n="mais" s=${14}/>${s}</button>`)}</div>` : null}</div>`;
}
// ---------- pessoas ----------
const EVERY = [[7, 'toda semana'], [15, 'a cada 15 dias'], [30, 'todo mês'], [60, 'a cada 2 meses'], [90, 'a cada 3 meses'], [180, 'a cada 6 meses']], ini = n => n.trim().split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase();
const seen = (g, p, el) => { const on = (p.log || []).includes(today()); if (!on && el) burst(el, areaColor(g.area)); patch('goals', g.id, { people: g.people.map(x => x.id === p.id ? { ...x, log: on ? x.log.filter(d => d !== today()) : [...(x.log || []), today()].slice(-120) } : x) }, on ? null : `Hoje com ${p.n}. Anotado.`); };
function People({ g }) {
  const L = [...(g.people || [])].sort((a, b) => lateBy(b) - lateBy(a)), ok = L.filter(p => lateBy(p) <= 0).length;
  if (!L.length) return html`<b>0<small> pessoas</small></b><p class="soft">Diga quem você quer ter por perto e com que frequência.</p><button type="button" class="btn sm" onClick=${() => openSheet('goal', { id: g.id })}>Escolher pessoas</button>`;
  return html`<b><${Num} v=${ok}/><small> de ${L.length} em dia</small></b><div class="ppl">${L.slice(0, 8).map(p => { const l = lateBy(p), left = Math.max(0, Math.min(1, -l / p.every)), td = (p.log || []).includes(today()); return html`<button type="button" key=${p.id} class=${cx(l > 0 && 'late', td && 'td')} style=${{ '--v': `${(l > 0 ? 1 : left) * 100}%` }} aria-pressed=${td ? 'true' : 'false'} aria-label=${`${p.n}: ${lastOf(p) ? `último encontro ${days(diff(lastOf(p), today()))}` : 'nenhum encontro anotado'}. Marcar encontro hoje`} onClick=${e => seen(g, p, e.currentTarget.querySelector('i'))}><i>${td ? html`<${Icon} n="ok" s=${20}/>` : ini(p.n)}</i><span>${p.n.split(' ')[0]}</span><small>${lastOf(p) ? days(diff(lastOf(p), today())) : EVERY.find(e => e[0] === p.every)?.[1] || ''}</small></button>`; })}</div>
    <small class="g2c">Toque em quem você viu ou ligou hoje.</small>`;
}
export function PeopleEdit({ g, P }) {
  const L = g.people || [], [v, set] = useState(''), [e, setE] = useState(30), up = (id, p) => P({ people: L.map(x => x.id === id ? { ...x, ...p } : x) });
  const add = n => { n = n.trim(); if (n) P({ people: [...L, { id: uid(), n: n.slice(0, 60), every: +e, since: today(), log: [] }] }); set(''); }, sug = ['Mãe', 'Pai', 'Meu par', 'Filhos', 'Irmãos', 'Avós', 'Melhor amigo ou amiga'].filter(s => !L.some(p => p.n === s));
  return html`<div class="fld wide"><span class="lb">Quem você quer ter por perto</span>${L.length ? html`<ul class="its pe">${L.map(p => { const l = lateBy(p); return html`<li key=${p.id}><div><b>${p.n}</b><small class=${l > 0 ? 'ov' : ''}>${lastOf(p) ? `Último encontro ${days(diff(lastOf(p), today()))}` : 'Nenhum encontro anotado'}${l > 0 ? `, ${l} ${l === 1 ? 'dia' : 'dias'} além do combinado` : ''}</small></div><select aria-label=${`Com que frequência ver ${p.n}`} onChange=${x => up(p.id, { every: +x.target.value })}>${EVERY.map(([n, t]) => html`<option value=${n} selected=${n === p.every}>${t}</option>`)}</select>${g.id ? html`<button type="button" class=${cx('btn sm', !(p.log || []).includes(today()) && 'ghost')} onClick=${x => seen(g, p, x.currentTarget)}>${(p.log || []).includes(today()) ? 'Hoje, feito' : 'Foi hoje'}</button>` : null}<${IconBtn} n="lixo" s=${18} label=${`Tirar ${p.n}`} onClick=${() => P({ people: L.filter(x => x.id !== p.id) })}/></li>`; })}</ul>` : null}
    <div class="row addr"><input name="nova-pessoa" autocomplete="off" aria-label="Nome da pessoa" placeholder="Nome" value=${v} onInput=${x => set(x.target.value)} onKeyDown=${x => { if (x.key === 'Enter') { x.preventDefault(); add(v); } }}/><select aria-label="Com que frequência" onChange=${x => setE(+x.target.value)}>${EVERY.map(([n, t]) => html`<option value=${n} selected=${n === e}>${t}</option>`)}</select><button type="button" class="btn sm" onClick=${() => add(v)}>Adicionar</button></div>
    ${L.length < 3 ? html`<div class="chips">${sug.map(s => html`<button type="button" class="chip" onClick=${() => add(s)}><${Icon} n="mais" s=${14}/>${s}</button>`)}</div>` : null}</div>`;
}
// ---------- dívidas ----------
const mths = n => n < 24 ? `${n} ${n === 1 ? 'mês' : 'meses'}` : `${Math.floor(n / 12)} anos${n % 12 ? ` e ${n % 12} ${n % 12 === 1 ? 'mês' : 'meses'}` : ''}`;
function Debts({ g }) {
  const D = (g.debts || []).filter(d => d.v0 > 0), T = D.reduce((a, d) => a + d.v0, 0), v = owed(g), p = payoff(D, g.pay);
  if (!D.length) return html`<b class="rs2">R$ 0</b><p class="soft">Liste o que você deve hoje. Só ver tudo junto já ajuda.</p><button type="button" class="btn sm" onClick=${() => openSheet('goal', { id: g.id })}>Listar dívidas</button>`;
  return html`<b class="rs2"><${Num} v=${v} f=${brl} from=${v}/></b><div class="dbar" role="img" aria-label=${`Faltam ${brl(v)} de ${brl(T)}`}>${D.map(d => html`<i key=${d.id} style=${{ flex: d.v0 }} title=${`${d.n}: faltam ${brl(d.v)} de ${brl(d.v0)}`}><u style=${{ width: `${(1 - d.v / d.v0) * 100}%` }}></u></i>`)}</div>
    <div class="gx"><small>${v ? `${brl(T - v)} já pagos${p?.n ? `. Acaba em ${mths(p.n)}` : ''}` : 'Tudo quitado'}</small><button type="button" class="btn sm ghost" onClick=${() => openSheet('goal', { id: g.id })}>Paguei uma parte</button></div>`;
}
export function DebtsEdit({ g, P }) {
  const D = g.debts || [], [f, set] = useState({ n: '', v: '', j: '' }), [pay, setPay] = useState({}), first = D.filter(d => d.v > 0).sort((a, b) => (b.j || 0) - (a.j || 0) || a.v - b.v)[0], r = payoff(D, g.pay), least = D.reduce((a, d) => a + (+d.v || 0) * (+d.j || 0) / 100, 0);
  const add = () => { const v = parseNum(f.v); if (!f.n.trim() || !(v > 0)) return toast('Diga o nome e quanto falta.'); P({ debts: [...D, { id: uid(), n: f.n.trim().slice(0, 60), v, v0: v, j: parseNum(f.j) }] }); set({ n: '', v: '', j: '' }); };
  const go = (d, el) => { const x = parseNum(pay[d.id]); if (!(x > 0)) return toast('Escreva quanto você pagou.'); const v = Math.max(0, Math.round((d.v - x) * 100) / 100); P({ debts: D.map(k => k.id === d.id ? { ...k, v } : k), log: [...(g.log || []), { d: today(), v: owed(g) - (d.v - v) }].slice(-200) }); setPay({ ...pay, [d.id]: '' }); if (!v) { burst(el, areaColor(g.area)); toast(`${d.n} quitada. Uma a menos.`); if (D.every(k => k.id === d.id || !k.v)) sunrise(); } };
  return html`<div class="fld wide"><span class="lb">O que falta pagar</span>${D.length ? html`<ul class="its de">${D.map(d => html`<li key=${d.id} class=${!d.v ? 'done' : ''}><div><b>${d.n}</b><small>${d.v ? `Faltam ${brl(d.v)}${d.j ? `, juros de ${num(d.j)}% ao mês` : ''}` : 'Quitada'}</small></div>${g.id && d.v ? html`<label class="vin">R$<input name=${'pg-' + d.id} inputmode="decimal" aria-label=${`Quanto você pagou de ${d.n}`} placeholder="paguei" value=${pay[d.id] || ''} onInput=${e => setPay({ ...pay, [d.id]: e.target.value })} onKeyDown=${e => { if (e.key === 'Enter') { e.preventDefault(); go(d, e.currentTarget); } }}/></label><button type="button" class="btn sm" onClick=${e => go(d, e.currentTarget)}>Anotar</button>` : null}<${IconBtn} n="lixo" s=${18} label=${`Tirar ${d.n}`} onClick=${() => P({ debts: D.filter(x => x.id !== d.id) })}/></li>`)}</ul>` : null}
    <div class="adddebt"><input name="divida" autocomplete="off" aria-label="Nome da dívida" placeholder="Cartão, empréstimo…" value=${f.n} onInput=${e => set({ ...f, n: e.target.value })}/><input name="divida-valor" inputmode="decimal" autocomplete="off" aria-label="Quanto falta (R$)" placeholder="Falta (R$)" value=${f.v} onInput=${e => set({ ...f, v: e.target.value })}/><input name="divida-juros" inputmode="decimal" autocomplete="off" aria-label="Juros ao mês (%)" placeholder="Juros ao mês (%)" value=${f.j} onInput=${e => set({ ...f, j: e.target.value })} onKeyDown=${e => { if (e.key === 'Enter') { e.preventDefault(); add(); } }}/><button type="button" class="btn sm" onClick=${add}>Adicionar</button></div></div>
    ${D.some(d => d.v > 0) ? html`<div class="note payo"><${Text} label="Quanto consegue pagar por mês, somando tudo (R$)" inputmode="decimal" value=${g.payT ?? (g.pay ? num(g.pay, 2) : '')} onInput=${v => P(g.id ? { pay: parseNum(v) } : { payT: v, pay: parseNum(v) })} placeholder="600"/><p>${g.pay > 0 ? r ? html`Você termina em <b>${mths(r.n)}</b>${r.j >= 1 ? html`, pagando <b>${brl(r.j)}</b> de juros` : ''}.` : html`Com esse valor a dívida não diminui: só de juros são <b>${brl(least)}</b> por mês. Tente renegociar antes.` : 'Diga um valor e veja quando acaba.'}${first && D.filter(d => d.v > 0).length > 1 ? html` Comece por <b>${first.n}</b>${first.j ? ', que tem os juros mais altos' : ', a menor'}.` : ''}</p></div>` : null}`;
}
// ---------- limite de gasto ----------
function Cap({ g }) {
  const M = g.$?.M || [], c = M.find(m => m.cur) || { v: 0 }, l = g.max - c.v;
  return html`<b class="rs2"><${Num} v=${Math.abs(l)} f=${brl} from=${Math.abs(l)}/></b><div class="capm" role="img" aria-label="Meses dentro e fora do limite">${M.slice(0, 12).map(m => html`<i key=${m.m} class=${cx(m.has && (m.over ? 'no' : m.past && 'ok'), m.cur && 'now')} title=${`${cap(MONTHS[+m.m.slice(5) - 1])}: ${m.has ? brl(m.v) : 'sem gastos anotados'}`}><u style=${{ height: `${Math.min(100, m.v / (g.max || 1) * 100)}%` }}></u></i>`)}</div>
    <div class="gx"><small>${l >= 0 ? 'ainda cabem' : 'acima do limite'} neste mês, em ${g.cat}. Limite de ${brl(g.max)}.</small><button type="button" class="btn sm ghost" onClick=${() => openSheet('gasto', { preset: { c: g.cat } })}>Anotar gasto</button></div>`;
}
function CapDetail({ g }) {
  const M = (g.$?.M || []).filter(m => m.has), top = Math.max(g.max, ...M.map(m => m.v), 1);
  return html`<div><h3>Mês a mês em ${g.cat}</h3>${M.length ? html`<ul class="capl">${M.map(m => html`<li key=${m.m}><span>${cap(MON[+m.m.slice(5) - 1])}</span><div class="cb2"><i class=${m.over ? 'ov' : ''} style=${{ '--v': m.v / top }}></i><u style=${{ left: `${g.max / top * 100}%` }}></u></div><b class=${m.over ? 'ov' : ''}>${brl(m.v)}</b></li>`)}</ul>` : html`<p class="soft">Ainda não há gastos anotados neste período. Traga o extrato ou anote em Dinheiro, e a meta se confere sozinha.</p>`}</div>`;
}
// ---------- número com história ----------
const Curve = ({ g }) => (g.log || []).filter(l => l.d >= g.start).length < 2 ? null : html`<${Line} g=${g}/>`;
function Line({ g }) {
  const [ref, w] = useWidth(), L = [{ d: g.start, v: g.from }, ...g.log.filter(l => l.d >= g.start)];
  const H = 130, vs = [...L.map(l => l.v), g.target], lo = Math.min(...vs), hi = Math.max(...vs), x = i => 8 + (w - 90) * i / (L.length - 1), y = v => 14 + (H - 30) * (1 - (v - lo) / (hi - lo || 1)), f = v => /R\$/.test(g.unit) ? brl(v) : `${num(v)} ${g.unit}`, e = L[L.length - 1];
  return html`<div ref=${ref} class="curve">${w ? html`<svg width=${w} height=${H} role="img" aria-label=${`Evolução de ${f(L[0].v)} até ${f(e.v)}`}><line x1="8" x2=${w - 8} y1=${y(g.target)} y2=${y(g.target)} stroke="var(--soft)" stroke-dasharray="2 5" stroke-width="2"/><text x=${w - 8} y=${y(g.target) + (y(g.target) < 26 ? 17 : -7)} text-anchor="end">meta ${f(g.target)}</text><path d=${L.map((l, i) => `${i ? 'L' : 'M'}${x(i)} ${y(l.v)}`).join('')} fill="none" stroke=${areaColor(g.area)} stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>${L.map((l, i) => html`<circle cx=${x(i)} cy=${y(l.v)} r="5" fill=${areaColor(g.area)} stroke="var(--bg)" stroke-width="2"><title>${fmt.short(l.d)}: ${f(l.v)}</title></circle>`)}<text class="cv" x=${x(L.length - 1) + 10} y=${y(e.v) + 5}>${f(e.v)}</text></svg>` : null}</div>`;
}

export const Side = ({ g }) => { const C = { freq: Freq, list: Shelf, people: People, debts: Debts, cap: Cap }[g.kind]; return C ? html`<${C} g=${g}/>` : null; };
export const isLive = g => ['freq', 'list', 'people', 'debts', 'cap'].includes(g.kind);
export function Detail({ g }) {
  const P = p => patch('goals', g.id, p), w = wayOf(g), m = perMonth(g), k = g.kind;
  return html`<${Extras} g=${g}/>${k === 'freq' ? html`<${FreqDetail} g=${g}/>` : k === 'list' ? html`<${ItemsEdit} g=${g} P=${P}/>` : k === 'people' ? html`<${PeopleEdit} g=${g} P=${P}/>` : k === 'debts' ? html`<${DebtsEdit} g=${g} P=${P}/>` : k === 'cap' ? html`<${CapDetail} g=${g}/>` : k === 'number' ? html`${w.money && g.now < g.target ? html`<p class="note"><b>${brl(m)}</b> por mês ${w.earn ? 'de renda extra' : 'guardados'} até ${MONTHS[+g.due.slice(5, 7) - 1]}, e você chega.</p>` : null}<${Curve} g=${g}/>` : null}`;
}
// Uma linha com o que é próprio daquela meta: data, com quem, orçamento.
export function facts(g) {
  const w = wayOf(g), x = g.x || {}; return (w.x || []).filter(([k]) => x[k]).map(([k, t, , , ty]) => ty === 'date' ? (n => [k, n > 1 ? `faltam ${n} dias` : n === 1 ? 'é amanhã' : n === 0 ? 'é hoje' : fmt.shortY(x[k])])(diff(today(), x[k])) : ty === 'money' ? [k, `orçamento de ${brl(parseNum(x[k]))}`] : [k, x[k], t]);
}
function Extras({ g }) {
  const S = get(), w = wayOf(g), x = g.x || {}, F = (w.x || []).filter(([k]) => x[k]), b = parseNum(x.budget), d = g.dream && S.dreamsL.find(z => z.id === g.dream); if (!F.length) return null;
  const save = () => { const id = uid(), at = x.date || g.due; write([['dreams', id, { name: g.title.slice(0, 80), target: b, saved: 0, due: at.slice(0, 7), log: [], at: Date.now() }], ['goals', g.id, { ...g, dream: id }]], 'Criei um sonho em Dinheiro com este valor.'); };
  return html`<dl class="facts">${F.map(([k, t, , , ty]) => html`<div key=${k}><dt>${t}</dt><dd>${ty === 'date' ? `${fmt.shortY(x[k])}${diff(today(), x[k]) > 0 ? `, faltam ${diff(today(), x[k])} dias` : ''}` : ty === 'money' ? brl(parseNum(x[k])) : x[k]}</dd></div>`)}</dl>${b > 0 ? d ? html`<div class="note"><p><b>${brl(d.saved)}</b> guardados de ${brl(d.target)}.</p><button type="button" class="btn sm" onClick=${() => openSheet('save', { id: d.id })}>Guardei mais</button></div>` : html`<div class="note"><p>Quer juntar esse valor aos poucos?</p><button type="button" class="btn sm" onClick=${save}>Guardar todo mês para isso</button></div>` : null}`;
}

// ---------- o formulário, conforme o jeito ----------
export function WayFields({ f, set }) {
  const w = wayOf(f), x = f.x || {}, X = p => set({ x: { ...x, ...p } }), k = f.kind;
  const two = (w.x || []).some(z => z[4]), xf = (w.x || []).map(([key, t, ph, chips, ty]) => html`<div key=${key} class=${cx('fld', !ty && !two && 'wide')}><${Text} label=${t} type=${ty === 'date' ? 'date' : 'text'} inputmode=${ty === 'money' ? 'decimal' : null} value=${x[key]} onInput=${v => X({ [key]: v })} placeholder=${ph}/>${chips ? html`<div class="chips">${chips.map(c => html`<button type="button" class=${cx('chip', x[key] === c && 'on')} aria-pressed=${x[key] === c ? 'true' : 'false'} onClick=${() => X({ [key]: c })}>${c}</button>`)}</div>` : null}</div>`);
  return html`${xf.length ? html`<div class=${two ? 'g2 xf' : 'xf'}>${xf}</div>` : null}
    ${k === 'number' ? html`${w.units?.length > 1 ? html`<${Field} label="O que você vai contar" wide><div class="chips">${w.units.map(([u, t]) => html`<button type="button" class=${cx('chip', f.unit === u && 'on')} aria-pressed=${f.unit === u ? 'true' : 'false'} onClick=${() => set({ unit: u })}>${t}</button>`)}</div><//>` : null}
      <div class="g3"><${Text} label=${w.money ? (w.earn ? 'Já ganhei (R$)' : 'Já tenho (R$)') : w.curve ? 'Hoje está em' : 'De'} inputmode="decimal" value=${f.from} onInput=${v => set({ from: v })} placeholder="0"/><${Text} label=${w.money ? 'Quero chegar a (R$)' : 'Quero chegar a'} inputmode="decimal" value=${f.target} onInput=${v => set({ target: v })} placeholder=${w.money ? '12.000' : '12'}/>${w.money ? null : html`<${Text} label="Unidade" value=${f.unit} onInput=${v => set({ unit: v })} placeholder="kg, horas, R$"/>`}</div>${w.note ? html`<p class="soft">${w.note}</p>` : null}`
    : k === 'freq' ? html`<div class="g2"><${Field} label="Quantas vezes"><div class="step pern"><${IconBtn} n="esq" label="Menos" onClick=${() => set({ per: Math.max(1, f.per - 1) })}/><b>${f.per}</b><${IconBtn} n="dir" label="Mais" onClick=${() => set({ per: Math.min(f.by === 'm' ? 30 : 7, f.per + 1) })}/></div><//><${Field} label="Por"><${Seg} label="Por" value=${f.by || 'w'} opts=${[['w', 'Semana'], ['m', 'Mês']]} onChange=${v => set({ by: v, per: v === 'w' ? Math.min(7, f.per) : f.per })}/><//></div>
      ${!f.id && (f.by || 'w') === 'w' ? html`<label class="chk"><input type="checkbox" checked=${f.mkHabit !== false} onChange=${e => set({ mkHabit: e.target.checked })}/>Lembrar disso em Hoje, junto dos hábitos</label>` : null}`
    : k === 'list' ? html`${w.target ? html`<${Text} label="Quantos no ano" inputmode="numeric" value=${f.target} onInput=${v => set({ target: v })} placeholder="12" hint="Dá para começar sem a lista pronta."/>` : null}<${ItemsEdit} g=${f} P=${set}/>`
    : k === 'people' ? html`<${PeopleEdit} g=${{ ...f, id: '' }} P=${set}/>` : k === 'debts' ? html`<${DebtsEdit} g=${{ ...f, id: '' }} P=${set}/>`
    : k === 'cap' ? html`<div class="g2"><${Pick} label="Em qual categoria" value=${f.cat} opts=${[['', 'Escolher…'], ...[...new Set([...CATS, ...Object.values(get().spend).flatMap(m => (m.rows || []).filter(r => r.k === 'out').map(r => r.c)), f.cat].filter(Boolean))].map(c => [c, c])]} onChange=${v => set({ cat: v })}/><${Text} label="Limite por mês (R$)" inputmode="decimal" value=${f.maxT ?? (f.max ? num(f.max, 2) : '')} onInput=${v => set({ maxT: v, max: parseNum(v) })} placeholder="400"/></div><${CapHint} f=${f}/>` : null}`;
}
function CapHint({ f }) { const S = get(), n = today().slice(0, 7), M = Object.keys(S.spend).filter(m => m < n).sort().slice(-3).map(m => (S.spend[m].rows || []).filter(r => r.k === 'out' && r.c === f.cat).reduce((a, r) => a + r.v, 0)); if (!f.cat || !M.length) return null; const a = M.reduce((x, y) => x + y, 0) / M.length; return html`<p class="soft">Sua média em ${f.cat}: ${brl(a)} por mês.</p>`; }
export function check(f) { // o que falta preencher
  const w = wayOf(f); if (f.kind === 'number' && !parseNum(f.target)) return 'Diga o número que você quer alcançar.';
  if (f.kind === 'number' && parseNum(f.target) === parseNum(f.from)) return 'O ponto de chegada precisa ser diferente do ponto de hoje.';
  if (f.kind === 'cap' && !f.cat) return 'Escolha a categoria.'; if (f.kind === 'cap' && !(f.max > 0)) return 'Diga o limite por mês.';
  if (f.kind === 'list' && !w.target && !f.items?.length) return 'Coloque pelo menos um item na lista.'; return '';
}
