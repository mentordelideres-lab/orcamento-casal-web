import { html, useState, Icon, cx, Dial, Text } from './ui.js';
import { get, write, ui, ping, env, cfg, enterDemo } from './store.js';
import { WheelSliders } from './pages/visao.js';
import { CityPick, Google, FileButton } from './conexoes.js';
import { TrazerBtn, misturado } from './trazer.js';
import { icsCals } from './agenda.js';
import { appName } from './nome.js';
import { sunrise } from './fx.js';
import { TEMPLATES, WORDS, goalFrom, uid, areaColor, habitPlan } from './model.js';
import { today, ymd, diff, addDays } from './dates.js';
import { quandoPedir } from './ferias.js';
import { demoData } from './demo.js';

// Rascunho do começo: fica em memória e no snapshot da página.
export const start = { step: 0, name: '', word: '', wheel: {}, goals: [], own: [], habits: [] };
// O que a pessoa montou na página de venda, antes de criar a conta. É dado de fora: só entra o que confere.
let veio;
function daPagina() {
  if (veio !== undefined) return veio; veio = null; if (!window.REALIZARIO || env.mode !== 'cloud') return null;
  try {
    const d = JSON.parse(localStorage.getItem('rz:comeco') || 'null'); if (!d || Date.now() - d.em > 30 * 864e5) return null;
    const c = d.cidade, cid = c && /^\d{7}$/.test(c.id) && /^[A-Z]{2}$/.test(c.uf) && typeof c.name === 'string' && /^[\w+|\-\s\p{L}.'’,()/ªº]*$/u.test(c.rules || '') ? { id: c.id, name: c.name.slice(0, 60), uf: c.uf, rules: (c.rules || '').slice(0, 600), role: 'moro' } : null;
    const metas = (Array.isArray(d.metas) ? d.metas : []).map(t => TEMPLATES.findIndex(x => x.title === t)).filter(i => i >= 0).slice(0, 5), v = Math.round(+d.juntar) || 0;
    veio = { cid, metas, juntar: v >= 100 && v <= 1e6 ? v : 0, texto: typeof d.texto === 'string' ? d.texto.slice(0, 20000) : '', nome: typeof d.nome === 'string' ? d.nome.slice(0, 40) : '',
      ferias: (Array.isArray(d.ferias) ? d.ferias : []).filter(x => [x?.start, x?.end].every(s => /^20\d\d-(0[1-9]|1[0-2])-([0-2]\d|3[01])$/.test(s)) && x.start <= x.end && x.end <= addDays(x.start, 60)).slice(0, 3).map(x => ({ start: x.start, end: x.end })) };
    start.goals = metas; if (veio.nome && !start.name) start.name = veio.nome;
  } catch (e) { /* começa do zero */ }
  return veio;
}
const pl = (n, a, b) => n ? `${n} ${n === 1 ? a : b}` : '';
const got = S => [pl(S.listsL.reduce((a, l) => a + l.items.length, 0), 'item em listas', 'itens em listas'), pl(S.tasksL.length, 'tarefa', 'tarefas'), pl(Object.values(S.spend).reduce((a, m) => a + (m.rows?.length || 0), 0), 'lançamento de gastos', 'lançamentos de gastos'), pl(S.moneyL.length, 'conta no plano', 'contas no plano'), pl(S.careL.length, 'prazo', 'prazos'), pl(S.goalsL.length, 'meta', 'metas'), pl(S.habitsL.length, 'hábito', 'hábitos')].filter(Boolean);
export function Inicio() {
  const V = daPagina(), S = get(), y = S.cfg.year, [, tick] = useState(0), set = p => { Object.assign(start, p); tick(n => n + 1); }, s = start, [own, setOwn] = useState('');
  const low = S.areas.map(a => ({ a, d: (s.wheel[a.id]?.want ?? 8) - (s.wheel[a.id]?.now ?? 5) })).sort((x, z) => z.d - x.d);
  const tpl = low.flatMap((l, k) => TEMPLATES.map((t, i) => ({ ...t, i })).filter(t => t.area === l.a.id).slice(0, k < 3 ? 3 : 2)), hab = TEMPLATES.map((t, i) => ({ ...t, i })).filter(t => t.habit && s.goals.includes(t.i)), habs = hab.length ? hab : TEMPLATES.map((t, i) => ({ ...t, i })).filter(t => t.habit).slice(0, 6);
  const tog = (k, v) => set({ [k]: s[k].includes(v) ? s[k].filter(x => x !== v) : [...s[k], v] }), addOwn = () => { if (own.trim()) { set({ own: [...s.own, own.trim()] }); setOwn(''); } };
  const finish = () => {
    const ops = [['settings', 'main', { ...(S.raw.settings.main || {}), name: s.name.trim(), word: s.word.trim(), year: y, onboarded: true }]], ids = {}; let n = 0;
    if (Object.keys(s.wheel).length) ops.push(['vision', 'y' + y, { ...S.vision, wheel: s.wheel }]);
    s.goals.forEach(i => { ids[i] = uid() + n; ops.push(['goals', ids[i], { ...goalFrom(TEMPLATES[i], y), focus: n < 3, at: Date.now() + n++ }]); });
    s.own.forEach(t => ops.push(['goals', uid() + n, { ...goalFrom({ title: t, area: low[0].a.id }, y), focus: n < 3, at: Date.now() + n++ }]));
    s.habits.forEach(i => ops.push(['habits', uid() + n, { ...TEMPLATES[i].habit, area: TEMPLATES[i].area, goalId: ids[i] || '', start: today(), at: Date.now() + n++ }]));
    if (V?.juntar) ops.push(['goals', uid() + n, { ...goalFrom({ title: `Juntar ${V.juntar.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })}`, area: 'dinheiro', way: 'di-juntar', kind: 'number', unit: 'R$', target: V.juntar }, y), focus: n < 3, at: Date.now() + n++ }]);
    if (V?.ferias.length) { V.ferias.forEach(p => ops.push(['events', uid() + n++, { title: 'Férias', ...p, kind: 'ferias', time: '', note: 'Sugestão que você escolheu. Combine a data com a empresa.' }])); ops.push(['tasks', uid() + n++, { title: 'Combinar as datas das minhas férias', date: quandoPedir(V.ferias[0].start, today()), time: null, mins: 30, done: false, top: false, area: '', goalId: null, stepId: null, note: '', at: Date.now() }]); }
    if (V) { try { localStorage.removeItem('rz:comeco'); } catch (e) { /* segue */ } if (V.texto) setTimeout(() => misturado(V.texto), 900); }
    write(ops); sunrise(); ui.page = 'hoje'; location.hash = 'hoje'; window.scrollTo(0, 0);
  };
  const steps = [
    () => html`<div class="i0"><${Dial} tall=${640} sel=${diff(today(), ymd(y, 0, 1)) > 0 ? ymd(y, 0, 1) : today()} onPick=${() => {}}><h1>${appName(S)} ${y}</h1><p class="sub">O calendário do que você vai realizar: metas, rotina, dinheiro e o que mais importa.</p>
      <form onSubmit=${e => { e.preventDefault(); if (V?.cid && !S.cfg.places.length) cfg({ places: [V.cid] }); set({ step: 1 }); }}><input id="nome" name="nome" autocomplete="given-name" aria-label="Seu nome" placeholder="Seu nome ou apelido" value=${s.name} onInput=${e => set({ name: e.target.value })}/><button class="btn sun">Começar</button></form>${V && (V.cid || V.metas.length || V.juntar || V.texto || V.ferias.length) ? html`<p class="got" style="justify-content:center"><${Icon} n="ok" s=${18}/>Já está aqui: ${[V.cid?.name, pl(V.metas.length + (V.juntar ? 1 : 0), 'meta', 'metas'), V.ferias.length && 'suas férias', V.texto && 'a lista que você colou'].filter(Boolean).join(', ')}.</p>` : null}<button class="link" onClick=${() => { enterDemo(demoData(y)); location.hash = 'hoje'; }}>Ver um exemplo preenchido</button><//></div>`,
    () => html`<h1>Comece pelo que já existe</h1><p class="sub">Sua cidade traz os feriados. Sua agenda traz os compromissos. O resto do ano se organiza em volta deles.</p>
      <div class="two3"><section><h2>Onde você vive</h2><${CityPick} dark/></section><section><h2>Sua agenda</h2><${Google} compact/>${icsCals(S.raw.agenda).map(c => html`<p class="got" style="justify-content:center"><${Icon} n="ok" s=${18}/>${c.name}: ${c.n} compromissos</p>`)}<div class="row"><${FileButton} cls="btn line"><${Icon} n="celular" s=${18}/>Trazer arquivo do iPhone (.ics)<//></div><p class="sub sm">O app só lê, nunca muda a sua agenda. Dá para fazer isso depois, em Agendas.</p></section><section><h2>Suas listas e gastos</h2><p class="soft">Foto, PDF, bloco de notas, planilha, extrato do banco, Todoist, Trello. Cole ou escolha o arquivo.</p><div class="row"><${TrazerBtn} cls="btn line">Trazer o que já tenho<//></div>${got(S).map(t => html`<p class="got" style="justify-content:center"><${Icon} n="ok" s=${18}/>${t}</p>`)}</section></div>`,
    () => html`<h1>Se ${y} fosse uma palavra, qual seria?</h1><p class="sub">Ela ajuda nas decisões pequenas. Dá para trocar depois.</p><input class="bigword" name="palavra" autocomplete="off" aria-label="Palavra do ano" placeholder="Escreva aqui" value=${s.word} onInput=${e => set({ word: e.target.value })}/><div class="chips">${WORDS.map(w => html`<button class=${cx('chip', s.word === w && 'on')} onClick=${() => set({ word: w })}>${w}</button>`)}</div>`,
    () => html`<h1>Como está cada área da sua vida hoje?</h1><p class="sub">De 0 a 10, no instinto. As mais baixas aparecem primeiro no próximo passo.</p><${WheelSliders} only="now" w=${s.wheel} onChange=${(id, v) => set({ wheel: { ...s.wheel, [id]: v } })}/>`,
    () => html`<h1>O que você quer fazer acontecer?</h1><p class="sub">Escolha até cinco. As três primeiras entram em foco. Tudo pode ser editado.</p><form class="ownf" onSubmit=${e => { e.preventDefault(); addOwn(); }}><input name="minha-meta" autocomplete="off" aria-label="Escrever minha meta" placeholder="Escrever a minha…" value=${own} onInput=${e => setOwn(e.target.value)}/><button class="btn sun">Adicionar</button></form>
      <div class="picks">${s.own.map(t => html`<button class="pk on" onClick=${() => set({ own: s.own.filter(x => x !== t) })}><b>${t}</b><small>Sua meta</small><${Icon} n="ok"/></button>`)}${tpl.map(t => html`<button class=${cx('pk', s.goals.includes(t.i) && 'on')} aria-pressed=${s.goals.includes(t.i) ? 'true' : 'false'} style=${{ '--c': `var(--d-${t.area})` }} onClick=${() => tog('goals', t.i)}><b>${t.title}</b><small>${S.areas.find(a => a.id === t.area).name}</small><${Icon} n="ok"/></button>`)}</div>`,
    () => html`<h1>Que hábitos pequenos puxam isso?</h1><p class="sub">Comece com um ou dois. Cada um tem uma versão mínima para os dias ruins.</p><div class="picks">${habs.map(t => html`<button class=${cx('pk', s.habits.includes(t.i) && 'on')} aria-pressed=${s.habits.includes(t.i) ? 'true' : 'false'} style=${{ '--c': `var(--d-${t.area})` }} onClick=${() => tog('habits', t.i)}><b>${t.habit.title}</b><small>${habitPlan(t.habit)}. No mínimo: ${t.habit.min.toLowerCase()}</small><${Icon} n="ok"/></button>`)}</div>`,
  ];
  const last = s.step === steps.length - 1;
  return html`<main class=${cx('inicio', s.step && 'q')}>${s.step ? html`<div class=${cx('iw', s.back && 'back')} key=${s.step}>${steps[s.step]()}</div><nav class="inav" aria-label="Passos do começo"><button class="btn line" onClick=${() => set({ step: s.step - 1, back: true })}>Voltar</button><div class="prog" role="img" aria-label=${`Passo ${s.step} de 5`}>${[1, 2, 3, 4, 5].map(i => html`<i class=${i <= s.step ? 'on' : ''}></i>`)}</div><button class="btn sun" onClick=${() => { if (own.trim() && s.step === 4) addOwn(); if (last) return finish(); set({ step: s.step + 1, back: false }); window.scrollTo(0, 0); }}>${last ? 'Abrir meu ano' : 'Continuar'}</button></nav>` : steps[0]()}</main>`;
}
