import { html, useState, Num, Flip, Icon, Check, Bar, cx, Empty, Sheet, Text, Pick, Seg, Field, AreaPick, useDraft, IconBtn } from '../ui.js';
import { get, ui, ping, openSheet, closeSheet, put, patch } from '../store.js';
import { today, addDays, weekDays, weekStart, WD, toDate, range, fmt, ymd, yearDays, MON, diff, dow } from '../dates.js';
import { habitDue, mark, weekCount, strength, strengthLabel, habitPlan, areaColor, uid, TEMPLATES } from '../model.js';
import { toggleHabit } from './hoje.js';
import { burst, sunrise, calm } from '../fx.js';

function YearGrid({ h }) {
  const S = get(), y = S.cfg.year, y0 = ymd(y, 0, 1), N = yearDays(y), off = dow(y0), now = today();
  return html`<div class="yg scroll"><div class="ygm" aria-hidden="true">${MON.map((m, i) => html`<span style=${{ gridColumnStart: Math.floor((diff(y0, ymd(y, i, 1)) + off) / 7) + 1 }}>${m}</span>`)}</div><div class="ygg" role="img" aria-label=${`Ano de ${h.title}`}>${Array.from({ length: off }, () => html`<i class="nil"></i>`)}${Array.from({ length: N }, (_, i) => { const d = addDays(y0, i), m = mark(S.days, h, d); return html`<i class=${cx(m === 1 && 'f', m === .5 && 'm', d === now && 'td', !m && !habitDue(h, d) && 'off')} style=${m ? { '--i': Math.floor(i / 7) } : null} title=${`${fmt.short(d)}${m ? ': feito' : ''}`}></i>`; })}</div></div>`;
}
// Marca e comemora: um risco no dia comum, o sol nascendo quando a semana fecha.
const wkDone = (S, h, ds) => h.mode === 'times' ? weekCount(S.days, h, ds[0]) >= h.per : ds.filter(d => habitDue(h, d)).every(d => mark(S.days, h, d));
function tap(e, h, d, ds) {
  const S = get(), was = mark(S.days, h, d), before = wkDone(S, h, ds), el = e.currentTarget; toggleHabit(h, d); const N = get();
  if (!was) { burst(el, '#2A1030'); if (!before && wkDone(N, h, ds) && N.habitsL.every(x => wkDone(N, x, ds))) sunrise(el); }
}
export function Habitos() {
  const S = get(), ds = weekDays(ui.date), now = today(), hs = S.habitsL, thisW = ds.includes(now), [open, set] = useState(null), arch = S.habitsAll.filter(h => h.archived);
  const shift = n => { ui.date = addDays(ui.date, n); ping(); };
  return html`<div class="page habitos"><section class="field mar"><div class="wrap head"><div><h1>Hábitos</h1><p class="sub">${thisW ? 'Esta semana' : range(ds[0], ds[6])}${hs.length ? html`: <b><${Num} v=${hs.reduce((a, h) => a + ds.filter(d => mark(S.days, h, d)).length, 0)}/></b> ${hs.reduce((a, h) => a + ds.filter(d => mark(S.days, h, d)).length, 0) === 1 ? 'marca' : 'marcas'}` : ''}</p></div>
      <div class="acts"><${IconBtn} n="esq" label="Semana anterior" onClick=${() => shift(-7)}/><${IconBtn} n="dir" label="Próxima semana" disabled=${thisW} onClick=${() => shift(7)}/><button class="btn dark" onClick=${() => openSheet('habit', {})}><${Icon} n="mais" s=${18}/>Novo hábito</button></div>
      ${hs.length ? html`<div class="hgrid"><div class="hr hd" aria-hidden="true"><span></span>${ds.map((d, i) => html`<span class=${d === now ? 'td' : ''}><small>${WD[i]}</small><b>${toDate(d).getDate()}</b></span>`)}</div>
        ${hs.map(h => html`<div class="hr"><button class="hn" onClick=${() => openSheet('habit', { id: h.id })}><b>${h.title}</b><small>${h.mode === 'times' ? `${weekCount(S.days, h, ds[0])} de ${h.per}` : habitPlan(h)}</small></button>
          ${ds.map((d, i) => { const m = mark(S.days, h, d), lk = m && i && mark(S.days, h, ds[i - 1]), due = habitDue(h, d); return html`<button class=${cx('hc', m === 1 && 'on', m === .5 && 'half', !due && !m && 'off', d === now && 'td', lk && 'lk')} role="checkbox" aria-checked=${m ? 'true' : 'false'} aria-label=${`${h.title}, ${fmt.full(d)}`} disabled=${d > now} onClick=${e => tap(e, h, d, ds)}>${m ? html`<${Icon} n="ok" s=${18}/>` : null}</button>`; })}</div>`)}</div>` : null}</div></section>
    <div class="wrap stack">${!hs.length ? html`<${Empty} icon="habito" title="Um hábito pequeno por vez" action="Criar o primeiro hábito" onAction=${() => openSheet('habit', {})}>Cada hábito tem uma versão mínima para os dias ruins. Ela também conta.<//>` : html`
      <section><h2>Força de cada hábito</h2><p class="soft">Mede as últimas quatro semanas. Falhar um dia diminui um pouco, mas nunca zera.</p><div class="str">${hs.map(h => { const s = strength(S.days, h); return html`<div class="sr" key=${h.id} style=${{ '--c': areaColor(h.area) }}><button onClick=${() => set(open === h.id ? null : h.id)} aria-expanded=${open === h.id ? 'true' : 'false'}><b>${h.title}</b><small>${h.when ? `Depois de ${h.when}, ` : ''}${habitPlan(h)}</small><${Icon} n="baixo"/></button><${Bar} v=${s || 0} color=${areaColor(h.area)}/><span class="sv">${s == null ? strengthLabel(s) : html`<b><${Num} v=${s * 100}/>%</b> ${strengthLabel(s)}`}</span>${open === h.id ? html`<${YearGrid} h=${h}/>` : null}</div>`; })}</div></section>`}
      ${arch.length ? html`<section><h2>Arquivados</h2><ul class="plain">${arch.map(h => html`<li class="row"><span>${h.title}</span><button class="btn sm ghost" onClick=${() => patch('habits', h.id, { archived: false }, 'Hábito de volta.')}>Retomar</button></li>`)}</ul></section>` : null}
    </div></div>`;
}

