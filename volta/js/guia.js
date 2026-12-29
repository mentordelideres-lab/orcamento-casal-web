// As telas do guia: passo a passo no celular e no computador, material para baixar, boas-vindas de quem comprou e
// a opinião de quem usa. As palavras moram em passos.js e os 7 passos em comeco.js.
import { html, useState, useEffect, Icon, Sheet, Seg, Text, useDraft, cx } from './ui.js';
import { get, env, cfg, openSheet, closeSheet, toast, ping } from './store.js';
import { today } from './dates.js';
import { INSTALA, CELULAR, PC, RITMO, ALIVIO } from './passos.js';
import { passos, ABRE } from './comeco.js';

const site = f => (window.REALIZARIO ? '../guia/' : '') + f, Baixa = ({ f, t, p, ic = 'doc' }) => html`<li><${Icon} n=${ic} s=${24}/><span><b>${t}</b><small>${p}</small></span><a class="btn sm ghost" href=${site(f)} target="_blank" rel="noopener" aria-label=${`Abrir ${t}`}>Abrir</a></li>`;
const Material = () => html`<ul class="lin mat"><li><${Icon} n="ano" s=${24}/><span><b>Calendário de parede</b><small>O seu ano em uma folha, com feriados da sua cidade, férias e datas.</small></span><button type="button" class="btn sm" onClick=${() => openSheet('parede')}>Fazer o meu</button></li>${window.REALIZARIO ? html`<${Baixa} f="manual.pdf" t="Manual de boas-vindas" p="O passo a passo completo, em PDF." ic="caderno"/><${Baixa} f="folhas.pdf" t="Folhas para imprimir" p="Semana, mês, hábitos e áreas da vida, para quem gosta de papel."/>` : null}</ul>`;
const Lista = ({ L }) => html`<div class="gps">${L.map((x, i) => html`<section key=${x.t}><h3>${x.t}</h3><p>${x.p}</p><ul>${x.l.map(y => html`<li>${y}</li>`)}</ul></section>`)}</div>`;
const Instala = ({ de }) => { const [k, set] = useState(de), x = INSTALA[k]; return html`<section class="inst"><h3>${de === 'pc' ? 'Abra em uma janela só dele' : 'Ponha o app na tela inicial'}</h3>${de === 'pc' ? null : html`<${Seg} label="Seu celular" value=${k} opts=${[['iphone', 'iPhone'], ['android', 'Android']]} onChange=${set}/>`}<p class="soft">${x.x}</p><ol>${x.l.map(y => html`<li>${y}</li>`)}</ol></section>`; };
export function GuiaSheet({ aba: a0 }) {
  const S = get(), P = passos(S), f = P.filter(x => x.ok).length, cel = matchMedia('(pointer:coarse)').matches, [aba, set] = useState(a0 || 'sete');
  return html`<${Sheet} wide title="Guia" tone="ver"><div class="guia"><${Seg} label="Parte do guia" value=${aba} opts=${[['sete', '7 passos'], ...(cel ? [['cel', 'Celular'], ['pc', 'Computador']] : [['pc', 'Computador'], ['cel', 'Celular']]), ['mais', 'Material']]} onChange=${set}/></div>
    ${aba === 'sete' ? html`<p class="soft">${f === 7 ? 'Tudo feito. Daqui para a frente, dois minutos por dia bastam.' : 'Um por dia, em qualquer ordem. O app marca sozinho o que você já fez.'}</p><ol class="sete">${P.map((x, i) => html`<li key=${x.k} class=${cx(x.ok && 'on')}><i aria-hidden="true">${x.ok ? html`<${Icon} n="ok" s=${18}/>` : i + 1}</i><div><b>${x.t}</b><p>${x.p}</p><small>${x.ok ? 'Feito' : `${x.m} minutos. ${x.dica}`}</small></div>${x.ok ? null : html`<button type="button" class="btn sm" onClick=${() => ABRE[x.k](S)}>${x.b}</button>`}</li>`)}</ol>`
    : aba === 'mais' ? html`<${Material}/><section><h3>O ritmo que funciona</h3><ul class="lin">${RITMO.map(([a, b, c]) => html`<li><span><b>${a}, ${b}</b><small>${c}</small></span></li>`)}</ul></section><section class="arts"><h3>Dúvidas do começo</h3>${ALIVIO.map(([a, b]) => html`<details><summary>${a}</summary><p>${b}</p></details>`)}</section>`
    : html`<${Instala} key=${aba} de=${aba === 'pc' ? 'pc' : /Android/.test(navigator.userAgent) ? 'android' : 'iphone'}/><${Lista} L=${aba === 'pc' ? PC : CELULAR}/>`}<//>`;
}

