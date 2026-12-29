// O ritmo do ano: o plano na segunda, o fechamento no dia 1º, o balanço em dezembro e a festa quando uma meta chega ao fim.
// As telas moram em balanco.js; aqui ficam as contas e o recado de Hoje.
import { html, Icon, foca } from './ui.js';
import { get, ui, env, cfg, write, openSheet } from './store.js';
import { today, addDays, diff, dow, ymd, MONTHS, monthDays, fmt, cap, weekStart, weekDays } from './dates.js';
import { brl, num, spent, progress, mark, weekId, wantN } from './model.js';
import { step, monthsWith } from './contas.js';
import { Convite } from './virada.js';
import { Nudge } from './conexoes.js';
import { mudaram, sobram } from './zap.js';
import { comeca, devoPedir } from './comeco.js';

export const pl = (n, a, b) => `${n} ${n === 1 ? a : b}`, avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null, E = L => L.length < 2 ? L.join('') : `${L.slice(0, -1).join(', ')} e ${L[L.length - 1]}`;
export const quando = t => { if (!t) return ''; const d = new Date(t); return ymd(d.getFullYear(), d.getMonth(), d.getDate()); };
export const dias = (a, b) => { const L = []; for (let d = a; d <= b; d = addDays(d, 1)) L.push(d); return L; };

// ---------- o que aconteceu em um período ----------
function habitos(S, D) {
  const n = today(), L = S.habitsAll.map(h => {
    const X = D.filter(d => d >= (h.start || '0') && d <= n), feito = X.filter(d => mark(S.days, h, d) > 0).length; if (!feito && h.archived) return null;
    const quer = h.mode === 'times' ? Math.round(X.length * h.per / 7) : X.filter(d => (h.days || []).includes(dow(d))).length; return { h, feito, quer, p: quer ? Math.min(1, feito / quer) : 0 };
  }).filter(x => x && (x.quer || x.feito)); const quer = L.reduce((a, x) => a + x.quer, 0), ok = L.reduce((a, x) => a + Math.min(x.quer, x.feito), 0);
  return { L: L.sort((a, b) => b.p - a.p || b.feito - a.feito), p: quer ? ok / quer : null, feito: L.reduce((a, x) => a + x.feito, 0) };
}
// O que andou em cada meta, dito em uma linha.
export function andou(S, a, b, y) {
  const dentro = d => d && d >= a && d <= b, out = [];
  for (const g of S.goalsAll.filter(g => (y ? g.year === y : true) && g.status !== 'dropped')) {
    const fim = g.status === 'done' && dentro(g.doneAt), P = []; let peso = fim ? 100 : 0;
    const L = g.log || [], antes = [...L].reverse().find(l => l.d < a), ult = [...L].reverse().find(l => l.d <= b && l.d >= a);
    if (g.kind === 'number' && ult) { const d = ult.v - (antes ? antes.v : g.from), rs = /R\$/.test(g.unit); if (Math.abs(d) > .001) { P.push(rs ? `${d > 0 ? '+' : '−'}${brl(Math.abs(d))}` : `${d > 0 ? '+' : '−'}${num(Math.abs(d))} ${g.unit}`.trim()); peso += 20; } }
    if (g.kind === 'debts' && ult) { const d = (antes ? antes.v : (g.debts || []).reduce((x, k) => x + k.v0, 0)) - ult.v; if (d > 0) { P.push(`${brl(d)} a menos de dívida`); peso += 30; } }
    if (g.kind === 'list') { const n = (g.items || []).filter(i => i.s === 2 && dentro(i.d)).length; if (n) { P.push(`+${n}, ${(g.items || []).filter(i => i.s === 2).length} de ${wantN(g)}`); peso += 20 * n; } }
    if (g.kind === 'freq') { const n = (g.$?.D || []).filter(dentro).length; if (n) { P.push(pl(n, 'vez', 'vezes')); peso += n; } }
    if (g.kind === 'people') { const n = (g.people || []).reduce((x, p) => x + (p.log || []).filter(dentro).length, 0); if (n) { P.push(pl(n, 'encontro', 'encontros')); peso += n; } }
    if (g.kind === 'cap' && a.slice(0, 7) === b.slice(0, 7)) { const k = (g.$?.M || []).find(x => x.m === a.slice(0, 7)); if (k?.has && k.past) { P.push(k.over ? 'passou do limite' : 'dentro do limite'); peso += 5; } }
    const s = (g.steps || []).filter(s => s.done && dentro(s.doneAt)); if (s.length) { P.push(s.length === 1 ? s[0].text : pl(s.length, 'passo concluído', 'passos concluídos')); peso += 10 * s.length; }
    if (fim || P.length) out.push({ g, fim, t: P.join(', '), peso });
  }
  return out.sort((x, y) => y.peso - x.peso);
}
const boas = (S, D) => D.filter(d => S.days[d]?.good || S.days[d]?.note).sort((a, b) => (S.days[b].mood || 0) - (S.days[a].mood || 0) || (S.days[b].good ? 1 : 0) - (S.days[a].good ? 1 : 0) || (S.days[b].note || '').length - (S.days[a].note || '').length);
export function resumo(S, a, b) {
  const n = today(), fim = b < n ? b : n, D = dias(a, fim), M = []; for (let m = a.slice(0, 7); m <= fim.slice(0, 7); m = step(m, 1)) M.push(m);
  const X = M.map(m => ({ m, ...spent({ rows: (S.spend[m]?.rows || []).filter(r => r.d <= fim) }) })), cats = {}; X.forEach(x => Object.entries(x.cats).forEach(([c, v]) => { cats[c] = (cats[c] || 0) + v; }));
  const md = D.map(d => S.days[d]?.mood).filter(Boolean), T = S.tasksL.filter(t => t.done && ((t.date && t.date >= a && t.date <= fim) || (!t.date && (q => q >= a && q <= fim)(quando(t.doneAt))))).length;
  return { D, M, X, inc: X.reduce((s, x) => s + x.in, 0), out: X.reduce((s, x) => s + x.out, 0), nl: X.reduce((s, x) => s + x.n, 0), cats: Object.entries(cats).sort((p, q) => q[1] - p[1]), hab: habitos(S, D), metas: andou(S, a, b), tarefas: T, humor: avg(md), reg: md.length, boas: boas(S, D) };
}
export const temAlgo = r => r.nl > 0 || r.hab.feito > 0 || r.metas.length > 0 || r.tarefas > 0 || r.reg > 0;
export const mesDe = m => [`${m}-01`, `${m}-${monthDays(+m.slice(0, 4), +m.slice(5) - 1)}`], nomeMes = m => MONTHS[+m.slice(5) - 1];
export function fechou(S, n = today()) { if (+n.slice(8) > 10) return null; const m = step(n.slice(0, 7), -1); const R = S.reviews['m-' + m]; return R?.closed || R?.pulou || !temAlgo(resumo(S, ...mesDe(m))) ? null : m; }

