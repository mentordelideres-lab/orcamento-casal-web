import { html, useState, useRef, Num, Flip, Icon, IconBtn, Bar, Check, cx, Empty, Sheet, Text, Pick, Seg, Field, AreaPick, AreaTag, useDraft } from '../ui.js';
import { get, ui, openSheet, closeSheet, write, patch, put, env, toast, ping } from '../store.js';
import { today, addDays, ymd, MON, MONTHS, fmt, weekDays, cap, rel } from '../dates.js';
import { DeAntes } from '../virada.js';
import { daMeta, progress, expected, pace, nextStep, areaColor, TEMPLATES, goalFrom, uid, num, brl, parseNum, capFor, perMonth } from '../model.js';
import { sunrise, burst, buzz } from '../fx.js';
import { ASK, waysOf, wayOf } from '../jeitos.js';
import { Side, Detail, WayFields, check, isLive, facts } from '../medidas.js';

export function doneStep(g, sid) {
  const S = get(), s = g.steps.find(x => x.id === sid), on = !s.done;
  const ops = [['goals', g.id, { ...g, steps: g.steps.map(x => x.id === sid ? { ...x, done: on, doneAt: on ? today() : null } : x) }]];
  S.tasksL.filter(t => t.goalId === g.id && t.stepId === sid && t.done !== on).forEach(t => ops.push(['tasks', t.id, { ...t, done: on, doneAt: on ? Date.now() : null }]));
  write(ops, on ? 'Passo concluído.' : null); if (on && g.steps.length > 1 && g.steps.every(x => x.done || x.id === sid)) sunrise();
}
const of = g => /R\$/.test(g.unit) ? `${brl(g.now)} de ${brl(g.target)}` : `${num(g.now)} de ${num(g.target)} ${g.unit}`;
const val = (g, v) => /R\$/.test(g.unit) ? brl(v) : `${num(v)} ${g.unit}`;