export function HabitSheet({ id, preset }) {
  const S = get(), h = id && S.habitsAll.find(x => x.id === id), [err, setErr] = useState('');
  const [f, set] = useDraft(() => h ? { ...h } : { title: '', area: '', goalId: '', mode: 'days', days: [0, 1, 2, 3, 4, 5, 6], per: 3, when: '', min: '', ...preset });
  const save = () => {
    if (!f.title.trim()) return setErr('Dê um nome para o hábito.'); if (f.mode === 'days' && !f.days.length) return setErr('Escolha pelo menos um dia.');
    const { id: _, ...d } = f; put('habits', id || uid(), { ...d, title: f.title.trim(), area: f.area || S.goalsAll.find(g => g.id === f.goalId)?.area || 'saude', start: h?.start || today(), at: h?.at || Date.now() }, id ? 'Hábito salvo.' : 'Hábito criado.'); closeSheet();
  };
  const ideas = TEMPLATES.filter(t => t.habit);
  return html`<${Sheet} title=${id ? 'Editar hábito' : 'Novo hábito'} tone="mar" onSubmit=${save} foot=${html`${id ? html`<button type="button" class="btn ghost" onClick=${() => { patch('habits', id, { archived: true }, 'Hábito arquivado. O histórico fica guardado.'); closeSheet(); }}>Arquivar</button>` : null}${err ? html`<span class="err" role="alert">${err}</span>` : null}<button class="btn">${id ? 'Salvar' : 'Criar hábito'}</button>`}>
    ${id || preset ? null : html`<details class="tpl" open=${!f.title}><summary>Ideias para começar</summary><div class="chips">${ideas.map(t => html`<button type="button" class="chip" style=${{ '--c': areaColor(t.area) }} onClick=${() => set({ ...t.habit, area: t.area })}><i></i>${t.habit.title}</button>`)}</div></details>`}
    <${Text} wide label="Hábito" value=${f.title} onInput=${v => set({ title: v })} placeholder="Ex.: ler antes de dormir"/>
    <${Field} label="Com que frequência" wide><${Seg} label="Frequência" value=${f.mode} opts=${[['days', 'Dias fixos'], ['times', 'Vezes por semana']]} onChange=${v => set({ mode: v })}/>
      ${f.mode === 'days' ? html`<div class="wdp">${WD.map((w, i) => html`<button type="button" class=${f.days.includes(i) ? 'on' : ''} aria-pressed=${f.days.includes(i) ? 'true' : 'false'} onClick=${() => set({ days: f.days.includes(i) ? f.days.filter(x => x !== i) : [...f.days, i].sort() })}>${w}</button>`)}</div>` : html`<div class="wdp">${[1, 2, 3, 4, 5, 6].map(n => html`<button type="button" class=${f.per === n ? 'on' : ''} aria-pressed=${f.per === n ? 'true' : 'false'} onClick=${() => set({ per: n })}>${n}x</button>`)}</div>`}<//>
    <${Text} wide label="Depois de quê?" hint="Grudar em algo que você já faz ajuda a lembrar." value=${f.when} onInput=${v => set({ when: v })} placeholder="escovar os dentes"/>
    <${Text} wide label="Versão mínima" hint="Para o dia ruim. Ela conta como feito." value=${f.min} onInput=${v => set({ min: v })} placeholder="Uma página"/>
    <${AreaPick} value=${f.area} onChange=${v => set({ area: v })}/>
    <${Pick} wide label="Meta que este hábito sustenta" value=${S.goalsL.some(g => g.id === f.goalId) ? f.goalId : S.goalsL.find(g => f.goalId && g.de === f.goalId)?.id || ''} opts=${[['', 'Nenhuma'], ...S.goalsL.map(g => [g.id, g.title])]} onChange=${v => set({ goalId: v })}/><//>`;
}
