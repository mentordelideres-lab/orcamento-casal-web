// O que aconteceu de verdade: gastos e entradas por mês, comparados com o plano.
import { html, useState, useRef, Num, Flip, Icon, IconBtn, Check, cx, Sheet, Text, Pick, Seg, useDraft, useWidth } from './ui.js';
import { get, ui, ping, write, openSheet, closeSheet } from './store.js';
import { MON, MONTHS, today, cap, fmt } from './dates.js';
import { brl, num, parseNum, spent, cash, uid, ALL } from './model.js';
import { CATS, catOf, plain } from './leitor.js';
import { TrazerBtn } from './trazer.js';
import { buzz } from './fx.js';

const step = (m, n) => { const k = +m.slice(0, 4) * 12 + +m.slice(5) - 1 + n; return `${Math.floor(k / 12)}-${String(k % 12 + 1).padStart(2, '0')}`; }, nameM = (m, y) => MONTHS[+m.slice(5) - 1] + (+m.slice(0, 4) !== y ? ` de ${m.slice(0, 4)}` : '');
const planCat = n => CATS.find(c => plain(c) === plain(n)) || catOf(n);
export const monthsWith = S => Object.keys(S.spend).filter(m => /^\d{4}-\d\d$/.test(m) && S.spend[m].rows?.length).sort();
export function addSpend(S, r, old) { // grava um lançamento e aprende a categoria escolhida
  const docs = {}, at = m => docs[m] ||= [...(S.spend[m]?.rows || [])];
  if (old) docs[old.m] = at(old.m).filter(x => x.i !== old.i);
  if (r) { const m = r.d.slice(0, 7); docs[m] = [r, ...at(m)].sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : 0); }
  const ops = Object.entries(docs).map(([m, rows]) => ['spend', m, rows.length ? { rows } : null]);
  if (r && r.k === 'out' && r.c !== (S.cfg.rules?.[plain(r.t)] || catOf(r.t))) ops.push(['settings', 'main', { ...(S.raw.settings.main || {}), rules: { ...(S.cfg.rules || {}), [plain(r.t)]: r.c } }]);
  return ops;
}

