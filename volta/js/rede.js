// Conversa com o banco: chave da sessão, renovação e chamadas. Usado pelo app e pelo painel.
export const C = window.REALIZARIO, KEY = 'rz:sessao';
export const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { /* sem espaço */ } } };
export const sess = () => { try { return JSON.parse(ls.get(KEY)); } catch (e) { return null; } };
export const keepSess = r => ls.set(KEY, r ? JSON.stringify({ a: r.access_token, r: r.refresh_token, x: Date.now() + (r.expires_in || 3600) * 1000 }) : null);
// De quem é a chave guardada agora. Outra aba pode ter trocado de conta neste mesmo navegador.
export const quem = () => { try { return JSON.parse(atob(sess().a.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub || ''; } catch (e) { return ''; } };
export class Falha extends Error { constructor(code, status) { super(code); this.code = code; this.status = status; } }

export async function http(path, { method = 'POST', body, token, vivo } = {}) {
  const t0 = JSON.stringify(body)?.length > 2e5 ? 12e4 : 3e4, corta = new AbortController(), fim = setTimeout(() => corta.abort(), t0); // internet que não responde conta como sem internet
  let r, t; try { r = await fetch(C.url + path, { signal: corta.signal, method, keepalive: vivo, headers: { apikey: C.key, 'content-type': 'application/json', authorization: `Bearer ${token || C.key}` }, body: body === undefined ? undefined : JSON.stringify(body) }); t = await r.text(); } catch (e) { throw new Falha('unavailable'); } finally { clearTimeout(fim); }
  let j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { /* resposta sem corpo útil */ }
  if (r.ok) return j;
  if (r.status >= 500 || r.status === 429) throw new Falha(r.status === 429 ? (j?.error_code || 'over_request_rate_limit') : 'unavailable', r.status);
  throw new Falha(j?.error_code || (j?.code === 'P0001' ? j.message : null) || j?.code || 'erro', r.status);
}
// Duas abas abertas não podem renovar a mesma chave ao mesmo tempo.
const lock = f => navigator.locks ? navigator.locks.request('rz:renova', f) : f();
export async function token(force) {
  let s = sess(); if (!s) throw new Falha('sem_login'); const seen = s.a;
  if (!force && s.x - Date.now() > 60000) return s.a;
  return lock(async () => {
    s = sess(); if (!s) throw new Falha('sem_login'); if (s.a !== seen && s.x - Date.now() > 60000) return s.a;
    try { const r = await http('/auth/v1/token?grant_type=refresh_token', { body: { refresh_token: s.r } }); keepSess(r); return r.access_token; } catch (e) { if (e.code === 'unavailable' || e.status === 429) throw e; throw new Falha('sessao_encerrada'); }
  });
}
export async function rpc(fn, args = {}, anon, dono) { // com `dono`, só fala com o banco em nome dessa conta
  const go = t => { if (dono && quem() && quem() !== dono) throw new Falha('outra_conta'); return http('/rest/v1/rpc/' + fn, { body: args, token: t }); }; if (anon) return go();
  try { return await go(await token()); } catch (e) { if (e.status === 401) return go(await token(true)); throw e; }
}

export const DIZ = {
  invalid_credentials: 'E-mail ou senha não conferem.', email_not_confirmed: 'Falta confirmar seu e-mail. Procure a nossa mensagem, também na caixa de spam.', user_already_exists: 'Já existe uma conta com este e-mail. Entre com a sua senha.', email_exists: 'Já existe uma conta com este e-mail. Entre com a sua senha.',
  weak_password: 'Use uma senha mais forte: 8 caracteres ou mais, com número.', same_password: 'Escolha uma senha diferente da atual.', email_address_invalid: 'Confira o e-mail.', validation_failed: 'Confira o e-mail.', email_address_not_authorized: 'Ainda não conseguimos enviar mensagem para este e-mail. Tente outro ou fale com a gente.', over_email_send_rate_limit: 'Já enviamos vários e-mails. Espere alguns minutos.', over_request_rate_limit: 'Muitas tentativas. Espere um minuto.',
  unavailable: 'Sem conexão agora. Confira a internet e tente de novo.', sessao_encerrada: 'Este aparelho foi desconectado, porque a conta passou do limite de aparelhos ou alguém saiu por aqui. Entre de novo para continuar.', outro_navegador: 'Se você estava confirmando a conta, está pronto: entre com o e-mail e a senha. Se pediu para trocar a senha, abra o link no mesmo navegador em que fez o pedido.', otp_expired: 'Este link venceu ou já foi usado. Peça outro.', muitos: 'Você já abriu várias conversas hoje. Continue em uma delas.', email_nao_confere: 'O e-mail não confere.', falta_salvar: 'Há mudanças que ainda não chegaram à sua conta. Se você sair agora, elas se perdem.', cheio: 'O espaço da conta acabou. Apague algumas fotos.', dono: 'A conta de quem administra não pode ser apagada por aqui.',
};
export const diz = e => DIZ[e?.code] || 'Não deu certo agora. Tente de novo em instantes.';