// ---------- seu ano ----------
export const anoAberto = (S, n = today()) => { const y = n.slice(5) >= '12-15' ? +n.slice(0, 4) : n.slice(5, 7) === '01' ? +n.slice(0, 4) - 1 : 0; if (!y || S.reviews['a-' + y] || (env.mode === 'demo' && S.cfg.year !== y)) return 0; const r = resumo(S, `${y}-01-01`, `${y}-12-31`), usados = new Set(r.D.filter(d => S.days[d]).map(d => d.slice(0, 7))).size; return r.metas.length || usados > 1 ? y : 0; }; // um ano com quase nada anotado não vira retrospectiva

// ---------- a festa de quando uma meta chega ao fim ----------
let antes = null, fila = [], modo = '';
// Olha as metas a cada mudança: quem passou de "falta" para "chegou" ganha a tela dela.
export function vigia() {
  const S = get(); if (modo !== env.mode) { modo = env.mode; antes = null; fila = []; }
  const P = Object.fromEntries(S.goalsAll.filter(g => g.status === 'active' && ['number', 'steps', 'list', 'debts'].includes(g.kind)).map(g => [g.id, progress(g)]));
  if (antes) for (const id in P) if (P[id] >= 1 && antes[id] != null && antes[id] < 1 && !fila.includes(id)) fila.push(id);
  antes = P; fila = fila.filter(id => P[id] >= 1); if (!fila.length || (ui.sheet && !['goal', 'log'].includes(ui.sheet.name))) return;
  const id = fila[0]; setTimeout(() => { if (fila[0] !== id || (ui.sheet && !['goal', 'log'].includes(ui.sheet.name))) return; fila.shift(); openSheet('festa', { id }); }, 1100);
}
// ---------- um recado por vez em Hoje ----------
const Card = ({ h, p, acts, nao }) => html`<section class="nudge"><div><h2>${h}</h2><p>${p}</p></div><div class="row">${acts}<button class="mini" onClick=${() => { foca('#conteudo'); nao(); }}>Agora não</button></div></section>`;
export function Recado() {
  const S = get(), c = S.cfg, n = today(), b = (ic, t, go) => html`<button class="btn dark" onClick=${go}><${Icon} n=${ic} s=${18}/>${t}</button>`, uso = c.desde ? diff(c.desde, n) : 99, demo = env.mode === 'demo';
  const conv = Convite(); if (conv && n.slice(5, 7) === '01') return conv; // o ano virou e o plano ainda não
  const m = fechou(S, n); if (m) { const pula = () => write([['reviews', 'm-' + m, { pulou: 1, at: Date.now() }]]); return html`<${Card} h=${`${cap(nomeMes(m))} fechou`} p="Quanto sobrou, os hábitos, as metas que andaram e o melhor dia. Leva um minuto." acts=${b('sol', `Ver meu ${nomeMes(m)}`, () => openSheet('mes', { m }))} nao=${pula}/>`; }
  const y = anoAberto(S, n); if (y && (n.slice(5) >= '12-26' || n.slice(5, 7) === '01')) return html`<${Card} h=${`Seu ${y}, inteiro`} p="O que você conquistou, repetiu, guardou e viveu." acts=${b('sol', `Ver meu ${y}`, () => openSheet('ano', { y }))} nao=${() => write([['reviews', 'a-' + y, { pulou: 1, at: Date.now() }]])}/>`;
  if (conv) return conv;
  const sb = demo || !c.avisos || c.semSobra === n ? [] : sobram(S).filter(x => !x.feita && x.d && x.d <= addDays(n, 3)); if (sb.length) return html`<${Card} h=${sb.length === 1 ? 'Um aviso vai tocar à toa' : `${sb.length} avisos vão tocar à toa`} p=${`${sb[0].t} saiu do seu plano, mas continua na agenda do celular${sb.length > 1 ? `, com mais ${sb.length - 1}` : ''}. É preciso apagar por lá.`} acts=${b('relogio', 'Ver quais', () => openSheet('avisos'))} nao=${() => cfg({ semSobra: n })}/>`;
  const wk = weekId(n), foco = S.reviews[wk]?.focus?.length, lw = addDays(weekStart(n), -7), LW = weekDays(lw), usou = LW.some(d => S.days[d] || S.tasksBy[d]?.length), fechada = S.reviews[weekId(lw)]?.closed;
  if (!demo && dow(n) < 3 && uso >= 3 && !foco && c.semana !== wk) return html`<${Card} h="Um minuto para a sua semana" p=${usou && !fechada ? 'Veja como foi a passada e escolha as três coisas desta.' : 'Escolha as três coisas que fazem esta semana valer.'} acts=${b('semana', 'Planejar a semana', () => openSheet('review', { d: lw, so: !usou || fechada }))} nao=${() => cfg({ semana: wk })}/>`;
  const cm = comeca(S); if (cm) return cm; if (c.guiaNao === n && uso <= 14) return null; // pediu sossego hoje
  if (!demo && !monthsWith(S).length && !c.semExtrato) return html`<${Card} h="Em que mês o dinheiro aperta?" p="Traga um extrato ou uma fatura. O app mostra as parcelas e o que já está comprometido nos próximos meses." acts=${b('baixar', 'Trazer extrato ou fatura', () => openSheet('trazer', { to: 'gasto' }))} nao=${() => cfg({ semExtrato: 1 })}/>`;
  const nd = Nudge(); if (nd) return nd;
  if (!demo && uso >= 7 && !S.vision.wheel && !c.semRoda) return html`<${Card} h="Como está cada área da sua vida?" p="Oito notas rápidas mostram onde vale pôr a próxima meta." acts=${b('visao', 'Dar as notas', () => openSheet('roda'))} nao=${() => cfg({ semRoda: 1 })}/>`;
  if (devoPedir(S)) return html`<${Card} h="Como está sendo usar o Realizário?" p="Leva um minuto e ajuda a melhorar o app." acts=${b('estrela', 'Dar minha opinião', () => openSheet('nota'))} nao=${() => cfg({ semNota: n })}/>`;
  const av = demo || uso < 2 || (c.semAviso && diff(c.semAviso, n) < 45) ? null : mudaram(S); if (av && (!c.avisos || (av.n >= 5 && diff(c.avisos.em, n) >= 14))) return html`<${Card} h=${c.avisos ? `${av.n} avisos novos para o celular` : 'Quer ser lembrado na hora certa?'} p=${c.avisos ? `Desde ${fmt.short(c.avisos.em)} você mudou tarefas, contas ou prazos. Baixe só o que mudou.` : 'Tarefas, contas, prazos e hábitos tocam pela agenda do seu celular, com o app fechado.'} acts=${b('relogio', c.avisos ? 'Atualizar avisos' : 'Receber avisos', () => openSheet('avisos'))} nao=${() => cfg({ semAviso: n })}/>`;
  return null;
}
