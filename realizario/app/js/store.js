// Estado do app + três lugares onde ele pode morar:
//  nuvem  → banco privado do artifact (sincroniza entre aparelhos)
//  local  → localStorage deste navegador
//  exemplo→ só memória, nada é salvo
import { today, addDays, ymd, dow } from './dates.js';
import { AREAS, live as feed } from './model.js';
import { useLocal } from './feriados.js';
import { juntaItem, juntaTudo, igual, mesmo } from './junta.js';
import { confere, conferTudo } from './confere.js';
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
  if (cfg.vira > cfg.year && today() >= `${cfg.vira}-01-01`) cfg.year = cfg.vira; // a pessoa já combinou a virada
  if (cfg.words) cfg.word = cfg.words[cfg.year] || ''; // a palavra é de cada ano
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
    moneyAll: L('money').sort(at), moneyL: L('money').filter(m => m.year === cfg.year).sort(at), dreamsL: L('dreams').sort(at),
    careL: L('care').sort((a, b) => a.due < b.due ? -1 : 1), listsL: L('lists').sort(at), photosL: L('photos').sort(at),
    spend: raw.spend, vision: raw.vision['y' + cfg.year] || {}, cal: cal.L, calBy: cal.by,
  };
  S.goalsAll.forEach(g => feed(g, S)); S.goalsL = S.goalsAll.filter(g => g.year === cfg.year);
  // O que saiu daqui para a agenda e voltou por ela não aparece duas vezes.
  const own = new Set([...S.eventsL.map(e => e.title + '|' + e.start), ...S.goalsL.map(x => `Prazo: ${x.title}|${x.due}`), ...S.careL.map(c => c.name + '|' + c.due), ...tasksL.filter(t => t.date).map(t => t.title + '|' + t.date)]), payDay = Object.fromEntries(S.moneyL.filter(l => l.day).map(l => [`Pagar: ${l.name}`, l.day])), dup = e => /^Hábitos: |^(Planejar a semana|O mês fechou: veja quanto sobrou)$/.test(e.t) || own.has(e.t + '|' + e.s) || (payDay[e.t] && (+e.s.slice(8) === payDay[e.t] || +e.s.slice(8) >= 28));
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
// Cada item na fila guarda como ele estava antes da mudança (base). Se outro aparelho mexeu nele no meio do caminho,
// as duas mudanças são juntadas (junta.js) em vez de uma apagar a outra.
let db = null, base = '';
const queue = new Map(); // "col/id" → { base, data, busy, dirty }
const line = new Set(); let live = 0; // no máximo 6 gravações ao mesmo tempo: uma lista grande não atropela o banco
const FIXO = new Set(['settings', 'days', 'reviews', 'vision', 'spend']); // itens com nome fixo: dois aparelhos podem criar o mesmo
async function grava(c, id, antes, data) { // devolve como o item ficou
  const ref = db.collection(base + c).doc(id); if (ref.troca) return ref.troca(antes, data);
  if (!FIXO.has(c) && (!antes || data === null)) { await (data === null ? ref.delete() : ref.set(data)); return data; }
  let s = await ref.get(); if (s.metadata?.fromCache) { await new Promise(r => setTimeout(r, 700)); s = await ref.get(); if (s.metadata?.fromCache && navigator.onLine === false) throw { code: 'unavailable' }; }
  const k = `${c}/${id}`, P = prova.get(k), la = s.exists ? confere(c, id, s.data()) : null, fim = juntaItem(c, antes, data, P ? juntaItem(c, P.la, P.fim, la) : la);
  if (!igual(fim, la)) { await (fim === null ? ref.delete() : ref.set(fim)); if (fim !== null || FIXO.has(c)) { clearTimeout(P?.t); prova.set(k, { la: P ? P.la : la, fim, t: setTimeout(() => rele(k).catch(() => prova.delete(k)), 1200 + Math.random() * 1200) }); } }
  return fim;
}
// Os dois aparelhos leram ao mesmo tempo e o outro gravou por último? Confere pouco depois e devolve o que faltar.
const prova = new Map(); // o que gravei há pouco e ainda não conferi: { la: como estava, fim: como deixei }
async function rele(k) {
  const P = prova.get(k), [c, id] = k.split('/'); if (!P || queue.has(k)) return; const s = await db.collection(base + c).doc(id).get(); if (queue.has(k) || prova.get(k) !== P) return; prova.delete(k); if (s.metadata?.fromCache) return;
  const v = s.exists ? confere(c, id, s.data()) : null; if (!v && !FIXO.has(c)) return; const r = juntaItem(c, P.la, P.fim, v); if (mesmo(r, v)) return; queue.set(k, { base: v, data: r, dirty: true }); poe(c, id, r); emit(); flush(k);
}
const poe = (c, id, v) => { const r = env.mode === 'demo' && keep ? keep.raw : raw, n = { ...r[c] }; if (v === null) delete n[id]; else n[id] = v; if (r === raw) raw = { ...raw, [c]: n }; else keep.raw = { ...keep.raw, [c]: n }; };
async function flush(k) {
  const q = queue.get(k); if (!q || q.busy) return;
  if (live >= (env.lote || 6)) { line.add(k); return; }
  live++;
  q.busy = true; const [c, id] = k.split('/'), data = q.data; q.dirty = false;
  const go = () => grava(c, id, q.base, data); let mudou = false;
  env.saving++; ping();
  try {
    const fim = await go().catch(async e => { if (e?.code !== 'unavailable') throw e; await new Promise(r => setTimeout(r, 900 + Math.random() * 900)); return go(); });
    if (q.dirty) q.data = juntaItem(c, data, q.data, fim); q.base = fim;
    if (!igual(fim, data)) { poe(c, id, q.dirty ? q.data : fim); mudou = true; }
    env.failed.delete(k);
  } catch (e) { env.failed.set(k, e?.code || 'erro'); if (e?.code === 'revoked') env.dead = true; }
  env.saving--; q.busy = false; live--;
  if (env.failed.has(k)) { espera(); sozinho(); } else if (q.dirty) flush(k); else { queue.delete(k); if (!queue.size) { calmaria = 0; espera(); } }
  for (const n of line) { if (live >= (env.lote || 6)) break; line.delete(n); flush(n); }
  mudou ? emit() : ping();
}
export const retry = () => { for (const k of [...env.failed.keys()]) { if (k === 'local') { persistLocal(); continue; } env.failed.delete(k); flush(k); } ping(); };
// Sem internet: tenta de novo sozinho, com intervalos cada vez maiores, e assim que a conexão volta.
const PASSA = new Set(['unavailable', 'resource_exhausted', 'over_request_rate_limit', 'erro']); let calmaria = 0, relogio = null;
export const passageiro = () => [...env.failed.values()].every(c => PASSA.has(c));
function sozinho() { if (relogio || !env.failed.size || !passageiro()) return; relogio = setTimeout(() => { relogio = null; if (navigator.onLine === false) return sozinho(); retry(); }, Math.min(60, 4 * 2 ** calmaria++) * 1000); }
const jaVolta = () => { if (!env.failed.size || !passageiro()) return; clearTimeout(relogio); relogio = null; calmaria = 0; retry(); };
addEventListener('online', jaVolta);

