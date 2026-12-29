// A página de boas-vindas. As palavras vêm do próprio app (volta/js/passos.js). Com ?compra, vira a página de obrigado.
import { html, render, useState } from '../app/js/preact-htm.js';
import { SETE, INSTALA, CELULAR, PC, RITMO, ALIVIO } from '../app/js/passos.js';

const $ = s => document.querySelector(s), poe = (s, x) => { const e = $(s); if (e) render(x, e); }, compra = new URLSearchParams(location.search).has('compra'), ua = navigator.userAgent;
document.querySelectorAll('[data-se]').forEach(e => { e.hidden = e.dataset.se !== (compra ? 'compra' : 'guia'); }); if (compra) { $('[data-entra]').textContent = 'Entrar no app'; document.title = 'Compra feita: Realizário'; }
const meu = /Android/.test(ua) ? 'android' : /iPhone|iPad/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1) ? 'iphone' : 'pc';
const Troca = ({ v, set, L, nome }) => html`<div class="troca" role="radiogroup" aria-label=${nome}>${L.map(([k, t]) => html`<button type="button" role="radio" aria-checked=${v === k ? 'true' : 'false'} onClick=${() => set(k)}>${t}</button>`)}</div>`;
function Entrar() {
  const [k, set] = useState(meu), x = INSTALA[k];
  return html`<div class="ent"><section><h3>Sua conta</h3><ol class="num">${['Abra o app e toque em Criar uma conta, ou entre, se já testou antes.', 'Use o mesmo e-mail da compra. É por ele que o acesso é liberado.', 'Confirme pelo link que chega no seu e-mail. Se não achar, olhe a caixa de spam.'].map(t => html`<li>${t}</li>`)}</ol><a class="btn escuro" href="../app/">Abrir o app</a></section>
    <section><h3>Na tela inicial, como os outros aplicativos</h3><${Troca} nome="Seu aparelho" v=${k} set=${set} L=${Object.entries(INSTALA).map(([a, b]) => [a, b.n])}/><p>${x.x}</p><ol class="num" key=${k}>${x.l.map(t => html`<li>${t}</li>`)}</ol></section></div>`;
}
function Passo() {
  const [k, set] = useState(meu === 'pc' ? 'pc' : 'cel'), L = k === 'pc' ? PC : CELULAR;
  return html`<${Troca} nome="Onde você vai usar" v=${k} set=${set} L=${[['cel', 'No celular'], ['pc', 'No computador']]}/><div class=${'pps ' + k} key=${k}>${L.map((x, i) => html`<section><div><h3>${x.t}</h3><p>${x.p}</p><ul>${x.l.map(t => html`<li>${t}</li>`)}</ul></div>${k === 'pc' ? html`<img loading="lazy" src=${`img/pc-${x.img}.webp`} width="1600" height="900" alt=${`Tela do app no computador: ${x.t}`}/>` : html`<img class="tel" loading="lazy" src=${`img/${x.img}.webp`} width="780" height="1688" alt=${`Tela do app no celular: ${x.t}`}/>`}</section>`)}</div>`;
}
poe('#g-entrar', html`<${Entrar}/>`); poe('#g-passo', html`<${Passo}/>`);
poe('#g-sete', html`${SETE.map((x, i) => html`<li><b class="n">${i + 1}</b><div><h3>${x.t}</h3><p>${x.p}</p><small>${x.m} minutos. ${x.dica}</small></div></li>`)}`);
poe('#g-ritmo', html`${RITMO.map(([a, b, c]) => html`<li><b>${b}</b><h3>${a}</h3><p>${c}</p></li>`)}`);
poe('#g-duvidas', html`${ALIVIO.map(([a, b]) => html`<details><summary>${a}</summary><p>${b}</p></details>`)}`);
const C = window.REALIZARIO; if (C) fetch(`${C.url}/rest/v1/rpc/vitrine`, { method: 'POST', headers: { apikey: C.key, authorization: `Bearer ${C.key}`, 'content-type': 'application/json' }, body: '{}' }).then(r => r.json()).then(v => {
  const z = v.contato || {}; $('[data-vendedor]').textContent = [z.vendedor, z.documento, z.endereco].filter(Boolean).join(', '); if (/^\S+@\S+$/.test(z.email || '')) { const a = $('[data-mail]'); a.href = 'mailto:' + z.email; a.textContent = z.email; $('[data-mail-area]').hidden = false; }
}).catch(() => {});
