// Estado do app + três lugares onde ele pode morar:
//  nuvem  → banco privado do artifact (sincroniza entre aparelhos)
//  local  → localStorage deste navegador
//  exemplo→ só memória, nada é salvo
import { today, addDays, ymd, dow } from './dates.js';
import { AREAS, live as feed } from './model.js';
import { useLocal } from './feriados.js';
import { g, build, syncGoogle, mins, merge, icsOps } from './agenda.js';

const COLS = ['settings', 'goals', 'habits', 'tasks', 'days', 'reviews', 'events', 'money', 'dreams', 'care', 'lists', 'vision', 'photos', 'agenda', 'spend'];
const KEY = 'volta:v1';
const blank = () => Object.fromEntries(COLS.map(c => [c, {}]));
const nowY = () => { const d = new Date(); return d.getFullYear() + (d.getMonth() >= 10 ? 1 : 0); };

let raw = blank(), keep = null, subs = new Set(), S;
export const env = { mode: 'boot', ready: false, stale: false, dead: false, sample: null, assets: null, downloads: null, mcp: null, saving: 0, failed: new Map() };
export const ui = { toast: null, sheet: null, draft: null };

let calMemo = {};
function calendar(cfg) { // compromissos de fora, por dia. Só refaz a conta quando algo mudou.
  const n = today(), y0 = ymd(cfg.year, 0, 1), y1 = ymd(cfg.year, 11, 31), from = addDays(n < y0 ? n : y0, -10), to = n > y1 ? n : y1, goo = env.mode === 'demo' ? null : cfg.gcal?.on ? g.evs : null, off = cfg.gcal?.off || {}, key = [from, to, JSON.stringify(off), g.lists.length].join();
  if (calMemo.key !== key || calMemo.docs !== raw.agenda || calMemo.goo !== goo) calMemo = { key, docs: raw.agenda, goo, out: build(raw.agenda, off, from, to, goo || {}) };
  return calMemo.out;
}
let locMemo = '';
function derive() {
  const L = c => Object.entries(raw[c]).map(([id, v]) => ({ id, ...v }));
  const cfg = { name: '', year: nowY(), capWeek: 180, capWeekend: 240, areas: {}, word: '', places: [], holX: [], holOff: {}, fac: true, workA: '09:00', workB: '18:00', ...(raw.settings.main || {}) };
  const tasksBy = {}, tasksL = L('tasks');
  for (const t of tasksL) (tasksBy[t.date || 'none'] ||= []).push(t);
  for (const k in tasksBy) tasksBy[k].sort((a, b) => (a.done - b.done) || ((b.top ? 1 : 0) - (a.top ? 1 : 0)) || (a.time || '99').localeCompare(b.time || '99') || a.at - b.at);
  const lk = JSON.stringify([cfg.places, cfg.holX, cfg.holOff]); if (lk !== locMemo) { locMemo = lk; useLocal({ places: cfg.places, mine: cfg.holX, off: cfg.holOff }); }
  const cal = calendar(cfg), at = (a, b) => (a.at || 0) - (b.at || 0);
  S = {
    cfg, fresh: !raw.settings.main?.onboarded, raw,
    areas: AREAS.map(a => ({ ...a, name: cfg.areas[a.id] || a.name })),
    goalsAll: L('goals').sort(at), goalsL: L('goals').filter(g => g.year === cfg.year).sort(at),
    habitsAll: L('habits').sort(at), habitsL: L('habits').filter(h => !h.archived).sort(at),
    tasksL, tasksBy, days: raw.days, reviews: raw.reviews,
    eventsL: L('events').sort((a, b) => a.start < b.start ? -1 : 1),
    moneyL: L('money').filter(m => m.year === cfg.year).sort(at), dreamsL: L('dreams').sort(at),
    careL: L('care').sort((a, b) => a.due < b.due ? -1 : 1), listsL: L('lists').sort(at), photosL: L('photos').sort(at),
    spend: raw.spend, vision: raw.vision['y' + cfg.year] || {}, cal: cal.L, calBy: cal.by,
  };
  S.goalsAll.forEach(g => feed(g, S)); S.goalsL = S.goalsAll.filter(g => g.year === cfg.year);
  // O que saiu daqui para a agenda e voltou por ela não aparece duas vezes.
  const own = new Set([...S.eventsL.map(e => e.title + '|' + e.start), ...S.goalsL.map(x => `Prazo: ${x.title}|${x.due}`), ...S.careL.map(c => c.name + '|' + c.due), ...tasksL.filter(t => t.date).map(t => t.title + '|' + t.date)]), payDay = Object.fromEntries(S.moneyL.filter(l => l.day).map(l => [`Pagar: ${l.name}`, l.day])), dup = e => own.has(e.t + '|' + e.s) || (payDay[e.t] && (+e.s.slice(8) === payDay[e.t] || +e.s.slice(8) >= 28));
  if (cal.L.some(dup)) { S.cal = cal.L.filter(e => !dup(e)); S.calBy = {}; for (const d in cal.by) { const l = cal.by[d].filter(e => !dup(e)); if (l.length) S.calBy[d] = l; } }
  // Blocos de hora marcada do dia: [início, fim, item]. Vêm da agenda, dos eventos do ano e das tarefas com hora.
  S.blocks = d => [
    ...(S.calBy[d] || []).filter(e => e.h && e.s === d).map(e => [mins(e.h), Math.min(1440, mins(e.h) + Math.max(15, e.m)), { ...e, type: 'cal' }]),
    ...S.eventsL.filter(e => e.time && e.start === d).map(e => [mins(e.time), Math.min(1440, mins(e.time) + 60), { id: e.id, t: e.title, color: '#fff', type: 'event' }]),
    ...(tasksBy[d] || []).filter(t => t.time).map(t => [mins(t.time), Math.min(1440, mins(t.time) + (t.mins || 30)), { id: t.id, t: t.title, done: t.done, area: t.area, type: 'task' }]),
  ].sort((a, b) => a[0] - b[0]);
  // Compromisso fora do expediente come o tempo livre do dia. Dentro do expediente, não.
  S.offMins = d => { const we = dow(d) > 4, a = mins(cfg.workA || '09:00'), b = mins(cfg.workB || '18:00'); return merge(S.blocks(d).filter(x => x[2].type !== 'task').map(x => [x[0], x[1]])).reduce((n, [x, y]) => n + (y - x) - (we ? 0 : Math.max(0, Math.min(y, b) - Math.max(x, a))), 0); };
}
derive();
export const get = () => S;
export const emit = () => { derive(); subs.forEach(f => f()); };
export const ping = () => subs.forEach(f => f());
export const subscribe = f => { subs.add(f); return () => subs.delete(f); };

