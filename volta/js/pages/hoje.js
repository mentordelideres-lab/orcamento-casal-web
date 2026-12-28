import { html, useState, useEffect, Icon, IconBtn, Check, Task, Face, AutoText, Dial, cx } from '../ui.js';
import { get, ui, ping, dayPatch, write, openSheet, toast } from '../store.js';
import { today, addDays, diff, fmt, cap, ymd, yearDays, holidayOn, rel, parseQuick } from '../dates.js';
import { habitDue, mark, weekCount, habitPlan, areaColor, MOODS, dayStat, hm, load, capFor, uid } from '../model.js';

export function toggleHabit(h, d, v) {
  const S = get(), cur = mark(S.days, h, d), nv = v ?? (cur ? 0 : 1);
  dayPatch(d, { h: { ...(S.days[d]?.h || {}), [h.id]: nv } });
}
export function addTask(text, o = {}) {
  const q = parseQuick(text), S = get(), id = uid();
  const t = { title: q.title, date: q.date ?? o.date ?? null, time: q.time, mins: q.mins || 30, done: false, top: false, area: o.area || '', goalId: o.goalId || null, stepId: o.stepId || null, note: '', at: Date.now() };
  write([['tasks', id, t]], o.quiet ? null : `Anotado ${t.date ? 'para ' + (diff(today(), t.date) < 2 && t.date >= today() ? rel(t.date) : fmt.day(t.date)) : 'sem data'}.`);
  return id;
}
export function AddLine({ date, placeholder, label }) {
  const [v, set] = useState('');
  return html`<form class="addline" onSubmit=${e => { e.preventDefault(); if (v.trim()) { addTask(v, { date, quiet: parseQuick(v).date == null || parseQuick(v).date === date }); set(''); } }}>
    <${Icon} n="mais"/><input aria-label=${label || 'Nova tarefa'} name="nova-tarefa" autocomplete="off" placeholder=${placeholder} value=${v} onInput=${e => set(e.target.value)}/>${v.trim() ? html`<button class="btn sm">Adicionar</button>` : null}</form>`;
}

let beep; // cronômetro fica fora da tela para continuar ao trocar de página
export const focus = { len: 25, end: 0, left: 25 * 60, on: false, what: '' };
let iv;
const tick = () => {
  focus.left = Math.max(0, Math.round((focus.end - Date.now()) / 1000));
  if (!focus.left) {
    clearInterval(iv); focus.on = false; const d = today(), S = get();
    dayPatch(d, { focus: (S.days[d]?.focus || 0) + focus.len }); toast(`${focus.len} minutos de foco completos. Respire um pouco.`);
    try { const o = beep.createOscillator(), g = beep.createGain(); o.frequency.value = 660; g.gain.setValueAtTime(.12, beep.currentTime); g.gain.exponentialRampToValueAtTime(.001, beep.currentTime + 1.4); o.connect(g).connect(beep.destination); o.start(); o.stop(beep.currentTime + 1.4); } catch (e) { /* sem som */ }
    focus.left = focus.len * 60;
  }
  ping();
};
const start = () => { try { beep ||= new AudioContext(); beep.resume(); } catch (e) { /* sem som */ } focus.on = true; focus.end = Date.now() + focus.left * 1000; clearInterval(iv); iv = setInterval(tick, 500); ping(); };
const pause = () => { clearInterval(iv); focus.on = false; ping(); };
const setLen = n => { pause(); focus.len = n; focus.left = n * 60; ping(); };
function Focus({ tasks }) {
  const m = String(Math.floor(focus.left / 60)).padStart(2, '0'), s = String(focus.left % 60).padStart(2, '0'), p = 1 - focus.left / (focus.len * 60), tot = get().days[today()]?.focus || 0;
  return html`<section class="focus" aria-label="Cronômetro de foco" style=${{ '--p': p }}>
    <h2>Foco</h2><div class="clock" role="timer" aria-label=${`${m}:${s}`}>${[...m].map(c => html`<span>${c}</span>`)}<i>:</i>${[...s].map(c => html`<span>${c}</span>`)}</div>
    <select aria-label="Em que você vai focar" name="foco-tarefa" value=${focus.what} onChange=${e => { focus.what = e.target.value; ping(); }}><option value="">Escolher tarefa…</option>${tasks.filter(t => !t.done).map(t => html`<option value=${t.id} selected=${t.id === focus.what}>${t.title}</option>`)}</select>
    <div class="row"><button class="btn dark" onClick=${focus.on ? pause : start}><${Icon} n=${focus.on ? 'pausa' : 'play'} s=${18} fill/>${focus.on ? 'Pausar' : focus.left < focus.len * 60 ? 'Continuar' : 'Começar'}</button>
    ${focus.left < focus.len * 60 ? html`<${IconBtn} n="reiniciar" label="Zerar cronômetro" onClick=${() => setLen(focus.len)}/>` : [15, 25, 50].map(n => html`<button class=${cx('mini', n === focus.len && 'on')} aria-pressed=${n === focus.len ? 'true' : 'false'} onClick=${() => setLen(n)}>${n}min</button>`)}</div>
    ${tot ? html`<p>${hm(tot)} de foco hoje</p>` : null}</section>`;
}