export function Gastos() {
  const S = get(), y = S.cfg.year, has = monthsWith(S), now = today().slice(0, 7), [all, setAll] = useState(false), [cat, setCat] = useState('');
  if (!has.length) return html`<section class="real0"><div><h2>E o que já saiu de verdade?</h2><p class="soft">Traga o extrato do banco, a fatura do cartão ou a planilha onde você anota. O app separa por categoria e compara com o plano.</p></div><div class="row"><${TrazerBtn} to="gasto" cls="btn">Trazer meus gastos<//><button class="btn ghost" onClick=${() => openSheet('gasto', {})}><${Icon} n="mais" s=${18}/>Anotar um gasto</button></div></section>`;
  const last = has.filter(m => m <= now).pop() || has[has.length - 1], m = ui.month || last, X = spent(S.spend[m]), P = spent(S.spend[step(m, -1)]), inY = +m.slice(0, 4) === y, mi = +m.slice(5) - 1, plan = inY && S.moneyL.some(l => l.kind === 'out') ? cash(S.moneyL)[mi].out : 0, pc = {};
  if (inY) S.moneyL.filter(l => l.kind === 'out' && l.months.includes(mi)).forEach(l => { const c = planCat(l.name); pc[c] = (pc[c] || 0) + +(l.vals?.[mi] ?? l.amount); });
  const go = v => { buzz(4); ui.month = v; setAll(false); setCat(''); ping(); }, first = has[0] < step(m, -11) ? step(m, -11) : has[0], end = now > has[has.length - 1] ? now : has[has.length - 1], strip = []; for (let k = first < step(end, -11) ? step(end, -11) : first; k <= end; k = step(k, 1)) strip.push(k);
  while (strip.length < 6) strip.unshift(step(strip[0], -1)); if (!strip.includes(m)) strip.unshift(m);
  const tot = strip.map(k => spent(S.spend[k]).out), top = Math.max(1, ...tot), C = Object.entries({ ...Object.fromEntries(Object.keys(pc).map(c => [c, 0])), ...X.cats }).filter(([c, v]) => v || pc[c]).sort((a, b) => b[1] - a[1] || (pc[b[0]] || 0) - (pc[a[0]] || 0)), mx = Math.max(1, ...C.map(([c, v]) => Math.max(v, pc[c] || 0))), rows = (S.spend[m]?.rows || []).filter(r => !cat || (r.k === 'out' && r.c === cat)), show = all || rows.length <= 9 ? rows : rows.slice(0, 7), left = plan - X.out, d = X.out - P.out;
  return html`<section class="real"><div class="sh"><h2>O que já saiu de verdade</h2><div class="row"><${TrazerBtn} to="gasto" cls="btn sm ghost">Trazer gastos<//><button class="btn sm" onClick=${() => openSheet('gasto', {})}><${Icon} n="mais" s=${16}/>Anotar gasto</button></div></div>
    <div class="rgrid"><div><div class="mnav"><${IconBtn} n="esq" label="Mês anterior" onClick=${() => go(step(m, -1))}/><b>${cap(nameM(m, y))}</b><${IconBtn} n="dir" label="Próximo mês" onClick=${() => go(step(m, 1))}/></div>
      <p class="big"><${Num} v=${X.out} f=${v => brl(v)} from=${X.out} ms=${500}/></p>
      <p class="rs">${plan ? html`${left >= 0 ? html`${m >= now ? 'Ainda cabem' : 'Ficou'} <b>${brl(left)}</b> ${m >= now ? 'no que você planejou' : 'abaixo do planejado'}` : html`<b>${brl(-left)}</b> acima do planejado`} (${brl(plan)}).` : P.n ? html`<b>${brl(Math.abs(d))}</b> ${d >= 0 ? 'a mais' : 'a menos'} que em ${MONTHS[+step(m, -1).slice(5) - 1]}.` : X.n ? '' : 'Nada anotado neste mês.'}${X.in ? html` Entrou ${brl(X.in)}.` : ''}</p>
      <div class="mstrip" role="group" aria-label="Gasto por mês">${strip.map((k, i) => html`<button key=${k} class=${cx(k === m && 'on')} aria-pressed=${k === m ? 'true' : 'false'} aria-label=${`${nameM(k, y)}: ${brl(tot[i])}`} title=${brl(tot[i])} onClick=${() => go(k)}><i style=${{ '--v': tot[i] / top }}></i><span>${MON[+k.slice(5) - 1]}</span></button>`)}</div>
      ${has.length ? html`<button class="btn sm ghost" onClick=${() => openSheet('media', {})}><${Icon} n="ia" s=${16}/>Usar isto para planejar ${y}</button>` : null}</div>
    <div>${C.length ? html`<${Flip} class="cats">${C.map(([c, v]) => html`<li key=${c} data-k=${c}><button class=${cx(cat === c && 'on', cat && cat !== c && 'dim')} aria-pressed=${cat === c ? 'true' : 'false'} onClick=${() => { setCat(cat === c ? '' : c); setAll(false); }}><span>${c}</span><b>${brl(v)}</b><div class="cb2"><i style=${{ '--v': v / mx }}></i>${pc[c] ? html`<u style=${{ left: `${pc[c] / mx * 100}%` }} title=${`Planejado: ${brl(pc[c])}`}></u>` : null}</div>${pc[c] ? html`<small class=${cx(v > pc[c] && 'ov')}>${v > pc[c] ? `${brl(v - pc[c])} acima do plano` : `de ${brl(pc[c])} planejados`}</small>` : null}</button></li>`)}<//>` : html`<p class="soft">Sem gastos em ${nameM(m, y)}. Traga o extrato ou anote o primeiro.</p>`}</div></div>
    ${rows.length ? html`<div class="sh rth"><h3>${cat || 'Lançamentos'}</h3>${cat ? html`<button class="mini" onClick=${() => setCat('')}>Ver todas as categorias</button>` : null}</div><ul class="tx">${show.map(r => html`<li key=${r.i}><button onClick=${() => openSheet('gasto', { id: r.i, m })}><time datetime=${r.d}>${fmt.short(r.d).replace(' de ', ' ')}</time><span>${r.t}<small>${r.c}</small></span><b class=${cx(r.k === 'in' && 'in')}>${r.k === 'in' ? '+' : ''}${brl(r.v, 2)}</b></button></li>`)}</ul>${rows.length > show.length ? html`<button class="btn sm ghost" onClick=${() => setAll(true)}>Ver todos os ${rows.length}</button>` : null}` : null}</section>`;
}

export function GastoSheet({ id, m, preset }) {
  const S = get(), it = id && S.spend[m]?.rows.find(r => r.i === id), [err, setErr] = useState('');
  const [f, set] = useDraft(() => it ? { ...it, v: num(it.v, 2) } : { d: today(), t: '', v: '', k: 'out', c: '', ...preset }), auto = S.cfg.rules?.[plain(f.t)] || (f.t.trim() ? catOf(f.t) : 'Outros'), c = f.c || auto;
  const cats = [...new Set([...CATS, ...monthsWith(S).flatMap(k => S.spend[k].rows.filter(r => r.k === 'out').map(r => r.c)), c])].filter(x => x !== 'Entrada');
  const save = () => { const v = parseNum(f.v); if (!(v > 0)) return setErr('Informe o valor.'); if (!f.t.trim()) return setErr('Diga o que foi.'); if (!f.d) return setErr('Escolha a data.'); write(addSpend(S, { i: id || uid(), d: f.d, t: f.t.trim(), v: Math.round(v * 100) / 100, k: f.k, c: f.k === 'in' ? 'Entrada' : c }, it && { m, i: id }), id ? 'Salvo.' : `${brl(v, v % 1 ? 2 : 0)} anotados.`); ui.month = f.d.slice(0, 7); closeSheet(); };
  return html`<${Sheet} title=${id ? 'Editar lançamento' : f.k === 'in' ? 'Anotar entrada' : 'Anotar gasto'} tone="ver" onSubmit=${save} foot=${html`${it ? html`<button type="button" class="btn ghost danger" onClick=${() => { write(addSpend(S, null, { m, i: id }), 'Apagado.'); closeSheet(); }}>Apagar</button>` : null}${err ? html`<span class="err" role="alert">${err}</span>` : null}<button class="btn">Salvar</button>`}>
    <div class="g2"><${Text} label="Quanto (R$)" inputmode="decimal" autofocus value=${f.v} onInput=${v => set({ v })} placeholder="0,00"/><${Text} label="O que foi" value=${f.t} onInput=${v => set({ t: v })} placeholder=${f.k === 'in' ? 'Salário' : 'Mercado da semana'}/></div>
    <div class="g2"><${Text} label="Dia" type="date" value=${f.d} onInput=${v => set({ d: v })}/>${f.k === 'out' ? html`<${Pick} label="Categoria" value=${c} opts=${cats.map(x => [x, x])} onChange=${v => set({ c: v })}/>` : null}</div>
    <${Seg} label="Tipo" value=${f.k === 'in' ? 'in' : 'out'} opts=${[['out', 'Gasto'], ['in', 'Entrada']]} onChange=${v => set({ k: v, c: '' })}/><//>`;
}