// ---------- quem comprou ----------
export function BoasSheet() {
  const S = get(), c = env.conta || {}, P = passos(S), f = P.filter(x => x.ok).length, z = c.contato || {}, ate = c.pago_ate ? new Date(c.pago_ate).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  useEffect(() => { if (!S.cfg.bemvindo) cfg({ bemvindo: today() }); }, []); // aparece uma vez só
  return html`<${Sheet} wide title="Boas-vindas" tone="mar" foot=${html`<button type="button" class="btn" onClick=${f < 7 ? () => openSheet('guia') : closeSheet}>${f < 7 ? (f ? 'Continuar de onde parei' : 'Começar os 7 passos') : 'Ir para o meu ano'}</button>`}>
    <div class="boas"><h3>Que bom ter você aqui${S.cfg.name ? `, ${S.cfg.name}` : ''}</h3><p>Seu pagamento foi confirmado${ate ? ` e o acesso vai até ${ate}` : ''}. O que você já montou continua no lugar.</p></div>
    <section><h3>Preparado para você</h3><${Material}/></section>
    <section><h3>Se algo não sair como você esperava</h3><p class="soft">Escreva em Ajuda, dentro do app. Uma pessoa responde em até ${z.prazo || '1 dia útil'}. Você também tem 7 dias para desistir da compra e receber tudo de volta.</p><button type="button" class="btn sm ghost" onClick=${() => openSheet('ajuda', { aba: 'escrever' })}>Escrever para a gente</button></section><//>`;
}

// ---------- a opinião de quem usa ----------
const NOTAS = ['Não gostei', 'Esperava mais', 'Razoável', 'Gostei', 'Adorei'];
export function NotaSheet() {
  const a = env.conta?.avaliacao, [f, set] = useDraft(() => ({ nota: a?.nota || 0, texto: a?.texto || '', nome: a?.nome || get().cfg.name || '', de: a?.de || get().cfg.places?.[0]?.name || '', pode: !!a?.pode })), [st, setSt] = useState({});
  const manda = async () => {
    if (!f.nota) return setSt({ err: 'Escolha uma nota.' }); if (f.pode && f.texto.trim().length < 10) return setSt({ err: 'Para aparecer na página, escreva uma frase sobre o que mudou para você.' }); if (f.pode && !f.nome.trim()) return setSt({ err: 'Diga o nome que deve aparecer.' }); setSt({ on: 1 });
    try { const { rpc } = await import('./conta.js'); await rpc('avaliar', { p_nota: f.nota, p_texto: f.texto.trim(), p_nome: f.nome.trim(), p_de: f.de.trim(), p_pode: f.pode }); env.conta.avaliacao = { nota: f.nota, texto: f.texto.trim(), nome: f.nome.trim(), de: f.de.trim(), pode: f.pode }; ping(); toast('Obrigado. A sua opinião chegou.'); f.nota <= 3 && !a ? openSheet('ajuda', { aba: 'escrever' }, { assunto: 'O que pode melhorar', texto: f.texto, tipo: 'ideia', busca: '' }) : closeSheet(); } catch (e) { setSt({ err: 'Não deu certo agora. Tente de novo em instantes.' }); }
  };
  return html`<${Sheet} title="Sua opinião" tone="ros" onSubmit=${manda} foot=${html`<button class="btn" disabled=${!!st.on}>${st.on ? 'Enviando…' : a ? 'Salvar' : 'Enviar'}</button>`}>
    <div class="nota"><span class="lb" id="nt">Como está sendo usar o Realizário?</span><div role="radiogroup" aria-labelledby="nt">${NOTAS.map((t, i) => html`<button type="button" role="radio" aria-checked=${f.nota === i + 1 ? 'true' : 'false'} aria-label=${`${i + 1} de 5, ${t}`} class=${cx(i < f.nota && 'on')} onClick=${() => { set({ nota: i + 1 }); setSt({}); }}><${Icon} n="estrela" s=${30}/></button>`)}</div><small aria-live="polite">${f.nota ? NOTAS[f.nota - 1] : ' '}</small></div>
    <${Text} area rows="4" maxlength="500" label="O que mudou para você?" placeholder="Ex.: agora sei quanto do mês que vem já está comprometido" value=${f.texto} onInput=${v => set({ texto: v })}/>
    ${f.nota >= 4 || f.pode ? html`<label class="chk"><input type="checkbox" checked=${f.pode} onChange=${e => set({ pode: e.target.checked })}/><span>Podem mostrar este texto na página do Realizário, com o nome e a cidade abaixo. Dá para retirar quando quiser, nesta tela.</span></label>${f.pode ? html`<div class="g2"><${Text} label="Nome que aparece" maxlength="40" value=${f.nome} onInput=${v => set({ nome: v })}/><${Text} label="Cidade ou profissão" maxlength="60" value=${f.de} onInput=${v => set({ de: v })}/></div>` : null}` : null}
    ${st.err ? html`<p class="err" role="alert">${st.err}</p>` : null}<//>`;
}