// Mudanças que ainda não chegaram ao banco ficam guardadas neste aparelho, para não sumir se a página fechar.
// Sem internet, tudo o que espera já está no aparelho (menos foto): fechar a página não perde nada.
env.guardado = () => env.failed.size > 0 && [...env.failed.values()].every(c => PASSA.has(c) || c === 'sem_acesso') && ![...queue.keys()].some(k => k.startsWith('photos/')) && temE;
// Cada aba tem a sua fila guardada. A próxima que abrir junta as das abas que já fecharam.
const ABA = Math.random().toString(36).slice(2, 10), chaveE = () => env.dono ? `volta:espera:${env.dono}:${ABA}` : ''; let temE = false;
try { if (window.REALIZARIO || window.claude) navigator.locks.request('rz:aba:' + ABA, () => new Promise(() => {})).catch(() => {}); } catch (e) { /* sem essa função, junta todas */ }
const filas = dono => { const b = 'volta:espera:' + dono; try { return Object.keys(localStorage).filter(k => k === b || k.startsWith(b + ':')); } catch (e) { return []; } }, leFila = k => { try { const o = JSON.parse(localStorage.getItem(k) || 'null'); return Array.isArray(o?.l) ? o.l.filter(Array.isArray) : []; } catch (e) { return []; } };
env.espera = () => env.dono ? new Set(filas(env.dono).flatMap(leFila).map(x => x[0])).size : 0; // quantas mudanças ainda não chegaram à conta
export function guardaEspera() { espera(); }
function espera() {
  const k = chaveE(); if (!k || env.saindo || (!queue.size && !temE)) return;
  try { if (!queue.size) { localStorage.removeItem(k); temE = false; } else { localStorage.setItem(k, JSON.stringify({ em: Date.now(), l: [...queue].filter(([n]) => !n.startsWith('photos/')).map(([n, q]) => [n, q.base ?? null, q.data]) })); temE = true; } } catch (e) { /* sem espaço ou bloqueado */ }
}
export function esqueceEspera(dono = env.dono) { try { for (const k of filas(dono)) localStorage.removeItem(k); } catch (e) { /* bloqueado */ } temE = false; }
let juntando = false;
export async function retoma() {
  if (!env.dono || juntando) return; env.presas = env.trava ? env.espera() : 0; if (env.trava) return; // sem acesso, o banco não aceita: fica guardado até renovar
  juntando = true; let vivas = new Set(); try { vivas = new Set((await navigator.locks.query()).held.map(l => l.name)); } catch (e) { /* junta todas */ } juntando = false; if (env.mode !== 'cloud' || env.trava) return;
  const L = filas(env.dono).filter(k => k !== chaveE() && !vivas.has('rz:aba:' + k.split(':')[3])), foi = []; if (!L.length) return;
  for (const [n, b, d] of L.flatMap(leFila)) { const [c, id] = String(n).split('/'); if (!COLS.includes(c) || !/^[\w-]{1,80}$/.test(id || '')) continue; const v = d === null ? null : confere(c, id, d); if (d !== null && !v) continue; const atual = raw[c][id] ?? null, fim = juntaItem(c, b, v, atual); if (igual(fim, atual)) continue; const q = queue.get(n) || { base: atual }; q.data = fim; q.dirty = true; queue.set(n, q); poe(c, id, fim); foi.push(n); }
  if (foi.length) espera(); if (!foi.length || temE) for (const k of L) try { localStorage.removeItem(k); } catch (e) { /* bloqueado */ } // só apaga as antigas depois de guardar a sua
  foi.forEach(flush); if (foi.length) emit(); else ping();
}
// Ao sair ou esconder a página: salva o que está sendo digitado e guarda o que falta enviar.
export const aoSair = new Set(); let saiu = 0;
const sai = () => { if (Date.now() - saiu < 50) return; saiu = Date.now(); aoSair.forEach(f => f()); env.despacha?.(); espera(); };
addEventListener('pagehide', sai); document.addEventListener('visibilitychange', () => { if (document.hidden) sai(); else jaVolta(); });

