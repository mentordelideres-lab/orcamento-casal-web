// Trazer de outro lugar: cola ou arquivo → revisão → destino. Nada entra sem a pessoa ver antes.
import { html, useState, useRef, Icon, Check, cx, Sheet, Text, Pick, useDraft, Num } from './ui.js';
import { get, env, ui, ping, write, restore, openSheet, closeSheet, toast } from './store.js';
import { today, fmt, MON, MONTHS } from './dates.js';
import { uid, brl, goalFrom, ALL } from './model.js';
import { readFile, open, items, spendOps, KINDS, CATS, plain } from './leitor.js';
import { readFiles } from './conexoes.js';
import { sunrise } from './fx.js';

const ERR = { xls: 'Este é o Excel antigo (.xls). Abra a planilha, use “Salvar como” e escolha .xlsx ou .csv.', pdf: 'Ainda não leio PDF. No banco, exporte o extrato em OFX ou CSV. Se for uma lista, copie o texto e cole aqui.', outra: 'Não leio este tipo de planilha. No Numbers ou no LibreOffice, exporte como Excel (.xlsx) ou CSV.', zip: 'Este arquivo está compactado. Abra e escolha a planilha ou o texto que está dentro.', vazio: 'Não encontrei nada para trazer neste arquivo.', grande: 'Arquivo grande demais. Divida por ano ou por mês e traga em partes.' };
const isIcs = f => /\.(ics|ical|ifb)$/i.test(f.name) || f.type === 'text/calendar';
export async function bring(files, props = {}) {
  const F = [...files], ics = F.filter(isIcs), f = F.find(x => !isIcs(x)); if (ics.length) await readFiles(ics); if (!f) return;
  try { const src = await readFile(f); if (src.backup) { restore(src.backup); return closeSheet(); } openSheet('trazer', props, { src, file: f.name }); if (F.length - ics.length > 1) toast('Um arquivo por vez. Comecei pelo primeiro.'); }
  catch (e) { openSheet('trazer', props, { err: ERR[e.message] || 'Não consegui ler este arquivo. Funciona com planilha (.xlsx, .csv), extrato (.ofx), texto e quadro do Trello (.json).' }); }
}
// Soltar um arquivo em qualquer lugar, ou colar uma lista fora de um campo, já abre a revisão.
let over = 0; const hasFile = e => [...(e.dataTransfer?.items || [])].some(i => i.kind === 'file' && !i.type.startsWith('image/'));
addEventListener('dragover', e => { if (hasFile(e)) { e.preventDefault(); clearTimeout(over); if (!ui.dropping) { ui.dropping = true; ping(); } over = setTimeout(() => { ui.dropping = false; ping(); }, 250); } });
addEventListener('drop', e => { const F = [...(e.dataTransfer?.files || [])].filter(f => !f.type.startsWith('image/')); if (hasFile(e) || F.length) e.preventDefault(); ui.dropping = false; ping(); if (F.length && env.ready) bring(F); });
addEventListener('paste', e => { if (!env.ready || ui.sheet || get().fresh || e.target.closest?.('input,textarea,select,[contenteditable]')) return; const F = [...(e.clipboardData?.files || [])].filter(f => !f.type.startsWith('image/')), t = e.clipboardData?.getData('text/plain') || ''; if (F.length) { e.preventDefault(); bring(F); } else if (t.trim().includes('\n')) { e.preventDefault(); openSheet('trazer', {}, { src: { name: '', text: t } }); } });
export const Dropping = () => ui.dropping ? html`<div class="dropall" aria-hidden="true"><${Icon} n="baixar" s=${54}/><b>Solte para trazer para o seu ano</b></div>` : null;

