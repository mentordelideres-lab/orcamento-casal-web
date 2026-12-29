// Conta no site próprio: login, sessão e gravação no banco. Só entra em cena quando existe window.REALIZARIO
// (config.js do site). No Claude e no arquivo aberto direto, este módulo nem é carregado.
import { env, liga, ping, raio, retry, esqueceEspera, guardaEspera, retoma } from './store.js';
import { juntaItem, igual } from './junta.js';
import { confere } from './confere.js';
import * as copia from './copia.js';
import { http, token, sess, keepSess, quem, KEY, ls, Falha, DIZ, diz, rpc as chama } from './rede.js';

export { DIZ, diz };
export const rpc = (fn, args, anon) => anon ? chama(fn, args, true) : chama(fn, args, false, env.dono).catch(cai);
const cai = e => { if (e.code === 'outra_conta') outra(); if (['sessao_encerrada', 'sem_login'].includes(e.code) && env.mode === 'cloud') fora('sessao_encerrada'); throw e; };
// Outra aba saiu ou entrou com outra conta: esta recarrega sem gravar nada, para uma conta nunca ver o que é da outra.
function outra() { if (env.saindo) return; guardaEspera(); env.saindo = true; location.reload(); }
addEventListener('storage', e => { if ((e.key === KEY || e.key === null) && env.dono && !env.saindo && quem() !== env.dono) outra(); });
function fora(why) { if (env.saindo) return; guardaEspera(); env.saindo = true; keepSess(null); esqueceCopia(); try { sessionStorage.setItem('rz:porque', why || ''); } catch (e) { /* segue */ } location.replace(location.pathname); }
export const esqueceCopia = () => { ls.set('rz:dono', null); return copia.limpa(); };

