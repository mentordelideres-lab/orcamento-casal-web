import { html, useState, useEffect, useRef, useLayoutEffect } from './preact-htm.js';
import { ICONS } from './icons.js';
import { get, ui, closeSheet, ping, patch, write, openSheet, env } from './store.js';
import { today, diff, addDays, yearDays, ymd, MON, fmt, rel, holidayOn, cap } from './dates.js';
import { areaColor, dayStat, hm } from './model.js';

export { html, useState, useEffect, useRef, useLayoutEffect };
export const cx = (...a) => a.filter(Boolean).join(' ');
export const Icon = ({ n, s = 20, fill }) => html`<svg class="ic" width=${s} height=${s} viewBox="0 0 24 24" fill=${fill ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" dangerouslySetInnerHTML=${{ __html: ICONS[n] || '' }}/>`;
export const IconBtn = ({ n, label, s, cls, ...p }) => html`<button type="button" class=${cx('ib', cls)} aria-label=${label} title=${label} ...${p}><${Icon} n=${n} s=${s}/></button>`;
export const area = id => get().areas.find(a => a.id === id);
export const AreaTag = ({ id }) => { const a = area(id); return a ? html`<span class="tag"><i style=${{ background: areaColor(id) }}></i>${a.name}</span>` : null; };
export const Check = ({ on, label, color, onClick, half }) => html`<button type="button" role="checkbox" aria-checked=${on ? 'true' : 'false'} aria-label=${label} class=${cx('ck', on && 'on', half && 'half')} style=${color ? { '--c': color } : null} onClick=${onClick}><${Icon} n="ok" s=${16}/></button>`;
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
  const [v, setV] = useState(value || ''), t = useRef(), foc = useRef(false), last = useRef(v), sv = useRef(onSave); sv.current = onSave;
  useEffect(() => { if (!foc.current) { setV(value || ''); last.current = value || ''; } }, [value]);
  const save = () => { clearTimeout(t.current); t.current = null; if (last.current !== (value || '')) sv.current(last.current); };
  useEffect(() => { const f = sv.current; return () => { if (t.current) { clearTimeout(t.current); f(last.current); } }; }, [k]);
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

