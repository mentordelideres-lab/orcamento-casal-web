// Cópia do plano neste aparelho, para o app abrir sem internet. Só no site próprio; some ao sair da conta.
const abre = () => new Promise((ok, no) => { const r = indexedDB.open('realizario', 1); r.onupgradeneeded = () => r.result.createObjectStore('copia'); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error || new Error('bloqueado')); });
async function faz(modo, f) { let b; try { b = await abre(); return await new Promise((ok, no) => { const t = b.transaction('copia', modo), s = t.objectStore('copia'), r = f(s); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); } finally { b?.close(); } }
// Cabeça (conta, hora) e uma parte por coleção: só regrava o que mudou.
export const poe = (dono, cabeca, partes) => faz('readwrite', s => { s.put(cabeca, dono); for (const [c, v] of Object.entries(partes)) s.put(v, `${dono}/${c}`); }).then(() => true, () => false);
export async function le(dono) {
  if (!dono) return null;
  try { const c = await faz('readonly', s => s.get(dono)); if (!c || !(Date.now() - c.em < 45 * 864e5)) return null; const partes = {}; for (const n of c.cols) partes[n] = await faz('readonly', s => s.get(`${dono}/${n}`)); return { ...c, partes }; } catch (e) { return null; }
}
export const limpa = () => faz('readwrite', s => s.clear()).catch(() => {});
