import { html, useState, Icon, cx, Dial, Text } from './ui.js';
import { get, write, ui, ping, env, cfg, enterDemo, irFerias } from './store.js';
import { CityPick, Google, FileButton, aoVivo } from './conexoes.js';
import { TrazerBtn, misturado, lerFoto } from './entrada.js';
import { adiante, nameM, step } from './contas.js';
import { parcelas } from './parcelas.js';
import { icsCals } from './agenda.js';
import { appName } from './nome.js';
import { sunrise } from './fx.js';
import { areaOf } from './leitor.js';
import { TEMPLATES, WORDS, goalFrom, goalDe, metaDe, uid, habitPlan, brl } from './model.js';
import { today, ymd, diff, cap } from './dates.js';
import { demoData } from './demo.js';

// Rascunho do começo: fica em memória e no snapshot da página.
export const start = { step: 0, name: '', word: '', goals: [], own: [], habits: [] };
// O que a pessoa montou na página de venda, antes de criar a conta. É dado de fora: só entra o que confere.
let veio;
function daPagina() {
  if (veio !== undefined) return veio; veio = null; if (!window.REALIZARIO || env.mode !== 'cloud') return null;
  try {
    const d = JSON.parse(localStorage.getItem('rz:comeco') || 'null'); if (!d || Date.now() - d.em > 30 * 864e5) return null;
    const c = d.cidade, cid = c && /^\d{7}$/.test(c.id) && /^[A-Z]{2}$/.test(c.uf) && typeof c.name === 'string' && /^[\w+|\-\s\p{L}.'’,()/ªº]*$/u.test(c.rules || '') ? { id: c.id, name: c.name.slice(0, 60), uf: c.uf, rules: (c.rules || '').slice(0, 600), role: 'moro' } : null;
    const metas = (Array.isArray(d.metas) ? d.metas : []).map(t => TEMPLATES.findIndex(x => x.title === t)).filter(i => i >= 0).slice(0, 5), v = Math.round(+d.juntar) || 0;
    veio = { cid, metas, juntar: v >= 100 && v <= 1e6 ? v : 0, texto: typeof d.texto === 'string' ? d.texto.slice(0, 20000) : '', nome: typeof d.nome === 'string' ? d.nome.slice(0, 40) : '',
      ferias: Number.isInteger(d.ferias?.total) && d.ferias.total >= 5 && d.ferias.total <= 30 ? { total: d.ferias.total, modo: d.ferias.modo === 'uteis' ? 'uteis' : 'corridos', partes: [1, 2, 3].includes(d.ferias.partes) ? d.ferias.partes : 1 } : null };
    start.goals = metas; if (veio.nome && !start.name) start.name = veio.nome;
  } catch (e) { /* começa do zero */ }
  return veio;
}
const limpa = ({ area, due, ...m }, y) => ({ ...m, ...(area ? { area } : {}), ...(due && due.slice(0, 4) === String(y) ? { due } : {}) });
const pl = (n, a, b) => n ? `${n} ${n === 1 ? a : b}` : '';
// O que o extrato já conta sobre os próximos meses.
function frente(S) { const n = today().slice(0, 7), P = parcelas(S), L = [1, 2, 3, 4, 5, 6].map(i => adiante(S, step(n, i), P)).filter(x => x.total > 0), top = Math.max(1, ...L.map(x => x.total)); if (!L.length) return null; const p = L.reduce((a, x) => x.total > a.total ? x : a); return html`<div class="adi0"><p><b>${cap(nameM(p.m))}</b> é o mês com mais dinheiro já comprometido: <b>${brl(p.total)}</b>.</p><ul>${L.map(x => html`<li key=${x.m}><span>${cap(nameM(x.m))}</span><i style=${{ width: `${x.total / top * 100}%` }}></i><b>${brl(x.total)}</b></li>`)}</ul></div>`; }
const got = S => [pl(S.listsL.reduce((a, l) => a + l.items.length, 0), 'item em listas', 'itens em listas'), pl(S.tasksL.length, 'tarefa', 'tarefas'), pl(Object.values(S.spend).reduce((a, m) => a + (m.rows?.length || 0), 0), 'lançamento de gastos', 'lançamentos de gastos'), pl(S.moneyL.length, 'conta no plano', 'contas no plano'), pl(S.careL.length, 'prazo', 'prazos'), pl(S.goalsL.length, 'meta', 'metas'), pl(S.habitsL.length, 'hábito', 'hábitos')].filter(Boolean);
export function Inicio() {
  const V = daPagina(), S = get(), y = S.cfg.year, [, tick] = useState(0), set = p => { Object.assign(start, p); tick(n => n + 1); }, s = start, [own, setOwn] = useState('');
  const tpl = S.areas.flatMap(a => TEMPLATES.map((t, i) => ({ ...t, i })).filter(t => t.area === a.id).slice(0, 2)), hab = TEMPLATES.map((t, i) => ({ ...t, i })).filter(t => t.habit && s.goals.includes(t.i)), habs = hab.length ? hab : TEMPLATES.map((t, i) => ({ ...t, i })).filter(t => t.habit).slice(0, 6);
  const tog = (k, v) => set({ [k]: s[k].includes(v) ? s[k].filter(x => x !== v) : [...s[k], v] }), addOwn = () => { if (own.trim()) { set({ own: [...s.own, own.trim()] }); setOwn(''); } };
  const finish = () => {
    const ops = [['settings', 'main', { ...(S.raw.settings.main || {}), name: s.name.trim(), word: s.word.trim(), year: y, onboarded: true, desde: today(), ...(V?.ferias ? { ferias: V.ferias } : {}) }]], ids = {}; let n = 0;
    s.goals.forEach(i => { ids[i] = uid() + n; ops.push(['goals', ids[i], { ...goalFrom(TEMPLATES[i], y), focus: n < 3, at: Date.now() + n++ }]); });
    s.own.forEach(t => ops.push(['goals', uid() + n, { ...goalDe({ area: areaOf(t), ...limpa(metaDe(t, today()), y) }, y), focus: n < 3, at: Date.now() + n++ }]));
    s.habits.forEach(i => ops.push(['habits', uid() + n, { ...TEMPLATES[i].habit, area: TEMPLATES[i].area, goalId: ids[i] || '', start: today(), at: Date.now() + n++ }]));
    if (V?.juntar) ops.push(['goals', uid() + n, { ...goalFrom({ title: `Juntar ${V.juntar.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })}`, area: 'dinheiro', way: 'di-juntar', kind: 'number', unit: 'R$', target: V.juntar }, y), focus: n < 3, at: Date.now() + n++ }]);
    if (V?.ferias) ops.push(['tasks', uid() + n++, { title: 'Escolher as datas das minhas férias', date: today(), time: null, mins: 10, done: false, top: false, area: '', goalId: null, stepId: null, note: 'Abra Ano e toque em Férias.', at: Date.now() }]);
    if (V) { try { localStorage.removeItem('rz:comeco'); } catch (e) { /* segue */ } if (V.texto) setTimeout(() => misturado(V.texto), 900); }
    write(ops); sunrise(); ui.page = 'hoje'; location.hash = 'hoje'; window.scrollTo(0, 0); if (V?.ferias && !V.texto) setTimeout(irFerias, 700); // veio pelas férias: mostra as datas
  };
  const steps = [
    () => html`<div class="i0"><${Dial} tall=${640} sel=${diff(today(), ymd(y, 0, 1)) > 0 ? ymd(y, 0, 1) : today()} onPick=${() => {}}><h1>${appName(S)} ${y}</h1><p class="sub">O calendário do que você vai realizar: metas, rotina, dinheiro e o que mais importa.</p>
      <form onSubmit=${e => { e.preventDefault(); if (V?.cid && !S.cfg.places.length) cfg({ places: [V.cid] }); set({ step: 1 }); }}><input id="nome" name="nome" autocomplete="given-name" aria-label="Seu nome" placeholder="Seu nome ou apelido" value=${s.name} onInput=${e => set({ name: e.target.value })}/><button class="btn sun">Começar</button></form>${V && (V.cid || V.metas.length || V.juntar || V.texto || V.ferias) ? html`<p class="got" style="justify-content:center"><${Icon} n="ok" s=${18}/>Já está aqui: ${[V.cid?.name, pl(V.metas.length + (V.juntar ? 1 : 0), 'meta', 'metas'), V.ferias && `${V.ferias.total} dias de férias`, V.texto && 'a lista que você colou'].filter(Boolean).join(', ')}.</p>` : null}<button class="link" onClick=${() => { enterDemo(demoData(y)); location.hash = 'hoje'; }}>Ver um exemplo preenchido</button><//></div>`,
    () => html`<h1>Comece pelo que já existe</h1><p class="sub">Escolha um para começar. Dá para trazer o resto quando quiser.</p>
      <div class="two3"><section class="prim"><h2>Seu dinheiro</h2><p class="soft">Traga um extrato ou uma fatura e veja em que mês o dinheiro aperta.</p><div class="row"><${TrazerBtn} to="gasto" cls="btn sun">Trazer extrato ou fatura<//></div>${frente(S)}</section><section><h2>Onde você vive</h2><${CityPick} dark/></section><section><h2>Sua agenda</h2><${Google} compact/>${icsCals(S.raw.agenda).map(c => html`<p class="got" style="justify-content:center"><${Icon} n="ok" s=${18}/>${c.name}: ${c.n} compromissos</p>`)}<div class="row"><${FileButton} cls="btn line"><${Icon} n="celular" s=${18}/>${aoVivo() ? 'Trazer arquivo do iPhone (.ics)' : 'Trazer arquivo da agenda'}<//></div><p class="sub sm">O app só lê, nunca muda a sua agenda. Dá para fazer isso depois, em Agendas.</p></section><section><h2>Suas listas</h2><p class="soft">${lerFoto() ? 'Foto, bloco' : 'Bloco'} de notas, planilha, Todoist, Trello. Cole do jeito que está: cada linha vai para o lugar dela.</p><div class="row"><${TrazerBtn} cls="btn line">Trazer o que já tenho<//></div>${got(S).map(t => html`<p class="got" style="justify-content:center"><${Icon} n="ok" s=${18}/>${t}</p>`)}</section></div>`,
    () => html`<h1>Se ${y} fosse uma palavra, qual seria?</h1><p class="sub">Ela ajuda nas decisões pequenas. Dá para trocar depois.</p><input class="bigword" name="palavra" autocomplete="off" aria-label="Palavra do ano" placeholder="Escreva aqui" value=${s.word} onInput=${e => set({ word: e.target.value })}/><div class="chips">${WORDS.map(w => html`<button class=${cx('chip', s.word === w && 'on')} onClick=${() => set({ word: w })}>${w}</button>`)}</div>`,
    () => html`<h1>O que você quer fazer acontecer?</h1><p class="sub">Escolha até cinco. As três primeiras entram em foco. Tudo pode ser editado.</p><form class="ownf" onSubmit=${e => { e.preventDefault(); addOwn(); }}><input name="minha-meta" autocomplete="off" aria-label="Escrever minha meta" placeholder="Escrever a minha…" value=${own} onInput=${e => setOwn(e.target.value)}/><button class="btn sun">Adicionar</button></form>
      <div class="picks">${s.own.map(t => html`<button class="pk on" onClick=${() => set({ own: s.own.filter(x => x !== t) })}><b>${t}</b><small>Sua meta</small><${Icon} n="ok"/></button>`)}${tpl.map(t => html`<button class=${cx('pk', s.goals.includes(t.i) && 'on')} aria-pressed=${s.goals.includes(t.i) ? 'true' : 'false'} style=${{ '--c': `var(--d-${t.area})` }} onClick=${() => tog('goals', t.i)}><b>${t.title}</b><small>${S.areas.find(a => a.id === t.area).name}</small><${Icon} n="ok"/></button>`)}</div>`,
    () => html`<h1>Que hábitos pequenos puxam isso?</h1><p class="sub">Comece com um ou dois. Cada um tem uma versão mínima para os dias ruins.</p><div class="picks">${habs.map(t => html`<button class=${cx('pk', s.habits.includes(t.i) && 'on')} aria-pressed=${s.habits.includes(t.i) ? 'true' : 'false'} style=${{ '--c': `var(--d-${t.area})` }} onClick=${() => tog('habits', t.i)}><b>${t.habit.title}</b><small>${habitPlan(t.habit)}. No mínimo: ${t.habit.min.toLowerCase()}</small><${Icon} n="ok"/></button>`)}</div>`,
  ];
  const last = s.step === steps.length - 1;
  return html`<main class=${cx('inicio', s.step && 'q')}>${s.step ? html`<div class=${cx('iw', s.back && 'back')} key=${s.step}>${steps[s.step]()}</div><nav class="inav" aria-label="Passos do começo"><button class="btn line" onClick=${() => set({ step: s.step - 1, back: true })}>Voltar</button><div class="prog" role="img" aria-label=${`Passo ${s.step} de ${steps.length - 1}`}>${steps.slice(1).map((_, i) => i + 1).map(i => html`<i class=${i <= s.step ? 'on' : ''}></i>`)}</div><button class="btn sun" onClick=${() => { if (own.trim() && s.step === 3) addOwn(); if (last) return finish(); set({ step: s.step + 1, back: false }); window.scrollTo(0, 0); }}>${last ? 'Abrir meu ano' : 'Continuar'}</button></nav>` : steps[0]()}</main>`;
}
