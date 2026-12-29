import { html, useState, useEffect, useRef, Flip, Num, Icon, IconBtn, Task, cx, Sheet, Text, useDraft, Face } from '../ui.js';
import { get, ui, ping, patch, openSheet, write, closeSheet, env, toast, abreDia } from '../store.js';
import { burst, sunrise, buzz, calm } from '../fx.js';
import { clock, mins } from '../agenda.js';
import { today, addDays, weekDays, weekStart, fmt, range, WD, holidayOn, toDate, cap } from '../dates.js';
import { hm, planned, capFor, weekId, nextStep, areaColor, habitDue, mark, uid } from '../model.js';
import { AddLine } from './hoje.js';

export const moveTask = (id, date) => { const t = get().tasksL.find(x => x.id === id); if (t && (t.date || null) !== date) patch('tasks', id, { date }, date ? `Movida para ${fmt.wdl(date)}.` : 'Guardada sem data.'); };
export function weekStats(d) {
  const S = get(), ds = weekDays(d), ts = ds.flatMap(x => S.tasksBy[x] || []); let due = 0, hd = 0;
  for (const h of S.habitsL) { const c = ds.filter(x => mark(S.days, h, x)).length; const n = h.mode === 'times' ? h.per : ds.filter(x => habitDue(h, x)).length; due += n; hd += Math.min(c, n); }
  const md = ds.map(x => S.days[x]?.mood).filter(Boolean);
  return { ts, done: ts.filter(t => t.done), open: ts.filter(t => !t.done), due, hd, mood: md.length ? md.reduce((a, b) => a + b) / md.length : null };
}

// Espalha as tarefas sem data pelos dias que ainda têm espaço, sempre no mais folgado.
export function spread(ds) {
  const S = get(), now = today(), days = ds.filter(d => d >= now), left = {}; days.forEach(d => { left[d] = capFor(S, d) - planned(S.tasksBy[d] || []); });
  const ts = (S.tasksBy.none || []).filter(t => !t.done).sort((a, b) => (b.top ? 1 : 0) - (a.top ? 1 : 0) || (b.mins || 30) - (a.mins || 30)), ops = [];
  for (const t of ts) { const m = t.mins || 30, d = days.filter(x => left[x] >= m).sort((a, b) => left[b] - left[a] || (a < b ? -1 : 1))[0]; if (d) { left[d] -= m; ops.push(['tasks', t.id, { ...t, date: d }]); } }
  if (!ops.length) return toast('Os dias que restam já estão cheios.'); buzz(15);
  write(ops, `${ops.length === 1 ? 'Uma tarefa ganhou' : `${ops.length} tarefas ganharam`} dia.${ops.length < ts.length ? ` ${ts.length - ops.length} ${ts.length - ops.length === 1 ? 'segue' : 'seguem'} sem data.` : ''}`);
}
function Column({ d, title, sub, ts, evs, capm, act }) {
  const p = planned(ts), now = today();
  return html`<section class=${cx('col', d === now && 'now', !d && 'tray', d && d < now && 'past')} data-drop=${d || 'none'} aria-label=${title}>
    <header>${d ? html`<button onClick=${() => abreDia(d)}><b>${toDate(d).getDate()}</b><span>${title}</span></button>` : html`<div><span>${title}</span></div>`}<small>${sub}</small></header>
    ${d ? html`<div class=${cx('capb', p > capm && 'over')} title=${`${hm(p)} de ${hm(capm)}`}><i style=${{ transform: `scaleX(${Math.min(1, p / Math.max(1, capm))})` }}></i></div>` : null}
    ${evs?.map(e => html`<button class=${cx('evl', e.k)} style=${e.c ? { '--c': e.c } : null} onClick=${e.f}>${e.h ? html`<b>${e.h}</b>` : null}<span>${e.t}</span></button>`)}
    ${act}<${Flip} class="tasks">${ts.map(t => html`<${Task} key=${t.id} t=${t} drag=${moveTask} compact/>`)}<//>
    <${AddLine} date=${d} placeholder="Adicionar" label=${`Nova tarefa, ${title}`}/></section>`;
}