// ---------- porta ----------
const volta = () => location.origin + location.pathname;
// O link que chega por e-mail traz um código de uso único, que só vale junto com um segredo guardado no navegador que fez o pedido.
// Assim, um link montado por outra pessoa não consegue abrir (nem trocar) a conta de ninguém.
const COFRE = 'rz:pedidos', b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const pedidos = () => { try { const l = JSON.parse(ls.get(COFRE)); return Array.isArray(l) ? l.filter(x => x?.v && Date.now() - x.em < 864e5) : []; } catch (e) { return []; } };
async function segredo(tipo) { const v = b64(crypto.getRandomValues(new Uint8Array(48))), h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)); ls.set(COFRE, JSON.stringify([{ v, tipo, em: Date.now() }, ...pedidos()].slice(0, 5))); return { code_challenge: b64(h), code_challenge_method: 's256' }; }
async function troca1(code) { // devolve o tipo do pedido, ou null se este navegador não pediu nada
  let rede = null; for (const p of pedidos()) try { keepSess(await http('/auth/v1/token?grant_type=pkce', { body: { auth_code: code, code_verifier: p.v } })); ls.set(COFRE, null); return p.tipo; } catch (e) { if (e.code === 'unavailable' || e.status === 429) rede = e; }
  if (rede) throw rede; return null;
}
export const origem = () => { const o = new URLSearchParams(location.search).get('de') || ls.get('rz:origem') || ''; return /^[a-z0-9-]{2,40}$/i.test(o) ? o.toLowerCase() : ''; };
export async function criar({ nome, email, senha }) {
  const r = await http('/auth/v1/signup?redirect_to=' + encodeURIComponent(volta()), { body: { email, password: senha, data: { nome, origem: origem() }, ...await segredo('conta') } });
  if (r?.access_token) { keepSess(r); await dentro(); return 'dentro'; } return 'confirmar';
}
export async function entrar({ email, senha }) { keepSess(await http('/auth/v1/token?grant_type=password', { body: { email, password: senha } })); await dentro(); }
export const esqueci = async email => http('/auth/v1/recover?redirect_to=' + encodeURIComponent(volta()), { body: { email, ...await segredo('nova') } });
export const reenviar = async email => http('/auth/v1/resend?redirect_to=' + encodeURIComponent(volta()), { body: { type: 'signup', email, ...await segredo('conta') } });
export async function novaSenha(senha) { await http('/auth/v1/user', { method: 'PUT', body: { password: senha }, token: await token() }); if (env.mode === 'porta') await dentro(); }
export async function sair(assim) { if (assim !== true && (env.falta?.() || env.espera?.())) throw new Falha('falta_salvar'); const dono = env.dono; env.saindo = true; try { await http('/auth/v1/logout?scope=local', { body: {}, token: await token() }); } catch (e) { /* sai mesmo sem rede */ } esqueceEspera(dono); keepSess(null); await esqueceCopia(); location.replace(location.pathname); }
// ---------- dados ----------
// Fala a mesma língua do banco do Claude (collection/doc/onSnapshot), então o resto do app não percebe a diferença.
// Cada item tem a versão (hora em que foi salvo). O banco só aceita a mudança feita sobre a versão atual; senão devolve o que está lá, para juntar.
const lado = {}, ver = {}, ouve = {}, fila = []; const ABA = Math.random().toString(36).slice(2); let desde = null, visita = 0, seq = 0, mandando = 0, puxando = null, relogio = 0; const sujo = new Set();
// O que o banco tem fica copiado no aparelho, com a versão de cada item. Assim o app abre sem internet e, na volta, busca só a diferença.
const fotografa = () => { clearTimeout(relogio); relogio = setTimeout(guardaCopia, 1200); };
const guardaCopia = () => { clearTimeout(relogio); if (!env.conta || env.saindo || !desde || env.conta.id !== env.dono || quem() !== env.dono) return; const partes = {}; for (const c of sujo) partes[c] = { v: lado[c] || {}, em: ver[c] || {}, d: desde, aba: ABA }; sujo.clear(); return copia.poe(env.conta.id, { em: visita, desde, aba: ABA, conta: env.conta, cols: Object.keys(lado) }, partes).then(ok => { if (!ok) for (const c in partes) sujo.add(c); }); };
const snap = c => ({ metadata: { fromCache: false }, docs: Object.entries(lado[c] || {}).map(([id, v]) => ({ id, data: () => v })) });
async function manda() {
  if (mandando) return; mandando = 1; await new Promise(r => setTimeout(r, 80));
  while (fila.length) {
    const lote = []; let n = 0; while (fila.length && lote.length < 100 && (n += JSON.stringify(fila[0].v).length) < 2.5e6) lote.push(fila.shift()); if (!lote.length) lote.push(fila.shift());
    try { const r = await rpc('salvar', { p_itens: lote.map(x => [x.c, x.id, x.v, ver[x.c]?.[x.id] ?? null]) }), no = new Set(); seq++; visita = Date.now(); for (const [c, id, v, em] of r.conflitos) { no.add(c + '/' + id); guarda(c, id, v, em); } for (const [c, id, em] of r.itens) (ver[c] ||= {})[id] = em; for (const x of lote) { const c = no.has(x.c + '/' + x.id); if (!c) { lado[x.c] ||= {}; if (x.v === null) delete lado[x.c][x.id]; else lado[x.c][x.id] = x.v; sujo.add(x.c); } x.ok(!c); } fotografa(); } catch (e) { if (e.code === 'sem_acesso') renova(); lote.forEach(x => x.no(e)); }
  }
  mandando = 0;
}
const poe = (c, id, v) => new Promise((ok, no) => { fila.push({ c, id, v, ok, no }); manda(); });
const guarda = (c, id, v, em) => { sujo.add(c); (ver[c] ||= {})[id] = em; lado[c] ||= {}; if (v === null) delete lado[c][id]; else lado[c][id] = confere(c, id, v) || v; };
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
      desde = r.em; visita = Date.now(); for (const c of mudou) ouve[c]?.(snap(c)); fotografa(); return;
    }
  })().finally(() => { puxando = null; });
}
const pode = () => ['ativa', 'cortesia', 'teste'].includes(env.conta?.situacao);
const aparelho = () => { const u = navigator.userAgent, b = /Edg/.test(u) ? 'Edge' : /OPR/.test(u) ? 'Opera' : /Firefox|FxiOS/.test(u) ? 'Firefox' : /Chrome|CriOS/.test(u) ? 'Chrome' : /Safari/.test(u) ? 'Safari' : 'Navegador'; return `${/iPhone/.test(u) ? 'iPhone' : /iPad|Macintosh.*Mobile/.test(u) ? 'iPad' : /Android/.test(u) ? 'Android' : /Mac/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Windows' : /Linux/.test(u) ? 'Linux' : 'Aparelho'}, ${b}`; };
const situa = c => { const antes = env.trava; env.conta = c; env.trava = pode() ? null : () => raio('conta', { fim: true }); if (antes && !env.trava && env.mode === 'cloud') { retoma(); retry(); } }; // o acesso voltou: o que esperava vai agora
const semNet = e => e.code === 'unavailable' || e.status === 429;
export async function renova() { try { situa(await rpc('entrar', { p_aparelho: aparelho() })); ping(); } catch (e) { /* tenta de novo no próximo foco */ } }
async function dentro() {
  const c = await copia.le(ls.get('rz:dono')), logo = p => c ? Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Falha('unavailable')), 8000))]) : p; // com cópia, não espera uma internet que não anda
  try { situa(await logo(rpc('entrar', { p_aparelho: aparelho() }))); } catch (e) { if (!semNet(e) || !c) throw e; return semRede(c); }
  if (c && c.conta.id !== env.conta.id) await copia.limpa(); ls.set('rz:dono', env.conta.id);
  try { await logo(puxa()); } catch (e) { if (!semNet(e) || c?.conta.id !== env.conta.id) throw e; return semRede(c); } if (location.search) history.replaceState(null, '', location.pathname + location.hash);
  env.dono = env.conta.id; env.lote = 200; env.inteiro = true; liga(db, '');
}
// Abre com a cópia deste aparelho. O que mudar aqui espera na fila (store.js) e vai quando a internet voltar.
function semRede(c) {
  situa(c.conta); for (const [n, x] of Object.entries(c.partes)) if (x) { lado[n] = x.v; ver[n] = x.em; sujo.add(n); } desde = c.desde; env.fora = visita = c.em;
  env.dono = env.conta.id; env.lote = 200; env.inteiro = true; liga(db, ''); setTimeout(religa, 15000);
}
let indo = false;
async function religa() {
  if (!env.fora || indo) return; indo = true;
  try { if (navigator.onLine !== false) { situa(await rpc('entrar', { p_aparelho: aparelho() })); await puxa(); env.fora = 0; retry(); ping(); } } catch (e) { /* segue com a cópia */ }
  indo = false; if (env.fora) setTimeout(religa, 15000);
}
addEventListener('online', religa); document.addEventListener('visibilitychange', () => { document.hidden ? guardaCopia() : religa(); });
export async function abrir() {
  env.site = true; env.falta = () => fila.length || mandando || env.failed.size;
  addEventListener('beforeunload', e => { if (env.falta() && !env.saindo && !env.guardado()) e.preventDefault(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && env.mode === 'cloud') { puxa().catch(() => {}); renova(); } });
  setInterval(() => { if (!document.hidden && env.mode === 'cloud') puxa().catch(() => {}); }, 60000); addEventListener('online', () => { if (env.mode === 'cloud') puxa().catch(() => {}); });
  const q = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.slice(1)), porta = (tela, aviso) => { env.porta = { tela, aviso }; env.mode = 'porta'; ping(); };
  const erro = q.get('error_code') || h.get('error_code'), code = q.get('code'); if (erro || code || h.has('access_token')) history.replaceState(null, '', location.pathname); // chave de acesso escrita no endereço nunca é usada
  if (erro && !sess()) return porta('esqueci', diz({ code: erro }));
  if (code) try { const tipo = await troca1(code); if (tipo === 'nova') return porta('nova'); if (!tipo && !sess()) return porta('entrar', DIZ.outro_navegador); } catch (e) { if (!sess()) return porta('entrar', diz(e)); }
  let why = ''; try { why = sessionStorage.getItem('rz:porque') || ''; sessionStorage.removeItem('rz:porque'); } catch (e) { /* segue */ }
  if (!sess()) return porta(q.has('criar') ? 'criar' : 'entrar', why && DIZ[why]);
  try { await dentro(); } catch (e) { if (semNet(e)) { env.stale = true; ping(); return setTimeout(abrirDeNovo, 4000); } keepSess(null); esqueceCopia(); porta('entrar', DIZ[e.code] || DIZ.sessao_encerrada); }
}
const abrirDeNovo = () => dentro().then(() => { env.stale = false; ping(); }).catch(e => semNet(e) ? setTimeout(abrirDeNovo, 6000) : fora('sessao_encerrada'));
