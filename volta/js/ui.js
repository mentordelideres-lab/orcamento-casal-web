import { html, useState, useEffect, useRef, useLayoutEffect } from './preact-htm.js';
import { ICONS } from './icons.js';
import { get, ui, closeSheet, ping, patch, write, openSheet, env, toast, aoSair } from './store.js';
import { burst, sunrise, grab, swipe, dragged, buzz, calm, Flip, Num } from './fx.js';
import { today, diff, addDays, yearDays, ymd, MON, fmt, rel, holidayOn, cap } from './dates.js';
import { areaColor, dayStat, hm } from './model.js';
import { texto } from './junta.js';

export { html, useState, useEffect, useRef, useLayoutEffect, Flip, Num };
export const cx = (...a) => a.filter(Boolean).join(' ');
export const Icon = ({ n, s = 20, fill }) => html`<svg class="ic" width=${s} height=${s} viewBox="0 0 24 24" fill=${fill ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" dangerouslySetInnerHTML=${{ __html: ICONS[n] || '' }}/>`;
export const IconBtn = ({ n, label, s, cls, ...p }) => html`<button type="button" class=${cx('ib', cls)} aria-label=${label} title=${label} ...${p}><${Icon} n=${n} s=${s}/></button>`;
export const area = id => get().areas.find(a => a.id === id);
export const AreaTag = ({ id }) => { const a = area(id); return a ? html`<span class="tag"><i style=${{ background: areaColor(id) }}></i>${a.name}</span>` : null; };
export const Check = ({ on, label, color, onClick, half }) => html`<button type="button" role="checkbox" aria-checked=${on ? 'true' : 'false'} aria-label=${label} class=${cx('ck', on && 'on', half && 'half')} style=${color ? { '--c': color } : null} onClick=${e => { if (!on) burst(e.currentTarget, color); onClick(e); }}><${Icon} n="ok" s=${16}/></button>`;
export const Bar = ({ v, exp, color, label }) => html`<div class="bar" role="img" aria-label=${label || `${Math.round(v * 100)}%`} style=${{ '--c': color }}><i style=${{ width: `${v * 100}%` }}></i>${exp > 0 && exp < 1 ? html`<b style=${{ left: `${exp * 100}%` }} title="Onde você estaria no ritmo do prazo"></b>` : null}</div>`;
export const Seg = ({ value, opts, onChange, label }) => html`<div class="seg" role="radiogroup" aria-label=${label}>${opts.map(([v, t]) => html`<button type="button" role="radio" aria-checked=${v === value ? 'true' : 'false'} class=${v === value ? 'on' : ''} onClick=${() => onChange(v)}>${t}</button>`)}</div>`;
export const Empty = ({ icon, title, children, action, onAction }) => html`<div class="empty"><${Icon} n=${icon} s=${30}/><div><h3>${title}</h3><p>${children}</p></div>${action ? html`<button class="btn" onClick=${onAction}>${action}</button>` : null}</div>`;

let fid = 0;
export const Field = ({ label, hint, children, wide }) => html`<div class=${cx('fld', wide && 'wide')}>${label ? html`<span class="lb">${label}</span>` : null}${children}${hint ? html`<small>${hint}</small>` : null}</div>`;
export function Text({ label, hint, value, onInput, area: ta, wide, rows, ...p }) {
  const id = useRef('f' + (++fid)).current, T = ta ? 'textarea' : 'input';
  return html`<div class=${cx('fld', wide && 'wide')}><label class="lb" for=${id}>${label}</label><${T} id=${id} name=${id} autocomplete="off" value=${value ?? ''} rows=${rows} onInput=${e => onInput(e.target.value)} ...${p}/>${hint ? html`<small>${hint}</small>` : null}</div>`;
}
export function Pick({ label, value, opts, onChange, wide }) {
  const id = useRef('f' + (++fid)).current;
  return html`<div class=${cx('fld', wide && 'wide')}><label class="lb" for=${id}>${label}</label><select id=${id} value=${value ?? ''} onChange=${e => onChange(e.target.value)}>${opts.map(([v, t]) => html`<option value=${v} selected=${String(v) === String(value ?? '')}>${t}</option>`)}</select></div>`;
}
export const AreaPick = ({ value, onChange, label = 'Área da vida' }) => html`<${Field} label=${label} wide><div class="chips">${get().areas.map(a => html`<button type="button" class=${cx('chip', value === a.id && 'on')} aria-pressed=${value === a.id ? 'true' : 'false'} style=${{ '--c': areaColor(a.id) }} onClick=${() => onChange(a.id)}><i></i>${a.name}</button>`)}</div><//>`;