export function Semana() {
  const S = get(), ds = weekDays(ui.date), now = today(), id = weekId(ui.date), R = S.reviews[id] || {}, foc = R.focus || [], st = weekStats(ui.date);
  const thisW = weekStart(now) === ds[0], none = (S.tasksBy.none || []).filter(t => !t.done), shift = n => { dir.current = n; ui.date = addDays(ui.date, n); ping(); };
  const setF = f => patch('reviews', id, { focus: f });
  const [v, set] = useState(''), bd = useRef(), dir = useRef(0);
  useEffect(() => { const b = bd.current, c = b?.querySelector('.col.now'); if (b) b.scrollLeft = c && b.scrollWidth > b.clientWidth + 8 ? c.offsetLeft - parseFloat(getComputedStyle(b).paddingLeft) : 0; }, [ds[0]]);
  const items = d => { const h = holidayOn(d); return [...(h ? [{ t: h.name, k: 'hol', f: () => openSheet('feriados') }] : []), ...S.eventsL.filter(e => e.start <= d && e.end >= d).map(e => ({ t: e.title, k: 'mine', f: () => openSheet('event', { id: e.id }) })), ...(S.calBy[d] || []).map(e => ({ t: e.t, h: e.h && e.s === d ? clock(mins(e.h)) : '', c: e.color, k: 'cal', f: () => openSheet('cal', { id: e.id }) }))]; };
  const tot = ds.reduce((a, d) => a + planned(S.tasksBy[d] || []), 0), room = ds.filter(d => d >= now).reduce((a, d) => a + Math.max(0, capFor(S, d) - planned(S.tasksBy[d] || [])), 0), allF = i => foc.length > 1 && foc.every((x, j) => x.done || j === i);
  return html`<div class="page semana">
    <section class="field ceu"><div class="wrap head">
      <div><h1>${thisW ? 'Esta semana' : 'Semana'}</h1><p class="sub">${range(ds[0], ds[6])}${ds[6] >= now ? html`. <b><${Num} v=${tot} f=${x => hm(Math.round(x / 5) * 5)}/></b> planejadas, <b><${Num} v=${room} f=${x => hm(Math.round(x / 5) * 5)}/></b> livres.` : ''}</p></div>
      <div class="acts"><${IconBtn} n="esq" label="Semana anterior" onClick=${() => shift(-7)}/>${thisW ? null : html`<button class="btn ghost" onClick=${() => { ui.date = now; ping(); }}>Esta semana</button>`}<${IconBtn} n="dir" label="Próxima semana" onClick=${() => shift(7)}/>
        ${env.sample ? html`<button class="btn ghost" onClick=${() => openSheet('aiweek', { d: ds[0] })}><${Icon} n="ia" s=${18}/>Planejar com o Claude</button>` : null}
        <button class="btn dark" onClick=${() => openSheet('review', { d: ds[0] })}>${R.closed ? 'Ver revisão' : 'Revisar semana'}</button></div>
      <div class="three"><h2>Se só três coisas acontecerem, que sejam estas</h2><ol>
        ${foc.map((f, i) => html`<li class=${f.done ? 'done' : ''}><button class="ft" role="checkbox" aria-checked=${f.done ? 'true' : 'false'} onClick=${e => { if (!f.done) allF(i) ? sunrise() : burst(e.currentTarget, '#2A1030'); setF(foc.map((x, j) => j === i ? { ...x, done: !x.done } : x)); }}>${f.text}</button><${IconBtn} n="x" s=${16} label=${`Remover ${f.text}`} onClick=${() => setF(foc.filter((_, j) => j !== i))}/></li>`)}
        ${foc.length < 3 ? html`<li class="new"><form onSubmit=${e => { e.preventDefault(); if (v.trim()) { setF([...foc, { text: v.trim(), done: false }]); set(''); } }}><input name="foco-semana" autocomplete="off" aria-label="Novo foco da semana" placeholder=${foc.length ? 'Mais um foco' : 'O primeiro foco da semana'} value=${v} onInput=${e => set(e.target.value)}/>${v.trim() ? html`<button class="btn sm dark">Definir</button>` : null}</form></li>` : null}</ol></div>
    </div></section>
    <div class="board" ref=${bd} tabindex="0" aria-label="Quadro da semana, role para o lado. Arraste as tarefas entre os dias; no celular, segure e arraste.">
      ${ds.map((d, i) => { const ts = S.tasksBy[d] || [], p = planned(ts), c = capFor(S, d); return html`<${Column} key=${d} d=${d} title=${WD[i]} capm=${c} ts=${ts} evs=${items(d)} sub=${p > c ? c ? `${hm(p - c)} a mais` : 'cheio' : p ? hm(p) : c ? 'livre' : 'cheio'}/>`; })}
      <${Column} key="none" d=${null} title="Sem data" ts=${none} sub=${none.length ? String(none.length) : ''} act=${none.length && ds[6] >= now ? html`<button class="btn sm ghost" onClick=${() => spread(ds)}><${Icon} n="semana" s=${16}/>Distribuir</button>` : null}/>
    </div></div>`;
}