export function toggleTask(t) {
  const on = !t.done, ops = [['tasks', t.id, { ...t, done: on, doneAt: on ? Date.now() : null }]];
  const g = t.goalId && get().goalsAll.find(x => x.id === t.goalId);
  if (g && t.stepId) ops.push(['goals', g.id, { ...g, steps: g.steps.map(s => s.id === t.stepId ? { ...s, done: on, doneAt: on ? today() : null } : s) }]);
  write(ops);
}
export function Task({ t, date, drag, compact }) {
  const S = get(), g = t.goalId && S.goalsAll.find(x => x.id === t.goalId), a = t.area || g?.area;
  return html`<li class=${cx('task', t.done && 'done', t.top && 'top')} draggable=${drag ? 'true' : null} onDragStart=${drag ? e => { e.dataTransfer.setData('text/plain', t.id); e.dataTransfer.effectAllowed = 'move'; } : null}>
    <${Check} on=${t.done} label=${`Concluir ${t.title}`} color=${areaColor(a)} onClick=${() => toggleTask(t)}/>
    <button type="button" class="tb" onClick=${() => openSheet('task', { id: t.id })}><span>${t.title}</span>
      <small>${[t.time, hm(t.mins || 30), !compact && g?.title].filter(Boolean).join(', ')}</small></button>
    ${compact ? null : html`<${IconBtn} n="estrela" s=${18} cls=${cx('star', t.top && 'on')} label=${t.top ? 'Tirar das prioridades' : 'Marcar como prioridade'} aria-pressed=${t.top ? 'true' : 'false'} onClick=${() => patch('tasks', t.id, { top: !t.top })}/>`}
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

// full = volta inteira com janeiro no topo; senão, só o arco com o dia escolhido no alto.
export function Dial({ sel, onPick, full, tall, children }) {
  const S = get(), y = S.cfg.year, N = yearDays(y), step = 360 / N, y0 = ymd(y, 0, 1), now = today(), nowI = diff(y0, now), selI = diff(y0, sel);
  const [ref, w] = useWidth(), [hov, setHov] = useState(null);
  const R = full ? Math.max(90, Math.min(w, 660) / 2 - 58) : Math.max(300, w * .62), top = 66;
  const W = w || 300, cyy = full ? R + 58 : top + R, H = full ? cyy * 2 : tall || (W < 520 ? 300 : 336);
  // No arco, os traços seguem as datas reais: dezembro aparece antes de janeiro mesmo na virada do ano.
  const k = full ? .8 : 1, from = full ? 0 : selI - 130, to = full ? N - 1 : selI + 130, ticks = [], labs = [];
  for (let i = from; i <= to; i++) {
    const d = addDays(y0, i), st = i <= nowI ? dayStat(S, d) : null, lit = st?.any, a = i * step, len = k * (lit ? 14 + st.score * 32 : d.endsWith('-01') ? 18 : 9), hol = holidayOn(d);
    const [x1, y1] = P(a, R), [x2, y2] = P(a, R + len);
    ticks.push(html`<line key=${d} x1=${f1(x1)} y1=${f1(y1)} x2=${f1(x2)} y2=${f1(y2)} stroke=${i < nowI && !lit ? 'rgba(255,255,255,.3)' : sunColor(i / N)} stroke-width=${lit ? 4.5 * k : (full ? 1.6 : 2.6)} opacity=${lit || hol ? 1 : .62}/>`);
    if (hol && !lit) { const [hx, hy] = P(a, R + 18 * k + 5); ticks.push(html`<circle key=${'h' + d} cx=${f1(hx)} cy=${f1(hy)} r=${3 * k} fill="#fff"/>`); }
    if (d.endsWith('-15')) { const [x, yy] = P(a, R - (full ? 27 : 30)), m = ((a % 360) + 360) % 360; labs.push(html`<text key=${d} x=${f1(x)} y=${f1(yy)} transform=${`rotate(${f1(full && m > 90 && m < 270 ? a + 180 : a)} ${f1(x)} ${f1(yy)})`}>${MON[+d.slice(5, 7) - 1]}</text>`); }
  }
  const inY = e => e.end >= addDays(y0, from) && e.start <= addDays(y0, to);
  const evs = S.eventsL.filter(inY).map(e => html`<path d=${arc(Math.max(from, diff(y0, e.start)) * step - .4, (Math.min(to, diff(y0, e.end)) + .4) * step, R - 9)} stroke="#fff" stroke-width=${5 * k} stroke-linecap="round" fill="none"/>`);
  const gls = S.goalsL.filter(g => g.status === 'active' && diff(y0, g.due) >= from && diff(y0, g.due) <= to).map(g => { const [x, yy] = P(diff(y0, g.due) * step, R - 9); return html`<circle cx=${f1(x)} cy=${f1(yy)} r=${5.5 * k} fill=${`var(--d-${g.area})`} stroke="var(--jab)" stroke-width="2"/>`; });
  const at = e => {
    const b = ref.current.getBoundingClientRect(), dx = e.clientX - b.left - W / 2, dy = e.clientY - b.top - cyy, r = Math.hypot(dx, dy);
    if (r < R - 22 || r > R + 56) return null;
    let i = Math.round(Math.atan2(dx, -dy) * 180 / Math.PI / step); if (!full) i += selI; else i = ((i % N) + N) % N;
    return { d: addDays(y0, i), x: e.clientX - b.left, y: e.clientY - b.top };
  };
  const [sx, sy] = P(nowI * step, R), rot = full ? 0 : -selI * step, hs = hov && dayStat(S, hov.d), hh = hov && holidayOn(hov.d);
  const ev = hov && S.eventsL.find(e => e.start <= hov.d && e.end >= hov.d);
  return html`<div class=${cx('dial', full && 'full')} ref=${ref} style=${{ height: `${H}px` }}>
    <svg width=${W} height=${H} role="img" aria-label=${`Os ${N} dias de ${y}. Cada traço é um dia.`} onPointerMove=${e => e.pointerType === 'mouse' && setHov(at(e))} onPointerLeave=${() => setHov(null)} onClick=${e => { const h = at(e); if (h) onPick(h.d); }} style=${{ cursor: hov ? 'pointer' : 'default' }}>
      <g transform=${`translate(${W / 2} ${cyy})`}><g class="spin" style=${{ transform: `rotate(${rot}deg)` }}>
        <circle r=${R - 9} fill="none" stroke="rgba(255,255,255,.16)" stroke-width="1.5"/>${ticks}${evs}${gls}<g class="labs">${labs}</g>
        ${full && (nowI < 0 || nowI >= N) ? null : html`<g><circle cx=${f1(sx)} cy=${f1(sy)} r=${full ? 9 : 15} fill="#FFC62E" stroke="var(--jab)" stroke-width=${full ? 3 : 5}/></g>`}
      </g></g></svg>
    <div class="dialin" style=${full ? null : { top: `${top + 76}px` }}>${children}</div>
    ${hov ? html`<div class="tip" style=${{ left: `${Math.max(80, Math.min(W - 80, hov.x))}px`, top: `${hov.y + 18}px` }}><b>${cap(fmt.full(hov.d))}</b>${hh || ev ? html`<span>${[hh?.name, ev?.title].filter(Boolean).join(', ')}</span>` : null}<span>${hs.total ? `${hs.done} de ${hs.total} feitos` : hov.d > now ? rel(hov.d) : 'sem registro'}</span></div>` : null}
  </div>`;
}

export function askClaude() { return !!env.sample; }
export { ping };
