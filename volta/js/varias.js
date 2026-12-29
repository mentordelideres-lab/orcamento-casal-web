// Várias faturas e extratos de uma vez: uma linha por arquivo, e o ano inteiro conferido em uma tela só.
import { html, useRef, useState, Icon, Check, cx, Sheet } from './ui.js';
import { get, write, closeSheet, ui } from './store.js';
import { today, fmt, MONTHS } from './dates.js';
import { uid, brl } from './model.js';
import { open, items, CATS, plain } from './leitor.js';
import { faturas, semFatura, encaixa, mudou, ficha, guarda } from './juntas.js';
import { leFrente, gravaFixos, escolhe, Repete, Pagas, Vem } from './frente.js';
import { nameM } from './contas.js';
import { sunrise } from './fx.js';

const marca = n => { const m = plain(n).match(/(?:^|[^a-z])(amex|visa|master(?:card)?|elo|hipercard|nubank|inter|itau|bradesco|santander|caixa|c6)(?![a-z])/)?.[1]; return m ? `${m[0].toUpperCase()}${m.slice(1)}, final` : 'final'; };
const plu = (n, a, b) => `${n} ${n === 1 ? a : b}`, e2 = L => L.map(m => MONTHS[m]).join(' e '), conta = x => x.k === 'in' ? -x.v : x.v;
export const trocada = fat => { const q = `${MONTHS[+fat.due.slice(5, 7) - 1]} de ${fat.due.slice(0, 4)}`; return `O arquivo diz que é a fatura de ${q}, mas as compras são de ${e2(fat.outra)}. O banco gerou o PDF trocado. Baixe de novo a fatura de ${q}.`; };