const HOW = [
  ['Notas, WhatsApp ou qualquer lista', ['Abra a lista, selecione tudo e copie.', 'Volte aqui e cole no campo acima. Uma linha vira um item.', 'Títulos com dois pontos no fim (“Filmes:”) viram listas separadas.']],
  ['Planilha do Excel ou Google', ['No Google Planilhas: Arquivo, Fazer download, Microsoft Excel (.xlsx). No Excel, o arquivo já serve.', 'Escolha o arquivo aqui. Se houver várias abas, você escolhe qual.', 'Também dá para copiar as células e colar.']],
  ['Extrato do banco ou fatura', ['No app ou site do banco, abra o extrato ou a fatura e procure por exportar.', 'Escolha OFX ou CSV. PDF ainda não funciona.', 'Traga um ou mais meses. Se um gasto já estiver aqui, ele não entra de novo.']],
  ['Todoist, Trello, Notion, app de gastos', ['Todoist: no projeto, menu de três pontos, exportar como CSV.', 'Trello: menu do quadro, imprimir e exportar, JSON.', 'Notion: na tabela, três pontos, Exportar, CSV. Abra o .zip e escolha o .csv.', 'Outros apps: procure por exportar em CSV ou Excel nos ajustes.']],
];
const WHERE = { lista: 'listas', tarefa: 'semana', gasto: 'dinheiro', conta: 'dinheiro', prazo: 'listas', meta: 'metas', habito: 'habitos' };
const NOUN = { lista: ['item', 'itens'], tarefa: ['tarefa', 'tarefas'], gasto: ['lançamento', 'lançamentos'], conta: ['conta', 'contas'], prazo: ['prazo', 'prazos'], meta: ['meta', 'metas'], habito: ['hábito', 'hábitos'] };
const TIP = { lista: 'Vão para Listas e prazos.', tarefa: 'Com data vão para o dia. Sem data ficam na semana, esperando um lugar.', gasto: 'O que já aconteceu. Aparece em Dinheiro, por mês e categoria.', conta: 'O que você espera para o ano. Aparece no gráfico dos doze meses.', prazo: 'O que vence e não pode passar.', meta: 'Entram no plano do ano. Depois você divide em passos.', habito: 'Começam hoje. Sem frequência escrita, valem todo dia.' };

// Marca o que já existe, para a mesma lista poder ser trazida duas vezes sem repetir.
function known(S, kind) {
  const s = new Set(), add = (...a) => s.add(a.map(plain).join('|'));
  if (kind === 'lista') S.listsL.forEach(l => l.items.forEach(i => add(l.name, i.text)));
  if (kind === 'tarefa') S.tasksL.forEach(t => t.done || add(t.title));
  if (kind === 'conta') S.moneyL.forEach(m => add(m.name, m.kind));
  if (kind === 'prazo') S.careL.forEach(c => add(c.name)); if (kind === 'meta') S.goalsL.forEach(g => add(g.title)); if (kind === 'habito') S.habitsL.forEach(h => add(h.title));
  return s;
}
const idOf = x => (x.K === 'lista' ? [x.g, x.t] : x.K === 'conta' ? [x.t, x.k] : [x.t]).map(plain).join('|');
export function build(S, L, kind, cats = {}) { // itens escolhidos → gravações
  const y = S.cfg.year, now = Date.now();
  if (kind === 'gasto') { const { ops, add } = spendOps(L, S.spend, uid); if (Object.keys(cats).length) ops.push(['settings', 'main', { ...(S.raw.settings.main || {}), rules: { ...(S.cfg.rules || {}), ...cats } }]); return { ops, n: add }; }
  if (kind === 'lista') { const by = {}; L.forEach(x => (by[x.g] ||= []).push(x)); return { n: L.length, ops: Object.entries(by).map(([name, it], i) => { const l = S.listsL.find(l => plain(l.name) === plain(name)), add = it.map((x, j) => ({ id: uid() + j, text: x.t, done: !!x.done })), { id, ...d } = l || {}; return ['lists', id || uid() + i, l ? { ...d, items: [...d.items, ...add] } : { name: name.slice(0, 80), items: add, at: now + i }]; }) }; }
  const one = {
    tarefa: x => ['tasks', { title: x.t, date: x.date, time: x.time, mins: Math.min(480, x.mins || 30), done: !!x.done, doneAt: null, top: false, area: '', goalId: null, stepId: null, note: '' }],
    conta: x => ['money', { kind: x.k, name: x.t, amount: x.v, months: x.months, year: y, ...(x.vals ? { vals: x.vals } : {}) }],
    prazo: x => ['care', { name: x.t, cat: 'Outros', every: 0, note: '', due: x.due }],
    meta: x => ['goals', goalFrom({ title: x.t, area: x.area, due: x.due && x.due.slice(0, 4) === String(y) ? x.due : '' }, y)],
    habito: x => ['habits', { title: x.t, area: x.area, goalId: '', start: today(), min: '', when: '', mode: x.per && x.per < 7 ? 'times' : 'days', per: x.per || 7, days: [0, 1, 2, 3, 4, 5, 6] }],
  }[kind];
  return { n: L.length, ops: L.map((x, i) => { const [c, d] = one(x); return [c, uid() + i, { ...d, at: now + i }]; }) };
}