// Texto que salva sozinho enquanto a pessoa escreve, sem perder o cursor.
export function AutoText({ value, onSave, label, rows = 3, single, cls, placeholder, k }) {
  const val = value || '', [v, setV] = useState(val), t = useRef(), foc = useRef(false), last = useRef(val), base = useRef(val), sent = useRef(null), dia = useRef(k), sv = useRef(onSave); sv.current = onSave;
  useEffect(() => { // o texto mudou por fora (outro aparelho, desfazer). Se a pessoa está escrevendo, junta os dois.
    const outro = dia.current !== k; dia.current = k; if (val === base.current && !outro) return;
    if (outro || !foc.current) { last.current = val; setV(val); } else if (val !== sent.current) { last.current = last.current === base.current || single ? (last.current === base.current ? val : last.current) : texto(base.current, last.current, val); setV(last.current); }
    base.current = val;
  }, [val, k]);
  const save = () => { clearTimeout(t.current); t.current = null; if (last.current !== base.current) { sent.current = last.current; sv.current(last.current); } }, sai = useRef(); sai.current = () => { if (t.current) save(); };
  useEffect(() => { const f = () => sai.current(); aoSair.add(f); return () => aoSair.delete(f); }, []);
  useEffect(() => { const f = sv.current; return () => { if (t.current) { clearTimeout(t.current); t.current = null; f(last.current); } }; }, [k]);
  const T = single ? 'input' : 'textarea';
  return html`<${T} class=${cls} aria-label=${label} placeholder=${placeholder} rows=${single ? null : rows} value=${v} autocomplete="off"
    onFocus=${() => { foc.current = true; }} onBlur=${() => { foc.current = false; save(); }}
    onInput=${e => { last.current = e.target.value; setV(e.target.value); clearTimeout(t.current); t.current = setTimeout(save, 700); }}/>`;
}

// O rascunho do formulário mora em ui.draft, para sobreviver a uma atualização da página.
export function useDraft(init) {
  const [, tick] = useState(0);
  if (!ui.draft) ui.draft = init();
  return [ui.draft, p => { ui.draft = { ...ui.draft, ...p }; tick(n => n + 1); }];
}

export function Sheet({ title, children, foot, wide, onSubmit, tone }) {
  const r = useRef();
  useEffect(() => { const d = r.current; if (!d.open) d.showModal(); }, []);
  const down = useRef(false);
  return html`<dialog ref=${r} class=${cx('sheet', wide && 'wide')} aria-label=${title} onCancel=${e => { e.preventDefault(); closeSheet(); }}
    onMouseDown=${e => { down.current = e.target === r.current; }} onClick=${e => { if (e.target === r.current && down.current) closeSheet(); }}>
    <form onSubmit=${e => { e.preventDefault(); onSubmit?.(); }}>
      <header class=${tone}><h2>${title}</h2><${IconBtn} n="x" label="Fechar" onClick=${closeSheet}/></header>
      <div class="sb">${children}</div>${foot ? html`<footer>${foot}</footer>` : null}
    </form></dialog>`;
}

