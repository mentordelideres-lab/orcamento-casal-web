import { html, useState, useRef, useEffect, Icon, IconBtn, cx, Sheet, Text, Pick, Seg, Field, AreaPick, useDraft, Task } from './ui.js';
import { get, env, ui, ping, put, patch, cfg, write, closeSheet, openSheet, raio, toast, dump, restore, wipe, enterDemo, irFerias } from './store.js';
import { today, addDays, fmt, rel, cap, parseQuick, ymd } from './dates.js';
import { uid, hm, parseNum } from './model.js';
import { clock, mins } from './agenda.js';
import { APP, appName } from './nome.js';
import { addTask } from './pages/hoje.js';
import { demoData } from './demo.js';
import { cashLine, dateLine } from './leitor.js';
import { temAlgo, temAntes } from './virada.js';

export function TaskSheet({ id }) {
  const S = get(), t = S.tasksL.find(x => x.id === id), [f, set] = useDraft(() => ({ ...t })); if (!t) return null;
  const save = () => { if (!f.title.trim()) return; const { id: _, ...d } = f; put('tasks', id, { ...d, done: t.done, doneAt: t.doneAt || null, title: f.title.trim(), date: f.date || null, time: f.time || null }); closeSheet(); };
  const now = today(), quick = [[now, 'Hoje'], [addDays(now, 1), 'Amanhã'], [addDays(now, 7), 'Em 7 dias'], ['', 'Sem data']];
  return html`<${Sheet} title="Tarefa" tone="ceu" onSubmit=${save} foot=${html`<button type="button" class="btn ghost danger" onClick=${() => { put('tasks', id, null, 'Tarefa apagada.'); closeSheet(); }}>Apagar</button><button class="btn">Salvar</button>`}>
    <${Text} wide label="O que fazer" value=${f.title} onInput=${v => set({ title: v })}/>
    <div class="chips">${quick.map(([v, n]) => html`<button type="button" class=${cx('chip', (f.date || '') === v && 'on')} onClick=${() => set({ date: v || null })}>${n}</button>`)}</div>
    <div class="g2"><${Text} label="Dia" type="date" value=${f.date || ''} onInput=${v => set({ date: v || null })}/><${Text} label="Hora" type="time" value=${f.time || ''} onInput=${v => set({ time: v || null })}/></div>
    <${Field} label="Quanto tempo leva" wide><${Seg} label="Duração" value=${f.mins || 30} opts=${[[15, '15min'], [30, '30min'], [60, '1h'], [120, '2h']]} onChange=${v => set({ mins: v })}/><//>
    <${Pick} wide label="Faz parte da meta" value=${f.goalId || ''} opts=${[['', 'Nenhuma'], ...S.goalsL.map(g => [g.id, g.title])]} onChange=${v => set({ goalId: v || null, stepId: v === t.goalId ? t.stepId : null, area: S.goalsL.find(g => g.id === v)?.area || f.area })}/>
    ${f.goalId ? null : html`<${AreaPick} value=${f.area} onChange=${v => set({ area: v })}/>`}<${Text} area wide rows=${2} label="Anotações" value=${f.note} onInput=${v => set({ note: v })}/><//>`;
}
export function EventSheet({ id, preset }) {
  const S = get(), e = id && S.eventsL.find(x => x.id === id), n = today(), y0 = ymd(S.cfg.year, 0, 1), base = n > y0 ? n : y0, [err, setErr] = useState('');
  const [f, set] = useDraft(() => e ? { ...e } : { title: '', start: base, end: base, kind: 'compromisso', time: '', note: '', ...preset });
  const save = () => { if (!f.title.trim()) return setErr('Dê um nome.'); if (!f.start) return setErr('Escolha a data.'); const { id: _, hint, ...d } = f; put('events', id || uid(), { ...d, title: f.title.trim(), end: f.end && f.end >= f.start ? f.end : f.start }, 'Marcado no ano.'); closeSheet(); };
  return html`<${Sheet} title=${id ? 'Editar evento' : f.hint ? `Planejar ${f.hint}` : 'Marcar no ano'} tone="jab" onSubmit=${save} foot=${html`${id ? html`<button type="button" class="btn ghost danger" onClick=${() => { put('events', id, null, 'Evento apagado.'); closeSheet(); }}>Apagar</button>` : null}${err ? html`<span class="err" role="alert">${err}</span>` : null}<button class="btn">Salvar</button>`}>
    <${Text} wide label="O que é" value=${f.title} onInput=${v => set({ title: v })} placeholder="Praia, aniversário, congresso…"/>
    <${Seg} label="Tipo" value=${f.kind} opts=${[['compromisso', 'Compromisso'], ['viagem', 'Viagem'], ['ferias', 'Férias'], ['aniversario', 'Aniversário']]} onChange=${v => set({ kind: v })}/>
    <div class="g2"><${Text} label="Começa" type="date" value=${f.start} onInput=${v => set({ start: v, end: f.end < v ? v : f.end })}/><${Text} label="Termina" type="date" min=${f.start} value=${f.end} onInput=${v => set({ end: v })}/></div>
    <${Text} label="Hora (opcional)" type="time" value=${f.time || ''} onInput=${v => set({ time: v })}/><${Text} area wide rows=${2} label="Anotações" value=${f.note} onInput=${v => set({ note: v })}/><//>`;
}