const hello = () => { const h = new Date().getHours(); return h < 5 ? 'Boa madrugada' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; };

export function Hoje() {
  const S = get(), d = ui.date, now = today(), y = S.cfg.year, n = diff(ymd(y, 0, 1), d) + 1, N = yearDays(y), D = S.days[d] || {}, isT = d === now, fut = d > now;
  const ts = S.tasksBy[d] || [], hs = S.habitsL.filter(h => habitDue(h, d)), st = dayStat(S, d), cap_ = capFor(S, d), ld = load(ts);
  const late = isT ? S.tasksL.filter(t => t.date && t.date < now && !t.done && diff(t.date, now) < 60) : [];
  const evs = S.eventsL.filter(e => e.start <= d && e.end >= d), hol = holidayOn(d), care = S.careL.filter(c => isT ? c.due <= addDays(d, 7) : c.due === d);
  const pick = x => { ui.date = x; ping(); };
  const moveAll = (to, msg) => write(late.map(t => ['tasks', t.id, to === undefined ? null : { ...t, date: to }]), msg);
  return html`<div class="page hoje">
    <section class="field jab hero"><${Dial} sel=${d} onPick=${pick}>
      <h1>${isT ? `${hello()}${S.cfg.name ? ', ' + S.cfg.name : ''}` : cap(fmt.wdl(d))}</h1>
      <p class="sub">${isT ? cap(fmt.full(d)) : fmt.day(d)}</p>
      <div class="daynav"><${IconBtn} n="esq" label="Dia anterior" onClick=${() => pick(addDays(d, -1))}/>
        <button class="pill" onClick=${() => pick(now)}>${n < 1 ? (n === 0 ? `Falta 1 dia para ${y}` : `Faltam ${1 - n} dias para ${y}`) : n > N ? `${y} completo` : `Dia ${n} de ${N}`}</button>
        <${IconBtn} n="dir" label="Próximo dia" onClick=${() => pick(addDays(d, 1))}/></div>
      ${isT ? null : html`<button class="link" onClick=${() => pick(now)}>Voltar para hoje</button>`}
    <//></section>
    <div class="cols wrap">
      <div class="main">
        ${S.cfg.word ? html`<p class="word">${y === +d.slice(0, 4) ? 'Palavra do ano' : `Palavra de ${y}`}: <b>${S.cfg.word}</b></p>` : null}
        ${late.length ? html`<div class="note warn"><p><b>${late.length === 1 ? 'Uma tarefa ficou' : `${late.length} tarefas ficaram`} para trás.</b> ${late.slice(0, 2).map(t => t.title).join(', ')}${late.length > 2 ? '…' : ''}</p>
          <div class="row"><button class="btn sm" onClick=${() => moveAll(now, 'Trazidas para hoje.')}>Trazer para hoje</button><button class="btn sm ghost" onClick=${() => moveAll(null, 'Guardadas sem data.')}>Guardar sem data</button><button class="btn sm ghost" onClick=${() => moveAll(undefined, 'Tarefas soltas.')}>Deixar ir</button></div></div>` : null}
        <section><div class="sh"><h2>Plano do dia</h2><span class=${cx('capn', ld > cap_ && 'over')}>${ts.length ? (ld > cap_ ? `${hm(ld)} planejadas. Cabem ${hm(cap_)}.` : ld ? `${hm(ld)} pela frente` : 'Tudo feito') : ''}</span></div>
          ${ts.length ? html`<ul class="tasks">${ts.map(t => html`<${Task} key=${t.id} t=${t}/>`)}</ul>` : null}
          <${AddLine} date=${d} placeholder=${ts.length ? 'Mais alguma coisa? Ex.: dentista sexta 14h' : 'O que faria este dia valer? Ex.: caminhar 30min'}/></section>
        ${evs.length || hol || care.length ? html`<section><h2>Na agenda</h2><ul class="agenda">
          ${hol ? html`<li><${Icon} n="bandeira"/><span>${hol.name}</span><small>${hol.nat ? 'Feriado nacional' : 'Ponto facultativo'}</small></li>` : null}
          ${evs.map(e => html`<li><${Icon} n=${e.kind === 'viagem' ? 'aviao' : e.kind === 'aniversario' ? 'bolo' : 'agendar'}/><button class="tl" onClick=${() => openSheet('event', { id: e.id })}>${e.title}</button><small>${e.time || (e.end > e.start ? `até ${fmt.day(e.end)}` : 'dia todo')}</small></li>`)}
          ${care.map(c => html`<li class=${c.due < now ? 'late' : ''}><${Icon} n="relogio"/><button class="tl" onClick=${() => openSheet('care', { id: c.id })}>${c.name}</button><small>${c.due < now ? 'venceu ' : 'vence '}${rel(c.due)}</small></li>`)}</ul></section>` : null}
        <section><div class="sh"><h2>Hábitos</h2>${hs.length ? html`<span class="capn">${st.hd} de ${hs.length}</span>` : null}</div>
          ${hs.length ? html`<ul class="habs">${hs.map(h => { const m = mark(S.days, h, d); return html`<li key=${h.id} class=${cx(m && 'on')} style=${{ '--c': areaColor(h.area) }}>
            <${Check} on=${m > 0} half=${m === .5} label=${h.title} color=${areaColor(h.area)} onClick=${() => toggleHabit(h, d)}/>
            <div><b>${h.title}</b><small>${m === .5 ? 'Versão mínima feita. Conta.' : h.mode === 'times' ? `${weekCount(S.days, h, d)} de ${h.per} nesta semana` : h.when ? `Depois de ${h.when}` : habitPlan(h)}</small></div>
            ${!m && h.min ? html`<button class="mini" title=${h.min} onClick=${() => toggleHabit(h, d, .5)}>Só o mínimo</button>` : null}</li>`; })}</ul>`
          : html`<p class="soft">Nenhum hábito para este dia. <a href="#habitos">Criar um hábito</a></p>`}</section>
      </div>
      <aside class="side">
        <section class="mood"><h2>Como foi o dia?</h2>
          <div class="faces" role="radiogroup" aria-label="Humor">${MOODS.map((t, i) => html`<button type="button" role="radio" aria-checked=${D.mood === i + 1 ? 'true' : 'false'} class=${D.mood === i + 1 ? 'on' : ''} disabled=${fut} onClick=${() => dayPatch(d, { mood: D.mood === i + 1 ? null : i + 1 })}><${Face} m=${i + 1}/><span>${t}</span></button>`)}</div>
          <div class="two"><div><span class="lb">Energia</span><div class="dots5" role="radiogroup" aria-label="Energia de 1 a 5">${[1, 2, 3, 4, 5].map(i => html`<button type="button" role="radio" aria-checked=${D.energy === i ? 'true' : 'false'} aria-label=${`Energia ${i}`} class=${i <= (D.energy || 0) ? 'on' : ''} disabled=${fut} onClick=${() => dayPatch(d, { energy: D.energy === i ? null : i })}/>`)}</div></div>
          <div><span class="lb">Sono</span><div class="step"><${IconBtn} n="esq" s=${18} label="Menos meia hora" disabled=${fut} onClick=${() => dayPatch(d, { sleep: Math.max(0, (D.sleep ?? 7.5) - .5) })}/><b>${D.sleep != null ? hm(D.sleep * 60) : '–'}</b><${IconBtn} n="dir" s=${18} label="Mais meia hora" disabled=${fut} onClick=${() => dayPatch(d, { sleep: Math.min(16, (D.sleep ?? 6.5) + .5) })}/></div></div></div>
          <${AutoText} k=${d} key=${'n' + d} label="Sobre o dia" placeholder="O que você quer lembrar deste dia?" value=${D.note} onSave=${v => dayPatch(d, { note: v })}/>
          <${AutoText} k=${d} key=${'g' + d} single label="Uma coisa boa" placeholder="Uma coisa boa de hoje" value=${D.good} onSave=${v => dayPatch(d, { good: v })}/>
        </section>
        <${Focus} tasks=${S.tasksBy[now] || []}/>
      </aside>
    </div></div>`;
}
