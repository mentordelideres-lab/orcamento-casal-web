import { html, useState, Icon, IconBtn, Task, cx, Sheet, Text, useDraft, Face } from '../ui.js';
import { get, ui, ping, patch, openSheet, write, closeSheet, env } from '../store.js';
import { today, addDays, weekDays, weekStart, fmt, range, WD, holidayOn, toDate, cap } from '../dates.js';
import { hm, planned, capFor, weekId, areaColor, habitDue, mark, uid } from '../model.js';
import { AddLine } from './hoje.js';

export const moveTask = (id, date) => { const t = get().tasksL.find(x => x.id === id); if (t && (t.date || null) !== date) patch('tasks', id, { date }, date ? `Movida para ${fmt.wdl(date)}.` : 'Guardada sem data.'); };
export function weekStats(d) {
  const S = get(), ds = weekDays(d), ts = ds.flatMap(x => S.tasksBy[x] || []); let due = 0, hd = 0;
  for (const h of S.habitsL) { const c = ds.filter(x => mark(S.days, h, x)).length; const n = h.mode === 'times' ? h.per : ds.filter(x => habitDue(h, x)).length; due += n; hd += Math.min(c, n); }
  const md = ds.map(x => S.days[x]?.mood).filter(Boolean);
  return { ts, done: ts.filter(t => t.done), open: ts.filter(t => !t.done), due, hd, mood: md.length ? md.reduce((a, b) => a + b) / md.length : null };
}

function Column({ d, title, sub, ts, evs, capm }) {
  const [over, set] = useState(false), p = planned(ts), now = today();
  return html`<section class=${cx('col', d === now && 'now', !d && 'tray', d && d < now && 'past', over && 'over')} aria-label=${title}
    onDragOver=${e => { e.preventDefault(); set(true); }} onDragLeave=${e => { if (!e.currentTarget.contains(e.relatedTarget)) set(false); }}
    onDrop=${e => { e.preventDefault(); set(false); moveTask(e.dataTransfer.getData('text/plain'), d); }}>
    <header>${d ? html`<button onClick=${() => { ui.date = d; location.hash = 'hoje'; }}><b>${toDate(d).getDate()}</b><span>${title}</span></button>` : html`<div><span>${title}</span></div>`}<small>${sub}</small></header>
    ${d ? html`<div class=${cx('capb', p > capm && 'over')} title=${`${hm(p)} de ${hm(capm)}`}><i style=${{ width: `${Math.min(100, p / capm * 100)}%` }}></i></div>` : null}
    ${evs?.map(e => html`<button class="evl" onClick=${() => e.id && openSheet('event', { id: e.id })}>${e.title || e.name}</button>`)}
    <ul class="tasks">${ts.map(t => html`<${Task} key=${t.id} t=${t} drag compact/>`)}</ul>
    <${AddLine} date=${d} placeholder="Adicionar" label=${`Nova tarefa, ${title}`}/></section>`;
}