// ---------- gravação ----------
let db = null, base = '';
const queue = new Map(); // "col/id" → { data, busy }
const line = new Set(); let live = 0; // no máximo 6 gravações ao mesmo tempo: uma lista grande não atropela o banco
async function flush(k) {
  const q = queue.get(k); if (!q || q.busy) return;
  if (live >= (env.lote || 6)) { line.add(k); return; }
  live++;
  q.busy = true; const [c, id] = k.split('/'), data = q.data; q.dirty = false;
  const ref = db.collection(base + c).doc(id), go = () => data === null ? ref.delete() : ref.set(data);
  env.saving++; ping();
  try {
    await go().catch(async e => { if (e?.code !== 'unavailable') throw e; await new Promise(r => setTimeout(r, 900 + Math.random() * 900)); return go(); });
    env.failed.delete(k);
  } catch (e) { env.failed.set(k, e?.code || 'erro'); if (e?.code === 'revoked') env.dead = true; }
  env.saving--; q.busy = false; live--;
  if (q.dirty) flush(k); else if (!env.failed.has(k)) queue.delete(k);
  for (const n of line) { if (live >= (env.lote || 6)) break; line.delete(n); flush(n); }
  ping();
}
export const retry = () => { for (const k of [...env.failed.keys()]) { env.failed.delete(k); flush(k); } };

function persist(c, id, data) {
  if (env.mode === 'cloud') { const k = `${c}/${id}`, q = queue.get(k) || {}; q.data = data; q.dirty = true; queue.set(k, q); flush(k); }
}
function persistLocal() {
  if (env.mode === 'local') { try { localStorage.setItem(KEY, JSON.stringify(raw)); env.failed.delete('local'); } catch (e) { env.failed.set('local', 'cheio'); } }
}
// ops: [[coleção, id, dados|null], ...]. Devolve a função que desfaz.
export function write(ops, msg) {
  if (!env.ready) { toast('Ainda abrindo seus dados. Tente de novo em instantes.'); return () => {}; }
  if (env.trava && env.mode === 'cloud') { env.trava(); return () => {}; }
  const back = ops.map(([c, id]) => [c, id, raw[c][id] ?? null]);
  raw = { ...raw }; for (const c of new Set(ops.map(o => o[0]))) raw[c] = { ...raw[c] };
  for (const [c, id, data] of ops) {
    if (data === null) delete raw[c][id]; else { const { id: _, ...d } = data; raw[c][id] = JSON.parse(JSON.stringify(d)); }
    persist(c, id, data === null ? null : raw[c][id]);
  }
  persistLocal(); emit();
  const undo = () => write(back);
  if (msg) toast(msg, { undo });
  return undo;
}
export const put = (c, id, data, msg) => write([[c, id, data]], msg);
export const patch = (c, id, p, msg) => write([[c, id, { ...(raw[c][id] || {}), ...p }]], msg);
export const cfg = p => patch('settings', 'main', p);
export const vision = p => patch('vision', 'y' + S.cfg.year, p);
export const dayPatch = (d, p) => patch('days', d, p);