// Quando o botão tocado some da tela, o foco vai para um lugar que faz sentido.
export const foca = s => setTimeout(() => document.querySelector(s)?.focus({ preventScroll: true }), 40);
export function toggleTask(t) {
  const on = !t.done, ops = [['tasks', t.id, { ...t, done: on, doneAt: on ? Date.now() : null }]];
  const g = t.goalId && get().goalsAll.find(x => x.id === t.goalId);
  if (g && t.stepId) ops.push(['goals', g.id, { ...g, steps: g.steps.map(s => s.id === t.stepId ? { ...s, done: on, doneAt: on ? today() : null } : s) }]);
  write(ops);
  const S = get(), day = S.tasksBy[today()] || [];
  if (on && t.date === today() && day.length > 1 && day.every(x => x.done)) { sunrise(); toast('Plano do dia completo. O resto é seu.'); }
}
export function postpone(t) { const n = today(), to = addDays(t.date && t.date > n ? t.date : n, 1); patch('tasks', t.id, { date: to }, `Fica para ${rel(to) === 'amanhã' ? 'amanhã' : fmt.day(to)}.`); }
export function Task({ t, date, drag, compact }) {
  const S = get(), g = t.goalId && S.goalsAll.find(x => x.id === t.goalId), a = t.area || g?.area;
  return html`<li class=${cx('task', t.done && 'done', t.top && 'top')} data-k=${t.id} data-card=${t.id} onPointerDown=${e => drag ? grab(e, { onDrop: d => drag(t.id, d === 'none' ? null : d) }) : swipe(e, { right: () => toggleTask(t), left: t.done ? null : () => postpone(t) })} onContextMenu=${drag ? e => e.preventDefault() : null}>
    ${drag ? null : html`<div class="under" aria-hidden="true"><span><${Icon} n="ok" s=${18}/>${t.done ? 'Reabrir' : 'Feito'}</span><span>Amanhã<${Icon} n="seta" s=${18}/></span></div>`}<div class="tk">
    <${Check} on=${t.done} label=${`Concluir ${t.title}`} color=${areaColor(a)} onClick=${() => toggleTask(t)}/>
    <button type="button" class="tb" onClick=${() => dragged() || openSheet('task', { id: t.id })}><span>${t.title}</span>
      <small>${[t.time, hm(t.mins || 30), !compact && g?.title].filter(Boolean).join(', ')}</small></button>
    ${compact ? null : html`${t.done || !t.date ? null : html`<${IconBtn} n="seta" s=${18} cls="later" label="Deixar para amanhã" onClick=${() => postpone(t)}/>`}<${IconBtn} n="estrela" s=${18} cls=${cx('star', t.top && 'on')} label=${t.top ? 'Tirar das prioridades' : 'Marcar como prioridade'} aria-pressed=${t.top ? 'true' : 'false'} onClick=${() => patch('tasks', t.id, { top: !t.top })}/>`}</div>
  </li>`;
}

export function Face({ m, s = 34 }) { // 1 a 5
  const c = [-7, -3.5, 0, 4.5, 8][m - 1];
  return html`<svg width=${s} height=${s} viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><circle cx="13" cy="16" r="1.4" fill="currentColor"/><circle cx="27" cy="16" r="1.4" fill="currentColor"/><path d=${`M11 ${27 - c / 2.4} Q20 ${27 + c} 29 ${27 - c / 2.4}`}/></svg>`;
}

// ---------- o dial ----------
const STOPS = [[0, 255, 190, 46], [.125, 255, 140, 46], [.27, 255, 92, 77], [.4, 246, 84, 146], [.52, 174, 116, 255], [.64, 92, 148, 255], [.76, 38, 200, 172], [.88, 156, 214, 62], [1, 255, 190, 46]];
export function sunColor(f) {
  f = ((f % 1) + 1) % 1; let i = 1; while (STOPS[i][0] < f) i++;
  const a = STOPS[i - 1], b = STOPS[i], t = (f - a[0]) / (b[0] - a[0]);
  return `rgb(${[1, 2, 3].map(k => Math.round(a[k] + (b[k] - a[k]) * t)).join()})`;
}
const P = (a, r) => { const t = (a - 90) * Math.PI / 180; return [Math.cos(t) * r, Math.sin(t) * r]; };
const f1 = n => n.toFixed(1);
const arc = (a, b, r) => { const [x, y] = P(a, r), [u, v] = P(b, r); return `M${f1(x)} ${f1(y)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${f1(u)} ${f1(v)}`; };

export function useWidth() {
  const r = useRef(), [w, set] = useState(0);
  useLayoutEffect(() => { const el = r.current; set(el.clientWidth); const o = new ResizeObserver(() => set(el.clientWidth)); o.observe(el); return () => o.disconnect(); }, []);
  return [r, w];
}

