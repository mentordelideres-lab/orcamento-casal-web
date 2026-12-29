// Virada do ano: leva salário, contas e metas em aberto para o ano seguinte. O ano que passou fica guardado como estava.
import { html, Icon, Check, cx, Sheet, Text, Seg, useDraft, foca } from './ui.js';
import { get, ui, write, cfg, openSheet, closeSheet, toast } from './store.js';
import { MON, today, addDays, ymd, fmt } from './dates.js';
import { ALL, brl, num, parseNum, progress, uid } from './model.js';
import { plain } from './leitor.js';
import { sunrise } from './fx.js';

const ANUAL = /iptu|ipva|licenciamento|seguro|matricul|material escolar|anuidade|imposto|irpf|13|decimo|ferias|natal|aniversario/, pl = (n, a, b) => `${n} ${n === 1 ? a : b}`;
const contas = (S, y) => Object.entries(S.raw.money).map(([id, l]) => ({ id, ...l })).filter(l => l.year === y).sort((a, b) => (a.at || 0) - (b.at || 0));
export const temAntes = S => { const L = [...Object.values(S.raw.money), ...S.goalsAll].map(x => x.year).filter(y => y < S.cfg.year); return L.length ? Math.max(...L) : 0; };
// Para que ano vale convidar: o seguinte, a partir de novembro; ou o atual, se o app ficou no ano que passou.
export function proximo(S, n = today()) { const y = +n.slice(0, 4), c = S.cfg.year, p = c < y ? y : c === y && n.slice(5) >= '11-01' ? c + 1 : 0; return p && S.cfg.vira !== p ? p : 0; }

const noAno = (d, y) => `${y}-${d.slice(5) === '02-29' ? '02-28' : d.slice(5)}`;
// Conquistada é a que a pessoa marcou, ou a que já chegou ao fim (12 livros de 12).
const fimDe = g => g.status === 'done' || (['number', 'steps', 'list', 'debts'].includes(g.kind) && progress(g) >= 1);
// A meta segue de onde parou. A que já foi conquistada recomeça do zero.
export function levaMeta({ id, ...g }, y, at) {
  const fim = fimDe(g), novo = { ...g, year: y, start: `${y}-01-01`, due: +g.due.slice(0, 4) >= y ? g.due : noAno(g.due, y), status: 'active', focus: !!g.focus && !fim, log: [], de: g.de || id, at };
  const soltos = (g.steps || []).filter(s => !s.done); novo.steps = (fim || !soltos.length ? g.steps || [] : soltos).map(s => ({ ...s, id: fim ? uid() : s.id, done: false }));
  if (g.kind === 'number') { novo.from = fim ? g.from : g.now; novo.now = novo.from; }
  if (g.kind === 'freq') novo.marks = {};
  if (g.kind === 'list') { const falta = (g.items || []).filter(i => i.s !== 2); novo.items = (fim ? [] : falta).map(i => ({ ...i, id: uid() })); if (g.target > 0 && !fim) novo.target = Math.max(novo.items.length, g.target - ((g.items || []).length - falta.length)); }
  if (g.kind === 'debts') novo.debts = (g.debts || []).filter(d => d.v > 0).map(d => ({ ...d, v0: d.v }));
  return novo;
}
const ultimo = l => { const v = l.fx && l.vals ? (Array.isArray(l.vals) ? l.vals : Object.values(l.vals)).filter(x => x > 0).pop() : 0; return v || l.amount; };

export function Convite() {
  const S = get(), n = today(), p = proximo(S), v = S.cfg.virada; if (!p || (v?.y === p && n < v.ate)) return null; const ja = p <= +n.slice(0, 4), c = S.cfg.year;
  const depois = () => { foca('#conteudo'); cfg({ virada: { y: p, ate: ja ? addDays(n, 3) : addDays(n, 21) > `${p}-01-01` ? `${p}-01-01` : addDays(n, 21) } }); };
  return html`<section class="nudge"><div><h2>${ja ? `${p} chegou` : `Vamos preparar ${p}?`}</h2><p>${temAlgo(S, c) ? `Salário, contas e metas em aberto passam de ${c} para ${p} de uma vez. Você confere antes.` : `Leve o app para ${p}. O que está em ${c} continua guardado.`}</p></div><div class="row"><button class="btn dark" onClick=${() => temAlgo(S, c) ? openSheet('virada', { de: c, para: p }) : abre(p)}><${Icon} n="ano" s=${18}/>${temAlgo(S, c) ? `Levar para ${p}` : `Abrir ${p}`}</button><button class="mini" onClick=${depois}>Agora não</button></div></section>`;
}
export const temAlgo = (S, y) => contas(S, y).length > 0 || S.goalsAll.some(g => g.year === y && g.status !== 'dropped');
const palavras = (S, para, w) => ({ ...(S.cfg.words || {}), ...(S.cfg.words || !S.cfg.word ? {} : { [S.cfg.year]: S.cfg.word }), ...(w ? { [para]: w } : {}) });
const abre = p => { const S = get(); write([['settings', 'main', { ...(S.raw.settings.main || {}), year: p, vira: null, words: palavras(S, p) }]], `O app está em ${p}. Para rever ${S.cfg.year}, mude o ano em Ajustes.`); ui.month = ''; };
// Aparece em Dinheiro e Metas quando o ano está vazio e o anterior não.
export function DeAntes() { const S = get(), y = temAntes(S); return y ? html`<div class="note prev"><p><b>Em ${y} já havia contas ou metas.</b> Traga o que continua e só ajuste os valores.</p><button type="button" class="btn sm" onClick=${() => openSheet('virada', { de: y, para: S.cfg.year })}>Trazer de ${y}</button></div>` : null; }