function persist(c, id, data, antes) {
  if (env.mode === 'cloud') { const k = `${c}/${id}`, q = queue.get(k) || { base: antes }; q.data = data; q.dirty = true; queue.set(k, q); flush(k); }
}
// Neste navegador, sem conta: outra aba aberta pode ter salvado algo. Lê antes de gravar e junta.
let visto = { s: null, o: {} };
const leLocal = s => { const j = JSON.parse(s || 'null'); return conferTudo({ ...blank(), ...(j && typeof j === 'object' ? j : {}) }); };
function outraAba(s) { if (!s || s === visto.s) return false; try { const o = leLocal(s); raw = { ...blank(), ...juntaTudo(visto.o, raw, o) }; visto = { s, o }; return true; } catch (e) { return false; } }
function persistLocal() {
  if (env.mode === 'local') { try { outraAba(localStorage.getItem(KEY)); const s = JSON.stringify(raw); localStorage.setItem(KEY, s); visto = { s, o: raw }; env.failed.delete('local'); } catch (e) { env.failed.set('local', 'cheio'); } }
}
addEventListener('storage', e => { if (e.key === KEY && env.mode === 'local' && outraAba(e.newValue)) emit(); });
// ops: [[coleção, id, dados|null], ...]. Devolve a função que desfaz.
export function write(ops, msg) {
  if (!env.ready) { toast('Ainda abrindo seus dados. Tente de novo em instantes.'); return () => {}; }
  if (env.trava && env.mode === 'cloud') { env.trava(); return () => {}; }
  const back = ops.map(([c, id]) => [c, id, raw[c][id] ?? null]);
  raw = { ...raw }; for (const c of new Set(ops.map(o => o[0]))) raw[c] = { ...raw[c] };
  for (const [c, id, data] of ops) {
    const antes = raw[c][id] ?? null; if (data === null) delete raw[c][id]; else { const { id: _, ...d } = data; raw[c][id] = JSON.parse(JSON.stringify(d)); }
    persist(c, id, data === null ? null : raw[c][id], antes);
  }
  const foi = ops.map(([c, id]) => raw[c][id] ?? null);
  persistLocal(); emit();
  // Desfazer tira só esta mudança: o que chegou de outro aparelho depois dela continua.
  const undo = () => write(back.map(([c, id, v], i) => [c, id, juntaItem(c, foi[i], v, raw[c][id] ?? null)]));
  if (msg) toast(msg, { undo });
  return undo;
}
export const put = (c, id, data, msg) => write([[c, id, data]], msg);
export const patch = (c, id, p, msg) => write([[c, id, { ...(raw[c][id] || {}), ...p }]], msg);
export const cfg = p => patch('settings', 'main', p);
export const palavra = v => ({ word: v, ...(S.cfg.words ? { words: { ...S.cfg.words, [S.cfg.year]: v } } : {}) }); // a palavra do ano
export const vision = p => patch('vision', 'y' + S.cfg.year, p);
export const dayPatch = (d, p) => patch('days', d, p);

