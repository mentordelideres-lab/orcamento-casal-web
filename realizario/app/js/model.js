import { today, addDays, diff, dow, weekDays, weekStart, ymd, MONTHS } from './dates.js';
import { catR } from './leitor.js';
export { TEMPLATES, metaDe } from './jeitos.js';

export const AREAS = [
  { id: 'saude', name: 'Saúde', icon: 'saude', ask: 'Corpo, sono, energia' },
  { id: 'trabalho', name: 'Trabalho', icon: 'trabalho', ask: 'Carreira e realização' },
  { id: 'dinheiro', name: 'Dinheiro', icon: 'moedas', ask: 'Reserva, dívidas, tranquilidade' },
  { id: 'relacoes', name: 'Relações', icon: 'amor', ask: 'Família, amor, amizades' },
  { id: 'aprender', name: 'Aprender', icon: 'estudo', ask: 'Estudo, leitura, curiosidade' },
  { id: 'casa', name: 'Casa', icon: 'casa', ask: 'O lugar onde você vive' },
  { id: 'lazer', name: 'Lazer e viagens', icon: 'aviao', ask: 'Descanso e diversão' },
  { id: 'proposito', name: 'Propósito', icon: 'folha', ask: 'Fé, sentido, contribuição' },
];
export const areaColor = id => `var(--a-${id || 'none'})`;
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const MOODS = ['Difícil', 'Cansativo', 'Normal', 'Bom', 'Ótimo'];
export const FEEL = ['leve', 'presente', 'em paz', 'com energia', 'criatividade', 'coragem', 'curiosidade', 'organização', 'liberdade', 'confiança', 'gratidão', 'em movimento', 'conexão', 'descanso', 'orgulho', 'foco'];
export const WORDS = ['Presença', 'Coragem', 'Constância', 'Leveza', 'Construir', 'Cuidar', 'Simplificar', 'Expandir'];

export function goalFrom(t, year) {
  const n = today(), start = n > ymd(year, 0, 1) && n <= ymd(year, 11, 31) ? n : ymd(year, 0, 1);
  return {
    title: t.title, why: t.why || '', area: t.area, kind: t.kind || 'steps', unit: t.unit || '', from: t.from || 0, now: t.from || 0, target: t.target || 0, log: [],
    start, due: t.due || ymd(year, 11, 31), year, status: 'active', focus: false, ifOb: t.ifOb || '', ifPlan: t.ifPlan || '',
    ...(t.way ? { way: t.way, x: { ...(t.x || {}) } } : {}), ...(t.kind === 'freq' ? { per: t.per || 1, by: t.by || 'w', marks: {} } : {}), ...(t.kind === 'cap' ? { cat: t.cat || '', max: t.max || 0 } : {}),
    ...(t.kind === 'list' ? { items: (t.items || []).map(x => ({ id: uid(), t: x, s: 0 })) } : {}), ...(t.kind === 'people' ? { people: [] } : {}), ...(t.kind === 'debts' ? { debts: [], pay: 0 } : {}),
    steps: (t.steps || []).map(s => ({ id: uid(), text: s.text, m: s.m ?? null, done: false })), at: Date.now(),
  };
}

// A partir do que metaDe leu: a dívida vira item, o resto já está no formato.
export const goalDe = (t, y) => { const g = goalFrom(t, y); if (t.kind === 'debts' && t.debts?.[0] > 0) g.debts = [{ id: uid(), n: t.debts[1], v: t.debts[0], v0: t.debts[0], j: 0 }]; return g; };

