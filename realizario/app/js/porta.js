// Entrar, criar conta e recuperar senha. Só no site próprio.
import { html, useState, Icon, Dial } from './ui.js';
import { env, ping } from './store.js';
import { today, ymd } from './dates.js';
import { appName } from './nome.js';
import { criar, entrar, esqueci, reenviar, novaSenha, diz } from './conta.js';

const f = { nome: '', email: '', senha: '', ok: false }; // a senha fica só na memória, até entrar
const T = {
  entrar: ['Que bom te ver', 'Seu ano está onde você deixou.', 'Entrar'],
  criar: ['Crie sua conta', 'Use tudo de graça no período de teste. Não pedimos cartão.', 'Criar conta'],
  esqueci: ['Trocar a senha', 'Enviamos um link para o seu e-mail.', 'Enviar link'],
  nova: ['Escolha a nova senha', 'Depois disso, você já entra.', 'Salvar e entrar'],
  confirmar: ['Confirme seu e-mail', '', ''], enviado: ['Veja seu e-mail', '', ''],
};
export function Porta() {
  const P = env.porta, t = P.tela, [, tick] = useState(0), [st, set] = useState({}), [ver, setVer] = useState(false), y = +(today().slice(5, 7) > '10') + +today().slice(0, 4);
  const vai = (tela, aviso) => { env.porta = { tela, aviso }; set({}); ping(); }, up = k => e => { f[k] = e.target.value; tick(n => n + 1); };
  const envia = async e => {
    e.preventDefault(); if (st.on) return; const email = f.email.trim().toLowerCase();
    if (t !== 'nova' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return set({ err: 'Confira o e-mail.' });
    if (['criar', 'nova'].includes(t) && (f.senha.length < 8 || !/\d/.test(f.senha))) return set({ err: 'A senha precisa de 8 caracteres ou mais, com pelo menos um número.' });
    if (t === 'criar' && !f.nome.trim()) return set({ err: 'Como podemos chamar você?' });
    if (t === 'criar' && !f.ok) return set({ err: 'Para criar a conta, é preciso concordar com os termos.' });
    if (t === 'entrar' && !f.senha) return set({ err: 'Digite sua senha.' });
    set({ on: true });
    try {
      if (t === 'entrar') await entrar({ email, senha: f.senha }); else if (t === 'criar') { if (await criar({ nome: f.nome.trim(), email, senha: f.senha }) === 'confirmar') { f.senha = ''; return vai('confirmar'); } } else if (t === 'nova') await novaSenha(f.senha); else { await esqueci(email); return vai('enviado'); }
      f.senha = '';
    } catch (x) { set({ err: diz(x), code: x.code }); }
  };
  const [h, sub, cta] = T[t], senha = ['entrar', 'criar', 'nova'].includes(t);
  return html`<main class="porta"><div class="parte" aria-hidden="true"><b>${appName()} ${y}</b><${Dial} full still sel=${today() < ymd(y, 0, 1) ? ymd(y, 0, 1) : today()} onPick=${() => {}}/><p>Metas, rotina, dinheiro e agenda no mesmo calendário.</p></div>
    <form class="pform" onSubmit=${envia} noValidate key=${t}><h1>${h}</h1>${sub ? html`<p class="soft">${sub}</p>` : null}${P.aviso ? html`<p class="note warn" role="alert">${P.aviso}</p>` : null}
    ${t === 'confirmar' ? html`<p>Enviamos uma mensagem para <b>${f.email}</b>. Toque no link dela para abrir o app. Se não achar, olhe a caixa de spam.</p><button type="button" class="btn ghost" onClick=${() => reenviar(f.email.trim().toLowerCase()).then(() => set({ bom: 'Enviamos de novo.' }), x => set({ err: diz(x) }))}>Enviar de novo</button>`
    : t === 'enviado' ? html`<p>Se existe uma conta com <b>${f.email}</b>, o link para trocar a senha chega em instantes.</p>`
    : html`${t === 'criar' ? html`<div class="fld"><label class="lb" for="p-nome">Seu nome</label><input id="p-nome" name="nome" autocomplete="given-name" value=${f.nome} onInput=${up('nome')}/></div>` : null}
      ${t !== 'nova' ? html`<div class="fld"><label class="lb" for="p-email">E-mail</label><input id="p-email" name="email" type="email" inputmode="email" autocomplete="email" value=${f.email} onInput=${up('email')}/></div>` : null}
      ${senha ? html`<div class="fld"><label class="lb" for="p-senha">Senha</label><div class="olho"><input id="p-senha" name="senha" type=${ver ? 'text' : 'password'} autocomplete=${t === 'entrar' ? 'current-password' : 'new-password'} value=${f.senha} onInput=${up('senha')}/><button type="button" class="ib" aria-pressed=${ver ? 'true' : 'false'} aria-label="Mostrar a senha" onClick=${() => setVer(!ver)}><${Icon} n="olho"/></button></div>${t === 'entrar' ? null : html`<small>8 caracteres ou mais, com um número.</small>`}</div>` : null}
      ${t === 'criar' ? html`<label class="chk"><input type="checkbox" name="termos" checked=${f.ok} onChange=${e => { f.ok = e.target.checked; tick(n => n + 1); }}/><span>Li e concordo com os <a href="../termos.html" target="_blank" rel="noopener">termos de uso e a privacidade</a></span></label>` : null}`}
    ${st.err ? html`<p class="err" role="alert">${st.err}</p>` : st.bom ? html`<p role="status">${st.bom}</p>` : null}${st.code === 'email_not_confirmed' ? html`<button type="button" class="link" onClick=${() => vai('confirmar')}>Não recebi a mensagem</button>` : null}
    ${cta ? html`<button class="btn" disabled=${!!st.on}>${st.on ? 'Um instante…' : cta}</button>` : null}
    <div class="ptro">${t === 'entrar' ? html`<button type="button" class="link" onClick=${() => vai('esqueci')}>Esqueci a senha</button><button type="button" class="link" onClick=${() => vai('criar')}>Criar uma conta</button>` : html`<button type="button" class="link" onClick=${() => vai('entrar')}>${t === 'criar' ? 'Já tenho conta' : 'Voltar para entrar'}</button>`}<a class="link" href="?exemplo">Ver um exemplo antes</a></div></form></main>`;
}