export function ReviewSheet({ d, so }) {
  const S = get(), id = weekId(d), R = S.reviews[id] || {}, st = weekStats(d), nw = addDays(weekStart(d), 7), ni = weekId(nw), NF = S.reviews[ni]?.focus || [], planeja = nw <= addDays(today(), 7) && nw >= weekStart(today()) && !NF.length, idea = S.goalsL.filter(g => g.status === 'active' && g.focus).map(nextStep).filter(Boolean).map(s => s.text).slice(0, 3);
  const [f, set] = useDraft(() => ({ went: R.went || '', change: R.change || '', carry: true, tres: ['', '', ''] })), poe = (i, v) => set({ tres: f.tres.map((x, j) => j === i ? v : x) });
  const save = () => {
    const T = f.tres.map(x => x.trim()).filter(Boolean), ops = so ? [] : [['reviews', id, { ...R, went: f.went, change: f.change, closed: true, stats: { done: st.done.length, total: st.ts.length, hd: st.hd, due: st.due, mood: st.mood } }]];
    if (planeja && T.length) ops.push(['reviews', ni, { ...(S.reviews[ni] || {}), focus: T.map(text => ({ text, done: false })) }]);
    if (f.carry && !so) st.open.forEach(t => ops.push(['tasks', t.id, { ...t, date: nw }]));
    if (ops.length) write(ops, so ? 'Semana planejada.' : T.length ? 'Semana fechada, e a próxima já tem rumo.' : 'Semana revisada.'); closeSheet(); if (ops.length) sunrise(); if (planeja && T.length && ui.page === 'hoje' && nw <= today()) location.hash = 'semana';
  };
  return html`<${Sheet} title=${so ? 'Planejar a semana' : `Semana de ${range(weekStart(d), addDays(weekStart(d), 6))}`} tone="ceu" onSubmit=${save} foot=${html`<button class="btn">${so ? 'Pronto' : 'Fechar a semana'}</button>`}>
    ${so ? null : html`<div class="stats"><div><b><${Num} v=${st.done.length}/><small> de ${st.ts.length}</small></b><span>tarefas</span></div><div><b><${Num} v=${st.due ? Math.round(st.hd / st.due * 100) : 0}/><small>%</small></b><span>dos hábitos</span></div><div>${st.mood ? html`<${Face} m=${Math.round(st.mood)} s=${40}/>` : html`<b>–</b>`}<span>humor médio</span></div></div>
    ${st.done.length ? html`<p class="soft">Você fez: ${st.done.slice(0, 6).map(t => t.title).join(', ')}${st.done.length > 6 ? ` e mais ${st.done.length - 6}` : ''}.</p>` : null}
    <${Text} area label="O que funcionou?" rows=${3} value=${f.went} onInput=${v => set({ went: v })} placeholder="Repetir isto na próxima…"/>
    <${Text} area label="O que você muda na próxima semana?" rows=${3} value=${f.change} onInput=${v => set({ change: v })} placeholder="Uma mudança pequena já serve…"/>
    ${st.open.length ? html`<label class="chk"><input type="checkbox" checked=${f.carry} onChange=${e => set({ carry: e.target.checked })}/>Levar ${st.open.length === 1 ? 'a tarefa aberta' : `as ${st.open.length} tarefas abertas`} para segunda, ${fmt.day(nw)}</label>` : null}`}
    ${planeja ? html`<fieldset class="tres"><legend>Três coisas para ${nw <= today() ? 'esta semana' : `a semana de ${fmt.short(nw)}`}</legend>${f.tres.map((v, i) => html`<div key=${i}><b aria-hidden="true">${i + 1}</b><input name=${'tres-' + i} autocomplete="off" aria-label=${`Foco ${i + 1} da semana`} placeholder=${idea[i] ? `Ex.: ${idea[i].toLowerCase()}` : ['O que não pode faltar', 'Mais uma', 'E a última'][i]} value=${v} onInput=${e => poe(i, e.target.value)}/></div>`)}</fieldset>` : null}<//>`;
}
