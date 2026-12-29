// Cópia do plano neste aparelho, para o app abrir sem internet. Só no site próprio; some ao sair da conta.
const abre = () => new Promise((ok, no) => { const r = indexedDB.open('realizario', 1); r.onupgradeneeded = () => r.result.createObjectStore('copia'); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error || new Error('bloqueado')); });
async function faz(modo, f) { let b; try { b = await abre(); return await new Promise((ok, no) => { const t = b.transaction('copia', modo), s = t.objectStore('copia'), r = f(s); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); } finally { b?.close(); } }
// Cabeça (conta, hora) e uma parte por coleção: só regrava o que mudou.
// Duas abas podem gravar em momentos diferentes. Cada parte leva a aba e a hora do banco (`d`) em que valia.
export const poe = (dono, cabeca, partes) => faz('readwrite', s => { s.put(cabeca, dono); for (const [c, v] of Object.entries(partes)) s.put(v, `${dono}/${c}`); }).then(() => true, () => false);
export async function le(dono) {
  if (!dono) return null;
  try {
    const o = {}; await faz('readonly', s => { s.openCursor().onsuccess = e => { const k = e.target.result; if (k) { o[k.key] = k.value; k.continue(); } }; }); const c = o[dono]; if (!c || !(Date.now() - c.em < 45 * 864e5)) return null;
    const partes = {}; let desde = c.desde; for (const n of c.cols) { const x = partes[n] = o[`${dono}/${n}`]; if (!x) desde = null; else if (x.aba !== c.aba && desde && !(x.d >= desde)) desde = x.d || null; } // na dúvida, busca a diferença desde a parte mais velha
    return { ...c, desde, partes };
  } catch (e) { return null; }
}
export const limpa = () => faz('readwrite', s => s.clear()).catch(() => {});