// O número da meta muda ali mesmo: arraste, toque em + ou digite na folha.
function Dose({ g, exp }) {
  const [v, set] = useState(null), t = useRef(), cur = v ?? g.now, rs = /R\$/.test(g.unit), up = g.target >= g.from, lo = Math.min(g.from, g.target, g.now), hi = Math.max(g.from, g.target, g.now), span = Math.abs(g.target - g.from) || 1;
  const st = rs ? Math.max(10, 10 ** Math.max(1, Math.floor(Math.log10(span / 10)))) : span <= 5 && !Number.isInteger(span) ? .5 : wayOf(g).step || Math.max(1, Math.round(span / 50)), one = (up ? 1 : -1) * (rs ? st : st <= 1 ? st : 1);
  const save = x => { clearTimeout(t.current); x = Math.round(x * 100) / 100; const hit = up ? x >= g.target && g.now < g.target : x <= g.target && g.now > g.target; patch('goals', g.id, { now: x, log: [...(g.log || []).filter(l => l.d !== today()), { d: today(), v: x }].slice(-200) }); set(null); if (hit) { sunrise(); toast('Você chegou no número da meta.'); } };
  const p = Math.min(1, Math.max(0, (cur - g.from) / (g.target - g.from || 1)));
  const xp = exp > 0 && exp < 1 ? html`<i class="xp" style=${{ left: `${(up ? exp : 1 - exp) * 100}%` }} title="Onde você estaria no ritmo do prazo"></i>` : null;
  return html`<b><${Num} v=${p * 100} ms=${v == null ? 800 : 120}/><small>%</small></b><div class="dose trk"><input type="range" name=${'v-' + g.id} class=${up ? '' : 'rev'} min=${lo} max=${hi} step=${st} value=${cur} aria-label=${`Quanto já foi em ${g.title}`} style=${{ '--v': `${(cur - lo) / (hi - lo || 1) * 100}%` }} onInput=${e => { buzz(3); set(+e.target.value); }} onChange=${e => save(+e.target.value)}/>${xp}</div>
    <div class="gx"><button type="button" class="dn" onClick=${() => openSheet('log', { id: g.id })}><b>${rs ? brl(cur) : num(cur)}</b><small> de ${rs ? brl(g.target) : `${num(g.target)} ${g.unit}`}${wayOf(g).money && g.now < g.target ? html`<small class="pm">${brl(perMonth(g))} por mês</small>` : null}</small></button>
    <button type="button" class="btn sm ghost" onClick=${e => { burst(e.currentTarget, areaColor(g.area)); save(Math.min(hi, Math.max(lo, cur + one))); }}>${one > 0 ? '+' : '−'}${rs ? brl(Math.abs(one)) : num(Math.abs(one))}</button></div>`;
}
function Trail({ g, exp }) { // um traço por passo; tocar conclui
  return html`<div class="trail trk">${g.steps.map(s => html`<button type="button" key=${s.id} class=${cx(s.done && 'on')} role="checkbox" aria-checked=${s.done ? 'true' : 'false'} aria-label=${s.text} title=${s.text} onClick=${e => { if (!s.done) burst(e.currentTarget, areaColor(g.area)); doneStep(g, s.id); }}><i></i></button>`)}${exp > 0 && exp < 1 ? html`<b class="xp" style=${{ left: `${exp * 100}%` }} title="Onde você estaria no ritmo do prazo"></b>` : null}</div>`;
}
function Goal({ g }) {
  const S = get(), p = progress(g), pc = pace(g), n = nextStep(g), task = n && S.tasksL.find(t => t.stepId === n.id && !t.done && t.date), hs = S.habitsL.filter(h => daMeta(h, g)), F = facts(g);
  return html`<article data-k=${g.id} class=${cx('goal', g.focus && 'foc', g.status)} style=${{ '--c': areaColor(g.area) }}>
    <button class="gt" onClick=${() => openSheet('goal', { id: g.id })}><h3>${g.title}</h3>${F.length ? html`<p class="fx1">${F.slice(0, 3).map(x => x[1]).join(' · ')}</p>` : null}${g.why ? html`<p>${g.why}</p>` : null}</button>
    <div class="gm"><${AreaTag} id=${g.area}/><span class=${cx('pc', pc.k)}>${pc.k === 'warn' ? html`<${Icon} n="alerta" s=${15}/>` : null}${pc.t}</span>${hs.map(h => html`<span class="tag"><${Icon} n="habito" s=${14}/>${h.title}</span>`)}</div>
    <div class=${cx('gp', 'k-' + g.kind)}>${isLive(g) ? html`<${Side} g=${g}/>` : g.kind === 'number' && g.status === 'active' ? html`<${Dose} g=${g} exp=${expected(g)}/>` : html`<b><${Num} v=${p * 100}/><small>%</small></b>${g.kind !== 'number' && g.steps.length ? html`<${Trail} g=${g} exp=${g.status === 'active' ? expected(g) : 0}/><small>${g.steps.filter(s => s.done).length} de ${g.steps.length} passos</small>` : html`<${Bar} v=${p} color=${areaColor(g.area)}/>${g.kind === 'number' ? html`<small>${of(g)}</small>` : html`<button class="mini" onClick=${() => openSheet('goal', { id: g.id })}>Dividir em passos</button>`}`}`}</div>
    ${n && g.status === 'active' ? html`<div class="gn"><${Check} on=${false} label=${`Concluir ${n.text}`} color=${areaColor(g.area)} onClick=${() => doneStep(g, n.id)}/><div><b>${n.text}</b><small>${task ? `Na sua agenda, ${fmt.short(task.date)}` : n.m != null ? `Próximo passo, para ${MONTHS[n.m]}` : 'Próximo passo'}</small></div>${task ? null : html`<button class="btn sm" onClick=${() => openSheet('fit', { id: g.id, step: n.id })}>Encaixar na semana</button>`}</div>` : null}
  </article>`;
}

