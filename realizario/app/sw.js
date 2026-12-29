// Guarda o app no aparelho para abrir sem internet. montar.sh preenche a versão e a lista de arquivos.
// Cada versão tem a sua gaveta inteira: nunca mistura arquivo novo com velho. A nova só entra quando o app pede.
const NOME = 'rz-app-1d27256df555', LISTA = ["css/app.css", "css/fonte.css", "data/cidades.json", "fonte/mona-ext.woff2", "fonte/mona.woff2", "icone-180.png", "icone-192.png", "icone-512.png", "icone-cheio-512.png", "./", "js/agenda.js", "js/ai.js", "js/ajuda.js", "js/antigo.js", "js/app.js", "js/balanco.js", "js/comeco.js", "js/conexoes.js", "js/confere.js", "js/conta.js", "js/contas.js", "js/copia.js", "js/dates.js", "js/demo.js", "js/descanso.js", "js/entrada.js", "js/fatura.js", "js/feriados.js", "js/ferias.js", "js/frente.js", "js/fx.js", "js/gastos.js", "js/guia.js", "js/icons.js", "js/inicio.js", "js/instala.js", "js/jeitos.js", "js/junta.js", "js/juntas.js", "js/leitor.js", "js/loja.js", "js/medidas.js", "js/model.js", "js/nome.js", "js/numero.js", "js/pages/ano.js", "js/pages/diario.js", "js/pages/dinheiro.js", "js/pages/habitos.js", "js/pages/hoje.js", "js/pages/listas.js", "js/pages/metas.js", "js/pages/semana.js", "js/pages/visao.js", "js/papel.js", "js/parcelas.js", "js/parede.js", "js/passos.js", "js/porta.js", "js/preact-htm.js", "js/rede.js", "js/ritmo.js", "js/sheets.js", "js/store.js", "js/trazer.js", "js/ui.js", "js/varias.js", "js/virada.js", "js/zap.js", "licencas.txt", "manifest.webmanifest", "../config.js"];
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