let tt;
export function toast(text, o = {}) {
  clearTimeout(tt); ui.toast = { text, ...o }; ping();
  tt = setTimeout(() => { ui.toast = null; ping(); }, o.undo ? 7000 : 3800);
}
export const abreDia = d => { ui.date = d; if (ui.page === 'hoje') return ping(); ui.leva = 'hoje'; location.hash = 'hoje'; }; // abre Hoje em uma data
export const irFerias = () => { location.hash = 'ano'; setTimeout(() => document.getElementById('ferias')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }), 120); };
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
export function leaveDemo() { if (env.site && env.mode === 'demo' && !env.conta) return location.replace(location.pathname + '?criar'); if (!keep) return; raw = keep.raw; env.mode = keep.mode; env.ready = keep.ready; keep = null; if (env.mode === 'local') try { outraAba(localStorage.getItem(KEY)); } catch (e) { /* bloqueado */ } emit(); }

// ---------- backup ----------
export const dump = () => ({ app: 'volta', v: 1, at: today(), data: raw });
export function restore(o) {
  if (o?.app !== 'volta' || !o.data || typeof o.data !== 'object') throw new Error('formato');
  const ops = []; let fora = 0;
  for (const c of COLS) for (const [id, v] of Object.entries(o.data[c] && typeof o.data[c] === 'object' ? o.data[c] : {})) { const x = /^[\w-]{1,80}$/.test(id) && confere(c, id, v); if (x) { ops.push([c, id, x]); if (c === 'spend' && Array.isArray(v?.rows)) fora += v.rows.length - x.rows.length; } else fora++; }
  if (!ops.length) throw new Error('formato');
  return write(ops, `Backup restaurado: ${ops.length} ${ops.length === 1 ? 'item' : 'itens'}.${fora ? ` ${fora} ${fora === 1 ? 'estava danificado e ficou' : 'estavam danificados e ficaram'} de fora.` : ''}`);
}
export const wipe = () => write(COLS.flatMap(c => Object.keys(raw[c]).map(id => [c, id, null])), 'Tudo apagado.');

// ---------- abertura ----------
function local() {
  try { const s = localStorage.getItem(KEY); if (s) { raw = leLocal(s); visto = { s, o: raw }; } } catch (e) { /* começa vazio */ }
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
  clearTimeout(slow); env.cloud = true; env.dono = me; liga(db, `data/users/${me}/plan/`);
}
export function liga(d, b) {
  db = d; base = b; const slow = setTimeout(() => { if (!env.opened) { env.stale = true; ping(); } }, 10000);
  const okd = new Set(), set = (c, v) => { if (env.mode === 'demo' && keep) keep.raw = { ...keep.raw, [c]: v }; else raw = { ...raw, [c]: v }; };
  const isReady = () => { if (env.mode === 'demo' && keep) { keep.ready = true; keep.mode = 'cloud'; } else { env.ready = true; env.mode = 'cloud'; } };
  for (const c of COLS) db.collection(base + c).onSnapshot(snap => {
    const v = {};
    for (const d of snap.docs) { const x = confere(c, d.id, d.data()); if (x) v[d.id] = x; }
    for (const [k, q] of queue) { const [qc, id] = k.split('/'); if (qc !== c) continue; const la = q.busy ? undefined : v[id] ?? null; if (la !== undefined && snap.metadata.fromCache === false && !igual(la, q.base ?? null)) { q.data = juntaItem(c, q.base, q.data, la); q.base = la; } if (q.data === null) delete v[id]; else v[id] = q.data; }
    set(c, v);
    if (!snap.metadata.fromCache) okd.add(c);
    if (okd.size === COLS.length && !env.opened) { env.opened = true; clearTimeout(slow); env.stale = false; isReady(); if (env.mode === 'cloud') retoma(); }
    emit(); kick();
  }, e => { clearTimeout(slow); env.dead = true; env.err = e?.code; ping(); });
}