export function Metas() {
  const S = get(), [f, set] = useState(''), all = S.goalsL, act = all.filter(g => g.status === 'active' && (!f || g.area === f)), foc = act.filter(g => g.focus), rest = act.filter(g => !g.focus), off = all.filter(g => g.status !== 'active' && (!f || g.area === f));
  const avg = all.length ? all.filter(g => g.status !== 'dropped').reduce((a, g) => a + progress(g), 0) / Math.max(1, all.filter(g => g.status !== 'dropped').length) : 0;
  return html`<div class="page metas">
    <section class="field pit"><div class="wrap head"><div><h1>Metas de ${S.cfg.year}</h1><p class="sub">${all.length ? html`<b><${Num} v=${avg * 100}/>%</b> do caminho, em ${all.length} ${all.length === 1 ? 'meta' : 'metas'}` : 'O que você quer poder contar em dezembro?'}</p></div>
      <div class="acts">${env.sample ? html`<button class="btn ghost" onClick=${() => openSheet('aiplan', {})}><${Icon} n="ia" s=${18}/>Montar com o Claude</button>` : null}<button class="btn dark" onClick=${() => openSheet('goaledit', {})}><${Icon} n="mais" s=${18}/>Nova meta</button></div>
      <div class="arow">${S.areas.map(a => { const gs = all.filter(g => g.area === a.id && g.status !== 'dropped'), p = gs.length ? gs.reduce((x, g) => x + progress(g), 0) / gs.length : 0; return html`<button class=${cx('ab', f === a.id && 'on', !gs.length && 'nil')} aria-pressed=${f === a.id ? 'true' : 'false'} onClick=${() => set(f === a.id ? '' : a.id)}><div class="tank"><i class=${p > 0 && p < 1 ? 'liq' : ''} style=${{ height: `${p * 100}%` }}></i><${Icon} n=${a.icon} s=${24}/></div><span>${a.name}</span><small>${gs.length ? html`<${Num} v=${p * 100}/>%` : 'sem meta'}</small></button>`; })}</div></div></section>
    <div class="wrap stack">
      ${!all.length ? html`<${DeAntes}/><${Empty} icon="meta" title="Comece por uma" action="Criar a primeira meta" onAction=${() => openSheet('goaledit', {})}>Escolha uma ideia pronta ou escreva a sua. O app divide em passos e ajuda a encaixar na semana.<//>` : null}
      ${foc.length ? html`<section><div class="sh"><h2>Em foco agora</h2><span class="capn">${foc.length > 3 ? 'Mais de três focos dividem sua energia' : `${foc.length} de 3`}</span></div><${Flip} tag="div" class="goals">${foc.map(g => html`<${Goal} key=${g.id} g=${g}/>`)}<//></section>` : null}
      ${rest.length ? html`<section><h2>${foc.length ? 'Depois' : 'Todas'}</h2>${foc.length ? null : html`<p class="soft">Abra até três metas e marque como foco. As outras esperam a vez, sem culpa.</p>`}<${Flip} tag="div" class="goals">${rest.map(g => html`<${Goal} key=${g.id} g=${g}/>`)}<//></section>` : null}
      ${off.length ? html`<section><h2>Conquistadas e pausadas</h2><div class="goals">${off.map(g => html`<${Goal} key=${g.id} g=${g}/>`)}</div></section>` : null}
      ${f && !act.length && !off.length ? html`<${Empty} icon=${S.areas.find(a => a.id === f).icon} title=${`Nada em ${S.areas.find(a => a.id === f).name} ainda`} action="Criar meta nesta área" onAction=${() => openSheet('goaledit', { area: f })}>Nem toda área precisa de meta. Crie só se fizer falta.<//>` : null}
    </div></div>`;
}

export function GoalSheet({ id }) {
  const S = get(), g = S.goalsAll.find(x => x.id === id), [v, set] = useState(''), [m, setM] = useState(''); if (!g) return null;
  const steps = [...g.steps].sort((a, b) => a.done - b.done || (a.m ?? 99) - (b.m ?? 99)), P = p => patch('goals', id, p), p = progress(g), hs = S.habitsAll.filter(h => daMeta(h, g));
  const add = () => { if (!v.trim()) return; P({ steps: [...g.steps, { id: uid(), text: v.trim(), m: m === '' ? null : +m, done: false }] }); set(''); };
  return html`<${Sheet} wide title=${g.title} tone="pit" foot=${html`<button type="button" class="btn ghost" onClick=${() => openSheet('goaledit', { id })}><${Icon} n="lapis" s=${18}/>Editar</button><button type="button" class="btn ghost" onClick=${() => { P({ status: g.status === 'paused' ? 'active' : 'paused' }); }}>${g.status === 'paused' ? 'Retomar' : 'Pausar'}</button>${g.status === 'done' ? html`<button type="button" class="btn ghost" onClick=${() => P({ status: 'active' })}>Reabrir</button>` : html`<button type="button" class="btn" onClick=${() => { openSheet('festa', { id }); sunrise(); }}>Conquistei</button>`}`}>
    <div class="gsum"><b><${Num} v=${p * 100}/><small>%</small></b><div><${Bar} v=${p} exp=${expected(g)} color=${areaColor(g.area)}/><p class="soft">${pace(g).t}. Prazo: ${fmt.shortY(g.due)}.</p></div></div>
    <label class="chk"><input type="checkbox" checked=${g.focus} onChange=${e => P({ focus: e.target.checked })}/>Meta em foco agora</label>
    <${Detail} g=${g}/>${g.kind === 'number' ? html`<div class="note"><p>${of(g)}</p><button type="button" class="btn sm" onClick=${() => openSheet('log', { id })}>Atualizar valor</button></div>` : null}
    ${g.why ? html`<div><span class="lb">Por que importa</span><p>${g.why}</p></div>` : null}
    ${g.how ? html`<div><span class="lb">O que fez dar certo</span><p>${g.how}</p></div>` : null}
    ${g.ifOb || g.ifPlan ? html`<div class="ifthen"><p><span>Se</span> ${g.ifOb || '…'}</p><p><span>então</span> ${g.ifPlan || '…'}</p></div>` : null}
    <div><div class="sh"><h3>${isLive(g) ? 'Passos que ajudam' : 'Passos'}</h3>${env.sample ? html`<button type="button" class="btn sm ghost" onClick=${() => openSheet('aisteps', { id })}><${Icon} n="ia" s=${16}/>Sugerir passos</button>` : null}</div>
      <${Flip} class="steps">${steps.map(s => { const t = S.tasksL.find(t => t.stepId === s.id && !t.done && t.date); return html`<li key=${s.id} data-k=${s.id} class=${s.done ? 'done' : ''}><${Check} on=${s.done} label=${s.text} color=${areaColor(g.area)} onClick=${() => doneStep(g, s.id)}/><div><b>${s.text}</b><small>${s.done ? `feito ${s.doneAt ? fmt.short(s.doneAt) : ''}` : t ? `na agenda, ${fmt.short(t.date)}` : s.m != null ? MONTHS[s.m] : 'sem mês'}</small></div>${s.done || t ? null : html`<${IconBtn} n="agendar" s=${18} label="Encaixar na semana" onClick=${() => openSheet('fit', { id, step: s.id })}/>`}<${IconBtn} n="lixo" s=${18} label=${`Apagar ${s.text}`} onClick=${() => patch('goals', id, { steps: g.steps.filter(x => x.id !== s.id) }, 'Passo apagado.')}/></li>`; })}<//>
      <div class="addstep"><input name="passo" autocomplete="off" aria-label="Novo passo" placeholder="Novo passo" value=${v} onInput=${e => set(e.target.value)} onKeyDown=${e => { if (e.key === 'Enter') { e.preventDefault(); add(); } }}/><select aria-label="Mês do passo" value=${m} onChange=${e => setM(e.target.value)}><option value="">Mês</option>${MON.map((x, i) => html`<option value=${i} selected=${String(i) === m}>${x}</option>`)}</select><button type="button" class="btn sm" onClick=${add}>Adicionar</button></div></div>
    <div><div class="sh"><h3>Hábitos que sustentam</h3><button type="button" class="btn sm ghost" onClick=${() => openSheet('habit', { preset: { goalId: id, area: g.area } })}><${Icon} n="mais" s=${16}/>Criar hábito</button></div>${hs.length ? html`<p>${hs.map(h => h.title).join(', ')}</p>` : html`<p class="soft">Metas acontecem pela rotina. Que hábito pequeno puxa esta?</p>`}</div>
  <//>`;
}

