// Conta no site próprio: login, sessão e gravação no banco. Só entra em cena quando existe window.REALIZARIO
// (config.js do site). No Claude e no arquivo aberto direto, este módulo nem é carregado.
import { env, liga, ping, raio, esqueceEspera } from './store.js';
import { juntaItem, igual } from './junta.js';
import { confere } from './confere.js';
import { http, token, sess, keepSess, ls, Falha, DIZ, diz, rpc as chama } from './rede.js';

export { DIZ, diz };
export const rpc = (fn, args, anon) => anon ? chama(fn, args, true) : chama(fn, args).catch(cai);
const cai = e => { if (['sessao_encerrada', 'sem_login'].includes(e.code) && env.mode === 'cloud') fora('sessao_encerrada'); throw e; };
function fora(why) { if (env.saindo) return; env.saindo = true; keepSess(null); try { sessionStorage.setItem('rz:porque', why || ''); } catch (e) { /* segue */ } location.replace(location.pathname); }

// ---------- porta ----------
const volta = () => location.origin + location.pathname;
export const origem = () => { const o = new URLSearchParams(location.search).get('de') || ls.get('rz:origem') || ''; return /^[a-z0-9-]{2,40}$/i.test(o) ? o.toLowerCase() : ''; };
export async function criar({ nome, email, senha }) {
  const r = await http('/auth/v1/signup?redirect_to=' + encodeURIComponent(volta()), { body: { email, password: senha, data: { nome, origem: origem() } } });
  if (r?.access_token) { keepSess(r); await dentro(); return 'dentro'; } return 'confirmar';
}
export async function entrar({ email, senha }) { keepSess(await http('/auth/v1/token?grant_type=password', { body: { email, password: senha } })); await dentro(); }
export const esqueci = email => http('/auth/v1/recover?redirect_to=' + encodeURIComponent(volta()), { body: { email } });
export const reenviar = email => http('/auth/v1/resend', { body: { type: 'signup', email } });
export async function novaSenha(senha) { await http('/auth/v1/user', { method: 'PUT', body: { password: senha }, token: await token() }); if (env.mode === 'porta') await dentro(); }
export async function sair() { if (env.falta?.()) throw new Falha('falta_salvar'); try { await http('/auth/v1/logout?scope=local', { body: {}, token: await token() }); } catch (e) { /* sai mesmo sem rede */ } esqueceEspera(); keepSess(null); location.replace(location.pathname); }
// ---------- dados ----------
// Fala a mesma língua do banco do Claude (collection/doc/onSnapshot), então o resto do app não percebe a diferença.
// Cada item tem a versão (hora em que foi salvo). O banco só aceita a mudança feita sobre a versão atual; senão devolve o que está lá, para juntar.
const lado = {}, ver = {}, ouve = {}, fila = []; let desde = null, seq = 0, mandando = 0, puxando = null;
const snap = c => ({ metadata: { fromCache: false }, docs: Object.entries(lado[c] || {}).map(([id, v]) => ({ id, data: () => v })) });
async function manda() {
  if (mandando) return; mandando = 1; await new Promise(r => setTimeout(r, 80));
  while (fila.length) {
    const lote = []; let n = 0; while (fila.length && lote.length < 100 && (n += JSON.stringify(fila[0].v).length) < 2.5e6) lote.push(fila.shift()); if (!lote.length) lote.push(fila.shift());
    try { const r = await rpc('salvar', { p_itens: lote.map(x => [x.c, x.id, x.v, ver[x.c]?.[x.id] ?? null]) }), no = new Set(); seq++; for (const [c, id, v, em] of r.conflitos) { no.add(c + '/' + id); guarda(c, id, v, em); } for (const [c, id, em] of r.itens) (ver[c] ||= {})[id] = em; for (const x of lote) { const c = no.has(x.c + '/' + x.id); if (!c) { lado[x.c] ||= {}; if (x.v === null) delete lado[x.c][x.id]; else lado[x.c][x.id] = x.v; } x.ok(!c); } } catch (e) { if (e.code === 'sem_acesso') renova(); lote.forEach(x => x.no(e)); }
  }
  mandando = 0;
}
const poe = (c, id, v) => new Promise((ok, no) => { fila.push({ c, id, v, ok, no }); manda(); });
const guarda = (c, id, v, em) => { (ver[c] ||= {})[id] = em; lado[c] ||= {}; if (v === null) delete lado[c][id]; else lado[c][id] = confere(c, id, v) || v; };
async function troca(c, id, antes, v) {
  for (let i = 0; i < 8; i++) { const la = lado[c]?.[id] ?? null; if (!igual(la, antes)) { v = juntaItem(c, antes, v, la); antes = la; } if (igual(v, la) || await poe(c, id, v)) return v; }
  throw { code: 'unavailable' };
}
const db = { collection: c => ({ doc: id => ({ troca: (antes, v) => troca(c, id, antes, v) }), onSnapshot: cb => { ouve[c] = cb; cb(snap(c)); } }) };
async function puxa() {
  if (puxando) return puxando;
  return puxando = (async () => {
    for (let i = 0; i < 4; i++) { // se algo foi salvo no meio do caminho, o que chegou pode ser velho: busca de novo
      const s = seq, r = await rpc('baixar', { p_desde: desde }); if (s !== seq || mandando) { await new Promise(k => setTimeout(k, 250)); continue; }
      const mudou = new Set(); for (const [c, id, v, em] of r.itens) { const a = lado[c]?.[id] ?? null; guarda(c, id, v, em); if (!igual(a, lado[c][id] ?? null)) mudou.add(c); }
      desde = r.em; for (const c of mudou) ouve[c]?.(snap(c)); return;
    }
  })().finally(() => { puxando = null; });
}
const pode = () => ['ativa', 'cortesia', 'teste'].includes(env.conta?.situacao);
const aparelho = () => { const u = navigator.userAgent, b = /Edg/.test(u) ? 'Edge' : /OPR/.test(u) ? 'Opera' : /Firefox|FxiOS/.test(u) ? 'Firefox' : /Chrome|CriOS/.test(u) ? 'Chrome' : /Safari/.test(u) ? 'Safari' : 'Navegador'; return `${/iPhone/.test(u) ? 'iPhone' : /iPad|Macintosh.*Mobile/.test(u) ? 'iPad' : /Android/.test(u) ? 'Android' : /Mac/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Windows' : /Linux/.test(u) ? 'Linux' : 'Aparelho'}, ${b}`; };
export async function renova() { try { env.conta = await rpc('entrar', { p_aparelho: aparelho() }); env.trava = pode() ? null : () => raio('conta', { fim: true }); ping(); } catch (e) { /* tenta de novo no próximo foco */ } }
async function dentro() {
  env.conta = await rpc('entrar', { p_aparelho: aparelho() }); env.trava = pode() ? null : () => raio('conta', { fim: true });
  await puxa(); if (location.search) history.replaceState(null, '', location.pathname + location.hash);
  env.dono = env.conta.id; env.lote = 200; env.inteiro = true; liga(db, '');
}
export async function abrir() {
  env.site = true; env.falta = () => fila.length || mandando || env.failed.size;
  addEventListener('beforeunload', e => { if (env.falta() && !env.saindo) e.preventDefault(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && env.mode === 'cloud') { puxa().catch(() => {}); renova(); } });
  setInterval(() => { if (!document.hidden && env.mode === 'cloud') puxa().catch(() => {}); }, 60000); addEventListener('online', () => { if (env.mode === 'cloud') puxa().catch(() => {}); });
  const q = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.slice(1)), porta = (tela, aviso) => { env.porta = { tela, aviso }; env.mode = 'porta'; ping(); };
  if (h.get('error_code') || h.get('access_token')) history.replaceState(null, '', location.pathname);
  if (h.get('error_code')) return porta('esqueci', diz({ code: h.get('error_code') }));
  if (h.get('access_token')) { keepSess({ access_token: h.get('access_token'), refresh_token: h.get('refresh_token'), expires_in: +h.get('expires_in') || 3600 }); if (h.get('type') === 'recovery') return porta('nova'); }
  let why = ''; try { why = sessionStorage.getItem('rz:porque') || ''; sessionStorage.removeItem('rz:porque'); } catch (e) { /* segue */ }
  if (!sess()) return porta(q.has('criar') ? 'criar' : 'entrar', why && DIZ[why]);
  try { await dentro(); } catch (e) { if (e.code === 'unavailable') { env.stale = true; ping(); return setTimeout(abrirDeNovo, 4000); } keepSess(null); porta('entrar', DIZ[e.code] || DIZ.sessao_encerrada); }
}
const abrirDeNovo = () => dentro().then(() => { env.stale = false; ping(); }).catch(e => e.code === 'unavailable' ? setTimeout(abrirDeNovo, 6000) : fora('sessao_encerrada'));