// ---------- hábitos ----------
export const habitDue = (h, d) => !h.archived && d >= (h.start || '0') && (h.mode === 'times' || (h.days || []).includes(dow(d)));
export const mark = (days, h, d) => (days[d]?.h || {})[h.id] || 0;
export const weekCount = (days, h, d) => weekDays(d).filter(x => mark(days, h, x) > 0).length;
// Força: quanto do combinado dos últimos 28 dias aconteceu. Um dia ruim pesa pouco e nada volta a zero.
export function strength(days, h, ref = today()) {
  let due = 0, done = 0, n = 0;
  for (let i = 0; i < 28; i++) {
    const d = addDays(ref, -i); if (d < (h.start || '0')) break;
    const m = mark(days, h, d); if (i === 0 && !m) continue;
    n++; done += m ? 1 : 0;
    if (h.mode !== 'times' && (h.days || []).includes(dow(d))) due++;
  }
  if (h.mode === 'times') due = Math.max(1, Math.round(n * h.per / 7));
  return n ? Math.min(1, done / Math.max(1, due)) : null;
}
export const strengthLabel = s => s == null ? 'Começa agora' : s < .4 ? 'Pegando no tranco' : s < .7 ? 'Pegando jeito' : s < .9 ? 'Firme' : 'Já faz parte';
export const habitPlan = h => h.mode === 'times' ? `${h.per}x por semana` : h.days?.length === 7 ? 'todo dia' : h.days?.join() === '0,1,2,3,4' ? 'dias úteis' : (h.days || []).map(i => ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'][i]).join(', ');

// ---------- dia ----------
export function dayStat(S, d) {
  const hs = S.habitsL.filter(h => habitDue(h, d) && (h.mode !== 'times' || mark(S.days, h, d)));
  const hd = hs.filter(h => mark(S.days, h, d)).length;
  const ts = S.tasksBy[d] || [], td = ts.filter(t => t.done).length;
  const total = hs.length + ts.length, done = hd + td;
  return { hs: hs.length, hd, ts: ts.length, td, total, done, score: total ? done / total : 0, any: done > 0 || !!S.days[d]?.mood };
}
export const load = ts => ts.reduce((a, t) => a + (t.done ? 0 : t.mins || 30), 0);
export const planned = ts => ts.reduce((a, t) => a + (t.mins || 30), 0);
export const hm = m => m < 60 ? `${m}min` : `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`;
export const capFor = (S, d) => Math.max(0, (dow(d) > 4 || S.eventsL?.some(e => e.kind === 'ferias' && e.start <= d && e.end >= d) ? S.cfg.capWeekend : S.cfg.capWeek) - (S.offMins?.(d) || 0));

// ---------- metas ----------
// O que a meta precisa saber do resto do app (hábitos marcados, gastos do mês). Fica em g.$, fora do que é salvo.
export const daMeta = (h, g) => !!h.goalId && (h.goalId === g.id || h.goalId === g.de); // `de`: a meta do ano anterior, que esta continua
export function live(g, S) {
  let v = null;
  if (g.kind === 'freq') { const D = new Set(Object.keys(g.marks || {}).filter(d => g.marks[d])), H = S.habitsAll.filter(h => daMeta(h, g)); if (H.length) for (const d in S.days) if (H.some(h => (S.days[d].h || {})[h.id] > 0)) D.add(d); v = { D: [...D].filter(d => d >= g.start && d <= g.due).sort(), H }; }
  if (g.kind === 'cap') { const n = today().slice(0, 7), a = g.start.slice(0, 7), b = g.due.slice(0, 7), M = []; for (let k = +a.slice(0, 4) * 12 + +a.slice(5) - 1; M.length < 24; k++) { const m = `${Math.floor(k / 12)}-${String(k % 12 + 1).padStart(2, '0')}`; if (m > b) break; const doc = S.spend[m], x = spent(doc).cats[g.cat] || 0; M.push({ m, v: x, has: !!doc?.rows?.length, past: m < n, cur: m === n, over: x > g.max }); } v = { M }; }
  Object.defineProperty(g, '$', { value: v || {}, enumerable: false, configurable: true }); return g;
}
// Conquistada é a que a pessoa marcou, ou a que já chegou ao fim (12 livros de 12).
export const goalsDone = g => g.status === 'done' || (['number', 'steps', 'list', 'debts'].includes(g.kind) && progress(g) >= 1);
const months = (a, b) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + +b.slice(5, 7) - +a.slice(5, 7) + 1;
export const planN = (g, to = g.due) => { const d = to < g.due ? to : g.due; return d < g.start ? 0 : Math.max(1, Math.round((g.by === 'm' ? diff(g.start, d) / 30.4 : diff(g.start, d) / 7) * (g.per || 1))); };
export const doneN = g => (g.$?.D || Object.keys(g.marks || {})).length;
export const wantN = g => g.target > 0 ? g.target : (g.items || []).length;
// Dias além do combinado sem ver a pessoa (negativo: ainda no prazo). Sem encontro anotado, conta desde que ela entrou na meta.
export const lastOf = p => [...(p.log || [])].sort().pop() || '';
export const lateBy = (p, ref = today()) => diff(lastOf(p) || p.since || ref, ref) - p.every;
export const owed = g => (g.debts || []).reduce((a, d) => a + (+d.v || 0), 0);
export function progress(g) {
  if (g.status === 'done') return 1; const c = v => Math.max(0, Math.min(1, v || 0));
  if (g.kind === 'number') return g.target === g.from ? 0 : c((g.now - g.from) / (g.target - g.from));
  if (g.kind === 'freq') return c(doneN(g) / planN(g));
  if (g.kind === 'list') return wantN(g) ? c((g.items || []).filter(i => i.s === 2).length / wantN(g)) : 0;
  if (g.kind === 'people') { const P = g.people || []; return P.length ? P.reduce((a, p) => a + c((p.log || []).filter(d => d >= g.start && d <= g.due).length / Math.max(1, Math.floor(diff(g.start, g.due) / p.every))), 0) / P.length : 0; }
  if (g.kind === 'debts') { const t = (g.debts || []).reduce((a, d) => a + (+d.v0 || 0), 0); return t ? c(1 - owed(g) / t) : 0; }
  if (g.kind === 'cap') { const M = g.$?.M || []; return M.length ? M.filter(m => m.past && m.has && !m.over).length / M.length : 0; }
  return g.steps.length ? g.steps.filter(s => s.done).length / g.steps.length : 0;
}
export function expected(g, ref = today()) {
  if (g.kind === 'cap') { const M = g.$?.M || []; return M.length ? M.filter(m => m.past).length / M.length : 0; }
  const t = diff(g.start, g.due); return t <= 0 ? 1 : Math.max(0, Math.min(1, diff(g.start, ref) / t));
}
export function pace(g) {
  if (g.status === 'done') return { k: 'ok', t: 'Conquistada' };
  if (g.status === 'paused') return { k: 'mute', t: 'Em pausa' };
  const n = today(); if (n < g.start) return { k: 'mute', t: `Começa em ${MONTHS[+g.start.slice(5, 7) - 1]}` };
  if (n > g.due) return { k: 'warn', t: 'Prazo passou' };
  if (g.kind === 'people') { const P = g.people || [], l = P.filter(p => lateBy(p) > 0).length; return !P.length ? { k: 'mute', t: 'Falta dizer quem' } : l ? { k: 'warn', t: l === 1 ? 'Uma pessoa esperando' : `${l} pessoas esperando` } : { k: 'ok', t: 'Todos em dia' }; }
  if (g.kind === 'cap') { const c = (g.$?.M || []).find(m => m.cur); return !c?.has ? { k: 'mute', t: 'Sem gastos anotados no mês' } : c.over ? { k: 'warn', t: 'Passou do limite no mês' } : c.v > g.max * .85 ? { k: 'warn', t: 'Quase no limite' } : { k: 'ok', t: 'Dentro do limite' }; }
  if (g.kind === 'debts' && g.debts?.length && !owed(g)) return { k: 'ok', t: 'Tudo quitado' };
  if (g.kind === 'freq') { if (diff(g.start, n) < 7) return { k: 'ok', t: 'Começando' }; const r = doneN(g) / Math.max(1, planN(g, addDays(n, -1))); return r < .6 ? { k: 'warn', t: 'Pede atenção' } : r > 1.12 ? { k: 'ok', t: 'Além do combinado' } : { k: 'ok', t: 'No ritmo' }; }
  const d = progress(g) - expected(g);
  return d < -.12 ? { k: 'warn', t: 'Pede atenção' } : d > .1 ? { k: 'ok', t: 'Adiantada' } : { k: 'ok', t: 'No ritmo' };
}
// Quanto falta por mês até o prazo.
export const perMonth = g => { const n = today(), a = n > g.start ? n : g.start; return (g.target - g.now) / Math.max(1, months(a, g.due)); };
// Simula o pagamento das dívidas: primeiro a de juros mais altos. Devolve meses e juros pagos, ou null se nunca acaba.
export function payoff(debts, pay) {
  const D = debts.filter(d => d.v > 0).map(d => ({ v: +d.v, j: (+d.j || 0) / 100 })).sort((a, b) => b.j - a.j || a.v - b.v); if (!D.length) return { n: 0, j: 0 }; if (!(pay > 0)) return null;
  let j = 0; for (let n = 1; n <= 600; n++) { let m = pay; for (const d of D) { const i = d.v * d.j; d.v += i; j += i; } for (const d of D) { const x = Math.min(m, d.v); d.v -= x; m -= x; } if (D.every(d => d.v < .01)) return { n, j }; } return null;
}
export const nextStep = g => g.steps.filter(s => !s.done).sort((a, b) => (a.m ?? 99) - (b.m ?? 99))[0];

// ---------- dinheiro ----------
export const brl = (n, c = 0) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: c, minimumFractionDigits: c }).format(n || 0);
export const num = (n, c = 1) => new Intl.NumberFormat('pt-BR', { maximumFractionDigits: c }).format(n || 0);
export { parseNum } from './numero.js';
export function cash(items) {
  const m = Array.from({ length: 12 }, () => ({ in: 0, out: 0 }));
  for (const i of items) for (const k of i.months || []) if (m[k]) m[k][i.kind === 'in' ? 'in' : 'out'] += +(i.vals?.[k] ?? i.amount) || 0;
  let acc = 0; return m.map(x => ({ ...x, net: x.in - x.out, acc: acc += x.in - x.out }));
}
// Gasto de verdade em um mês ('2027-03'): total que saiu, que entrou e por categoria.
export function spent(doc) { const o = { in: 0, out: 0, cats: {}, n: 0 }; for (const r of doc?.rows || []) { o.n++; if (r.k === 'in') o.in += r.v; else { o.out += r.v; const c = catR(r); o.cats[c] = (o.cats[c] || 0) + r.v; } } return o; }
export const ALL = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
export const MONEY_IDEAS = [
  { kind: 'in', name: '13º salário', months: [10, 11] }, { kind: 'in', name: 'Adicional de férias', months: [6] }, { kind: 'in', name: 'Restituição do IR', months: [5] },
  { kind: 'out', name: 'IPVA', months: [0, 1, 2] }, { kind: 'out', name: 'IPTU', months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] }, { kind: 'out', name: 'Material escolar', months: [0] },
  { kind: 'out', name: 'Matrícula', months: [11] }, { kind: 'out', name: 'Seguro do carro', months: [3] }, { kind: 'out', name: 'Férias', months: [6] },
  { kind: 'out', name: 'Dia das Crianças', months: [9] }, { kind: 'out', name: 'Black Friday', months: [10] }, { kind: 'out', name: 'Presentes de Natal', months: [11] }, { kind: 'out', name: 'Anuidade profissional', months: [2] },
];
export const dreamMonths = d => { const n = today().slice(0, 7), a = +n.slice(0, 4) * 12 + +n.slice(5, 7), b = +d.due.slice(0, 4) * 12 + +d.due.slice(5, 7); return Math.max(1, b - a + 1); };
export const dreamPer = d => Math.max(0, (d.target - d.saved) / dreamMonths(d));