// Nova meta em três toques: a área, uma ideia pronta ou o tipo de meta, e o que é próprio dela.
export function GoalEdit({ id, area, way }) {
  const S = get(), g = id && S.goalsAll.find(x => x.id === id), y = S.cfg.year, txt = n => n ? num(n, 2) : '';
  const fresh = (t, a) => { const n = goalFrom({ title: '', area: a, ...t }, y); return { ...n, target: txt(n.target), from: txt(n.from), now: '', go: true, habit: t.habit || null, mkHabit: true }; };
  const [f, set] = useDraft(() => g ? { ...g, x: g.x || {}, target: txt(g.target), from: txt(g.from), now: txt(g.now), go: true } : way ? fresh(waysOf(area).find(w => w.id === way) ? { way, kind: waysOf(area).find(w => w.id === way).kind } : {}, area) : { area: area || '' }), [err, setErr] = useState('');
  const A = S.areas.find(a => a.id === f.area), q = ASK[f.area] || ASK.saude, W = f.area ? waysOf(f.area) : [];
  const start = (w, t = {}) => set({ ...fresh({ way: w.id, kind: w.kind, per: w.per, unit: w.units?.[0][0], cat: '', ...t }, w.area) });
  if (!f.area) return html`<${Sheet} wide title="Nova meta" tone="pit"><p class="lead">Em que parte da vida?</p><div class="apick">${S.areas.map(a => html`<button type="button" key=${a.id} style=${{ '--c': areaColor(a.id) }} onClick=${() => set({ area: a.id })}><${Icon} n=${a.icon} s=${26}/><b>${a.name}</b><small>${a.ask}</small></button>`)}</div><//>`;
  if (!f.go) return html`<${Sheet} wide title=${`Nova meta em ${A.name}`} tone="pit"><div class="sh"><p class="lead">${q.h}</p><button type="button" class="btn sm ghost" onClick=${() => { set({ area: '' }); }}>Trocar área</button></div>
    <div><h3>Prontas para começar</h3><ul class="tpls">${TEMPLATES.filter(t => t.area === f.area).map(t => html`<li key=${t.title}><button type="button" style=${{ '--c': areaColor(f.area) }} onClick=${() => start(wayOf(t), t)}><b>${t.title}</b><small>${t.why}. ${wayOf(t).d}.</small><${Icon} n="dir" s=${20}/></button></li>`)}</ul></div>
    <div><h3>Criar do meu jeito</h3><p class="soft">Que tipo de meta é?</p><ul class="ways">${W.map(w => html`<li key=${w.id}><button type="button" onClick=${() => start(w)}><b>${w.t}</b><small>${w.d}</small></button></li>`)}</ul></div><//>`;
  const w = wayOf(f), same = !id || !g?.way ? W : W.filter(x => x.kind === f.kind);
  const swap = v => { const n = W.find(x => x.id === v); if (!n || n.id === f.way) return; const d = fresh({ way: n.id, kind: n.kind, per: n.per, unit: n.units?.[0][0] }, f.area); set({ ...d, ...(id ? { id, status: f.status, focus: f.focus, log: f.log, at: f.at } : {}), title: f.title, why: f.why, ifOb: f.ifOb, ifPlan: f.ifPlan, start: f.start, due: f.due, steps: f.steps, ...(n.kind === 'number' && f.kind === 'number' ? { from: f.from, target: f.target, now: f.now, unit: f.unit } : {}) }); };
  const save = () => {
    if (!f.title.trim()) return setErr('Dê um nome para a meta.'); if (f.due < f.start) return setErr('O prazo precisa ser depois do início.'); const no = check(f); if (no) return setErr(no);
    const { go, habit, mkHabit, payT, maxT, tplA, id: _, ...d } = f, from = parseNum(f.from), i = id || uid(), ops = [], title = f.title.trim();
    ops.push(['goals', i, { ...d, title, from, target: parseNum(f.target), now: g && g.kind === f.kind ? parseNum(f.now) : from, year: +f.due.slice(0, 4) === y ? y : f.year }]);
    if (f.kind === 'freq' && f.by !== 'm' && !id && mkHabit !== false) ops.push(['habits', uid() + 'h', { ...(habit || {}), title: habit?.title || (f.x?.what || title).slice(0, 80), area: f.area, goalId: i, start: today(), min: habit?.min || '', when: habit?.when || '', mode: f.per === 7 ? 'days' : 'times', per: f.per, days: [0, 1, 2, 3, 4, 5, 6], at: Date.now() }]);
    if (g?.kind === 'freq' && f.kind === 'freq' && f.by !== 'm' && g.per !== f.per) S.habitsAll.filter(h => daMeta(h, { ...g, id }) && (h.mode === 'times' || h.days?.length === 7)).slice(0, 1).forEach(({ id: hid, ...h }) => ops.push(['habits', hid, { ...h, mode: f.per === 7 ? 'days' : 'times', per: f.per, days: [0, 1, 2, 3, 4, 5, 6] }]));
    write(ops, id ? 'Meta salva.' : 'Meta criada.'); openSheet('goal', { id: i });
  };
  return html`<${Sheet} wide title=${id ? 'Editar meta' : 'Nova meta'} tone="pit" onSubmit=${save} foot=${html`${id ? html`<button type="button" class="btn ghost danger" onClick=${() => { put('goals', id, null, 'Meta apagada.'); closeSheet(); }}>Apagar</button>` : html`<button type="button" class="btn ghost" onClick=${() => { set({ go: false }); setErr(''); }}>Voltar</button>`}${err ? html`<span class="err" role="alert">${err}</span>` : null}<button class="btn">${id ? 'Salvar' : 'Criar meta'}</button>`}>
    <${Text} wide label="O que você quer alcançar?" value=${f.title} onInput=${v => set({ title: v })} placeholder=${q.title}/>
    ${id ? html`<${AreaPick} value=${f.area} onChange=${v => set({ area: v, way: v === g.area ? g.way : '' })}/>` : null}
    ${same.length > 1 ? html`<${Field} label=${`Como acompanhar em ${A.name}`} wide hint=${w.d}><div class="chips">${same.map(x => html`<button type="button" class=${cx('chip', x.id === f.way && 'on')} aria-pressed=${x.id === f.way ? 'true' : 'false'} onClick=${() => swap(x.id)}>${x.t}</button>`)}</div><//>` : null}
    <${WayFields} f=${f} set=${set}/>
    <${Text} wide label="Por que isso importa para você?" value=${f.why} onInput=${v => set({ why: v })} placeholder=${q.why}/>
    <div class="g2"><${Text} label="Começa em" type="date" value=${f.start} onInput=${v => v && set({ start: v })}/><${Text} label="Prazo" type="date" value=${f.due} onInput=${v => v && set({ due: v })}/></div>
    <div class="chips">${[2, 5, 8, 11].map((m, i) => { const d = ymd(y, m, [31, 30, 30, 31][i]); return html`<button type="button" class=${cx('chip', f.due === d && 'on')} onClick=${() => set({ due: d })}>Até ${MONTHS[m]}</button>`; })}</div>
    ${!id && f.steps?.length ? html`<div><span class="lb">Já vem com estes passos</span><p class="soft">${f.steps.map(s => s.text).join('. ')}. Dá para mudar depois.</p></div>` : null}
    <div class="ifbox"><h3>Plano para o dia difícil</h3><p class="soft">Decidir antes o que fazer quando der errado é uma das técnicas mais estudadas para cumprir metas.</p><div class="g2"><${Text} label="Se…" value=${f.ifOb} onInput=${v => set({ ifOb: v })} placeholder=${q.ob}/><${Text} label="então eu…" value=${f.ifPlan} onInput=${v => set({ ifPlan: v })} placeholder=${q.plan}/></div></div>
  <//>`;
}

