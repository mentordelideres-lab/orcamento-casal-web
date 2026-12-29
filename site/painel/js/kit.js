import { html, render, useState, useEffect, useRef, useLayoutEffect } from '../base/preact-htm.js';
import { ICONS } from '../base/icons.js';
export { html, render, useState, useEffect, useRef, useLayoutEffect };
export const cx = (...a) => a.filter(Boolean).join(' ');
export const Icon = ({ n, s = 20 }) => html`<svg class="ic" width=${s} height=${s} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" dangerouslySetInnerHTML=${{ __html: ICONS[n] || '' }}/>`;
export const brl = (v, c = 0) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: c, maximumFractionDigits: c });
export const num = v => Number(v || 0).toLocaleString('pt-BR'), pct = (a, b) => b ? `${Math.round(a / b * 100)}%` : '0%';
export const pl = (n, a, b) => `${num(n)} ${n === 1 ? a : b}`;
export const dia = t => new Date(/^\d{4}-\d\d-\d\d$/.test(t) ? t + 'T12:00' : t).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', ...(String(t).slice(0, 4) === String(new Date().getFullYear()) ? {} : { year: 'numeric' }) }).replace('.', '').replace(/ de /g, ' ');
export const faz = t => { if (!t) return 'nunca'; const m = (Date.now() - new Date(t)) / 6e4; return m < 60 ? 'agora há pouco' : m < 1440 ? `há ${Math.floor(m / 60)} h` : m < 43200 ? `há ${pl(Math.floor(m / 1440), 'dia', 'dias')}` : dia(t); };
export const emDias = t => { const n = Math.ceil((new Date(t) - Date.now()) / 864e5); return n < 0 ? `há ${pl(-n, 'dia', 'dias')}` : n <= 1 ? 'até amanhã' : `em ${n} dias`; };
export const SIT = { ativa: ['Pagante', 'ver'], teste: ['Em teste', 'ceu'], cortesia: ['Cortesia', 'lil'], vencida: ['Venceu', 'pit'], encerrada: ['Teste acabou', 'cz'], bloqueada: ['Bloqueada', 'pit'] };
export const Sit = ({ s }) => html`<span class=${cx('sit', SIT[s]?.[1])}>${SIT[s]?.[0] || s}</span>`;
let fid = 0;
export function Campo({ label, hint, value, onInput, area, opts, ...p }) {
  const id = useRef('p' + (++fid)).current;
  return html`<div class="fld"><label class="lb" for=${id}>${label}</label>${opts ? html`<select id=${id} value=${value} onChange=${e => onInput(e.target.value)}>${opts.map(([v, t]) => html`<option value=${v} selected=${String(v) === String(value)}>${t}</option>`)}</select>` : area ? html`<textarea id=${id} name=${id} value=${value} onInput=${e => onInput(e.target.value)} ...${p}></textarea>` : html`<input id=${id} name=${id} autocomplete="off" value=${value} onInput=${e => onInput(e.target.value)} ...${p}/>`}${hint ? html`<small>${hint}</small>` : null}</div>`;
}
export const Liga = ({ label, value, onChange }) => html`<label class="chk"><input type="checkbox" checked=${!!value} onChange=${e => onChange(e.target.checked)}/><span>${label}</span></label>`;
export const Seg = ({ value, opts, onChange, label }) => html`<div class="seg" role="radiogroup" aria-label=${label}>${opts.map(([v, t]) => html`<button type="button" role="radio" aria-checked=${v === value ? 'true' : 'false'} class=${v === value ? 'on' : ''} onClick=${() => onChange(v)}>${t}</button>`)}</div>`;
export function Folha({ titulo, tom = 'jab', larga, fecha, onSubmit, pe, children }) {
  const r = useRef(), d = useRef(false); useEffect(() => { const el = r.current; if (!el.open) el.showModal(); }, []);
  return html`<dialog ref=${r} class=${cx('sheet', larga && 'wide')} aria-label=${titulo} onCancel=${e => { e.preventDefault(); fecha(); }} onMouseDown=${e => { d.current = e.target === r.current; }} onClick=${e => { if (e.target === r.current && d.current) fecha(); }}><form noValidate onSubmit=${e => { e.preventDefault(); onSubmit?.(); }}><header class=${tom}><h2>${titulo}</h2><button type="button" class="ib" aria-label="Fechar" onClick=${fecha}><${Icon} n="x"/></button></header><div class="sb">${children}</div>${pe ? html`<footer>${pe}</footer>` : null}</form></dialog>`;
}
// Barras com valor ao passar o dedo ou o mouse. Uma série por gráfico, sempre da base zero.
export function Barras({ dados, valor, nome, alto = 150, rotulo, forte }) {
  const [h, set] = useState(null), max = Math.max(1, ...dados.map(d => d[1])), pula = Math.ceil(dados.length / 6), s = h === null ? null : dados[h];
  const pega = e => { const r = e.currentTarget.getBoundingClientRect(), i = Math.floor((e.clientX - r.left) / r.width * dados.length); set(Math.max(0, Math.min(dados.length - 1, i))); };
  return html`<figure class="graf"><figcaption><b>${nome}</b><span>${s ? `${rotulo(s[0])}: ${valor(s[1])}` : ''}</span></figcaption><div class="gcols" style=${{ height: alto + 'px' }} role="img" aria-label=${`${nome}. ${dados.length} períodos, maior valor ${valor(max)}.`} onPointerMove=${pega} onPointerDown=${pega} onPointerLeave=${() => set(null)}>${dados.map((d, i) => html`<i class=${cx(h === i && 'on', forte === i && 'forte')}><b style=${{ height: `${d[1] / max * 100}%` }}></b></i>`)}</div><div class="eixo" aria-hidden="true">${dados.map((d, i) => (dados.length - 1 - i) % pula === 0 ? html`<span style=${{ left: `${(i + .5) / dados.length * 100}%` }}>${rotulo(d[0])}</span>` : null)}</div>
    <details class="gnum"><summary>Ver em números</summary><div><table><tbody>${dados.filter(d => d[1]).map(d => html`<tr><td>${rotulo(d[0])}</td><td>${valor(d[1])}</td></tr>`)}</tbody></table></div></details></figure>`;
}
export const Delta = ({ a, b, antes = 'antes' }) => { if (!b) return a ? html`<small>Sem comparação ainda.</small>` : null; const p = Math.round((a - b) / b * 100); return html`<small class=${p > 0 ? 'sobe' : p < 0 ? 'desce' : ''}>${p > 0 ? '+' : p < 0 ? '−' : ''}${Math.abs(p)}% ${antes}</small>`; };