// Cada arquivo vira { t: 'fat' | 'ext' | 'nao', ... }.
function abre(V) {
  return V.map((a, i) => {
    if (a.err) return { i, a, t: 'nao', why: a.err }; const s = a.src;
    if (s.img) return { i, a, t: 'nao', why: s.dark ? 'Não consegui separar os lançamentos. Tente em OFX ou CSV.' : 'É uma imagem escaneada. Traga este arquivo sozinho.' };
    let o; try { o = open(s, 0); } catch (e) { return { i, a, t: 'nao', why: 'Não consegui ler este arquivo.' }; }
    if (o.fat) return o.fat.outra ? { i, a, t: 'nao', fat: o.fat, why: trocada(o.fat) } : { i, a, t: 'fat', o, fat: o.fat, ruim: !o.fat.ok };
    return o.kind === 'gasto' && !o.mix ? { i, a, t: 'ext', o } : { i, a, t: 'nao', why: 'Não parece fatura nem extrato. Traga este arquivo sozinho.' };
  });
}
export function Varias({ f, set, back, file }) {
  const S = get(), M = useRef({}).current, [mais, setMais] = useState(false); if (M.v !== f.varios) { M.v = f.varios; M.A = abre(f.varios); }
  const A = M.A, fora = f.fora || {}, cats = f.cats || {}, on = x => x.t !== 'nao' && (fora[x.i] != null ? !fora[x.i] : !x.ruim), rules = S.cfg.rules || {};
  const F = A.filter(x => x.t === 'fat').sort((a, b) => (a.fat.due || '') < (b.fat.due || '') ? -1 : 1), E = A.filter(x => x.t === 'ext'), N = A.filter(x => x.t === 'nao');
  const muda = L => L.map(x => { const c = cats[plain(x.nm || x.t)]; return c && x.k === 'out' ? { ...x, c } : x; });
  const roda = (novo, im) => { // extratos primeiro, depois as faturas, na ordem em que venceram
    const fats = [...faturas(S), ...F.filter(on).map(x => ({ v: x.fat.total ?? x.fat.sum, due: x.fat.due, de: '' }))], R = {}, cruas = []; let s = S.spend; const pg = [];
    for (const x of E) { const L = items(x.o, 'gasto', { rules, fats }), go = L.filter(r => !r.dead && !r.off); R[x.i] = { L, go }; if (!on(x)) continue; const r = encaixa(s, muda(go), { uid: novo, im: im?.[x.i] || 'x' }); s = r.spend; Object.assign(R[x.i], r); L.filter(r => r.pf && r.off).forEach(r => pg.push({ d: r.d, v: r.v, ok: true })); cruas.push(...go); }
    for (const x of F) { const L = items(x.o, 'gasto', { rules }); R[x.i] = { L, go: L }; if (!on(x)) continue; const r = encaixa(s, muda(L), { fat: { total: x.fat.total ?? x.fat.sum, due: x.fat.due }, uid: novo, im: im?.[x.i] || 'x' }); s = r.spend; Object.assign(R[x.i], r); r.tira.forEach(r => pg.push({ d: r.d, v: r.v, ok: true })); cruas.push(...L); }
    return { s, R, cruas, pg: [...pg, ...semFatura(s).map(r => ({ d: r.d, v: r.v, ok: false }))].sort((a, b) => a.d < b.d ? -1 : 1) };
  };
  const X = roda(() => 'v'), n = Object.values(X.R).reduce((a, r) => a + (r.add || 0), 0), ext = E.filter(on).flatMap(x => X.R[x.i].go), frente = ext.length ? leFrente(S, ext) : null, nf = frente ? frente.fixo.filter(escolhe(f)).length : 0;
  const fx = nf ? gravaFixos(S, frente, escolhe(f), () => 'v') : [], S2 = { ...S, spend: X.s, moneyL: [...S.moneyL.filter(l => !fx.some(o => o[1] === l.id)), ...fx.map(([, id, d]) => ({ ...d, id }))] };
  const O = {}; X.cruas.forEach(x => { if (x.k !== 'out' || x.c !== 'Outros') return; const k = plain(x.nm || x.t), g = O[k] ||= { k, t: x.nm || x.t, n: 0, v: 0 }; g.n++; g.v += x.v; }); const G = Object.values(O).sort((a, b) => b.v - a.v), vis = mais ? G : G.slice(0, 8), LC = [...new Set([...CATS, ...Object.values(cats)])];
  const vf = F.filter(on), soma = vf.reduce((a, x) => a + (x.fat.total ?? x.fat.sum), 0);
  const save = () => {
    if (n < 1 && !nf) return; const im = Object.fromEntries(A.map(x => [x.i, uid() + 'a' + x.i])), Y = roda(uid, im), at = today(), st = S.raw.settings.main || {}, novas = {};
    for (const x of [...E, ...F]) { const r = Y.R[x.i]; if (on(x) && r.add) novas[im[x.i]] = ficha(x.a.n, at, x.fat && { total: x.fat.total ?? x.fat.sum, due: x.fat.due, open: x.fat.open }, r.tira); }
    const lote = E.find(on), ops = [...mudou(S.spend, Y.s), ['settings', 'main', { ...st, ...(Object.keys(cats).length ? { rules: { ...rules, ...cats } } : {}), trouxe: guarda(st.trouxe, novas) }]];
    if (nf) ops.push(...gravaFixos(S, frente, escolhe(f), uid).map(([c, i, d]) => [c, i, S.raw.money[i] ? d : { ...d, im: im[lote.i] }]));
    const ms = Object.keys(Y.s).filter(m => m <= at.slice(0, 7) && Y.s[m] !== S.spend[m]).sort(), fresh = S.fresh;
    write(ops, `${plu(n, 'lançamento chegou', 'lançamentos chegaram')} no seu ano.`); closeSheet(); if (fresh) return; if (ms.length) ui.month = ms[ms.length - 1]; ui.din = 'mes'; location.hash = 'dinheiro'; setTimeout(() => sunrise(), 250);
  };
  const Linha = (x, nome, sub, v, warn) => { const r = X.R[x.i], s = on(x), L = r?.L.filter(l => !l.dead) || []; return html`<li key=${x.i} class=${cx(!s && 'off')}>${x.t === 'nao' ? html`<span class="ck0"><${Icon} n="alerta" s=${22}/></span>` : html`<${Check} on=${s} label=${`Trazer ${nome}`} onClick=${() => set({ fora: { ...fora, [x.i]: s } })}/>`}${L.length ? html`<details><summary><span><b>${nome}</b><small class=${cx(warn && 'wr')}>${sub}</small></span><b>${v != null ? brl(v, 2) : ''}</b></summary><ul>${L.map((l, j) => html`<li key=${j} class=${cx(l.off && 'off')}><span>${l.nm || l.t}<small>${[fmt.short(l.buy || l.d).replace(' de ', ' '), l.p && Array.isArray(l.p) ? `parcela ${l.p[0]} de ${l.p[1]}` : '', l.why || (l.k === 'out' ? cats[plain(l.nm || l.t)] || l.c : '')].filter(Boolean).join(' · ')}</small></span><b>${l.k === 'in' ? '+' : ''}${brl(l.v, 2)}</b></li>`)}</ul></details>` : html`<div><b>${nome}</b><small class=${cx(warn && 'wr')}>${sub}</small></div>`}</li>`; };
  const ja = r => r?.dup ? r.add ? ` · ${r.dup} já ${r.dup === 1 ? 'estava' : 'estavam'} aqui` : ' · já estava tudo aqui' : '';
  return html`<${Sheet} wide title=${`Confira os ${A.length} arquivos`} tone="ver" onSubmit=${save} foot=${html`<button type="button" class="btn ghost" onClick=${back}>Voltar</button><button class="btn" disabled=${n < 1 && !nf}>${n < 1 && !nf ? 'Nada novo para trazer' : `Trazer ${plu(n, 'lançamento', 'lançamentos')}`}</button>`}>
    ${file}${vf.length ? html`<div class="ftt"><b>${brl(soma, 2)}</b><span>${plu(vf.length, 'fatura', 'faturas')}${E.length ? ` e ${plu(E.length, 'extrato', 'extratos')}` : ''}<br/>${vf.every(x => x.fat.ok) ? 'Todas batem com o total' : `${vf.filter(x => x.fat.ok).length} batem com o total`}</span></div>` : null}
    ${N.length ? html`<ul class="vfa nao" aria-label="Ficaram de fora">${N.map(x => Linha(x, x.fat ? `${x.a.n}` : x.a.n, x.why, null, true))}</ul>` : null}
    <${Pagas} P=${X.pg}/>
    <ul class="vfa">${E.map(x => { const d = X.R[x.i].L.map(l => l.d).sort(); return Linha(x, 'Extrato da conta', `${d.length ? `${fmt.shortY(d[0])} a ${fmt.shortY(d[d.length - 1])} · ` : ''}${plu(X.R[x.i].go.length, 'lançamento', 'lançamentos')}${ja(X.R[x.i])}`); })}${F.map(x => Linha(x, x.fat.due ? `Fatura de ${MONTHS[+x.fat.due.slice(5, 7) - 1]} de ${x.fat.due.slice(0, 4)}` : x.a.n, `${x.fat.id ? `${marca(x.a.n)} ${x.fat.id} · ` : ''}${plu(X.R[x.i].L.length, 'compra', 'compras')}${x.ruim ? `. As compras somam ${brl(x.fat.sum, 2)}: não bate com o total. Traga sozinha para conferir.` : (ja(X.R[x.i]) || ' · bate com o total') + (x.fat.open ? '. Ainda estava aberta: traga de novo depois que fechar' : '')}`, x.fat.total ?? x.fat.sum, x.ruim))}</ul>
    <${Vem} S=${S2}/>
    ${frente?.fixo.length ? html`<section class="prv"><${Repete} F=${frente} f=${f} set=${set}/></section>` : null}
    ${G.length ? html`<section class="vca"><h3>Diga o que foi</h3><p class="soft">Não reconheci ${G.length === 1 ? 'este nome' : `estes ${G.length} nomes`}. Escolha a categoria e eu lembro nas próximas. Pode deixar para depois.</p><ul>${vis.map(g => html`<li key=${g.k}><span><b>${g.t}</b><small>${plu(g.n, 'vez', 'vezes')}, ${brl(g.v, 2)}</small></span><select aria-label=${`Categoria de ${g.t}`} onChange=${e => set({ cats: { ...cats, [g.k]: e.target.value } })}>${LC.map(c => html`<option value=${c} selected=${c === (cats[g.k] || 'Outros')}>${c}</option>`)}</select></li>`)}</ul>${G.length > 8 && !mais ? html`<button type="button" class="btn sm ghost" onClick=${() => setMais(true)}>Ver os outros ${G.length - 8}</button>` : null}</section>` : null}
    <p class="soft">Cada compra entra no mês em que a fatura vence, que é quando o dinheiro sai. Toque em uma fatura para ver as compras. Para escolher compra por compra, traga a fatura sozinha.</p><//>`;
}