// Tarefa aberta de uma meta que continua passa a valer para a meta nova.
const tarefas = (S, de, para) => S.tasksL.filter(t => t.goalId === de && !t.done).map(({ id, ...t }) => ['tasks', id, { ...t, goalId: para }]);
// Quem combinou a virada em novembro ainda andou com as metas até dezembro. Na hora da troca, cada uma é refeita de onde parou (`seg` é a meta de origem).
export function fechaVirada() {
  const S = get(), m = S.raw.settings.main || {}, L = S.goalsL.filter(g => g.seg), virou = m.vira && m.vira === S.cfg.year; if (!L.length && !virou) return; let fim = 0;
  const ops = L.flatMap(({ id, $, seg, ...g }) => { const a = S.goalsAll.find(x => x.id === seg); if (!a) return [['goals', id, g]]; if (fimDe(a) || a.status === 'dropped') { fim += a.status !== 'dropped'; return [['goals', id, null]]; } const { $: _, ...o } = a; return [['goals', id, levaMeta(o, S.cfg.year, g.at)], ...tarefas(S, seg, id)]; });
  write([...ops, ...(virou ? [['settings', 'main', { ...m, year: m.vira, vira: null, words: palavras(S, m.vira) }]] : [])]); if (virou) toast(`${S.cfg.year} começou.${fim ? ` ${pl(fim, 'meta foi conquistada', 'metas foram conquistadas')} antes da virada e ${fim === 1 ? 'ficou' : 'ficaram'} em ${S.cfg.year - 1}.` : ''}`);
}
export function ViradaSheet({ de, para }) {
  const S = get(), n = today(), cedo = n < `${para}-01-01`, muda = S.cfg.year !== para, C = contas(S, de), T = contas(S, para), jaC = l => T.some(t => t.kind === l.kind && plain(t.name) === plain(l.name)), jaG = g => S.goalsAll.some(x => x.year === para && (x.de === (g.de || g.id) || plain(x.title) === plain(g.title)));
  const G = S.goalsAll.filter(g => g.year === de && !['dropped'].includes(g.status) && !(fimDe(g) && g.kind === 'debts')), feitas = G.filter(fimDe).length;
  const [f, set] = useDraft(() => ({ on: Object.fromEntries([...C.filter(l => !jaC(l)).map(l => [l.id, l.kind === 'in' || l.months.length > 1 || !!l.fx || ANUAL.test(plain(l.name))]), ...G.filter(g => !jaG(g)).map(g => [g.id, g.status === 'active' && !fimDe(g)])]), v: {}, quando: cedo && muda ? 'jan' : 'ja', w: '' }));
  const val = l => f.v[l.id] != null ? parseNum(f.v[l.id]) : ultimo(l), ligado = x => !!f.on[x.id], vC = C.filter(l => ligado(l) && !jaC(l) && val(l) > 0), vG = G.filter(g => ligado(g) && !jaG(g)), tog = id => set({ on: { ...f.on, [id]: !f.on[id] } });
  const save = () => {
    const at = Date.now(), agora = muda && f.quando === 'ja', ops = [
      ...vC.map((l, i) => { const { id, vals, dayAt, ...x } = l, v = val(l), igual = vals && !l.fx && Math.abs(v - l.amount) < .01; const sempre = l.fx && l.months.length && l.months[0] + l.months.length === 12; return ['money', uid() + 'c' + i, { ...x, ...(sempre ? { months: ALL } : {}), ...(igual ? { vals } : {}), amount: v, year: para, ...(l.day ? { dayAt: today() } : {}), at: at + i }]; }),
      ...vG.flatMap((g, i) => { const id = uid() + 'g' + i, n = levaMeta(g, para, at + i); return agora || !muda ? [['goals', id, n], ...tarefas(S, g.id, id)] : [['goals', id, fimDe(g) ? n : { ...n, seg: g.id }]]; }),
      ...(muda ? [['settings', 'main', { ...(S.raw.settings.main || {}), ...(agora ? { year: para, vira: null } : { vira: para }), words: palavras(S, para, f.w.trim()) }]] : f.w.trim() ? [['settings', 'main', { ...(S.raw.settings.main || {}), words: palavras(S, para, f.w.trim()) }]] : [])];
    if (ops.length) write(ops, `${[vC.length && pl(vC.length, 'linha de dinheiro', 'linhas de dinheiro'), vG.length && pl(vG.length, 'meta', 'metas')].filter(Boolean).join(' e ') || 'Tudo certo'}${vC.length + vG.length ? ` em ${para}` : ''}.${muda ? agora ? ` O app já está em ${para}.` : ` O app muda para ${para} sozinho em 1º de janeiro.` : ''}`);
    closeSheet(); if (agora) { ui.month = ''; location.hash = 'hoje'; sunrise(); window.scrollTo(0, 0); }
  };
  const grupo = (t, L, ja, linha, dica) => { const X = L.filter(x => !ja(x)), k = X.filter(ligado).length; return L.length ? html`<section><div class="sh"><h3>${t}</h3>${X.length > 1 ? html`<button type="button" class="mini" onClick=${() => set({ on: { ...f.on, ...Object.fromEntries(X.map(x => [x.id, k < X.length])) } })}>${k < X.length ? 'Marcar todas' : 'Desmarcar todas'}</button>` : null}</div>${dica ? html`<p class="soft">${dica}</p>` : null}<ul class="prop tz md">${L.map(x => ja(x) ? html`<li key=${x.id} class="off"><span class="okt"><${Icon} n="ok" s=${18}/></span><div><b>${x.name || x.title}</b><p>já está em ${para}</p></div></li>` : html`<li key=${x.id} class=${cx(!ligado(x) && 'off')}><${Check} on=${ligado(x)} label=${`Levar ${x.name || x.title}`} onClick=${() => tog(x.id)}/>${linha(x)}</li>`)}</ul></section>` : null; };
  const conta = l => html`<div><b>${l.name}</b><p>${l.months.length === 12 || l.fx ? 'todo mês' : l.months.length > 3 ? `${l.months.length} meses` : l.months.length ? `só em ${l.months.map(i => MON[i]).join(', ')}` : 'sem mês'}${l.day ? `, dia ${l.day}` : ''}</p></div><label class="vin">R$<input name=${'vir-' + l.id} inputmode="decimal" aria-label=${`Valor de ${l.name} em ${para}`} value=${f.v[l.id] ?? num(ultimo(l), ultimo(l) % 1 ? 2 : 0)} onInput=${e => set({ v: { ...f.v, [l.id]: e.target.value } })}/></label>`;
  const meta = g => html`<div><b>${g.title}</b><p>${fimDe(g) ? 'conquistada; marque para repetir do zero' : g.status === 'paused' ? 'em pausa' : g.kind === 'cap' ? 'limite por mês' : `${Math.round(progress(g) * 100)}% feito, segue de onde parou`}</p></div>`;
  return html`<${Sheet} wide title=${`De ${de} para ${para}`} tone="jab" onSubmit=${save} foot=${html`<button class="btn">${vC.length + vG.length ? `Levar para ${para}` : muda ? f.quando === 'ja' ? `Abrir ${para}` : 'Combinado' : 'Pronto'}</button>`}>
    <p>${feitas ? `${pl(feitas, 'meta conquistada', 'metas conquistadas')} em ${de}. ` : ''}Escolha o que continua. Nada sai de ${de}: para rever, é só mudar o ano em Ajustes.</p>
    ${grupo('O que entra', C.filter(l => l.kind === 'in'), jaC, conta)}
    ${grupo('O que sai', C.filter(l => l.kind === 'out'), jaC, conta, 'Aluguel, escola e plano de saúde costumam mudar de valor. Ajuste o que já souber.')}
    ${grupo('Metas', [...G].sort((a, b) => fimDe(a) - fimDe(b)), jaG, meta)}
    ${!muda || !cedo ? null : html`<div class="fld wide"><span class="lb">Quando o app passa para ${para}?</span><${Seg} label="Quando o app passa para o novo ano" value=${f.quando} opts=${[['jan', 'Em 1º de janeiro'], ['ja', 'Agora']]} onChange=${v => set({ quando: v })}/><small>${f.quando === 'jan' ? `Até lá você continua em ${de}, com as contas do fim do ano na tela. A troca é sozinha.` : `As contas que ainda faltam em ${de} saem da tela até você voltar o ano em Ajustes.`}</small></div>`}
    <${Text} label=${`Palavra de ${para} (opcional)`} value=${f.w} onInput=${v => set({ w: v })} placeholder="Leveza"/>
    <p class="soft">Hábitos, sonhos, limites, listas, prazos, agenda e feriados já seguem sozinhos.</p><//>`;
}
