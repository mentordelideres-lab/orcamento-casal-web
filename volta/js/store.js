// Estado do app + três lugares onde ele pode morar:
//  nuvem  → banco privado do artifact (sincroniza entre aparelhos)
//  local  → localStorage deste navegador
//  exemplo→ só memória, nada é salvo
import { today } from './dates.js';
import { AREAS } from './model.js';

const COLS = ['settings', 'goals', 'habits', 'tasks', 'days', 'reviews', 'events', 'money', 'dreams', 'care', 'lists', 'vision', 'photos'];
const KEY = 'volta:v1';
const blank = () => Object.fromEntries(COLS.map(c => [c, {}]));
const nowY = () => { const d = new Date(); return d.getFullYear() + (d.getMonth() >= 10 ? 1 : 0); };

let raw = blank(), keep = null, subs = new Set(), S;
export const env = { mode: 'boot', ready: false, stale: false, dead: false, sample: null, assets: null, downloads: null, saving: 0, failed: new Map() };
export const ui = { toast: null, sheet: null, draft: null };

function derive() {
  const L = c => Object.entries(raw[c]).map(([id, v]) => ({ id, ...v }));
  const cfg = { name: '', year: nowY(), capWeek: 180, capWeekend: 240, areas: {}, word: '', ...(raw.settings.main || {}) };
  const tasksBy = {}, tasksL = L('tasks');
  for (const t of tasksL) (tasksBy[t.date || 'none'] ||= []).push(t);
  for (const k in tasksBy) tasksBy[k].sort((a, b) => (a.done - b.done) || ((b.top ? 1 : 0) - (a.top ? 1 : 0)) || (a.time || '99').localeCompare(b.time || '99') || a.at - b.at);
  const at = (a, b) => (a.at || 0) - (b.at || 0);
  S = {
    cfg, fresh: !raw.settings.main?.onboarded, raw,
    areas: AREAS.map(a => ({ ...a, name: cfg.areas[a.id] || a.name })),
    goalsAll: L('goals').sort(at), goalsL: L('goals').filter(g => g.year === cfg.year).sort(at),
    habitsAll: L('habits').sort(at), habitsL: L('habits').filter(h => !h.archived).sort(at),
    tasksL, tasksBy, days: raw.days, reviews: raw.reviews,
    eventsL: L('events').sort((a, b) => a.start < b.start ? -1 : 1),
    moneyL: L('money').filter(m => m.year === cfg.year).sort(at), dreamsL: L('dreams').sort(at),
    careL: L('care').sort((a, b) => a.due < b.due ? -1 : 1), listsL: L('lists').sort(at), photosL: L('photos').sort(at),
    vision: raw.vision['y' + cfg.year] || {},
  };
}
derive();
export const get = () => S;
export const emit = () => { derive(); subs.forEach(f => f()); };
export const ping = () => subs.forEach(f => f());
export const subscribe = f => { subs.add(f); return () => subs.delete(f); };

// ---------- gravação ----------
let db = null, base = '';
const queue = new Map(); // "col/id" → { data, busy }
async function flush(k) {
  const q = queue.get(k); if (!q || q.busy) return;
  q.busy = true; const [c, id] = k.split('/'), data = q.data; q.dirty = false;
  const ref = db.collection(base + c).doc(id), go = () => data === null ? ref.delete() : ref.set(data);
  env.saving++; ping();
  try {
    await go().catch(async e => { if (e?.code !== 'unavailable') throw e; await new Promise(r => setTimeout(r, 900 + Math.random() * 900)); return go(); });
    env.failed.delete(k);
  } catch (e) { env.failed.set(k, e?.code || 'erro'); if (e?.code === 'revoked') env.dead = true; }
  env.saving--; q.busy = false;
  if (q.dirty) flush(k); else if (!env.failed.has(k)) queue.delete(k);
  ping();
}
export const retry = () => { for (const k of [...env.failed.keys()]) { env.failed.delete(k); flush(k); } };

function persist(c, id, data) {
  if (env.mode === 'cloud') { const k = `${c}/${id}`, q = queue.get(k) || {}; q.data = data; q.dirty = true; queue.set(k, q); flush(k); }
  if (env.mode === 'local') { try { localStorage.setItem(KEY, JSON.stringify(raw)); env.failed.delete('local'); } catch (e) { env.failed.set('local', 'cheio'); } }
}
// ops: [[coleção, id, dados|null], ...]. Devolve a função que desfaz.
export function write(ops, msg) {
  if (!env.ready) { toast('Ainda abrindo seus dados. Tente de novo em instantes.'); return () => {}; }
  const back = ops.map(([c, id]) => [c, id, raw[c][id] ?? null]);
  for (const [c, id, data] of ops) {
    raw = { ...raw, [c]: { ...raw[c] } };
    if (data === null) delete raw[c][id]; else { const { id: _, ...d } = data; raw[c][id] = JSON.parse(JSON.stringify(d)); }
    persist(c, id, data === null ? null : raw[c][id]);
  }
  emit();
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
export const openSheet = (name, props = {}, draft = null) => { ui.back = document.activeElement; ui.sheet = { name, props }; ui.draft = draft; ping(); };
export const closeSheet = () => { ui.sheet = null; ui.draft = null; ping(); const b = ui.back; setTimeout(() => b?.isConnected && b.focus?.({ preventScroll: true })); };

// ---------- exemplo ----------
export function enterDemo(data) { keep = { raw, mode: env.mode, ready: env.ready }; env.wasFresh = S.fresh; raw = { ...blank(), ...data }; env.mode = 'demo'; env.ready = true; emit(); }
export function leaveDemo() { if (!keep) return; raw = keep.raw; env.mode = keep.mode; env.ready = keep.ready; keep = null; emit(); }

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
  env.mode = 'local'; env.ready = true; emit();
}
export async function boot() {
  const C = window.claude;
  if (!C?.use) return local();
  const opt = n => C.use(n).then(v => { env[n] = v; ping(); }).catch(() => {});
  opt('sample'); opt('assets'); opt('downloads');
  const slow = setTimeout(() => { env.stale = true; ping(); }, 10000);
  let me = null;
  try { const [d, u] = await Promise.all([C.use('db'), C.use('user')]); db = d; me = d && u ? await u.id() : null; } catch (e) { /* segue local */ }
  if (!db || !me) { clearTimeout(slow); env.stale = false; return local(); }
  base = `data/users/${me}/plan/`; env.cloud = true;
  const okd = new Set(), set = (c, v) => { if (env.mode === 'demo' && keep) keep.raw = { ...keep.raw, [c]: v }; else raw = { ...raw, [c]: v }; };
  const isReady = () => { if (env.mode === 'demo' && keep) { keep.ready = true; keep.mode = 'cloud'; } else { env.ready = true; env.mode = 'cloud'; } };
  for (const c of COLS) db.collection(base + c).onSnapshot(snap => {
    const cur = (env.mode === 'demo' && keep ? keep.raw : raw)[c], v = {};
    for (const d of snap.docs) v[d.id] = d.data();
    for (const [k, q] of queue) { const [qc, id] = k.split('/'); if (qc === c) { if (q.data === null) delete v[id]; else v[id] = cur[id] ?? q.data; } }
    set(c, v);
    if (!snap.metadata.fromCache) okd.add(c);
    if (okd.size === COLS.length && !env.opened) { env.opened = true; clearTimeout(slow); env.stale = false; isReady(); }
    emit();
  }, e => { clearTimeout(slow); env.dead = true; env.err = e?.code; ping(); });
}