// full = volta inteira com janeiro no topo; senão, só o arco com o dia escolhido no alto. O arco gira com o dedo.
export function Dial({ sel, onPick, full, tall, still, center, children }) {
  const S = get(), y = S.cfg.year, N = yearDays(y), step = 360 / N, y0 = ymd(y, 0, 1), now = today(), nowI = diff(y0, now), selI = diff(y0, sel);
  const [ref, w] = useWidth(), [hov, setHov] = useState(null), [fl, setFl] = useState(null), [intro, setIntro] = useState(!calm()), G = useRef({}).current; G.pick = onPick; G.sel = selI;
  useEffect(() => { const t = setTimeout(() => setIntro(false), 1900); return () => { clearTimeout(t); cancelAnimationFrame(G.raf); }; }, []);
  const R = full ? Math.max(90, Math.min(w, 660) / 2 - 58) : Math.max(300, w * .62), top = 66;
  const W = w || 300, cyy = full ? R + 58 : top + R, H = full ? cyy * 2 : tall || (W < 520 ? 300 : 336);
  // No arco, os traços seguem as datas reais: dezembro aparece antes de janeiro mesmo na virada do ano.
  const k = full ? .8 : 1, from = full ? 0 : selI - 130, to = full ? N - 1 : selI + 130, ticks = [], labs = [], tw = full ? 1.6 : 2.6;
  for (let i = from; i <= to; i++) {
    const d = addDays(y0, i), st = i <= nowI ? dayStat(S, d) : null, lit = st?.any, a = i * step, hol = holidayOn(d), n = Math.min(5, S.calBy[d]?.length || 0);
    const len = k * (lit ? 14 + st.score * 32 : Math.max(d.endsWith('-01') ? 18 : 9, n ? 11 + n * 4 : 0)), [x1, y1] = P(a, R), [x2, y2] = P(a, R + len), hot = hov?.d === d;
    if (i !== nowI) ticks.push(html`<line key=${d} style=${intro ? { '--i': full ? i / 2.4 : Math.abs(i - selI) } : null} x1=${f1(x1)} y1=${f1(y1)} x2=${f1(x2)} y2=${f1(y2)} stroke=${i < nowI && !lit ? 'rgba(255,255,255,.3)' : sunColor(i / N)} stroke-width=${hot ? 7 * k : lit ? 4.5 * k : n ? tw + 1.4 : tw} opacity=${lit || hol || n || hot ? 1 : .62}/>`);
    if (hol && !lit) { const [hx, hy] = P(a, R + Math.max(18 * k, len) + 6); ticks.push(html`<circle key=${'h' + d} cx=${f1(hx)} cy=${f1(hy)} r=${3 * k} fill=${['est', 'mun', 'meu'].includes(hol.kind) ? '#FF9DC4' : '#fff'}/>`); }
    if (d.endsWith('-15')) { const [x, yy] = P(a, R - (full ? 27 : 30)), m = ((a % 360) + 360) % 360; labs.push(html`<text key=${d} x=${f1(x)} y=${f1(yy)} transform=${`rotate(${f1(full && m > 90 && m < 270 ? a + 180 : a)} ${f1(x)} ${f1(yy)})`}>${MON[+d.slice(5, 7) - 1]}</text>`); }
  }
  const inY = (s, e) => e >= addDays(y0, from) && s <= addDays(y0, to), band = (s, e, c, r) => html`<path d=${arc(Math.max(from, diff(y0, s)) * step - .4, (Math.min(to, diff(y0, e)) + .4) * step, r)} stroke=${c} stroke-width=${5 * k} stroke-linecap="round" fill="none"/>`;
  const evs = [...S.cal.filter(e => e.e > e.s && inY(e.s, e.e)).map(e => band(e.s, e.e, e.color, R - 9)), ...S.eventsL.filter(e => inY(e.start, e.end)).map(e => band(e.start, e.end, '#fff', R - 9))];
  const gls = S.goalsL.filter(g => g.status === 'active' && diff(y0, g.due) >= from && diff(y0, g.due) <= to).map(g => { const [x, yy] = P(diff(y0, g.due) * step, R - 9); return html`<circle cx=${f1(x)} cy=${f1(yy)} r=${5.5 * k} fill=${`var(--d-${g.area})`} stroke="var(--jab)" stroke-width="2"/>`; });
  const polar = e => { const b = ref.current.getBoundingClientRect(), dx = e.clientX - b.left - W / 2, dy = e.clientY - b.top - cyy; return { r: Math.hypot(dx, dy), a: Math.atan2(dx, -dy) * 180 / Math.PI, x: e.clientX - b.left, y: e.clientY - b.top }; };
  const at = (e, free) => { const p = polar(e); if (!free && (p.r < R - 26 || p.r > R + 56)) return null; let i = Math.round(p.a / step); i = full ? ((i % N) + N) % N : i + selI; return { d: addDays(y0, i), x: p.x, y: p.y }; };
  // Girar: o ano acompanha o dedo, passa os dias e desacelera sozinho até parar em um deles.
  const turn = v => { G.fl = v; setFl(v); const r = Math.round(v); if (r !== G.sel) { buzz(4); G.pick(addDays(y0, r)); } };
  const settle = v => { const goal = Math.round(G.fl + v * 260), a = G.fl, t0 = performance.now(), ms = Math.min(1100, 260 + Math.abs(goal - a) * 26); if (calm()) { turn(goal); return setFl(null); } const s = n => { const p = Math.min(1, (n - t0) / ms); turn(a + (goal - a) * (1 - Math.pow(1 - p, 3))); if (p < 1) G.raf = requestAnimationFrame(s); else setFl(null); }; G.raf = requestAnimationFrame(s); };
  const down = e => {
    G.type = e.pointerType; G.moved = false; if (still || e.button > 0) return; cancelAnimationFrame(G.raf); const p0 = polar(e), base = G.fl != null && fl != null ? G.fl : selI, id = e.pointerId, el = e.currentTarget; let last = p0.a, acc = base, v = 0, t = performance.now();
    if (full && G.type !== 'mouse') setHov(at(e));
    const mv = ev => { if (ev.pointerId !== id) return; const p = polar(ev); if (!G.moved) { if (Math.hypot(p.x - p0.x, p.y - p0.y) < 7) return; G.moved = true; el.setPointerCapture?.(id); } if (full) return setHov(at(ev, true)); const da = p.a - last, n = performance.now(); last = p.a; acc -= da / step; v = v * .7 + (-da / step) / Math.max(8, n - t) * .3; t = n; turn(acc); };
    const up = ev => { if (ev.pointerId !== id) return; removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); if (G.moved && !full) settle(performance.now() - t > 90 ? 0 : v); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  };
  const rot = full ? 0 : -(fl ?? selI) * step, hs = hov && dayStat(S, hov.d), hh = hov && holidayOn(hov.d), ts = dayStat(S, now), nh = holidayOn(now);
  const ev = hov ? [hh?.name, ...S.eventsL.filter(e => e.start <= hov.d && e.end >= hov.d).map(e => e.title), ...(S.calBy[hov.d] || []).map(e => `${e.h ? e.h + ' ' : ''}${e.t}`)].filter(Boolean) : [];
  return html`<div class=${cx('dial', full && 'full', intro && 'intro', fl != null && 'turning')} ref=${ref} style=${{ height: `${H}px` }}>
    <svg width=${W} height=${H} role="img" aria-label=${`Os ${N} dias de ${y}. Cada traço é um dia.`} onPointerDown=${down} onPointerMove=${e => e.pointerType === 'mouse' && fl == null && !(G.moved && e.buttons) && setHov(at(e))} onPointerLeave=${e => e.pointerType === 'mouse' && setHov(null)}
      onClick=${e => { if (G.moved) { G.moved = false; return; } const h = at(e); if (!h) return; if (full && G.type !== 'mouse') return setHov(h); onPick(h.d); }} style=${{ cursor: hov ? 'pointer' : still || full ? 'default' : 'grab', touchAction: 'pan-y' }}>
      <g transform=${`translate(${W / 2} ${cyy})`}><g class="spin" style=${{ transform: `rotate(${rot}deg)` }}>
        <circle r=${R - 9} fill="none" stroke="rgba(255,255,255,.16)" stroke-width="1.5"/>${ticks}${evs}${gls}<g class="labs">${labs}</g>
        ${full && (nowI < 0 || nowI >= N) ? null : html`<g transform=${`rotate(${f1(nowI * step)}) translate(0 ${f1(-R)})`}><line class="live" x1="0" x2="0" y1="0" y2=${-58 * k} stroke="#FFC62E" stroke-width=${6 * k} style=${{ transform: `scaleY(${ts.any ? .42 + ts.score * .58 : .3})` }}/>
          ${nh ? html`<circle cx="0" cy=${-68 * k} r=${3 * k} fill="#fff"/>` : null}<circle key=${'p' + ts.done} class="pulse" r=${full ? 9 : 15} fill="#FFC62E"/><circle r=${full ? 9 : 15} fill="#FFC62E" stroke="var(--jab)" stroke-width=${full ? 3 : 5}/></g>`}
      </g></g></svg>
    <div class="dialin" style=${full ? null : { top: `${top + 76}px` }}>${full && hov && center ? center(hov.d) : children}</div>
    ${hov && !(full && center) ? html`<div class="tip" style=${{ left: `${Math.max(80, Math.min(W - 80, hov.x))}px`, top: `${hov.y + 18}px` }}><b>${cap(fmt.full(hov.d))}</b>${ev.slice(0, 3).map(t => html`<span>${t}</span>`)}${ev.length > 3 ? html`<span>e mais ${ev.length - 3}</span>` : null}<span>${hs.total ? `${hs.done} de ${hs.total} feitos` : hov.d > now ? rel(hov.d) : 'sem registro'}</span></div>` : null}
  </div>`;
}

export function askClaude() { return !!env.sample; }
export { ping };
