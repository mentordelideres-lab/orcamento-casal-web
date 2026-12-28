import { html, useState, useEffect, Num, Flip, Icon, IconBtn, cx, Empty, Sheet, Text, Seg, Field, useDraft, useWidth, Bar } from '../ui.js';
import { get, openSheet, closeSheet, put, patch, toast } from '../store.js';
import { useTween, burst, sunrise, buzz } from '../fx.js';
import { MON, MONTHS, ymd, today, cap, fmt, monthDays } from '../dates.js';
import { Gastos } from '../gastos.js';
import { TrazerBtn } from '../trazer.js';
import { cash, spent, brl, parseNum, MONEY_IDEAS, ALL, dreamPer, dreamMonths, uid, num } from '../model.js';

function Flow({ m: real, extra, y }) {
  const tw = useTween(real.flatMap(x => [x.in, x.out + extra]), 520, 0), m = real.map((x, i) => ({ in: tw[i * 2], out: tw[i * 2 + 1] - extra, net: x.net })), top0 = Math.max(1, ...real.map(x => Math.max(x.in, x.out + extra)));
  const [ref, w] = useWidth(), [hov, setH] = useState(null), H = 300, pb = 30, pt = 26, gl = w < 520 ? 0 : 56, top = useTween(top0, 520), e = 10 ** Math.floor(Math.log10(top / 2)), stp = [1, 2, 2.5, 5, 10].find(n => n * e * 3 >= top) * e, max = Math.max(top, stp * Math.floor(top / stp)), marks = [1, 2, 3].map(n => n * stp).filter(v => v <= max), bw = (w - gl) / 12, h = v => (H - pb - pt) * v / max, base = H - pb, b = Math.min(24, bw / 2 - 3);
  const bar = (x, v, c) => { const t = Math.max(0, h(v)), r = Math.min(4, t); return t ? html`<path d=${`M${x} ${base}V${base - t + r}q0 ${-r} ${r} ${-r}h${b - 2 * r}q${r} 0 ${r} ${r}V${base}z`} fill=${c}/>` : null; };
  const k = v => v >= 1000 ? `${num(v / 1000, 1)} mil` : num(v, 0);
  return html`<div class="flow" ref=${ref}>${w ? html`<svg width=${w} height=${H} role="img" aria-label="Entradas e saídas por mês">
    ${marks.map(v => html`<g><line x1=${gl} x2=${w} y1=${base - h(v)} y2=${base - h(v)} stroke="var(--jab)" opacity=".18"/>${gl ? html`<text x=${gl - 10} y=${base - h(v) + 5} text-anchor="end" class="ax">${k(v)}</text>` : null}</g>`)}<line x1=${gl} x2=${w} y1=${base} y2=${base} stroke="var(--jab)" opacity=".5"/>
    ${m.map((x, i) => { const c = gl + bw * i + bw / 2; return html`<g onPointerEnter=${() => setH(i)} onPointerLeave=${() => setH(null)} onClick=${() => setH(i)}><rect x=${gl + bw * i} y="0" width=${bw} height=${H} fill=${hov === i ? 'rgba(255,255,255,.25)' : 'transparent'}/>${bar(c - b - 1, x.in, '#fff')}${bar(c + 1, x.out + extra, 'var(--jab)')}<text x=${c} y=${H - 9} text-anchor="middle" class=${cx('ax', x.net - extra < 0 && 'neg')}>${bw < 34 ? MON[i][0].toUpperCase() : MON[i]}</text></g>`; })}</svg>` : null}
    ${hov != null ? html`<div class="tip" style=${{ left: `${Math.max(90, Math.min(w - 90, gl + bw * hov + bw / 2))}px`, top: '8px' }}><b>${cap(MONTHS[hov])}</b><span>Entra ${brl(real[hov].in)}</span><span>Sai ${brl(real[hov].out + extra)}</span>${(v => v ? html`<span>Já saiu ${brl(v)}</span>` : null)(spent(get().spend[ymd(y, hov, 1).slice(0, 7)]).out)}<span>${m[hov].net - extra < 0 ? 'Falta' : 'Sobra'} ${brl(Math.abs(m[hov].net - extra))}</span></div>` : null}</div>`;
}