export function TrazerSheet({ to }) {
  const S = get(), y = S.cfg.year, [f, set] = useDraft(() => ({})), inp = useRef(), memo = useRef({}), M = memo.current, [busy, setB] = useState(false);
  const pick = async e => { const F = [...e.target.files]; e.target.value = ''; if (F.length) { setB(true); await bring(F, { to }); setB(false); } }, file = html`<input ref=${inp} type="file" name="trazer-arquivo" aria-label="Arquivo para trazer" accept=".csv,.tsv,.txt,.md,.xlsx,.ofx,.json,.ics,text/plain,text/csv" hidden onChange=${pick}/>`;
  if (!f.src) {
    const go = () => (f.text || '').trim() ? set({ src: { name: '', text: f.text }, err: '' }) : set({ err: 'Cole alguma coisa ou escolha um arquivo.' });
    return html`<${Sheet} wide title="Trazer de outro lugar" tone="jab" onSubmit=${go} foot=${html`<button type="button" class="btn ghost" onClick=${() => inp.current.click()}><${Icon} n="subir" s=${18}/>${busy ? 'Lendo…' : 'Escolher arquivo'}</button><button class="btn">Continuar</button>`}>
      ${file}<p>Sua lista do bloco de notas, a planilha de gastos, o extrato do banco. Traga do jeito que está: o app entende, mostra o que achou e você confere antes de entrar.</p>
      <${Text} area wide rows=${7} label="Cole aqui" value=${f.text} onInput=${v => set({ text: v, err: '' })} placeholder=${'Livros para ler:\nTorto arado\nVidas secas\n\nou\n\n05/12 mercado 212,40\n06/12 farmácia 38,90'}/>
      ${f.err ? html`<p class="err" role="alert">${f.err}</p>` : null}
      <div>${HOW.map(([t, L]) => html`<details class="how" key=${t}><summary>${t}</summary><ol>${L.map(x => html`<li>${x}</li>`)}</ol></details>`)}</div>
      <p class="soft">Tudo é lido aqui no seu aparelho. O arquivo não é enviado para ninguém. Compromissos de agenda vêm por <button type="button" class="link in" onClick=${() => openSheet('agendas')}>Agendas</button>.</p><//>`;
  }
  // Leitura (só refaz quando muda o que importa).
  const k1 = JSON.stringify([f.sheet || 0, f.over || {}]); if (M.src !== f.src || M.k1 !== k1) { M.src = f.src; M.k1 = k1; try { M.o = open(f.src, f.sheet || 0, f.over); } catch (e) { M.o = { R: [], kind: 'lista' }; } M.k2 = ''; }
  const o = M.o, kind = f.kind || (to && !(to === 'gasto' && o.kind === 'conta') && !(to === 'lista' && o.kind === 'prazo') ? to : o.kind), rules = { ...(S.cfg.rules || {}), ...(f.cats || {}) }, k2 = JSON.stringify([kind, f.flip, f.list, rules]);
  if (M.k2 !== k2) { M.k2 = k2; M.L = items(o, kind, { flip: f.flip, list: f.list?.trim() || f.src.name, rules }); }
  const L = M.L, K = known(S, kind), sel = f.sel || {}, dup = kind === 'gasto' ? () => false : x => K.has(idOf(x)), on = (x, i) => !x.dead && (sel[i] ?? (!x.off && !dup(x))), go = L.filter(on), rep = kind === 'gasto' ? spendOps(go, S.spend, uid).dup : 0, n = go.length - rep, N = c => `${c} ${NOUN[kind][c === 1 ? 0 : 1]}`;
  const T = o.T, col = T && Array.from({ length: T.W }, (_, i) => [String(i), T.head[i] || `Coluna ${i + 1}${T.body[0]?.[i] !== '' && T.body[0]?.[i] != null ? ` (${String(T.body[0][i]).slice(0, 18)})` : ''}`]), setC = (k, v) => set({ over: { ...(f.over || {}), [k]: v }, sel: {} });
  const cats = [...new Set([...CATS, ...L.filter(x => x.c && x.k === 'out').map(x => x.c)])], all = L.length && L.every((x, i) => x.dead || on(x, i)), show = f.all ? L : L.slice(0, 40), ds = go.map(x => x.d).sort();
  const save = () => { if (n < 1) return; const { ops } = build(S, go, kind, f.cats), fresh = S.fresh; write(ops, `${N(n)} ${n === 1 ? 'chegou' : 'chegaram'} no seu ano.`); closeSheet(); if (fresh) return; if (kind === 'gasto') ui.month = ds[ds.length - 1].slice(0, 7); location.hash = WHERE[kind]; setTimeout(() => sunrise(), 250); };
  const sum = k => go.filter(x => x.k === k).reduce((a, x) => a + x.v, 0);
  const Row = (x, i) => { const w = x.why || (dup(x) ? 'já está aqui' : ''), s = on(x, i); return html`<li key=${i} class=${cx(!s && 'off')}>${x.dead ? html`<span class="ck0"></span>` : html`<${Check} on=${s} label=${`Trazer ${x.t}`} onClick=${() => set({ sel: { ...sel, [i]: !s } })}/>`}<div><b>${x.t}</b>
    <p>${[kind === 'lista' ? x.g + (x.done ? ', já feito' : '') : kind === 'tarefa' ? (x.date ? fmt.shortY(x.date) + (x.time ? `, ${x.time}` : '') : x.late ? 'a data passou, fica sem data' : 'sem data') : kind === 'gasto' ? fmt.shortY(x.d) + (x.nod ? ' (sem data, usei hoje)' : '') : kind === 'conta' ? (!x.months ? '' : x.months.length === 12 ? 'todo mês' : x.months.map(m => MON[m]).join(', ')) + (x.vals ? ', valor muda no mês' : '') : kind === 'prazo' ? (x.due ? fmt.shortY(x.due) : '') : kind === 'habito' ? (x.per ? `${x.per}x por semana` : 'todo dia') : S.areas.find(a => a.id === x.area)?.name, w].filter(Boolean).join(' · ')}</p></div>
    ${kind === 'gasto' && x.k === 'out' && s ? html`<select aria-label=${`Categoria de ${x.t}`} onChange=${e => set({ cats: { ...(f.cats || {}), [plain(x.t)]: e.target.value } })}>${cats.map(c => html`<option value=${c} selected=${c === x.c}>${c}</option>`)}</select>` : null}${x.v ? html`<span class=${cx('amt', x.k === 'in' && 'in')}>${x.k === 'in' ? '+' : ''}${brl(x.v, x.v % 1 ? 2 : 0)}</span>` : null}</li>`; };
  return html`<${Sheet} wide title="Confira antes de trazer" tone=${{ gasto: 'ver', conta: 'ver', tarefa: 'ceu', meta: 'pit', habito: 'mar' }[kind] || 'lil'} onSubmit=${save} foot=${html`<button type="button" class="btn ghost" onClick=${() => { ui.draft = { text: f.src.text || f.text || '' }; ping(); }}>Voltar</button><button class="btn" disabled=${n < 1}>Trazer ${N(Math.max(0, n))}</button>`}>
    ${file}${f.src.sheets?.length > 1 ? html`<${Pick} wide label="Qual aba da planilha" value=${String(f.sheet || 0)} opts=${o.sheets ? o.sheets.map((s, i) => [String(i), s]) : []} onChange=${v => set({ sheet: +v, over: null, sel: {}, kind: null, all: false })}/>` : null}
    <div class="fld"><span class="lb">${f.file ? `O que tem em ${f.file}?` : 'O que é isso?'}</span><div class="chips" role="radiogroup" aria-label="Tipo do que você está trazendo">${KINDS.map(([v, t]) => html`<button type="button" role="radio" aria-checked=${v === kind ? 'true' : 'false'} class=${cx('chip', v === kind && 'on')} onClick=${() => set({ kind: v, sel: {} })}>${t}</button>`)}</div><small>${TIP[kind]}</small></div>
    ${kind === 'lista' && L.some(x => !o.R.some(r => r.g === x.g)) ? html`<${Text} wide label="Nome da lista" value=${f.list ?? f.src.name ?? ''} onInput=${v => set({ list: v })} placeholder="Minha lista"/>` : null}
    ${T && !T.months ? html`<details class="how"><summary>Ajustar colunas</summary><div class="g2">${[['name', 'Nome ou descrição'], ...(['gasto', 'conta'].includes(kind) && T.C.cr == null ? [['val', 'Valor']] : []), ...(['gasto', 'tarefa', 'prazo', 'meta'].includes(kind) ? [['date', 'Data']] : []), ...(kind === 'gasto' ? [['cat', 'Categoria']] : []), ...(kind === 'lista' ? [['g', 'Separar em listas por']] : [])].map(([k, t]) => html`<${Pick} key=${k} label=${t} value=${T.C[k] != null ? String(T.C[k]) : ''} opts=${[...(k === 'name' ? [] : [['', 'Nenhuma']]), ...col]} onChange=${v => setC(k, v)}/>`)}</div></details>` : null}
    ${L.length ? html`<div class="note"><p>${kind === 'gasto' && go.length ? html`<b>${brl(sum('out'))}</b> em gastos${sum('in') ? html` e <b>${brl(sum('in'))}</b> em entradas` : ''}, de ${fmt.shortY(ds[0])} a ${fmt.shortY(ds[ds.length - 1])}.` : kind === 'conta' && go.length ? html`Para ${y}: <b>${brl(go.filter(x => x.k === 'in').reduce((a, x) => a + (x.vals ? x.vals.reduce((p, q) => p + q, 0) : x.v * x.months.length), 0))}</b> de entradas e <b>${brl(go.filter(x => x.k === 'out').reduce((a, x) => a + (x.vals ? x.vals.reduce((p, q) => p + q, 0) : x.v * x.months.length), 0))}</b> de saídas no ano.` : html`Encontrei <b>${N(L.length)}</b>.`}${rep ? ` ${rep} já ${rep === 1 ? 'estava' : 'estavam'} aqui e não ${rep === 1 ? 'entra' : 'entram'} de novo.` : ''}</p>${kind === 'gasto' ? html`<button type="button" class="mini" onClick=${() => set({ flip: !f.flip })}>Trocar gastos por entradas</button>` : null}</div>
      <div class="row"><button type="button" class="mini" onClick=${() => set({ sel: Object.fromEntries(L.map((_, i) => [i, !all])) })}>${all ? 'Desmarcar tudo' : 'Marcar tudo'}</button></div>
      <ul class="prop tz">${show.map(Row)}</ul>${L.length > show.length ? html`<button type="button" class="btn sm ghost" onClick=${() => set({ all: true })}>Ver os outros ${L.length - show.length}</button>` : null}`
    : html`<p class="note">Não encontrei nada aqui. Tente outra aba, ajuste as colunas ou volte e cole só a parte que interessa.</p>`}<//>`;
}
export const TrazerBtn = ({ to, cls = 'btn ghost', children }) => html`<button type="button" class=${cls} onClick=${() => openSheet('trazer', to ? { to } : {})}><${Icon} n="baixar" s=${18}/>${children || 'Trazer de outro lugar'}</button>`;