// A média do que aconteceu vira o plano do ano, uma linha por categoria.
export function MediaSheet() {
  const S = get(), y = S.cfg.year, now = today(), has = monthsWith(S), full = has.filter(m => m < now.slice(0, 7)), ms = (full.length ? full : has).slice(-6), by = {}; let inc = 0;
  ms.forEach(m => { const x = spent(S.spend[m]); inc += x.in; Object.entries(x.cats).forEach(([c, v]) => { by[c] = (by[c] || 0) + v; }); });
  const nice = v => { const e = v >= 1000 ? 50 : v >= 100 ? 10 : 5; return Math.max(e, Math.round(v / e) * e); }, L = [...(inc ? [{ t: 'Entradas do mês', k: 'in', v: nice(inc / ms.length) }] : []), ...Object.entries(by).sort((a, b) => b[1] - a[1]).map(([c, v]) => ({ t: c, k: 'out', v: nice(v / ms.length) }))].map(x => { const o = S.moneyL.find(l => l.kind === x.k && (plain(l.name) === plain(x.t) || (l.months.length === 12 && (x.k === 'in' || planCat(l.name) === x.t)))); return { ...x, o }; });
  const [f, set] = useDraft(() => ({ on: Object.fromEntries(L.map((x, i) => [i, !x.o])), v: {} })), val = i => f.v[i] != null ? parseNum(f.v[i]) : L[i].v, go = L.map((x, i) => ({ ...x, i })).filter(x => f.on[x.i] && val(x.i) > 0), out = go.filter(x => x.k === 'out').reduce((a, x) => a + val(x.i), 0);
  const save = () => { if (!go.length) return; write(go.map((x, j) => ['money', uid() + j, { kind: x.k, name: x.t, amount: val(x.i), months: ALL, year: y, at: Date.now() + j }]), `${go.length} ${go.length === 1 ? 'linha entrou' : 'linhas entraram'} no plano de ${y}.`); closeSheet(); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  return html`<${Sheet} title=${`Do real para o plano de ${y}`} tone="ver" onSubmit=${save} foot=${html`<button class="btn" disabled=${!go.length}>Pôr no plano${out ? `, ${brl(out)} por mês` : ''}</button>`}><p>${ms.length === 1 ? `É o que aconteceu em ${nameM(ms[0], y)}` : `É a sua média de ${ms.length} meses`}, arredondada. Mude o que quiser diferente no ano que vem.</p>${ms.length < 3 ? html`<p class="soft">Com três meses ou mais a média fica mais confiável.</p>` : null}
    <ul class="prop tz md">${L.map((x, i) => html`<li key=${x.t} class=${cx(!f.on[i] && 'off')}><${Check} on=${!!f.on[i]} label=${x.t} onClick=${() => set({ on: { ...f.on, [i]: !f.on[i] } })}/><div><b>${x.t}</b><p>${x.o ? `já no plano: ${x.o.name}, ${brl(x.o.amount)}` : x.k === 'in' ? 'entra' : 'sai'}</p></div><label class="vin">R$<input name=${'media-' + i} inputmode="decimal" aria-label=${`Valor mensal de ${x.t}`} value=${f.v[i] ?? num(x.v, 0)} onInput=${e => set({ v: { ...f.v, [i]: e.target.value }, on: { ...f.on, [i]: true } })}/></label></li>`)}</ul><//>`;
}
