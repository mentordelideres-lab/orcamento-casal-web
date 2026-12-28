// Movimento do app: números que contam, listas que deslizam, comemorações, arrastar com mouse ou dedo.
import { html, useState, useEffect, useRef, useLayoutEffect } from './preact-htm.js';

const mq = matchMedia('(prefers-reduced-motion:reduce)');
export const calm = () => mq.matches;
export const buzz = n => { try { navigator.vibrate?.(n); } catch (e) { /* sem vibração */ } };
const ease = t => 1 - Math.pow(1 - t, 4);

// Interpola um número ou uma lista até o valor novo. Começa em "from" na primeira vez.
export function useTween(target, ms = 800, from) {
  const arr = Array.isArray(target), T = arr ? target : [target], key = T.join();
  const cur = useRef(null), [, tick] = useState(0);
  if (!cur.current || cur.current.length !== T.length) cur.current = calm() || from == null ? T.slice() : T.map(() => from);
  useEffect(() => {
    const a = cur.current.slice(); if (a.join() === key) return;
    const put = v => { cur.current = v; tick(n => n + 1); };
    if (calm() || document.hidden) return put(T);
    let id, t0 = performance.now(); const end = setTimeout(() => { cancelAnimationFrame(id); put(T); }, ms + 120);
    const step = now => { const p = Math.min(1, (now - t0) / ms), e = ease(p); if (p < 1) { put(a.map((x, i) => x + (T[i] - x) * e)); id = requestAnimationFrame(step); } };
    id = requestAnimationFrame(step); return () => { cancelAnimationFrame(id); clearTimeout(end); };
  }, [key]);
  return arr ? cur.current : cur.current[0];
}
export function Num({ v, f = x => Math.round(x), ms = 800, from = 0 }) { return html`${f(useTween(v || 0, ms, from))}`; }

// ---------- comemorações: os traços do ano se abrindo ----------
const layer = el => el?.closest?.('dialog') || document.body;
function rays(host, x, y, { n, r0, r1, w, colors, ms = 620, a0 = 0, a1 = 360 }) {
  if (calm()) return; const box = document.createElement('div'); box.className = 'fx'; box.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < n; i++) {
    const s = document.createElement('i'), a = a0 + (a1 - a0) * (i + .5) / n, len = (r1 - r0) * (.35 + ((i * 7) % 5) / 8);
    s.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${len}px;margin-left:${-w / 2}px;background:${colors[i % colors.length]}`; box.append(s);
    s.animate([{ transform: `rotate(${a}deg) translateY(${r0}px) scaleY(.1)`, opacity: 1 }, { transform: `rotate(${a}deg) translateY(${r0 + (r1 - r0) * .45}px) scaleY(1)`, opacity: 1, offset: .45 }, { transform: `rotate(${a}deg) translateY(${r1}px) scaleY(.05)`, opacity: 0 }], { duration: ms * (.8 + (i % 4) * .1), easing: 'cubic-bezier(.15,.8,.3,1)', fill: 'forwards' });
  }
  host.append(box); setTimeout(() => box.remove(), ms * 1.3);
}
const real = (el, c) => { const m = /^var\((--[\w-]+)\)$/.exec(c || ''); if (!m) return c || '#FFC62E'; const t = document.createElement('i'); t.style.color = c; (el || document.body).append(t); const v = getComputedStyle(t).color; t.remove(); return v; };
export function burst(el, color) { if (!el) return; const b = el.getBoundingClientRect(); buzz(12); rays(layer(el), b.left + b.width / 2, b.top + b.height / 2, { n: 12, r0: 14, r1: 40, w: 3, colors: [real(el, color), '#FFC62E'] }); }
export function sunrise(el) {
  buzz([20, 40, 30]); const h = innerHeight, w = innerWidth;
  rays(layer(el), w / 2, h + 40, { n: 56, r0: 60, r1: Math.max(w * .5, h * .8), w: 7, ms: 1300, a0: 95, a1: 265, colors: ['#FFC62E', '#FF6F5B', '#FF9DC4', '#7CC4FF', '#3CCB92', '#C7A8FF'] });
}

// ---------- listas que reorganizam deslizando ----------
export function Flip({ tag = 'ul', children, ...p }) {
  const r = useRef(), pos = useRef(null);
  useLayoutEffect(() => {
    const now = new Map(), was = pos.current;
    for (const c of r.current.children) { const k = c.dataset.k; if (k) now.set(k, [c.offsetLeft, c.offsetTop, c]); }
    if (was && !calm()) for (const [k, [x, y, c]] of now) {
      const o = was.get(k);
      if (!o) c.animate([{ opacity: 0, transform: 'translateY(-10px) scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.2,.8,.2,1)' });
      else if (Math.abs(o[0] - x) + Math.abs(o[1] - y) > 2) c.animate([{ transform: `translate(${o[0] - x}px,${o[1] - y}px)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.9,.2,1)' });
    }
    pos.current = now;
  });
  const T = tag; return html`<${T} ref=${r} ...${p}>${children}<//>`;
}

