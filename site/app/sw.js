// Guarda o app no aparelho para abrir sem internet. montar.sh preenche a versão e a lista de arquivos.
// Cada versão tem a sua gaveta inteira: nunca mistura arquivo novo com velho. A nova só entra quando o app pede.
const NOME = 'rz-app-__VERSAO__', LISTA = __ARQUIVOS__;
const limpo = async r => r.redirected ? new Response(await r.blob(), { status: 200, headers: r.headers }) : r;
self.addEventListener('install', e => e.waitUntil(caches.open(NOME).then(c => Promise.all(LISTA.map(async u => { const r = await fetch(new Request(u, { cache: 'reload' })); if (!r.ok) throw new Error(u); await c.put(u, await limpo(r)); })))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(L => Promise.all(L.filter(n => n.startsWith('rz-app-') && n !== NOME).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'troca') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url), casa = new URL('./', self.location); if (q.method !== 'GET' || u.origin !== casa.origin) return;
  const abre = q.mode === 'navigate'; if (abre && u.pathname !== casa.pathname && u.pathname !== casa.pathname + 'index.html') return;
  if (!abre && !u.pathname.startsWith(casa.pathname) && u.pathname !== new URL('../config.js', casa).pathname) return;
  e.respondWith((async () => {
    const c = await caches.open(NOME), tem = await c.match(abre ? './' : q, { ignoreVary: true, ignoreSearch: abre }); if (tem) return tem;
    const r = await fetch(q); if (r.ok && r.status === 200 && u.pathname.includes('/js/pdf/')) c.put(q, r.clone()); return r; // o leitor de PDF é grande: fica guardado depois do primeiro uso
  })());
});
