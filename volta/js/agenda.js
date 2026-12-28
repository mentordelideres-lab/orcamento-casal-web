// Agenda de fora: Google (ao vivo, pelo conector) e arquivos .ics (iPhone, iCloud, Outlook).
// Tudo vira o mesmo formato: { id, t, s, e, h, m, l, u, cal, k }  (título, início, fim, hora, minutos, local, link, agenda, tipo)
import { iso, toDate, addDays, addMonths, today, ymd, dow, weekStart, diff, monthDays } from './dates.js';

const p2 = n => String(n).padStart(2, '0'), hhmm = d => `${p2(d.getHours())}:${p2(d.getMinutes())}`;
export const SERVER = 'Google Calendar';
export const COLORS = ['#7CC4FF', '#FF9DC4', '#3CCB92', '#FFC62E', '#C7A8FF', '#FF8F66', '#4FD8D2'];

// ---------- Google ----------
export const g = { st: 'off', code: '', msg: '', lists: [], evs: {}, at: 0, n: 0 };
const isHol = id => /#holiday@/.test(id);
const wait = ms => new Promise(r => setTimeout(r, ms));
function read(r) { // a resposta pode vir em um ou em vários blocos de texto
  if (r?.payload && typeof r.payload === 'object' && !Array.isArray(r.payload)) return r.payload;
  const out = {}; for (const b of r?.content || []) if (b.type === 'text') try { const j = JSON.parse(b.text); for (const k in j) out[k] = Array.isArray(j[k]) ? [...(out[k] || []), ...j[k]] : j[k]; } catch (e) { /* bloco sem JSON */ }
  return out;
}
async function call(mcp, tool, input, fresh) {
  const go = () => mcp.callTool(SERVER, tool, input, { cache: { staleTime: fresh ? 0 : 6e5, gcTime: 864e5, ...(fresh ? { refresh: true } : {}) } }).then(read);
  try { return await go(); } catch (e) { if (!e?.retryable) throw e; await wait(Math.min(20000, e.retryAfterMs || 900 + Math.random() * 900)); return go(); }
}
export function fromGoogle(x, cal) {
  if (!x || x.status === 'cancelled' || /WORKING_LOCATION/i.test(x.eventType || '') || (x.attendees || []).some(a => a.self && a.responseStatus === 'declined')) return null;
  const S = x.start || {}, E = x.end || {}, o = { id: `g:${cal}:${x.id}`, t: String(x.summary || 'Ocupado').slice(0, 200), l: String(x.location || '').slice(0, 160), u: /^https:\/\//.test(x.htmlLink || '') ? x.htmlLink : '', cal, src: 'g', k: /BIRTHDAY/i.test(x.eventType || '') ? 'aniversario' : '' };
  if (S.date) return { ...o, s: S.date, e: E.date && E.date > S.date ? addDays(E.date, -1) : S.date, h: '', m: 0 };
  if (!S.dateTime) return null;
  const a = new Date(S.dateTime), b = new Date(E.dateTime || S.dateTime); if (isNaN(a)) return null;
  const m = Math.max(0, Math.round((b - a) / 6e4)), s = iso(a), fim = iso(new Date(Math.max(+a, +b - 1)));
  return { ...o, s, e: m > 1440 ? fim : s, h: hhmm(a), m };
}
// Busca primeiro as próximas semanas (aparece logo) e depois o resto do ano.
export async function syncGoogle(mcp, { year, off = {}, fresh, onChange }) {
  if (g.busy) return; g.busy = true; const tell = p => { Object.assign(g, p); onChange?.(); };
  tell({ st: g.at ? 'ok' : 'loading', code: '', msg: '' });
  try {
    const L = (await call(mcp, 'list_calendars', {}, fresh)).calendars || [];
    g.lists = L.map((c, i) => ({ id: c.id, name: c.summary || c.id, hol: isHol(c.id), color: COLORS[i % COLORS.length] })).filter(c => !c.hol);
    tell({});
    const n = today(), a = addDays(weekStart(n), -7), mid = addDays(n, 36), z = ymd(year + (n > ymd(year, 9, 1) ? 1 : 0), 11, 31), next = {};
    const grab = async (c, from, to) => {
      let tok, size = 250, page = 0; if (from >= to) return;
      do {
        let r; const inp = { calendarId: c.id, startTime: from + 'T00:00:00', endTime: to + 'T00:00:00', pageSize: size, orderBy: 'startTime', ...(tok ? { pageToken: tok } : {}) };
        try { r = await call(mcp, 'list_events', inp, fresh); } catch (e) { if (e?.code === 'response_too_large' && size > 30) { size = Math.floor(size / 3); continue; } throw e; }
        for (const x of r.events || []) { const v = fromGoogle(x, c.id); if (v) next[v.id + v.s + v.h] = v; }
        tok = r.nextPageToken; page++;
      } while (tok && page < 24);
    };
    const on = g.lists.filter(c => !off[c.id]), bad = [];
    for (const [from, to] of [[a, mid], [mid, addDays(z, 1)]]) {
      for (const c of on) try { await grab(c, from, to); } catch (e) { if (DENY.includes(e?.code)) throw e; bad.push(c.name); }
      if (from === a || !bad.length) tell({ st: 'ok', evs: { ...(from === a && g.at ? g.evs : {}), ...next }, n: Object.keys(next).length });
    }
    if (bad.length && !Object.keys(next).length) throw { code: 'upstream_error' };
    tell({ st: 'ok', evs: next, n: Object.keys(next).length, at: Date.now(), msg: bad.length ? `Não consegui ler tudo de: ${[...new Set(bad)].join(', ')}.` : '' });
  } catch (e) {
    const code = e?.code || 'erro'; tell({ st: 'error', code, ...(DENY.includes(code) ? { evs: {}, n: 0, at: 0 } : {}) });
  } finally { g.busy = false; onChange?.(); }
}
export const DENY = ['needs_reauth', 'server_not_connected', 'blocked_by_policy', 'approval_required', 'consent_required', 'not_granted', 'selection_required', 'not_in_manifest', 'capability_disabled', 'capability_removed'];
export const why = c => ({
  needs_reauth: 'A ligação com o Google venceu. Reconecte o Google Calendar em Configurações do Claude, Conectores.',
  server_not_connected: 'O Google Calendar ainda não está ligado à sua conta do Claude. Abra Configurações, Conectores, ligue o Google Calendar e volte aqui.',
  selection_required: 'Você tem mais de um Google Calendar ligado. Escolha qual usar quando o Claude perguntar e tente de novo.',
  consent_required: 'Falta a sua permissão para ler a agenda. Toque em conectar e escolha permitir.', not_granted: 'Falta a sua permissão para ler a agenda. Toque em conectar e escolha permitir.',
  approval_required: 'Falta a sua permissão para ler a agenda. Toque em conectar e escolha permitir.', blocked_by_policy: 'A sua organização não permite ler a agenda por aqui. O arquivo .ics funciona.',
  rate_limited: 'Muitos pedidos em pouco tempo. Tente de novo em alguns minutos.',
}[c] || 'O Google não respondeu agora. Tente de novo em instantes.');

// ---------- .ics ----------
function tzDate(y, mo, d, h, mi, tz) { // hora de parede em um fuso → instante
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  try {
    const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' });
    const off = t => { const p = Object.fromEntries(f.formatToParts(new Date(t)).map(x => [x.type, +x.value])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - t; };
    return new Date(guess - off(guess - off(guess)));
  } catch (e) { return new Date(y, mo - 1, d, h, mi); }
}
function when(v, par) {
  const m = String(v).match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)?(Z)?)?/); if (!m) return null;
  const [, y, mo, d, h, mi, , z] = m; if (h == null) return { d: `${y}-${mo}-${d}`, h: '' };
  const D = z ? new Date(Date.UTC(+y, mo - 1, +d, +h, +mi)) : par.TZID ? tzDate(+y, +mo, +d, +h, +mi, par.TZID.replace(/^"|"$/g, '')) : new Date(+y, mo - 1, +d, +h, +mi);
  return { d: iso(D), h: hhmm(D), D };
}
const unesc = s => s.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim();
const durMin = s => { const m = /^-?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?/.exec(s || ''); return m ? (+m[1] || 0) * 10080 + (+m[2] || 0) * 1440 + (+m[3] || 0) * 60 + (+m[4] || 0) : 0; };
export function parseIcs(text) {
  const lines = text.replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n'); let cur = null, sub = 0, name = ''; const raw = [];
  if (!/BEGIN:VCALENDAR/i.test(text)) throw new Error('formato');
  for (const ln of lines) {
    const i = ln.search(/:(?=(?:[^"]*"[^"]*")*[^"]*$)/); if (i < 0) continue;
    const [k0, ...ps] = ln.slice(0, i).split(';'), K = k0.toUpperCase(), v = ln.slice(i + 1), par = Object.fromEntries(ps.map(x => { const j = x.indexOf('='); return [x.slice(0, j).toUpperCase(), x.slice(j + 1)]; }));
    if (K === 'BEGIN') { if (v === 'VEVENT') cur = { x: [] }; else if (cur) sub++; continue; }
    if (K === 'END') { if (v === 'VEVENT') { if (cur?.a) raw.push(cur); cur = null; sub = 0; } else if (cur && sub) sub--; continue; }
    if (!cur) { if (K === 'X-WR-CALNAME') name = unesc(v); continue; } if (sub) continue;
    if (K === 'SUMMARY') cur.t = unesc(v).slice(0, 200); else if (K === 'LOCATION') cur.l = unesc(v).slice(0, 160); else if (K === 'UID') cur.u = v.slice(0, 200); else if (K === 'STATUS') cur.st = v;
    else if (K === 'DTSTART') cur.a = when(v, par); else if (K === 'DTEND') cur.b = when(v, par); else if (K === 'DURATION') cur.d = durMin(v); else if (K === 'RRULE') cur.r = v;
    else if (K === 'EXDATE') v.split(',').forEach(x => { const w = when(x, par); if (w) cur.x.push(w.d); }); else if (K === 'RECURRENCE-ID') cur.rid = when(v, par)?.d;
  }
  const base = {}; for (const e of raw) if (e.rid) (base[e.u] ||= []).push(e.rid);
  const evs = raw.filter(e => !/CANCELLED/i.test(e.st || '')).map(e => {
    const { a, b } = e, o = { u: e.u || `${e.t}${a.d}${a.h}`, t: e.t || 'Sem título', s: a.d, e: a.d, h: a.h, m: 0 };
    if (!a.h) o.e = b?.d > a.d ? addDays(b.d, -1) : e.d >= 2880 ? addDays(a.d, e.d / 1440 - 1) : a.d;
    else { o.m = b?.D ? Math.max(0, Math.round((b.D - a.D) / 6e4)) : e.d || 0; if (o.m > 1440) o.e = iso(new Date(+a.D + o.m * 6e4 - 1)); }
    if (e.l) o.l = e.l; if (e.r && !e.rid) { o.r = e.r; const x = [...new Set([...e.x, ...(base[e.u] || [])])]; if (x.length) o.x = x; } return o;
  });
  return { name, evs };
}
// Datas em que uma regra de repetição cai entre from e to.
export function occurs(ev, from, to) {
  if (!ev.r) return ev.e >= from && ev.s <= to ? [ev.s] : [];
  const R = Object.fromEntries(ev.r.split(';').map(x => x.split('='))), n = Math.max(1, +R.INTERVAL || 1), max = +R.COUNT || Infinity, out = [], skip = new Set(ev.x || []), s0 = ev.s;
  const end = R.UNTIL ? (() => { const w = when(R.UNTIL, {}); return w ? w.d : to; })() : to, lim = end < to ? end : to, DD = { MO: 0, TU: 1, WE: 2, TH: 3, FR: 4, SA: 5, SU: 6 };
  const by = (R.BYDAY || '').split(',').filter(Boolean).map(x => ({ n: +x.slice(0, -2) || 0, w: DD[x.slice(-2)] })), md = (R.BYMONTHDAY || '').split(',').filter(Boolean).map(Number), bm = (R.BYMONTH || '').split(',').filter(Boolean).map(Number), pos = (R.BYSETPOS || '').split(',').filter(Boolean).map(Number);
  const inMonth = (y, m) => {
    const N = monthDays(y, m); let l;
    if (md.length) l = md.map(d => d < 0 ? N + 1 + d : d).filter(d => d > 0 && d <= N);
    else if (by.length) l = by.flatMap(({ n, w }) => { const all = Array.from({ length: N }, (_, i) => i + 1).filter(d => dow(ymd(y, m, d)) === w); return n ? [all[n > 0 ? n - 1 : all.length + n]].filter(Boolean) : all; });
    else { const d = +s0.slice(8); l = d <= N ? [d] : []; }
    l = [...new Set(l)].sort((a, b) => a - b); if (pos.length) l = pos.map(p => l[p > 0 ? p - 1 : l.length + p]).filter(Boolean); return l.map(d => ymd(y, m, d));
  };
  let c = 0; const add = d => { if (d < s0) return true; if (d > lim || c >= max) return false; c++; if (addDays(d, diff(ev.s, ev.e)) >= from && !skip.has(d)) out.push(d); return true; };
  const y0 = +s0.slice(0, 4), m0 = +s0.slice(5, 7) - 1;
  for (let i = 0; i < 4000; i++) {
    let ds, top;
    if (R.FREQ === 'DAILY') { top = addDays(s0, i * n); ds = (!by.length || by.some(b => b.w === dow(top))) && (!bm.length || bm.includes(+top.slice(5, 7))) ? [top] : []; }
    else if (R.FREQ === 'WEEKLY') { const w = addDays(weekStart(s0), i * 7 * n); top = w; ds = (by.length ? by.map(b => b.w) : [dow(s0)]).sort().map(k => addDays(w, k)); }
    else if (R.FREQ === 'MONTHLY') { const t = m0 + i * n, y = y0 + Math.floor(t / 12), m = t % 12; top = ymd(y, m, 1); ds = bm.length && !bm.includes(m + 1) ? [] : inMonth(y, m); }
    else if (R.FREQ === 'YEARLY') { const y = y0 + i * n; top = ymd(y, 0, 1); ds = (bm.length ? bm.map(x => x - 1) : [m0]).flatMap(m => inMonth(y, m)); }
    else return [s0];
    if (top > lim) break; let stop = false; for (const d of ds) if (!add(d)) stop = true; if (stop) break;
  }
  return out;
}
export const slug = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'agenda';
// Guarda em pedaços de 150 eventos; importar a mesma agenda de novo substitui a anterior.
export function icsOps(name, evs, have) {
  const cut = addDays(today(), -60), keep = evs.filter(e => e.r || e.e >= cut), id = slug(name), ops = Object.keys(have).filter(k => k.replace(/--\d+$/, '') === id).map(k => [k, null]), at = Date.now();
  for (let i = 0; i * 150 < keep.length; i++) ops.push([`${id}--${i}`, { name, at, evs: keep.slice(i * 150, i * 150 + 150) }]);
  const m = new Map(ops); return { n: keep.length, ops: [...m] };
}

// ---------- junta tudo, por dia ----------
export function build(docs, off, from, to, google = {}) {
  const all = [], names = [...new Set(Object.keys(docs).map(k => k.replace(/--\d+$/, '')))].sort();
  for (const [id, d] of Object.entries(docs)) {
    const cal = id.replace(/--\d+$/, ''); if (off['i:' + cal]) continue;
    for (const e of d.evs || []) for (const s of occurs(e, from, to)) all.push({ id: `i:${cal}:${e.u}:${s}`, t: e.t, s, e: addDays(s, diff(e.s, e.e)), h: e.h || '', m: e.m || 0, l: e.l || '', u: '', cal: 'i:' + cal, src: 'i', color: COLORS[(names.indexOf(cal) + 3) % COLORS.length], k: '' });
  }
  for (const e of Object.values(google)) if (!off[e.cal]) all.push({ ...e, color: g.lists.find(c => c.id === e.cal)?.color || COLORS[0] });
  const seen = new Set(), by = {}, L = [];
  for (const e of all.sort((a, b) => a.src < b.src ? -1 : 1)) { const k = `${e.t}|${e.s}|${e.h}`; if (seen.has(k)) continue; seen.add(k); L.push(e); for (let d = e.s < from ? from : e.s, i = 0; d <= e.e && d <= to && i < 60; d = addDays(d, 1), i++) (by[d] ||= []).push(e); }
  for (const k in by) by[k].sort((a, b) => (a.h || '').localeCompare(b.h || ''));
  return { L: L.sort((a, b) => a.s < b.s ? -1 : 1), by };
}
export const icsCals = docs => { const o = {}; for (const [k, d] of Object.entries(docs)) { const id = k.replace(/--\d+$/, ''); (o[id] ||= { id, name: d.name, at: d.at, n: 0, keys: [] }).n += (d.evs || []).length; o[id].keys.push(k); } return Object.values(o); };

// ---------- horas do dia ----------
export const mins = h => +h.slice(0, 2) * 60 + +h.slice(3, 5);
export const clock = m => `${Math.floor(m / 60)}h${m % 60 ? p2(m % 60) : ''}`;
export const hhm = m => `${p2(Math.floor(m / 60))}:${p2(m % 60)}`;
export const merge = L => { const o = []; for (const [a, b] of L.sort((x, y) => x[0] - y[0])) { const l = o[o.length - 1]; if (l && a <= l[1]) l[1] = Math.max(l[1], b); else o.push([a, b]); } return o; };
export const gaps = (busy, a, b, min = 30) => { const o = []; let p = a; for (const [x, y] of merge(busy.map(z => [...z]))) { if (x - p >= min) o.push([p, Math.min(x, b)]); p = Math.max(p, y); if (p >= b) break; } if (b - p >= min) o.push([p, b]); return o.filter(z => z[1] - z[0] >= min); };
