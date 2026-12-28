import { html, useState, useRef, Num, Flip, Icon, IconBtn, Bar, Check, cx, Empty, Sheet, Text, Pick, Seg, Field, AreaPick, AreaTag, useDraft } from '../ui.js';
import { get, ui, openSheet, closeSheet, write, patch, put, env, toast, ping } from '../store.js';
import { today, addDays, ymd, MON, MONTHS, fmt, weekDays, cap, rel } from '../dates.js';
import { progress, expected, pace, nextStep, areaColor, TEMPLATES, goalFrom, uid, num, brl, parseNum, capFor } from '../model.js';
import { sunrise, burst, buzz } from '../fx.js';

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
  const st = rs ? Math.max(10, 10 ** Math.max(1, Math.floor(Math.log10(span / 10)))) : span <= 5 && !Number.isInteger(span) ? .5 : Math.max(1, Math.round(span / 50)), one = (up ? 1 : -1) * (rs ? st : st <= 1 ? st : 1);
  const save = x => { clearTimeout(t.current); x = Math.round(x * 100) / 100; const hit = up ? x >= g.target && g.now < g.target : x <= g.target && g.now > g.target; patch('goals', g.id, { now: x, log: [...(g.log || []).filter(l => l.d !== today()), { d: today(), v: x }].slice(-200) }); set(null); if (hit) { sunrise(); toast('Você chegou no número da meta.'); } };
  const p = Math.min(1, Math.max(0, (cur - g.from) / (g.target - g.from || 1)));
  const xp = exp > 0 && exp < 1 ? html`<i class="xp" style=${{ left: `${(up ? exp : 1 - exp) * 100}%` }} title="Onde você estaria no ritmo do prazo"></i>` : null;
  return html`<b><${Num} v=${p * 100} ms=${v == null ? 800 : 120}/><small>%</small></b><div class="dose trk"><input type="range" name=${'v-' + g.id} class=${up ? '' : 'rev'} min=${lo} max=${hi} step=${st} value=${cur} aria-label=${`Quanto já foi em ${g.title}`} style=${{ '--v': `${(cur - lo) / (hi - lo || 1) * 100}%` }} onInput=${e => { buzz(3); set(+e.target.value); }} onChange=${e => save(+e.target.value)}/>${xp}</div>
    <div class="gx"><button type="button" class="dn" onClick=${() => openSheet('log', { id: g.id })}><b>${rs ? brl(cur) : num(cur)}</b><small> de ${rs ? brl(g.target) : `${num(g.target)} ${g.unit}`}</small></button>
    <button type="button" class="btn sm ghost" onClick=${e => { burst(e.currentTarget, areaColor(g.area)); save(Math.min(hi, Math.max(lo, cur + one))); }}>${one > 0 ? '+' : '−'}${rs ? brl(Math.abs(one)) : num(Math.abs(one))}</button></div>`;
}
function Trail({ g, exp }) { // um traço por passo; tocar conclui
  return html`<div class="trail trk">${g.steps.map(s => html`<button type="button" key=${s.id} class=${cx(s.done && 'on')} role="checkbox" aria-checked=${s.done ? 'true' : 'false'} aria-label=${s.text} title=${s.text} onClick=${e => { if (!s.done) burst(e.currentTarget, areaColor(g.area)); doneStep(g, s.id); }}><i></i></button>`)}${exp > 0 && exp < 1 ? html`<b class="xp" style=${{ left: `${exp * 100}%` }} title="Onde você estaria no ritmo do prazo"></b>` : null}</div>`;
}
function Goal({ g }) {
  const S = get(), p = progress(g), pc = pace(g), n = nextStep(g), task = n && S.tasksL.find(t => t.stepId === n.id && !t.done && t.date), hs = S.habitsL.filter(h => h.goalId === g.id);
  return html`<article data-k=${g.id} class=${cx('goal', g.focus && 'foc', g.status)} style=${{ '--c': areaColor(g.area) }}>
    <button class="gt" onClick=${() => openSheet('goal', { id: g.id })}><h3>${g.title}</h3>${g.why ? html`<p>${g.why}</p>` : null}</button>
    <div class="gm"><${AreaTag} id=${g.area}/><span class=${cx('pc', pc.k)}>${pc.k === 'warn' ? html`<${Icon} n="alerta" s=${15}/>` : null}${pc.t}</span>${hs.map(h => html`<span class="tag"><${Icon} n="habito" s=${14}/>${h.title}</span>`)}</div>
    <div class="gp">${g.kind === 'number' && g.status === 'active' ? html`<${Dose} g=${g} exp=${expected(g)}/>` : html`<b><${Num} v=${p * 100}/><small>%</small></b>${g.kind !== 'number' && g.steps.length ? html`<${Trail} g=${g} exp=${g.status === 'active' ? expected(g) : 0}/><small>${g.steps.filter(s => s.done).length} de ${g.steps.length} passos</small>` : html`<${Bar} v=${p} color=${areaColor(g.area)}/>${g.kind === 'number' ? html`<small>${of(g)}</small>` : html`<button class="mini" onClick=${() => openSheet('goal', { id: g.id })}>Dividir em passos</button>`}`}`}</div>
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
      ${!all.length ? html`<${Empty} icon="meta" title="Comece por uma" action="Criar a primeira meta" onAction=${() => openSheet('goaledit', {})}>Escolha uma ideia pronta ou escreva a sua. O app divide em passos e ajuda a encaixar na semana.<//>` : null}
      ${foc.length ? html`<section><div class="sh"><h2>Em foco agora</h2><span class="capn">${foc.length > 3 ? 'Mais de três focos dividem sua energia' : `${foc.length} de 3`}</span></div><${Flip} tag="div" class="goals">${foc.map(g => html`<${Goal} key=${g.id} g=${g}/>`)}<//></section>` : null}
      ${rest.length ? html`<section><h2>${foc.length ? 'Depois' : 'Todas'}</h2>${foc.length ? null : html`<p class="soft">Abra até três metas e marque como foco. As outras esperam a vez, sem culpa.</p>`}<${Flip} tag="div" class="goals">${rest.map(g => html`<${Goal} key=${g.id} g=${g}/>`)}<//></section>` : null}
      ${off.length ? html`<section><h2>Conquistadas e pausadas</h2><div class="goals">${off.map(g => html`<${Goal} key=${g.id} g=${g}/>`)}</div></section>` : null}
      ${f && !act.length && !off.length ? html`<${Empty} icon=${S.areas.find(a => a.id === f).icon} title=${`Nada em ${S.areas.find(a => a.id === f).name} ainda`} action="Criar meta nesta área" onAction=${() => openSheet('goaledit', { area: f })}>Nem toda área precisa de meta. Crie só se fizer falta.<//>` : null}
    </div></div>`;
}

export function GoalSheet({ id }) {
  const S = get(), g = S.goalsAll.find(x => x.id === id), [v, set] = useState(''), [m, setM] = useState(''); if (!g) return null;
  const steps = [...g.steps].sort((a, b) => a.done - b.done || (a.m ?? 99) - (b.m ?? 99)), P = p => patch('goals', id, p), p = progress(g), hs = S.habitsAll.filter(h => h.goalId === id);
  const add = () => { if (!v.trim()) return; P({ steps: [...g.steps, { id: uid(), text: v.trim(), m: m === '' ? null : +m, done: false }] }); set(''); };
  return html`<${Sheet} wide title=${g.title} tone="pit" foot=${html`<button type="button" class="btn ghost" onClick=${() => openSheet('goaledit', { id })}><${Icon} n="lapis" s=${18}/>Editar</button><button type="button" class="btn ghost" onClick=${() => { P({ status: g.status === 'paused' ? 'active' : 'paused' }); }}>${g.status === 'paused' ? 'Retomar' : 'Pausar'}</button>${g.status === 'done' ? html`<button type="button" class="btn ghost" onClick=${() => P({ status: 'active' })}>Reabrir</button>` : html`<button type="button" class="btn" onClick=${() => { patch('goals', id, { status: 'done', doneAt: today(), focus: false }, 'Meta conquistada. Que dia bom.'); closeSheet(); sunrise(); }}>Conquistei</button>`}`}>
    <div class="gsum"><b><${Num} v=${p * 100}/><small>%</small></b><div><${Bar} v=${p} exp=${expected(g)} color=${areaColor(g.area)}/><p class="soft">${pace(g).t}. Prazo: ${fmt.shortY(g.due)}.</p></div></div>
    <label class="chk"><input type="checkbox" checked=${g.focus} onChange=${e => P({ focus: e.target.checked })}/>Meta em foco agora</label>
    ${g.kind === 'number' ? html`<div class="note"><p>${of(g)}</p><button type="button" class="btn sm" onClick=${() => openSheet('log', { id })}>Atualizar valor</button></div>` : null}
    ${g.why ? html`<div><span class="lb">Por que importa</span><p>${g.why}</p></div>` : null}
    ${g.ifOb || g.ifPlan ? html`<div class="ifthen"><p><span>Se</span> ${g.ifOb || '…'}</p><p><span>então</span> ${g.ifPlan || '…'}</p></div>` : null}
    <div><div class="sh"><h3>Passos</h3>${env.sample ? html`<button type="button" class="btn sm ghost" onClick=${() => openSheet('aisteps', { id })}><${Icon} n="ia" s=${16}/>Sugerir passos</button>` : null}</div>
      <${Flip} class="steps">${steps.map(s => { const t = S.tasksL.find(t => t.stepId === s.id && !t.done && t.date); return html`<li key=${s.id} data-k=${s.id} class=${s.done ? 'done' : ''}><${Check} on=${s.done} label=${s.text} color=${areaColor(g.area)} onClick=${() => doneStep(g, s.id)}/><div><b>${s.text}</b><small>${s.done ? `feito ${s.doneAt ? fmt.short(s.doneAt) : ''}` : t ? `na agenda, ${fmt.short(t.date)}` : s.m != null ? MONTHS[s.m] : 'sem mês'}</small></div>${s.done || t ? null : html`<${IconBtn} n="agendar" s=${18} label="Encaixar na semana" onClick=${() => openSheet('fit', { id, step: s.id })}/>`}<${IconBtn} n="lixo" s=${18} label=${`Apagar ${s.text}`} onClick=${() => patch('goals', id, { steps: g.steps.filter(x => x.id !== s.id) }, 'Passo apagado.')}/></li>`; })}<//>
      <div class="addstep"><input name="passo" autocomplete="off" aria-label="Novo passo" placeholder="Novo passo" value=${v} onInput=${e => set(e.target.value)} onKeyDown=${e => { if (e.key === 'Enter') { e.preventDefault(); add(); } }}/><select aria-label="Mês do passo" value=${m} onChange=${e => setM(e.target.value)}><option value="">Mês</option>${MON.map((x, i) => html`<option value=${i} selected=${String(i) === m}>${x}</option>`)}</select><button type="button" class="btn sm" onClick=${add}>Adicionar</button></div></div>
    <div><div class="sh"><h3>Hábitos que sustentam</h3><button type="button" class="btn sm ghost" onClick=${() => openSheet('habit', { preset: { goalId: id, area: g.area } })}><${Icon} n="mais" s=${16}/>Criar hábito</button></div>${hs.length ? html`<p>${hs.map(h => h.title).join(', ')}</p>` : html`<p class="soft">Metas acontecem pela rotina. Que hábito pequeno puxa esta?</p>`}</div>
  <//>`;
}

