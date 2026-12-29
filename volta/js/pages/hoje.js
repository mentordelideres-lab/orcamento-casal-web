import { html, useState, useEffect, useRef, Icon, IconBtn, Check, Task, Face, AutoText, Dial, cx, useWidth, Flip, Num } from '../ui.js';
import { gaps, clock, hhm, mins } from '../agenda.js';
import { kindText } from '../feriados.js';
import { Recado } from '../ritmo.js';
import { swipe, buzz } from '../fx.js';
import { bills, dueSoon, whenDue, pay } from '../contas.js';
import { get, ui, env, cfg, ping, dayPatch, write, openSheet, toast } from '../store.js';
import { today, addDays, diff, fmt, cap, ymd, yearDays, holidayOn, rel, parseQuick } from '../dates.js';
import { habitDue, mark, weekCount, habitPlan, areaColor, MOODS, dayStat, hm, load, capFor, uid, brl } from '../model.js';

export function toggleHabit(h, d, v) {
  const S = get(), cur = mark(S.days, h, d), nv = v ?? (cur ? 0 : 1);
  dayPatch(d, { h: { ...(S.days[d]?.h || {}), [h.id]: nv } });
}
export function addTask(text, o = {}) {
  const q = parseQuick(text), S = get(), id = uid();
  const t = { title: q.title, date: q.date ?? o.date ?? null, time: q.time || o.time || null, mins: q.mins || 30, done: false, top: false, area: o.area || '', goalId: o.goalId || null, stepId: o.stepId || null, note: '', at: Date.now() };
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

// ---------- a fita do dia: um traço a cada 15 minutos ----------
const isWork = (S, d, m) => new Date(d + 'T12:00').getDay() % 6 && !(holidayOn(d)?.kind && holidayOn(d).kind !== 'fac') && m >= mins(S.cfg.workA) && m < mins(S.cfg.workB);
const openBlock = b => openSheet(b[2].type, { id: b[2].id });
const colorOf = b => b[2].type === 'task' ? (b[2].area ? `var(--d-${b[2].area})` : '#FFC62E') : b[2].color;
export function DayStrip({ d }) {
  const S = get(), [ref, w] = useWidth(), [hov, set] = useState(null), B = S.blocks(d), isT = d === today(), N = new Date(), now = N.getHours() * 60 + N.getMinutes(), G = useRef({}).current;
  const a = Math.min(360, ...B.map(b => Math.floor(b[0] / 60) * 60), isT ? Math.floor(now / 60) * 60 : 360), stp = w > 560 ? 10 : 15, n = (1440 - a) / stp, x = m => (m - a) / (1440 - a) * (w - 16) + 8, H = 62;
  const at = e => { const b = ref.current.getBoundingClientRect(), m = Math.max(a, Math.min(1439, a + (e.clientX - b.left - 8) / (w - 16) * (1440 - a))); return { m, b: B.find(z => m >= z[0] - 3 && m < z[1] + 3) }; };
  const free = m => { const nx = B.find(b => b[0] > m); return nx ? `Livre até ${clock(nx[0])}` : 'Livre até o fim do dia'; }, slot = m => Math.floor(m / 15) * 15;
  const ticks = w ? Array.from({ length: n }, (_, i) => { const m = a + i * stp, b = B.find(z => z[0] < m + stp && z[1] > m), h = b ? 44 : isWork(S, d, m) ? 9 : 17; return html`<rect key=${m} x=${x(m)} y=${H - h} width=${stp === 10 ? 3.4 : 4} height=${h} rx="2" fill=${b ? colorOf(b) : '#fff'} opacity=${(isT && m + stp < now ? .38 : 1) * (b ? 1 : .42)}/>`; }) : null;
  return html`<div class="strip2" ref=${ref} style=${{ touchAction: 'pan-y' }} onPointerMove=${e => { if (e.pointerType === 'mouse' || G.on) set(at(e)); }} onPointerDown=${e => { G.on = true; set(at(e)); }} onPointerUp=${() => { G.on = false; }} onPointerLeave=${() => { G.on = false; set(null); }} onClick=${e => { const p = at(e); if (p.b) openBlock(p.b); else if (d >= today() && !(isT && p.m < now)) openSheet('quick', { date: d, time: hhm(slot(p.m)) }); }}>
    <svg width=${w || 10} height=${H + 24} role="img" aria-label=${B.length ? B.map(b => `${clock(b[0])}: ${b[2].t}`).join('; ') : 'Nenhuma hora marcada'}>${ticks}
      ${[6, 9, 12, 15, 18, 21].filter(h => h * 60 >= a).map(h => html`<text x=${x(h * 60) + 2} y=${H + 19} text-anchor=${h * 60 - a < 30 ? 'start' : 'middle'}>${h}h</text>`)}
      ${hov ? html`<rect x=${x(hov.m) - 1} y="0" width="2" height=${H} rx="1" fill="#fff"/>` : null}
      ${isT && w ? html`<g transform=${`translate(${x(now)} 0)`}><rect x="-1.5" y="6" width="3" height=${H - 6} rx="1.5" fill="#FFC62E"/><circle class="pulse2" cy="8" r="8" fill="#FFC62E"/><circle cy="8" r="7" fill="#FFC62E"/></g>` : null}</svg>
    ${hov ? html`<div class="tip up" style=${{ left: `${Math.max(100, Math.min(w - 100, x(hov.m)))}px` }}><b>${hov.b ? hov.b[2].t : clock(slot(hov.m))}</b><span>${hov.b ? `${clock(hov.b[0])} às ${clock(hov.b[1] % 1440)}` : free(hov.m)}</span>${!hov.b && !(isT && hov.m < now) ? html`<span>Toque para marcar algo</span>` : null}</div>` : null}</div>`;
}
function dayLine(S, d) { // o dia em uma frase
  const B = S.blocks(d).filter(b => b[2].type !== 'task'), N = new Date(), now = d === today() ? N.getHours() * 60 + N.getMinutes() : 0, left = B.filter(b => b[1] > now), fr = gaps(S.blocks(d).map(b => [b[0], b[1]]), Math.max(now, 480), 1320, 60).sort((a, b) => b[1] - b[0] - (a[1] - a[0]))[0];
  if (!left.length) return now > 1260 ? 'O dia está fechando. Que tal registrar como foi?' : B.length ? 'Acabaram os compromissos de hoje.' : `Nenhuma hora marcada. O dia é ${d === today() ? 'todo seu' : 'livre'}.`;
  const f = left[0]; return `${left.length === 1 ? (f[0] <= now ? 'Agora' : 'Um compromisso') : `${left.length} compromissos. ${f[0] <= now ? 'Agora' : 'O próximo'}`}: ${f[2].t}${f[0] <= now ? '' : `, às ${clock(f[0])}`}.${fr ? ` Maior respiro: ${clock(Math.ceil(fr[0] / 15) * 15)} às ${clock(fr[1])}.` : ''}`;
}
// Dá horário às tarefas soltas nos vãos do dia, fora do expediente. As prioridades escolhem primeiro.
export function fitDay(d) {
  const S = get(), N = new Date(), isT = d === today(), we = !(new Date(d + 'T12:00').getDay() % 6) || (holidayOn(d) && holidayOn(d).kind !== 'fac'), busy = S.blocks(d).filter(b => !b[2].done).map(b => [b[0], b[1]]);
  if (!we) busy.push([mins(S.cfg.workA), mins(S.cfg.workB)]);
  const st = Math.max(isT ? Math.ceil((N.getHours() * 60 + N.getMinutes() + 5) / 15) * 15 : 0, we ? 540 : 420), ts = (S.tasksBy[d] || []).filter(t => !t.done && !t.time).sort((a, b) => (b.top ? 1 : 0) - (a.top ? 1 : 0)), ops = []; let no = 0;
  for (const t of ts) { const g = gaps(busy, st, 1350, t.mins || 30)[0]; if (!g) { no++; continue; } const m = Math.ceil(g[0] / 5) * 5; busy.push([m, m + (t.mins || 30) + 10]); ops.push(['tasks', t.id, { ...t, time: hhm(m) }]); }
  if (!ops.length) return toast('Não sobrou espaço livre neste dia. Tente mover algo para amanhã.');
  write(ops, `${ops.length === 1 ? 'Uma tarefa ganhou' : `${ops.length} tarefas ganharam`} horário${no ? `. ${no} não ${no === 1 ? 'coube' : 'couberam'}` : ''}.`); buzz(15);
}

// Dia que passou do que cabe: o que pode ir para o dia seguinte, começando pelo que não é prioridade nem tem hora.
export function sobra(S, d) {
  const ts = S.tasksBy[d] || [], c = capFor(S, d); let v = load(ts); if (d < today() || v <= c) return [];
  const L = []; for (const t of ts.filter(t => !t.done && !t.time).sort((a, b) => (a.top ? 1 : 0) - (b.top ? 1 : 0) || (b.at || 0) - (a.at || 0))) { if (v <= c) break; L.push(t); v -= t.mins || 30; } return L;
}
const alivia = (d, L) => { write(L.map(t => ['tasks', t.id, { ...t, date: addDays(d, 1) }]), `${L.length === 1 ? 'Uma tarefa foi' : `${L.length} tarefas foram`} para ${d === today() ? 'amanhã' : fmt.day(addDays(d, 1))}.`); buzz(10); };

const hello = () => { const h = new Date().getHours(); return h < 5 ? 'Boa madrugada' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; };

export function Hoje() {
  const S = get(), d = ui.date, now = today(), y = S.cfg.year, n = diff(ymd(y, 0, 1), d) + 1, N = yearDays(y), D = S.days[d] || {}, isT = d === now, fut = d > now;
  const ts = S.tasksBy[d] || [], hs = S.habitsL.filter(h => habitDue(h, d)), st = dayStat(S, d), ld = load(ts), cheio = sobra(S, d);
  const late = isT ? S.tasksL.filter(t => t.date && t.date < now && !t.done && diff(t.date, now) < 60) : [];
  const evs = S.eventsL.filter(e => e.start <= d && e.end >= d), hol = holidayOn(d), cals = S.calBy[d] || [], nowM = new Date().getHours() * 60 + new Date().getMinutes(), care = S.careL.filter(c => isT ? c.due <= addDays(d, 7) : c.due === d), due = isT ? dueSoon(S) : bills(S, d.slice(0, 7)).filter(b => b.d === d && !b.pay);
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
    <//><div class="wrap dayw"><${DayStrip} d=${d}/><p>${dayLine(S, d)}</p></div></section>
    <div class="cols wrap">
      <div class="main"><${Recado}/>
        ${S.cfg.word ? html`<p class="word">${y === +d.slice(0, 4) ? 'Palavra do ano' : `Palavra de ${y}`}: <b>${S.cfg.word}</b></p>` : null}
        ${late.length ? html`<div class="note warn"><p><b>${late.length === 1 ? 'Uma tarefa ficou' : `${late.length} tarefas ficaram`} para trás.</b> ${late.slice(0, 2).map(t => t.title).join(', ')}${late.length > 2 ? '…' : ''}</p>
          <div class="row"><button class="btn sm" onClick=${() => moveAll(now, 'Trazidas para hoje.')}>Trazer para hoje</button><button class="btn sm ghost" onClick=${() => moveAll(null, 'Guardadas sem data.')}>Guardar sem data</button><button class="btn sm ghost" onClick=${() => moveAll(undefined, 'Tarefas soltas.')}>Deixar ir</button></div></div>` : null}
        <section><div class="sh"><h2>Plano do dia</h2><span class="capn">${ts.length ? ld ? `${hm(ld)} pela frente` : 'Tudo feito' : ''}</span></div>
          <${Flip} class="tasks">${ts.map(t => html`<${Task} key=${t.id} t=${t}/>`)}<//>
          <${AddLine} date=${d} placeholder=${ts.length ? 'Mais alguma coisa? Ex.: dentista sexta 14h' : 'O que faria este dia valer? Ex.: caminhar 30min'}/>${d >= now && ts.some(t => !t.done && !t.time) ? html`<button class="btn sm ghost fitb" onClick=${() => fitDay(d)}><${Icon} n="relogio" s=${16}/>Dar horário às tarefas</button>` : null}${cheio.length ? html`<div class="note leve"><p><b>Dia cheio.</b> ${isT ? 'Quer passar algo para amanhã?' : 'Quer passar algo para o dia seguinte?'}</p><button class="btn sm" onClick=${() => alivia(d, cheio)}>${cheio.length === 1 ? `Passar “${cheio[0].title.length > 28 ? cheio[0].title.slice(0, 26) + '…' : cheio[0].title}”` : `Passar ${cheio.length} tarefas`}</button></div>` : null}</section>
        ${evs.length || hol || care.length || due.length || cals.length ? html`<section><div class="sh"><h2>Na agenda</h2><button class="btn sm ghost" onClick=${() => openSheet('agendas')}>Agendas</button></div><ul class="agenda">
          ${hol ? html`<li><${Icon} n="bandeira"/><span>${hol.name}</span><small>${kindText(hol)}</small></li>` : null}
          ${cals.map(e => html`<li key=${e.id} class=${cx(isT && e.h && mins(e.h) + e.m < nowM && 'gone')} style=${{ '--c': e.color }}><i class="cd"></i><button class="tl" onClick=${() => openSheet('cal', { id: e.id })}>${e.t}</button><small>${e.h && e.s === d ? clock(mins(e.h)) + (e.m ? ` às ${clock((mins(e.h) + e.m) % 1440)}` : '') : e.e > e.s ? `até ${fmt.day(e.e)}` : 'dia todo'}</small></li>`)}
          ${evs.map(e => html`<li><${Icon} n=${e.kind === 'viagem' || e.kind === 'ferias' ? 'aviao' : e.kind === 'aniversario' ? 'bolo' : 'agendar'}/><button class="tl" onClick=${() => openSheet('event', { id: e.id })}>${e.title}</button><small>${e.time || (e.end > e.start ? `até ${fmt.day(e.end)}` : 'dia todo')}</small></li>`)}
          ${care.map(c => html`<li class=${c.due < now ? 'late' : ''}><${Icon} n="relogio"/><button class="tl" onClick=${() => openSheet('care', { id: c.id })}>${c.name}</button><small>${c.due < now ? 'venceu ' : 'vence '}${rel(c.due)}</small></li>`)}
          ${due.map(b => html`<li key=${b.id + b.d} class=${cx('bl', b.late && 'late')}><${Icon} n="dinheiro"/><button class="tl" onClick=${() => openSheet('money', { id: b.id })}>${b.t}, ${brl(b.v)}<small>${whenDue(b.d)}</small></button><button class="btn sm ghost" onClick=${() => pay(b)}>Paguei</button></li>`)}</ul></section>` : null}
        <section><div class="sh"><h2>Hábitos</h2>${hs.length ? html`<span class="capn"><span class="ticks" aria-hidden="true">${hs.map((h, i) => html`<i class=${i < st.hd ? 'on' : ''}></i>`)}</span>${st.hd} de ${hs.length}</span>` : null}</div>
          ${hs.length ? html`<ul class="habs">${hs.map(h => { const m = mark(S.days, h, d); return html`<li key=${h.id} class=${cx(m && 'on')} onPointerDown=${e => swipe(e, { right: () => toggleHabit(h, d) })} style=${{ '--c': areaColor(h.area) }}>
            <${Check} on=${m > 0} half=${m === .5} label=${h.title} color=${areaColor(h.area)} onClick=${() => toggleHabit(h, d)}/>
            <div><b>${h.title}</b><small>${m === .5 ? 'Versão mínima feita. Conta.' : h.mode === 'times' ? `${weekCount(S.days, h, d)} de ${h.per} nesta semana` : h.when ? `Depois de ${h.when}` : habitPlan(h)}</small></div>
            ${!m && h.min ? html`<button class="mini" title=${h.min} onClick=${() => toggleHabit(h, d, .5)}>Só o mínimo</button>` : null}</li>`; })}</ul>`
          : html`<p class="soft">Nenhum hábito para este dia. <a href="#habitos">Criar um hábito</a></p>`}</section>
      </div>
      <aside class="side">
        <section class=${cx('mood', D.mood && 'md' + D.mood)}><h2>Como foi o dia?</h2>
          ${env.site && env.mode === 'cloud' && !S.cfg.saude ? html`<div class="saude"><p>Humor, sono e energia são dados de saúde. Com a sua autorização, eles ficam guardados na sua conta, só para mostrar a você como foram os seus dias.</p><div class="row"><button type="button" class="btn sm" onClick=${() => cfg({ saude: now })}>Autorizo e quero registrar</button></div><small>Dá para retirar quando quiser, em Ajustes. <a href="../termos.html#saude" target="_blank" rel="noopener">Como cuidamos disso</a></small></div>` : html`<div class="faces" role="radiogroup" aria-label="Humor">${MOODS.map((t, i) => html`<button type="button" role="radio" aria-checked=${D.mood === i + 1 ? 'true' : 'false'} class=${D.mood === i + 1 ? 'on' : ''} disabled=${fut} onClick=${() => { buzz(10); dayPatch(d, { mood: D.mood === i + 1 ? null : i + 1 }); }}><${Face} m=${i + 1}/><span>${t}</span></button>`)}</div>
          <div class="two"><div><span class="lb">Energia</span><div class="dots5" role="radiogroup" aria-label="Energia de 1 a 5">${[1, 2, 3, 4, 5].map(i => html`<button type="button" role="radio" aria-checked=${D.energy === i ? 'true' : 'false'} aria-label=${`Energia ${i}`} class=${i <= (D.energy || 0) ? 'on' : ''} disabled=${fut} onClick=${() => dayPatch(d, { energy: D.energy === i ? null : i })}/>`)}</div></div>
          <div><span class="lb">Sono</span><div class="step"><${IconBtn} n="esq" s=${18} label="Menos meia hora" disabled=${fut} onClick=${() => dayPatch(d, { sleep: Math.max(0, (D.sleep ?? 7.5) - .5) })}/><b>${D.sleep != null ? hm(D.sleep * 60) : '–'}</b><${IconBtn} n="dir" s=${18} label="Mais meia hora" disabled=${fut} onClick=${() => dayPatch(d, { sleep: Math.min(16, (D.sleep ?? 6.5) + .5) })}/></div></div></div>`}
          <${AutoText} k=${d} key=${'n' + d} label="Sobre o dia" placeholder="O que você quer lembrar deste dia?" value=${D.note} onSave=${v => dayPatch(d, { note: v })}/>
          <${AutoText} k=${d} key=${'g' + d} single label="Uma coisa boa" placeholder="Uma coisa boa de hoje" value=${D.good} onSave=${v => dayPatch(d, { good: v })}/>
        </section>
        <${Focus} tasks=${S.tasksBy[now] || []}/>
      </aside>
    </div></div>`;
}