const PAGES = [['hoje', 'Hoje'], ['semana', 'Semana'], ['ano', 'Ano'], ['metas', 'Metas'], ['habitos', 'Hábitos'], ['dinheiro', 'Dinheiro'], ['listas', 'Listas e prazos'], ['visao', 'Visão'], ['diario', 'Diário']];
const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export function QuickSheet({ date, time }) {
  const S = get(), [f, set] = useDraft(() => ({ q: '' })), q = norm(f.q.trim()), dl = dateLine(f.q.trim(), 'past'), cl = time ? null : cashLine(dl.t), gx = cl?.sure && cl.v > 0 ? cl : null, p0 = f.q.trim() ? parseQuick(f.q) : null, p = p0 && { ...p0, date: p0.date || date || null, time: p0.time || time || null }, hit = s => norm(s || '').includes(q);
  const go = h => { closeSheet(); location.hash = h; }, res = q.length < 2 ? [] : [
    ...(hit('Férias, sugestão de datas') ? [['aviao', 'Sugestão de férias', 'Abrir', () => { closeSheet(); irFerias(); }]] : []),
    ...PAGES.filter(x => hit(x[1])).map(x => ['seta', x[1], 'Abrir página', () => go(x[0])]),
    ...S.goalsL.filter(g => hit(g.title)).map(g => ['meta', g.title, 'Meta', () => openSheet('goal', { id: g.id })]),
    ...S.tasksL.filter(t => hit(t.title)).slice(0, 6).map(t => [t.done ? 'ok' : 'relogio', t.title, t.date ? fmt.short(t.date) : 'sem data', () => openSheet('task', { id: t.id })]),
    ...S.eventsL.filter(e => hit(e.title)).map(e => ['agendar', e.title, fmt.short(e.start), () => openSheet('event', { id: e.id })]),
    ...S.cal.filter(e => e.e >= today() && hit(e.t)).slice(0, 5).map(e => ['agendar', e.t, fmt.short(e.s), () => openSheet('cal', { id: e.id })]),
    ...S.careL.filter(c => hit(c.name)).map(c => ['relogio', c.name, `vence ${rel(c.due)}`, () => openSheet('care', { id: c.id })]),
    ...S.listsL.flatMap(l => l.items.filter(i => hit(i.text)).map(i => ['lista', i.text, l.name, () => go('listas')])),
  ].slice(0, 9);
  return html`<${Sheet} title=${time ? `${cap(date === today() ? 'hoje' : fmt.wdl(date))}, às ${clock(mins(time))}` : 'Anotar ou buscar'} tone="jab" onSubmit=${() => { if (p) { addTask(f.q, { date, time }); closeSheet(); } }}>
    <div class="qk"><input id="rapido" name="rapido" autocomplete="off" autofocus aria-label="Anotar tarefa ou buscar" placeholder=${time ? 'O que você quer fazer?' : 'Ex.: pagar IPTU dia 10 15min'} value=${f.q} onInput=${e => set({ q: e.target.value })}/></div>
    ${p ? html`<button class="qa"><${Icon} n="mais"/><span><b>${p.title}</b><small>${[p.date ? cap(rel(p.date)) + ', ' + fmt.short(p.date) : 'Sem data', p.time, hm(p.mins || 30)].filter(Boolean).join(', ')}</small></span><i>Adicionar</i></button>${gx ? html`<button type="button" class="qa gx" onClick=${() => openSheet('gasto', { preset: { t: cap(gx.t), v: String(gx.v).replace('.', ','), ...(dl.d ? { d: dl.d } : {}) } })}><${Icon} n="dinheiro"/><span><b>${cap(gx.t)}</b><small>Anotar como gasto de ${gx.v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</small></span><i>Anotar</i></button>` : null}` : html`<p class="soft">Escreva do seu jeito: “dentista sexta 14h”, “ligar para o banco amanhã 15min”.</p>`}
    ${res.length ? html`<ul class="qr">${res.map(([i, t, s, fn]) => html`<li><button type="button" onClick=${fn}><${Icon} n=${i}/><span>${t}</span><small>${s}</small></button></li>`)}</ul>` : null}<//>`;
}