export function GoalEdit({ id, area }) {
  const S = get(), g = id && S.goalsAll.find(x => x.id === id), y = S.cfg.year;
  const [f, set] = useDraft(() => g ? { ...g, target: String(g.target || ''), from: String(g.from || '') , now: String(g.now || '') } : { ...goalFrom({ title: '', area: area || '' }, y), target: '', from: '', now: '', tplA: area || '' });
  const [err, setErr] = useState('');
  const tpl = TEMPLATES.filter(t => !f.tplA || t.area === f.tplA);
  const save = () => {
    if (!f.title.trim()) return setErr('Dê um nome para a meta.'); if (!f.area) return setErr('Escolha uma área da vida.'); if (f.due < f.start) return setErr('O prazo precisa ser depois do início.');
    if (f.kind === 'number' && !parseNum(f.target)) return setErr('Diga o número que você quer alcançar.');
    const { tplA, id: _, ...d } = f, from = parseNum(f.from), i = id || uid();
    put('goals', i, { ...d, title: f.title.trim(), from, target: parseNum(f.target), now: g ? parseNum(f.now) : from, year: +f.due.slice(0, 4) === y ? y : f.year }, id ? 'Meta salva.' : 'Meta criada.');
    openSheet('goal', { id: i });
  };
  const months = [2, 5, 8, 11];
  return html`<${Sheet} wide title=${id ? 'Editar meta' : 'Nova meta'} tone="pit" onSubmit=${save} foot=${html`${id ? html`<button type="button" class="btn ghost danger" onClick=${() => { put('goals', id, null, 'Meta apagada.'); closeSheet(); }}>Apagar</button>` : null}${err ? html`<span class="err" role="alert">${err}</span>` : null}<button class="btn">${id ? 'Salvar' : 'Criar meta'}</button>`}>
    ${id ? null : html`<details class="tpl" open=${!f.title}><summary>Começar de uma ideia pronta</summary><div class="chips">${tpl.map(t => html`<button type="button" class="chip" style=${{ '--c': areaColor(t.area) }} onClick=${() => { const n = goalFrom(t, y); set({ ...n, target: String(n.target || ''), from: String(n.from || ''), now: '' }); }}><i></i>${t.title}</button>`)}</div></details>`}
    <${Text} wide label="O que você quer alcançar?" value=${f.title} onInput=${v => set({ title: v })} placeholder="Ex.: correr 10 km sem parar"/>
    <${AreaPick} value=${f.area} onChange=${v => set({ area: v })}/>
    <${Text} wide label="Por que isso importa para você?" value=${f.why} onInput=${v => set({ why: v })} placeholder="Você vai reler isto no dia difícil"/>
    <${Field} label="Como medir" wide><${Seg} label="Como medir" value=${f.kind} opts=${[['steps', 'Por passos'], ['number', 'Por número']]} onChange=${v => set({ kind: v })}/><//>
    ${f.kind === 'number' ? html`<div class="g3"><${Text} label="De" inputmode="decimal" value=${f.from} onInput=${v => set({ from: v })} placeholder="0"/><${Text} label="Até" inputmode="decimal" value=${f.target} onInput=${v => set({ target: v })} placeholder="12"/><${Text} label="Unidade" value=${f.unit} onInput=${v => set({ unit: v })} placeholder="livros, kg, R$"/></div>` : null}
    <div class="g2"><${Text} label="Começa em" type="date" value=${f.start} onInput=${v => v && set({ start: v })}/><${Text} label="Prazo" type="date" value=${f.due} onInput=${v => v && set({ due: v })}/></div>
    <div class="chips">${months.map((m, i) => { const d = ymd(y, m, [31, 30, 30, 31][i]); return html`<button type="button" class=${cx('chip', f.due === d && 'on')} onClick=${() => set({ due: d })}>Até ${MONTHS[m]}</button>`; })}</div>
    <div class="ifbox"><h3>Plano para o dia difícil</h3><p class="soft">Decidir antes o que fazer quando der errado é uma das técnicas mais estudadas para cumprir metas.</p><div class="g2"><${Text} label="Se…" value=${f.ifOb} onInput=${v => set({ ifOb: v })} placeholder="chover na hora do treino"/><${Text} label="então eu…" value=${f.ifPlan} onInput=${v => set({ ifPlan: v })} placeholder="faço 15 minutos em casa"/></div></div>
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