export function Semana() {
  const S = get(), ds = weekDays(ui.date), now = today(), id = weekId(ui.date), R = S.reviews[id] || {}, foc = R.focus || [], st = weekStats(ui.date);
  const thisW = weekStart(now) === ds[0], none = (S.tasksBy.none || []).filter(t => !t.done), shift = n => { ui.date = addDays(ui.date, n); ping(); };
  const setF = f => patch('reviews', id, { focus: f });
  const [v, set] = useState('');
  return html`<div class="page semana">
    <section class="field ceu"><div class="wrap head">
      <div><h1>${thisW ? 'Esta semana' : 'Semana'}</h1><p class="sub">${range(ds[0], ds[6])}</p></div>
      <div class="acts"><${IconBtn} n="esq" label="Semana anterior" onClick=${() => shift(-7)}/>${thisW ? null : html`<button class="btn ghost" onClick=${() => { ui.date = now; ping(); }}>Esta semana</button>`}<${IconBtn} n="dir" label="Próxima semana" onClick=${() => shift(7)}/>
        ${env.sample ? html`<button class="btn ghost" onClick=${() => openSheet('aiweek', { d: ds[0] })}><${Icon} n="ia" s=${18}/>Planejar com o Claude</button>` : null}
        <button class="btn dark" onClick=${() => openSheet('review', { d: ds[0] })}>${R.closed ? 'Ver revisão' : 'Revisar semana'}</button></div>
      <div class="three"><h2>Se só três coisas acontecerem, que sejam estas</h2><ol>
        ${foc.map((f, i) => html`<li class=${f.done ? 'done' : ''}><button class="ft" role="checkbox" aria-checked=${f.done ? 'true' : 'false'} onClick=${() => setF(foc.map((x, j) => j === i ? { ...x, done: !x.done } : x))}>${f.text}</button><${IconBtn} n="x" s=${16} label=${`Remover ${f.text}`} onClick=${() => setF(foc.filter((_, j) => j !== i))}/></li>`)}
        ${foc.length < 3 ? html`<li class="new"><form onSubmit=${e => { e.preventDefault(); if (v.trim()) { setF([...foc, { text: v.trim(), done: false }]); set(''); } }}><input name="foco-semana" autocomplete="off" aria-label="Novo foco da semana" placeholder=${foc.length ? 'Mais um foco' : 'O primeiro foco da semana'} value=${v} onInput=${e => set(e.target.value)}/>${v.trim() ? html`<button class="btn sm dark">Definir</button>` : null}</form></li>` : null}</ol></div>
    </div></section>
    <div class="board" tabindex="0" aria-label="Quadro da semana, role para o lado">
      ${ds.map((d, i) => { const ts = S.tasksBy[d] || [], h = holidayOn(d), p = planned(ts), c = capFor(S, d); return html`<${Column} key=${d} d=${d} title=${WD[i]} capm=${c} ts=${ts} evs=${[...(h ? [h] : []), ...S.eventsL.filter(e => e.start <= d && e.end >= d)]} sub=${p > c ? `passou ${hm(p - c)}` : p ? hm(p) : 'livre'}/>`; })}
      <${Column} key="none" d=${null} title="Sem data" ts=${none} sub=${none.length ? String(none.length) : ''}/>
    </div></div>`;
}

export function ReviewSheet({ d }) {
  const S = get(), id = weekId(d), R = S.reviews[id] || {}, st = weekStats(d), nw = addDays(weekStart(d), 7);
  const [f, set] = useDraft(() => ({ went: R.went || '', change: R.change || '', carry: true }));
  const save = () => {
    const ops = [['reviews', id, { ...R, went: f.went, change: f.change, closed: true, stats: { done: st.done.length, total: st.ts.length, hd: st.hd, due: st.due, mood: st.mood } }]];
    if (f.carry) st.open.forEach(t => ops.push(['tasks', t.id, { ...t, date: nw }]));
    write(ops, 'Semana revisada.'); closeSheet();
  };
  return html`<${Sheet} title=${`Semana de ${range(weekStart(d), addDays(weekStart(d), 6))}`} tone="ceu" onSubmit=${save} foot=${html`<button class="btn">Fechar a semana</button>`}>
    <div class="stats"><div><b>${st.done.length}<small> de ${st.ts.length}</small></b><span>tarefas</span></div><div><b>${st.due ? Math.round(st.hd / st.due * 100) : 0}<small>%</small></b><span>dos hábitos</span></div><div>${st.mood ? html`<${Face} m=${Math.round(st.mood)} s=${40}/>` : html`<b>–</b>`}<span>humor médio</span></div></div>
    ${st.done.length ? html`<p class="soft">Você fez: ${st.done.slice(0, 6).map(t => t.title).join(', ')}${st.done.length > 6 ? ` e mais ${st.done.length - 6}` : ''}.</p>` : null}
    <${Text} area label="O que funcionou?" rows=${3} value=${f.went} onInput=${v => set({ went: v })} placeholder="Repetir isto na próxima…"/>
    <${Text} area label="O que você muda na próxima semana?" rows=${3} value=${f.change} onInput=${v => set({ change: v })} placeholder="Uma mudança pequena já serve…"/>
    ${st.open.length ? html`<label class="chk"><input type="checkbox" checked=${f.carry} onChange=${e => set({ carry: e.target.checked })}/>Levar ${st.open.length === 1 ? 'a tarefa aberta' : `as ${st.open.length} tarefas abertas`} para segunda, ${fmt.day(nw)}</label>` : null}<//>`;
}