// ---------- arrastar um cartão até [data-drop], com mouse ou toque longo ----------
let drag = null, justDragged = 0;
export const dragged = () => Date.now() - justDragged < 350;
export function grab(e, { onDrop, scroller }) {
  if (e.button > 0 || e.target.closest('.ck,.ib,input')) return;
  const card = e.currentTarget, touch = e.pointerType !== 'mouse', x0 = e.clientX, y0 = e.clientY; let on = false, ghost, over = null, x = x0, y = y0, vx = 0, raf, timer, board;
  const begin = () => {
    on = true; justDragged = Date.now() + 1e9; const b = card.getBoundingClientRect(); board = card.closest(scroller || '.board');
    ghost = card.cloneNode(true); ghost.className += ' flying'; ghost.removeAttribute('data-k'); ghost.style.cssText = `width:${b.width}px;left:${b.left}px;top:${b.top}px`; document.body.append(ghost); card.classList.add('lifted'); document.documentElement.classList.add('dragging'); buzz(15);
    const loop = () => { vx *= .86; ghost.style.transform = `translate(${x - x0}px,${y - y0}px) rotate(${calm() ? 0 : Math.max(-9, Math.min(9, vx * .5))}deg) scale(1.03)`; if (board) { const r = board.getBoundingClientRect(), l = x - Math.max(0, r.left), q = Math.min(innerWidth, r.right) - x; const z = touch ? 78 : 54; if (l < z) board.scrollLeft -= (z - l) / 5; else if (q < z) board.scrollLeft += (z - q) / 5; } hit(); raf = requestAnimationFrame(loop); }; loop();
  };
  const hit = () => { const el = document.elementFromPoint(x, y)?.closest?.('[data-drop]') || null; if (el !== over) { over?.classList.remove('over'); el?.classList.add('over'); if (el) buzz(6); over = el; } };
  const move = ev => { if (ev.pointerId !== e.pointerId) return; vx += ev.clientX - x; x = ev.clientX; y = ev.clientY; const d = Math.hypot(x - x0, y - y0); if (!on) { if (touch ? d > 9 : d > 5) { if (touch) end(ev); else begin(); } } else ev.preventDefault?.(); };
  const stop = ev => { if (on) ev.preventDefault(); };
  const key = ev => { if (ev.key === 'Escape' && on) { ev.preventDefault(); over?.classList.remove('over'); over = null; end({ pointerId: e.pointerId }); } };
  const end = ev => {
    if (ev.pointerId !== undefined && ev.pointerId !== e.pointerId) return; clearTimeout(timer); cancelAnimationFrame(raf); drag = null;
    removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); removeEventListener('touchmove', stop); removeEventListener('keydown', key, true);
    if (!on) return; justDragged = Date.now(); document.documentElement.classList.remove('dragging'); card.classList.remove('lifted'); const t = ev.type === 'pointercancel' ? null : over; over?.classList.remove('over');
    const from = ghost.getBoundingClientRect(); if (t) onDrop(t.dataset.drop);
    requestAnimationFrame(() => { const to = document.querySelector(`[data-card="${card.dataset.card}"]:not(.flying)`)?.getBoundingClientRect(); if (!to || calm()) return ghost.remove(); ghost.animate([{ transform: ghost.style.transform }, { transform: `translate(${to.left - from.left + x - x0}px,${to.top - from.top + y - y0}px)`, opacity: .4 }], { duration: 260, easing: 'cubic-bezier(.2,.9,.2,1)' }).onfinish = () => ghost.remove(); setTimeout(() => ghost.remove(), 400); });
  };
  drag?.(); drag = () => end({ pointerId: e.pointerId, type: 'pointercancel' });
  if (touch) timer = setTimeout(begin, 330);
  addEventListener('pointermove', move, { passive: false }); addEventListener('pointerup', end); addEventListener('pointercancel', end); addEventListener('touchmove', stop, { passive: false }); addEventListener('keydown', key, true);
}

// ---------- deslizar uma linha no toque: direita faz, esquerda adia ----------
export function swipe(e, { right, left }) {
  if (e.pointerType === 'mouse') return; const li = e.currentTarget, x0 = e.clientX, y0 = e.clientY; let on = false, dx = 0;
  const move = ev => { if (ev.pointerId !== e.pointerId) return; dx = ev.clientX - x0; const dy = ev.clientY - y0; if (!on) { if (Math.abs(dy) > 10) return end(ev, true); if (Math.abs(dx) > 12) { on = true; li.classList.add('swiping'); } else return; } if (dx < 0 && !left) dx = 0; if (dx > 0 && !right) dx = 0; li.style.setProperty('--dx', `${dx}px`); li.classList.toggle('sr1', dx > 84); li.classList.toggle('sl1', dx < -84); };
  const end = (ev, off) => {
    if (ev.pointerId !== e.pointerId) return; removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', cancel);
    if (!on) return; justDragged = Date.now(); li.classList.remove('swiping', 'sr1', 'sl1'); li.style.setProperty('--dx', '0px'); if (off === true) return; if (dx > 84) { buzz(12); right(); } else if (dx < -84) { buzz(12); left(); }
  }, cancel = ev => end(ev, true);
  addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', cancel);
}