export function FitSheet({ id, step }) { // o coração do app: tirar o passo da meta e pôr num dia
  const S = get(), g = S.goalsAll.find(x => x.id === id), s = g?.steps.find(x => x.id === step), now = today(); const [f, set] = useDraft(() => ({ d: '', mins: 30, title: s?.text || '' })); if (!s) return null;
  const ds = Array.from({ length: 10 }, (_, i) => addDays(now, i));
  const save = () => { if (!f.d) return toast('Escolha um dia.'); write([['tasks', uid(), { title: f.title.trim() || s.text, date: f.d, time: null, mins: f.mins, done: false, top: true, area: g.area, goalId: id, stepId: step, note: '', at: Date.now() }]], `Encaixado ${rel(f.d)}.`); closeSheet(); };
  return html`<${Sheet} title="Encaixar na semana" tone="pit" onSubmit=${save} foot=${html`<button class="btn">Encaixar</button>`}>
    <${Text} wide label="Tarefa" value=${f.title} onInput=${v => set({ title: v })}/>
    <${Field} label="Quanto tempo leva" wide><${Seg} label="Duração" value=${f.mins} opts=${[[15, '15min'], [30, '30min'], [60, '1h'], [120, '2h']]} onChange=${v => set({ mins: v })}/><//>
    <${Field} label="Em que dia cabe" wide><div class="fit">${ds.map(d => { const ts = S.tasksBy[d] || [], used = ts.reduce((a, t) => a + (t.mins || 30), 0), c = capFor(S, d), over = used + f.mins > c; return html`<button type="button" class=${cx(f.d === d && 'on', over && 'over')} aria-pressed=${f.d === d ? 'true' : 'false'} onClick=${() => set({ d })}><b>${cap(fmt.wd(d))}</b><small>${fmt.short(d)}</small><div class="capb"><i style=${{ width: `${Math.min(100, used / Math.max(1, c) * 100)}%` }}></i>${f.d === d ? html`<i class="add" style=${{ width: `${Math.min(100, f.mins / Math.max(1, c) * 100)}%` }}></i>` : null}</div><small>${over ? 'cheio' : 'cabe'}</small></button>`; })}</div><//>
  <//>`;
}