// "E se…": mexe nos controles e o ano inteiro responde na hora. Nada é salvo.
function Sim({ v, set, tot, base, per }) {
  const S = get(), extra = v.in + v.out, d = [...S.dreamsL].filter(d => d.saved < d.target).sort((a, b) => a.due < b.due ? -1 : 1)[0], on = extra > 0, avg = Math.max(0, tot / 12), mo = d && avg > 0 ? Math.ceil((d.target - d.saved) / avg) : 0, was = d && base > 0 ? Math.ceil((d.target - d.saved) / (base / 12)) : 0;
  return html`<section class="sim"><div class="sh"><h2>E se…</h2>${on ? html`<button class="btn sm ghost" onClick=${() => set({ in: 0, out: 0 })}>Zerar</button>` : null}</div>
    <div class="simg"><div>${[['out', 'eu gastasse menos por mês'], ['in', 'entrasse mais por mês']].map(([k, t]) => html`<label class="sld"><span>${t}</span><b>${brl(v[k])}</b><input type="range" name=${'se-' + k} min="0" max="2000" step="50" value=${v[k]} style=${{ '--v': `${v[k] / 20}%` }} onInput=${e => { buzz(3); set({ ...v, [k]: +e.target.value }); }}/></label>`)}</div>
      <div class="simr"><b><${Num} v=${on ? extra * 12 : 0} f=${brl} ms=${420}/></b><span>a mais em um ano${d ? on && mo ? html`. Todo o que sobra pagaria <b>${d.name}</b> em ${mo} ${mo === 1 ? 'mês' : 'meses'}${was && was > mo ? `, e não em ${was}` : ''}.` : html`. Mexa nos controles e veja o que acontece com <b>${d.name}</b>.` : '.'}</span></div></div></section>`;
}
const quick = d => { const s = dreamPer(d), n = 10 ** Math.max(1, Math.floor(Math.log10(Math.max(10, s / 3)))); return Math.max(10, Math.round(s / 4 / n) * n || n); };
const stash = (d, v, el) => { patch('dreams', d.id, { saved: d.saved + v, log: [...(d.log || []), { d: today(), v }].slice(-100) }, `${brl(v)} guardados para ${d.name}.`); if (d.saved < d.target && d.saved + v >= d.target) sunrise(); else if (el) burst(el, '#2A1030'); };
export function Dinheiro() {
  const [sim, setSim] = useState({ in: 0, out: 0 });
  const S = get(), y = S.cfg.year, L = S.moneyL, m0 = cash(L), m = m0.map(x => ({ in: x.in + sim.in, out: Math.max(0, x.out - sim.out), net: x.in + sim.in - Math.max(0, x.out - sim.out) })), base = m0.reduce((a, x) => a + x.net, 0), per = S.dreamsL.filter(d => d.saved < d.target).reduce((a, d) => a + dreamPer(d), 0), tot = m.reduce((a, x) => a + x.net, 0), tight = m.map((x, i) => ({ i, v: x.net - per })).sort((a, b) => a.v - b.v)[0], bad = m.filter(x => x.net - per < 0).length;
  const ideas = MONEY_IDEAS.filter(x => !L.some(l => l.name.toLowerCase() === x.name.toLowerCase())), rows = k => L.filter(l => l.kind === k);
  const Row = l => html`<li key=${l.id}><button onClick=${() => openSheet('money', { id: l.id })}><b>${l.name}</b><span class="mdots" aria-label=${l.months.map(i => MON[i]).join(', ')}>${ALL.map(i => html`<i class=${l.months.includes(i) ? 'on' : ''}></i>`)}</span><span class="val">${brl(l.amount)}<small>${l.vals ? ` em média, ${l.months.length} meses` : l.months.length === 12 ? ' por mês' : l.months.length > 1 ? ` em ${l.months.length} meses` : ` em ${MON[l.months[0]]}`}</small></span></button></li>`;
  return html`<div class="page dinheiro"><section class="field ver"><div class="wrap head"><div><h1>${L.length ? html`${sim.in + sim.out ? (tot < 0 ? 'Faltariam' : 'Sobrariam') : tot < 0 ? 'Faltam' : 'Sobram'} <${Num} v=${Math.abs(tot)} f=${brl} ms=${500}/>` : `O dinheiro de ${y}`}</h1><p class="sub">${L.length ? `no ano de ${y}, antes dos seus sonhos${per ? ` (eles pedem ${brl(per)} por mês)` : ''}` : 'Veja os doze meses de uma vez, antes que eles cheguem.'}</p></div>
      <div class="acts"><button class="btn dark" onClick=${() => openSheet('money', {})}><${Icon} n="mais" s=${18}/>Entrada ou saída</button><${TrazerBtn} to="conta">Trazer planilha<//></div>
      ${L.length ? html`<div class="wfull"><div class="lg"><span><i style=${{ background: '#fff' }}></i>Entra</span><span><i style=${{ background: 'var(--jab)' }}></i>Sai${per ? ', com os sonhos' : ''}</span>${bad ? html`<span class="alert"><${Icon} n="alerta" s=${16}/>${bad === 1 ? `${cap(MONTHS[tight.i])} fica no vermelho` : `${bad} meses no vermelho. O mais apertado é ${MONTHS[tight.i]}`}</span>` : tight && html`<span>O mês mais apertado é ${MONTHS[tight.i]}, com ${brl(tight.v)}</span>`}</div><${Flow} m=${m} extra=${per} y=${y}/></div>` : null}</div></section>
    ${L.length ? html`<div class="wrap"><${Sim} v=${sim} set=${setSim} tot=${tot} base=${base} per=${per}/></div>` : null}
    <div class="wrap stack">
      <${Gastos}/>
      ${!L.length ? html`<${Empty} icon="dinheiro" title="Comece pelo que entra todo mês" action="Adicionar minha renda" onAction=${() => openSheet('money', { preset: { kind: 'in', name: 'Salário', months: ALL } })}>Depois some as contas fixas e os gastos que só aparecem uma vez no ano. Aproximado já ajuda.<//>` : null}
      <div class="duo">${[['in', 'O que entra'], ['out', 'O que sai']].map(([k, t]) => html`<section><div class="sh"><h2>${t}</h2><button class="btn sm ghost" onClick=${() => openSheet('money', { preset: { kind: k } })}><${Icon} n="mais" s=${16}/>Adicionar</button></div>${rows(k).length ? html`<ul class="mlist">${rows(k).map(Row)}</ul>` : html`<p class="soft">Nada ainda.</p>`}</section>`)}</div>
      ${ideas.length ? html`<section><h2>Esqueceu de algo?</h2><p class="soft">O que costuma pegar de surpresa. Toque, ponha o valor e ajuste os meses.</p><div class="chips">${ideas.map(i => html`<button class="chip" onClick=${() => openSheet('money', { preset: i })}><${Icon} n="mais" s=${14}/>${i.name}</button>`)}</div></section>` : null}
      <section><div class="sh"><h2>Sonhos com preço</h2><button class="btn sm ghost" onClick=${() => openSheet('dream', {})}><${Icon} n="mais" s=${16}/>Novo sonho</button></div>
        ${S.dreamsL.length ? html`<div class="dreams">${S.dreamsL.map(d => { const p = Math.min(1, d.saved / d.target || 0); return html`<article key=${d.id} style=${{ '--h': `${p * 100}%` }}><div class=${cx('dl', p > 0 && p < 1 && 'liq')}></div><button class="dt" onClick=${() => openSheet('dream', { id: d.id })}><h3>${d.name}</h3><p>${p >= 1 ? 'Guardado. Pode realizar.' : `${brl(dreamPer(d))} por mês até ${MONTHS[+d.due.slice(5, 7) - 1]}${+d.due.slice(0, 4) !== y ? ' de ' + d.due.slice(0, 4) : ''}`}</p></button><div class="db"><b><${Num} v=${d.saved} f=${brl} ms=${600}/><small> de ${brl(d.target)}</small></b><div class="row">${p < 1 ? html`<button class="btn sm ghost" onClick=${e => stash(d, quick(d), e.currentTarget)}>+ ${brl(quick(d))}</button>` : null}<button class="btn sm dark" onClick=${() => openSheet('save', { id: d.id })}>Guardei</button></div></div></article>`; })}</div>` : html`<p class="soft">Viagem, reforma, reserva. Diga quanto custa e para quando, e veja quanto guardar por mês.</p>`}</section>
    </div></div>`;
}

export function MoneySheet({ id, preset }) {
  const S = get(), it = id && S.moneyL.find(x => x.id === id), [err, setErr] = useState('');
  const [f, set] = useDraft(() => it ? { ...it, amount: num(it.amount, 2) } : { kind: 'out', name: '', amount: '', months: ALL, ...preset });
  const save = () => { const a = parseNum(f.amount); if (!f.name.trim()) return setErr('Dê um nome.'); if (!(a > 0)) return setErr('Informe o valor.'); if (!f.months.length) return setErr('Escolha pelo menos um mês.');
    const { id: _, vals, ...d } = f, same = vals && it && Math.abs(a - it.amount) < .01 && f.months.join() === it.months.join(); put('money', id || uid(), { ...d, ...(same ? { vals } : {}), name: f.name.trim(), amount: a, year: S.cfg.year, at: it?.at || Date.now() }, 'Salvo.'); closeSheet(); };
  return html`<${Sheet} title=${id ? 'Editar' : f.kind === 'in' ? 'Nova entrada' : 'Nova saída'} tone="ver" onSubmit=${save} foot=${html`${id ? html`<button type="button" class="btn ghost danger" onClick=${() => { put('money', id, null, 'Apagado.'); closeSheet(); }}>Apagar</button>` : null}${err ? html`<span class="err" role="alert">${err}</span>` : null}<button class="btn">Salvar</button>`}>
    <${Seg} label="Tipo" value=${f.kind} opts=${[['in', 'Entra'], ['out', 'Sai']]} onChange=${v => set({ kind: v })}/>
    <div class="g2"><${Text} label="Nome" value=${f.name} onInput=${v => set({ name: v })} placeholder=${f.kind === 'in' ? 'Salário' : 'Aluguel'}/><${Text} label="Valor em cada mês (R$)" inputmode="decimal" value=${f.amount} onInput=${v => set({ amount: v })} placeholder="0,00"/></div>
    ${f.vals ? html`<p class="note">Veio de fora com um valor em cada mês: ${f.vals.map((v, i) => v ? `${MON[i]} ${num(v, 0)}` : '').filter(Boolean).join(', ')}. Se você mudar o valor aqui, ele passa a valer igual para todos.</p>` : null}
    <${Field} label="Em quais meses" wide><div class="mpick">${MON.map((m, i) => html`<button type="button" class=${f.months.includes(i) ? 'on' : ''} aria-pressed=${f.months.includes(i) ? 'true' : 'false'} onClick=${() => set({ months: f.months.includes(i) ? f.months.filter(x => x !== i) : [...f.months, i].sort((a, b) => a - b) })}>${m}</button>`)}</div><div class="row"><button type="button" class="mini" onClick=${() => set({ months: ALL })}>Todos</button><button type="button" class="mini" onClick=${() => set({ months: [] })}>Nenhum</button></div><//><//>`;
}
export function DreamSheet({ id }) {
  const S = get(), it = id && S.dreamsL.find(x => x.id === id), y = S.cfg.year, [err, setErr] = useState('');
  const [f, set] = useDraft(() => it ? { ...it, target: num(it.target, 2), saved: num(it.saved, 2) } : { name: '', target: '', saved: '', due: `${y}-12` });
  const d = { target: parseNum(f.target), saved: parseNum(f.saved), due: f.due };
  const save = () => { if (!f.name.trim()) return setErr('Dê um nome ao sonho.'); if (!(d.target > 0)) return setErr('Diga quanto custa.'); put('dreams', id || uid(), { name: f.name.trim(), ...d, log: it?.log || [], at: it?.at || Date.now() }, 'Sonho salvo.'); closeSheet(); };
  const ms = Array.from({ length: 36 }, (_, i) => { const n = today(), k = +n.slice(0, 4) * 12 + +n.slice(5, 7) - 1 + i; return [`${Math.floor(k / 12)}-${String(k % 12 + 1).padStart(2, '0')}`, `${MONTHS[k % 12]} de ${Math.floor(k / 12)}`]; });
  return html`<${Sheet} title=${id ? 'Editar sonho' : 'Novo sonho'} tone="ver" onSubmit=${save} foot=${html`${id ? html`<button type="button" class="btn ghost danger" onClick=${() => { put('dreams', id, null, 'Apagado.'); closeSheet(); }}>Apagar</button>` : null}${err ? html`<span class="err" role="alert">${err}</span>` : null}<button class="btn">Salvar</button>`}>
    <${Text} wide label="Qual é o sonho?" value=${f.name} onInput=${v => set({ name: v })} placeholder="Viagem para o Chile"/>
    <div class="g2"><${Text} label="Quanto custa (R$)" inputmode="decimal" value=${f.target} onInput=${v => set({ target: v })} placeholder="8.000"/><${Text} label="Já tenho (R$)" inputmode="decimal" value=${f.saved} onInput=${v => set({ saved: v })} placeholder="0"/></div>
    <div class="fld wide"><label class="lb" for="dream-due">Para quando</label><select id="dream-due" onChange=${e => set({ due: e.target.value })}>${(ms.some(m => m[0] === f.due) ? ms : [[f.due, f.due], ...ms]).map(([v, t]) => html`<option value=${v} selected=${v === f.due}>${t}</option>`)}</select></div>
    ${d.target > d.saved ? html`<p class="note"><b>${brl(dreamPer(d))}</b> por mês, durante ${dreamMonths(d)} ${dreamMonths(d) === 1 ? 'mês' : 'meses'}.</p>` : null}<//>`;
}
export function SaveSheet({ id }) {
  const d = get().dreamsL.find(x => x.id === id), [f, set] = useDraft(() => ({ v: '' })); if (!d) return null;
  const save = () => { const v = parseNum(f.v) || Math.round(dreamPer(d)); closeSheet(); stash(d, v); };
  return html`<${Sheet} title=${d.name} tone="ver" onSubmit=${save} foot=${html`<button class="btn">Registrar</button>`}><${Text} wide label="Quanto você guardou? (R$)" inputmode="decimal" value=${f.v} onInput=${v => set({ v })} placeholder=${num(Math.round(dreamPer(d)))}/><p class="soft">Você tem ${brl(d.saved)} de ${brl(d.target)}.</p><//>`;
}