export function saveFile(name, text, type) {
  if (env.downloads) return env.downloads.save({ filename: name, data: new Blob([text], { type }) }).then(() => toast('Arquivo salvo.')).catch(() => toast('O arquivo não foi salvo.'));
  if (env.cloud || window.claude?.use) return navigator.clipboard.writeText(text).then(() => toast('Conteúdo copiado. Cole em um arquivo de texto.')).catch(() => toast('Não consegui copiar.'));
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
// Retira a autorização: apaga humor, sono e energia de todos os dias. O texto do diário fica.
const semSaude = () => { const S = get(), { saude, ...m } = S.raw.settings.main || {}; write([['settings', 'main', m], ...Object.entries(S.days).filter(([, d]) => d.mood != null || d.sleep != null || d.energy != null).map(([k, { mood, sleep, energy, ...d }]) => ['days', k, Object.keys(d).length ? d : null])], 'Autorização retirada e registros apagados.'); };
export function SettingsSheet() {
  const S = get(), [f, set] = useDraft(() => ({ name: S.cfg.name, year: S.cfg.year, w: S.cfg.capWeek, e: S.cfg.capWeekend, areas: Object.fromEntries(S.areas.map(a => [a.id, a.name])), sure: false })), inp = useRef(), y = new Date().getFullYear();
  const save = () => { cfg({ name: f.name.trim(), year: +f.year, capWeek: +f.w, capWeekend: +f.e, areas: f.areas, ...(+f.year === S.cfg.year ? {} : { vira: null, ...(S.cfg.words || !S.cfg.word ? {} : { words: { [S.cfg.year]: S.cfg.word } }) }) }); closeSheet(); toast('Ajustes salvos.'); if (+f.year > S.cfg.year && temAlgo(S, S.cfg.year) && !temAlgo(S, +f.year)) raio('virada', { de: S.cfg.year, para: +f.year }); };
  const caps = [60, 120, 180, 240, 300, 360, 480].map(n => [String(n), hm(n)]);
  const where = { cloud: 'Tudo é salvo na sua conta e aparece em qualquer aparelho. Só você vê.', local: 'Tudo é salvo só neste navegador. Faça um backup de vez em quando.', demo: 'Você está no exemplo. Nada é salvo.' }[env.mode];
  return html`<${Sheet} wide title="Ajustes" tone="jab" onSubmit=${save} foot=${html`<button class="btn">Salvar ajustes</button>`}>
    <div class="g2"><${Text} label="Seu nome ou apelido" value=${f.name} onInput=${v => set({ name: v })}/><${Pick} label="Ano do plano" value=${f.year} opts=${[...new Set([y - 1, y, y + 1, y + 2, S.cfg.year])].sort().map(n => [n, n])} onChange=${v => set({ year: +v })}/></div>${S.cfg.vira > S.cfg.year ? html`<div class="note prev"><p>O app passa para ${S.cfg.vira} sozinho em 1º de janeiro.</p><button type="button" class="btn sm" onClick=${() => openSheet('virada', { de: S.cfg.year, para: S.cfg.vira })}>Rever o que vai</button></div>` : temAntes(S) && +f.year === S.cfg.year ? html`<button type="button" class="mini" onClick=${() => openSheet('virada', { de: temAntes(S), para: S.cfg.year })}>Trazer contas e metas de ${temAntes(S)}</button>` : null}
    <div class="g2"><${Pick} label="Tempo livre em dia útil" value=${f.w} opts=${caps} onChange=${v => set({ w: +v })}/><${Pick} label="Tempo livre no fim de semana" value=${f.e} opts=${caps} onChange=${v => set({ e: +v })}/></div><p class="soft">O app avisa quando um dia tem mais tarefas do que cabe nesse tempo.</p>
    <div class="chips"><button type="button" class="btn sm ghost" onClick=${() => openSheet('agendas')}><${Icon} n="agendar" s=${16}/>Agendas e expediente</button><button type="button" class="btn sm ghost" onClick=${() => openSheet('feriados')}><${Icon} n="bandeira" s=${16}/>Cidade e feriados</button><button type="button" class="btn sm ghost" onClick=${() => openSheet('trazer')}><${Icon} n="baixar" s=${16}/>Trazer listas e gastos</button></div>
    <details><summary>Nomes das áreas da vida</summary><div class="g2">${S.areas.map(a => html`<${Text} key=${a.id} label=${a.id === 'proposito' ? 'Propósito' : a.name} value=${f.areas[a.id]} onInput=${v => set({ areas: { ...f.areas, [a.id]: v } })}/>`)}</div></details>
    ${env.site && env.NaTela ? html`<${env.NaTela}/>` : null}<h3>Seus dados</h3><p class="soft">${where}</p><div class="chips"><button type="button" class="btn sm ghost" onClick=${() => saveFile(`realizario-${today()}.json`, JSON.stringify(dump()), 'application/json')}><${Icon} n="baixar" s=${16}/>Fazer backup</button><button type="button" class="btn sm ghost" onClick=${() => inp.current.click()}><${Icon} n="subir" s=${16}/>Restaurar backup</button><button type="button" class="btn sm ghost" onClick=${() => openSheet('avisos')}><${Icon} n="agendar" s=${16}/>Levar datas e avisos para minha agenda</button>${env.mode === 'demo' ? null : html`<button type="button" class="btn sm ghost" onClick=${() => { closeSheet(); enterDemo(demoData(S.cfg.year)); location.hash = 'hoje'; }}><${Icon} n="olho" s=${16}/>Ver exemplo preenchido</button>`}</div>
    <input ref=${inp} id="restaurar" aria-label="Arquivo de backup" type="file" accept=".json,application/json" hidden onChange=${async e => { try { restore(JSON.parse(await e.target.files[0].text())); closeSheet(); } catch (x) { toast(`Este arquivo não é um backup do ${appName(S)}.`); } }}/>
    ${env.mode === 'demo' ? null : f.sure ? html`<div class="note warn"><p><b>Apagar todo o plano?</b> Metas, hábitos, diário e fotos somem do app.</p><div class="row"><button type="button" class="btn sm danger" onClick=${() => { wipe(); closeSheet(); }}>Apagar tudo</button><button type="button" class="btn sm ghost" onClick=${() => set({ sure: false })}>Cancelar</button></div></div>` : html`<button type="button" class="mini" onClick=${() => set({ sure: true })}>Apagar todos os dados</button>`}
    ${env.site && S.cfg.saude ? html`<div class="note"><p>Você autorizou guardar humor, sono e energia em ${fmt.shortY(S.cfg.saude)}.</p><button type="button" class="mini" onClick=${() => { semSaude(); closeSheet(); }}>Retirar e apagar esses registros</button></div>` : null}
    <p class="soft">${env.site ? html`<a href="../termos.html" target="_blank" rel="noopener">Termos e privacidade</a> · ` : null}<button type="button" class="link in" onClick=${() => openSheet('licencas')}>Licenças</button></p><//>`;
}
export function LicencasSheet() {
  const [t, set] = useState(null); useEffect(() => { fetch('licencas.txt').then(r => r.ok ? r.text() : Promise.reject()).then(set, () => set('Não consegui abrir agora. Tente de novo.')); }, []);
  return html`<${Sheet} wide title="Licenças" tone="jab">${t ? html`<pre class="lic" tabindex="0">${t}</pre>` : html`<p class="soft" role="status">Carregando…</p>`}<//>`;
}
export function MoreSheet() {
  return html`<${Sheet} title="Mais" tone="jab"><ul class="more">${['metas', 'habitos', 'ano', 'listas', 'visao', 'diario'].map(k => PAGES.find(p => p[0] === k)).map(([h, t]) => html`<li><a href=${'#' + h} onClick=${closeSheet}><${Icon} n=${{ listas: 'lista', habitos: 'habito', metas: 'meta' }[h] || h} s=${24}/>${t}</a></li>`)}<li><button type="button" onClick=${() => openSheet('trazer')}><${Icon} n="baixar" s=${24}/>Trazer de fora</button></li><li><button type="button" onClick=${() => openSheet('zap')}><${Icon} n="celular" s=${24}/>WhatsApp e avisos</button></li><li><button type="button" onClick=${() => openSheet('agendas')}><${Icon} n="agendar" s=${24}/>Agendas</button></li><li><button type="button" onClick=${() => openSheet('feriados')}><${Icon} n="bandeira" s=${24}/>Feriados</button></li><li><button type="button" onClick=${() => openSheet('settings')}><${Icon} n="ajustes" s=${24}/>Ajustes</button></li><li><button type="button" onClick=${() => openSheet('guia')}><${Icon} n="caderno" s=${24}/>Guia</button></li>${env.conta ? html`<li><button type="button" onClick=${() => openSheet('ajuda')}><${Icon} n="carta" s=${24}/>Ajuda</button></li><li><button type="button" onClick=${() => openSheet('conta')}><${Icon} n="pessoa" s=${24}/>Minha conta</button></li>` : null}</ul><//>`;
}