export function LogSheet({ id }) {
  const g = get().goalsAll.find(x => x.id === id), [f, set] = useDraft(() => ({ v: '' })); if (!g) return null;
  const step = /R\$/.test(g.unit) ? 100 : 1, cur = f.v === '' ? g.now : parseNum(f.v);
  const save = () => { patch('goals', id, { now: cur, log: [...(g.log || []), { d: today(), v: cur }].slice(-200) }, 'Valor atualizado.'); closeSheet(); };
  return html`<${Sheet} title=${g.title} tone="pit" onSubmit=${save} foot=${html`<button class="btn">Salvar valor</button>`}><p>Hoje: <b>${val(g, g.now)}</b>. Meta: ${val(g, g.target)}.</p>
    <div class="row end"><${Text} label=${`Novo valor (${g.unit || 'número'})`} inputmode="decimal" value=${f.v} onInput=${v => set({ v })} placeholder=${num(g.now)}/><button type="button" class="btn ghost" onClick=${() => set({ v: num(cur + step) })}>+ ${step}</button></div>
    ${g.log?.length ? html`<div><span class="lb">Últimos registros</span><ul class="plain">${g.log.slice(-5).reverse().map(l => html`<li>${fmt.short(l.d)}: ${val(g, l.v)}</li>`)}</ul></div>` : null}<//>`;
}