// ---------- prazos e listas ----------
export const CARE_IDEAS = [
  { name: 'Renovar CNH', cat: 'Documentos', every: 0 }, { name: 'Passaporte', cat: 'Documentos', every: 0 }, { name: 'Declarar imposto de renda', cat: 'Documentos', every: 12, md: '05-15' },
  { name: 'Dentista', cat: 'Saúde', every: 6 }, { name: 'Check-up anual', cat: 'Saúde', every: 12 }, { name: 'Vacina da gripe', cat: 'Saúde', every: 12, md: '04-20' },
  { name: 'Revisão do carro', cat: 'Carro', every: 12 }, { name: 'Seguro do carro', cat: 'Carro', every: 12 }, { name: 'Licenciamento', cat: 'Carro', every: 12 },
  { name: 'Trocar filtro de água', cat: 'Casa', every: 6 }, { name: 'Limpar ar-condicionado', cat: 'Casa', every: 6 }, { name: 'Vacina do pet', cat: 'Pet', every: 12 },
];
export const LIST_IDEAS = ['Livros para ler', 'Filmes e séries', 'Lugares para conhecer', 'Ideias de presente', 'Compras da casa', 'Restaurantes'];
export const LOOKBACK = [
  ['proud', 'Do que você mais se orgulha?'], ['learn', 'O que este ano ensinou?'], ['energy', 'O que deu energia?'],
  ['drain', 'O que drenou você?'], ['leave', 'O que fica para trás?'], ['thanks', 'A quem você quer agradecer?'],
];
export const weekId = d => 'w-' + weekStart(d);