let tt;
export function toast(text, o = {}) {
  clearTimeout(tt); ui.toast = { text, ...o }; ping();
  tt = setTimeout(() => { ui.toast = null; ping(); }, o.undo ? 7000 : 3800);
}
export const closeToast = () => { ui.toast = null; ping(); };
export const raio = (n, p) => setTimeout(() => openSheet(n, p));
export const openSheet = (name, props = {}, draft = null) => { ui.back = document.activeElement; ui.sheet = { name, props }; ui.draft = draft; ping(); };
export const closeSheet = () => { ui.sheet = null; ui.draft = null; ping(); const b = ui.back; setTimeout(() => b?.isConnected && b.focus?.({ preventScroll: true })); };

// ---------- agenda de fora ----------
export const agendaSync = fresh => { if (!env.mcp || env.mode === 'demo' || !S.cfg.gcal?.on) return; return syncGoogle(env.mcp, { year: S.cfg.year, off: S.cfg.gcal.off, fresh, onChange: emit }); };
export function gcal(p) { return cfg({ gcal: { on: false, off: {}, ...(S.cfg.gcal || {}), ...p } }); }
export function importIcs(name, evs) { const { ops, n } = icsOps(name, evs, raw.agenda); write(ops.map(([id, d]) => ['agenda', id, d]), n ? `${n} ${n === 1 ? 'compromisso trazido' : 'compromissos trazidos'} de ${name}.` : 'Esse arquivo não tem compromissos daqui para a frente.'); return n; }
let started = false; const kick = () => { if (!started && env.ready && env.mcp && S.cfg.gcal?.on && env.mode !== 'demo') { started = true; agendaSync(); } };
document.addEventListener('visibilitychange', () => { if (!document.hidden && started && Date.now() - g.at > 6e5) agendaSync(); });

// ---------- exemplo ----------
export function enterDemo(data) { keep = { raw, mode: env.mode, ready: env.ready }; env.wasFresh = S.fresh; raw = { ...blank(), ...data }; env.mode = 'demo'; env.ready = true; emit(); }
export function leaveDemo() { if (env.site && env.mode === 'demo' && !env.conta) return location.replace(location.pathname + '?criar'); if (!keep) return; raw = keep.raw; env.mode = keep.mode; env.ready = keep.ready; keep = null; emit(); }

// ---------- backup ----------
export const dump = () => ({ app: 'volta', v: 1, at: today(), data: raw });
export function restore(o) {
  if (o?.app !== 'volta' || !o.data || typeof o.data !== 'object') throw new Error('formato');
  const ops = [];
  for (const c of COLS) for (const [id, v] of Object.entries(o.data[c] || {})) if (/^[\w-]{1,80}$/.test(id) && v && typeof v === 'object') ops.push([c, id, v]);
  return write(ops, `Backup restaurado: ${ops.length} itens.`);
}
export const wipe = () => write(COLS.flatMap(c => Object.keys(raw[c]).map(id => [c, id, null])), 'Tudo apagado.');

// ---------- abertura ----------
function local() {
  try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (j) raw = { ...blank(), ...j }; } catch (e) { /* começa vazio */ }
  env.mode = 'local'; env.ready = true; emit(); kick();
}
export async function boot() {
  if (window.REALIZARIO) { if (env.mode === 'demo') { env.site = true; return; } return (await import('./conta.js')).abrir(); }
  const C = window.claude;
  if (!C?.use) return local();
  const opt = n => C.use(n).then(v => { env[n] = v; ping(); }).catch(() => {});
  opt('sample'); opt('assets'); opt('downloads'); C.use('mcp').then(v => { env.mcp = v; }).catch(() => {}).then(() => { env.asked = true; kick(); ping(); });
  const slow = setTimeout(() => { env.stale = true; ping(); }, 10000);
  let me = null;
  try { const [d, u] = await Promise.all([C.use('db'), C.use('user')]); db = d; me = d && u ? await u.id() : null; } catch (e) { /* segue local */ }
  if (!db || !me) { clearTimeout(slow); env.stale = false; return local(); }
  clearTimeout(slow); env.cloud = true; liga(db, `data/users/${me}/plan/`);
}
export function liga(d, b) {
  db = d; base = b; const slow = setTimeout(() => { if (!env.opened) { env.stale = true; ping(); } }, 10000);
  const okd = new Set(), set = (c, v) => { if (env.mode === 'demo' && keep) keep.raw = { ...keep.raw, [c]: v }; else raw = { ...raw, [c]: v }; };
  const isReady = () => { if (env.mode === 'demo' && keep) { keep.ready = true; keep.mode = 'cloud'; } else { env.ready = true; env.mode = 'cloud'; } };
  for (const c of COLS) db.collection(base + c).onSnapshot(snap => {
    const cur = (env.mode === 'demo' && keep ? keep.raw : raw)[c], v = {};
    for (const d of snap.docs) v[d.id] = d.data();
    for (const [k, q] of queue) { const [qc, id] = k.split('/'); if (qc === c) { if (q.data === null) delete v[id]; else v[id] = cur[id] ?? q.data; } }
    set(c, v);
    if (!snap.metadata.fromCache) okd.add(c);
    if (okd.size === COLS.length && !env.opened) { env.opened = true; clearTimeout(slow); env.stale = false; isReady(); }
    emit(); kick();
  }, e => { clearTimeout(slow); env.dead = true; env.err = e?.code; ping(); });
}
