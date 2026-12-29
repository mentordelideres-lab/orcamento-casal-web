import { html, useState, useRef, useEffect, Num, Flip, Icon, IconBtn, Check, cx, Empty, Sheet, Text, Pick, useDraft } from '../ui.js';
import { get, openSheet, closeSheet, put, patch, write } from '../store.js';
import { today, addDays, addMonths, diff, fmt, rel, ymd } from '../dates.js';
import { CARE_IDEAS, LIST_IDEAS, uid } from '../model.js';

import { TrazerBtn } from '../entrada.js';
import { burst, sunrise, buzz, calm } from '../fx.js';
export const doCare = c => {
  const n = today(); if (!c.every) return put('care', c.id, null, `${c.name}: resolvido.`);
  let d = addMonths(c.due, c.every); while (d <= n) d = addMonths(d, c.every);
  patch('care', c.id, { due: d, last: n }, `Feito. Próxima vez: ${fmt.shortY(d)}.`);
};
function List({ l }) {
  const [v, set] = useState(''), [all, setAll] = useState(false), P = items => patch('lists', l.id, { items }), open = l.items.filter(i => !i.done), done = l.items.filter(i => i.done), [luck, setLuck] = useState(null), tm = useRef();
  useEffect(() => () => clearTimeout(tm.current), []);
  // Sorteia: passa pelos itens cada vez mais devagar até parar em um.
  const draw = () => { clearTimeout(tm.current); const n = open.length, end = n * (calm() ? 0 : n > 6 ? 1 : 2) + Math.floor(Math.random() * n); let i = calm() ? end : 0; const go = () => { setLuck({ id: open[i % n].id, end: i >= end }); buzz(5); if (i < end) { i++; tm.current = setTimeout(go, 55 + 260 * Math.pow(i / end, 3)); } }; go(); };
  const Li = i => html`<li key=${i.id} data-k=${i.id} class=${cx(i.done && 'done', luck?.id === i.id && (luck.end ? 'won' : 'spin1'))}><${Check} on=${i.done} label=${i.text} onClick=${() => { if (!i.done && open.length === 1 && l.items.length > 2) sunrise(); if (luck?.id === i.id) setLuck(null); P(l.items.map(x => x.id === i.id ? { ...x, done: !x.done } : x)); }}/><span>${i.text}</span><${IconBtn} n="x" s=${16} label=${`Apagar ${i.text}`} onClick=${() => patch('lists', l.id, { items: l.items.filter(x => x.id !== i.id) }, 'Item apagado.')}/></li>`;
  return html`<article class="list"><header><button onClick=${() => openSheet('list', { id: l.id })}><h3>${l.name}</h3></button><small>${l.items.length ? html`<${Num} v=${done.length} from=${done.length} ms=${300}/> de ${l.items.length}` : ''}</small></header>${l.items.length ? html`<div class="lbar" aria-hidden="true"><i style=${{ transform: `scaleX(${done.length / l.items.length})` }}></i></div>` : null}
    <${Flip}>${open.map(Li)}<//><form class="addline" onSubmit=${e => { e.preventDefault(); if (v.trim()) { P([...l.items, { id: uid(), text: v.trim(), done: false }]); set(''); } }}><${Icon} n="mais"/><input name="item" autocomplete="off" aria-label=${`Novo item em ${l.name}`} placeholder="Adicionar" value=${v} onInput=${e => set(e.target.value)}/></form>
    <div class="row lf">${open.length > 1 ? html`<button class="mini" onClick=${draw}><${Icon} n="dado" s=${16}/>Sortear um</button>` : null}${done.length ? html`<button class="mini" aria-expanded=${all ? 'true' : 'false'} onClick=${() => setAll(!all)}>${all ? 'Esconder feitos' : `Ver ${done.length} ${done.length === 1 ? 'feito' : 'feitos'}`}</button>` : null}</div>${all && done.length ? html`<${Flip}>${done.map(Li)}<//>` : null}</article>`;
}
export function Listas() {
  const S = get(), now = today(), late = S.careL.filter(c => c.due < now), ideas = CARE_IDEAS.filter(i => !S.careL.some(c => c.name === i.name)), li = LIST_IDEAS.filter(n => !S.listsL.some(l => l.name === n));
  const newList = name => put('lists', uid(), { name, items: [], at: Date.now() }, 'Lista criada.');
  return html`<div class="page listas"><section class="field lil"><div class="wrap head"><div><h1>Listas e prazos</h1><p class="sub">${late.length ? `${late.length} ${late.length === 1 ? 'prazo vencido' : 'prazos vencidos'}` : 'Tire da cabeça o que só precisa ser lembrado.'}</p></div>
      <div class="acts"><${TrazerBtn} to="lista">Trazer lista<//><button class="btn ghost" onClick=${() => openSheet('care', {})}><${Icon} n="mais" s=${18}/>Prazo</button><button class="btn dark" onClick=${() => openSheet('list', {})}><${Icon} n="mais" s=${18}/>Lista</button></div>
      ${S.careL.length ? html`<${Flip} class="care">${S.careL.map(c => { const n = diff(now, c.due); return html`<li key=${c.id} data-k=${c.id} class=${cx(n < 0 && 'late', n >= 0 && n <= 30 && 'soon')}><button class="cb" onClick=${() => openSheet('care', { id: c.id })}><b>${c.name}</b><small>${c.cat}${c.every ? `, a cada ${c.every === 12 ? 'ano' : c.every === 1 ? 'mês' : c.every + ' meses'}` : ''}</small></button><div><b>${rel(c.due)}</b><small>${fmt.shortY(c.due)}</small></div><button class="btn sm" onClick=${e => { burst(e.currentTarget, '#2A1030'); doCare(c); }}>Feito</button></li>`; })}<//>` : null}</div></section>
    <div class="wrap stack">
      ${ideas.length ? html`<section><h2>${S.careL.length ? 'Mais prazos para lembrar' : 'O que vence e ninguém avisa'}</h2><div class="chips">${ideas.map(i => html`<button class="chip" onClick=${() => openSheet('care', { preset: i })}><${Icon} n="mais" s=${14}/>${i.name}</button>`)}</div></section>` : null}
      <section><h2>Listas</h2>${S.listsL.length ? html`<div class="lists">${S.listsL.map(l => html`<${List} key=${l.id} l=${l}/>`)}</div>` : html`<p class="soft">Crie uma lista ou comece por uma destas.</p>`}${li.length ? html`<div class="chips mt">${li.map(n => html`<button class="chip" onClick=${() => newList(n)}><${Icon} n="mais" s=${14}/>${n}</button>`)}</div>` : null}</section>
    </div></div>`;
}
export function CareSheet({ id, preset }) {
  const S = get(), c = id && S.careL.find(x => x.id === id), y = S.cfg.year, [err, setErr] = useState('');
  const [f, set] = useDraft(() => c ? { ...c } : { name: '', cat: 'Casa', every: 0, note: '', due: preset?.md ? `${y}-${preset.md}` : '', ...(preset ? { name: preset.name, cat: preset.cat, every: preset.every } : {}) });
  const save = () => { if (!f.name.trim()) return setErr('Dê um nome.'); if (!f.due) return setErr('Escolha a data.'); const { id: _, ...d } = f; put('care', id || uid(), { ...d, name: f.name.trim(), every: +f.every }, 'Prazo salvo.'); closeSheet(); };
  return html`<${Sheet} title=${id ? 'Editar prazo' : 'Novo prazo'} tone="lil" onSubmit=${save} foot=${html`${id ? html`<button type="button" class="btn ghost danger" onClick=${() => { put('care', id, null, 'Apagado.'); closeSheet(); }}>Apagar</button><button type="button" class="btn ghost" onClick=${() => { doCare(c); closeSheet(); }}>Feito</button>` : null}${err ? html`<span class="err" role="alert">${err}</span>` : null}<button class="btn">Salvar</button>`}>
    <${Text} wide label="O que não pode passar" value=${f.name} onInput=${v => set({ name: v })} placeholder="Renovar passaporte"/>
    <div class="g2"><${Text} label="Vence em" type="date" value=${f.due} onInput=${v => set({ due: v })}/><${Pick} label="Repete" value=${String(f.every)} opts=${[['0', 'Não repete'], ['1', 'Todo mês'], ['3', 'A cada 3 meses'], ['6', 'A cada 6 meses'], ['12', 'Todo ano'], ['24', 'A cada 2 anos']]} onChange=${v => set({ every: +v })}/></div>
    <${Pick} wide label="Categoria" value=${f.cat} opts=${['Casa', 'Saúde', 'Carro', 'Documentos', 'Pet', 'Outros'].map(x => [x, x])} onChange=${v => set({ cat: v })}/><${Text} area wide label="Anotações" rows=${2} value=${f.note} onInput=${v => set({ note: v })} placeholder="Telefone, local, o que levar…"/><//>`;
}
export function ListSheet({ id }) {
  const l = id && get().listsL.find(x => x.id === id), [f, set] = useDraft(() => ({ name: l?.name || '' }));
  const save = () => { if (!f.name.trim()) return; l ? patch('lists', id, { name: f.name.trim() }) : put('lists', uid(), { name: f.name.trim(), items: [], at: Date.now() }, 'Lista criada.'); closeSheet(); };
  return html`<${Sheet} title=${id ? 'Editar lista' : 'Nova lista'} tone="lil" onSubmit=${save} foot=${html`${id ? html`<button type="button" class="btn ghost danger" onClick=${() => { put('lists', id, null, 'Lista apagada.'); closeSheet(); }}>Apagar lista</button><button type="button" class="btn ghost" onClick=${() => openSheet('zap', { kind: 'lista', list: id })}><${Icon} n="celular" s=${18}/>Enviar</button>` : null}<button class="btn">Salvar</button>`}><${Text} wide label="Nome da lista" value=${f.name} onInput=${v => set({ name: v })} placeholder="Livros para ler"/><//>`;
}
