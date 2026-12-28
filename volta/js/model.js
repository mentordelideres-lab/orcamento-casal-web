import { today, addDays, diff, dow, weekDays, weekStart, ymd, MONTHS } from './dates.js';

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

const st = (...a) => a.map(([text, m]) => ({ text, m }));
// m = mês sugerido (0 a 11). habit entra como sugestão no começo.
export const TEMPLATES = [
  { area: 'saude', title: 'Me exercitar 3 vezes por semana', why: 'Ter energia para o resto da vida', steps: st(['Fazer um check-up', 0], ['Escolher a atividade e o lugar', 0], ['Completar 12 treinos no mês', 2], ['Rever a rotina e ajustar', 5], ['Fazer uma prova ou desafio', 9]), habit: { title: 'Treinar', mode: 'times', per: 3, min: '10 minutos de caminhada', when: 'acordar' } },
  { area: 'saude', title: 'Dormir melhor', why: 'Acordar com disposição', steps: st(['Definir horário fixo de deitar', 0], ['Tirar o celular do quarto', 0], ['Rever cafeína à tarde', 1], ['Média de 7h por um mês', 3]), habit: { title: 'Deitar sem tela', mode: 'days', days: [0, 1, 2, 3, 4, 5, 6], min: 'Celular longe por 15 minutos', when: 'escovar os dentes à noite' } },
  { area: 'saude', title: 'Colocar os exames em dia', why: 'Cuidar antes de precisar', steps: st(['Marcar clínico geral', 0], ['Fazer os exames pedidos', 1], ['Dentista', 2], ['Oftalmologista', 4]) },
  { area: 'trabalho', title: 'Dar o próximo passo na carreira', why: 'Crescer com intenção', steps: st(['Escrever onde quero estar em dezembro', 0], ['Conversar com minha liderança', 1], ['Concluir um projeto de destaque', 5], ['Atualizar currículo e portfólio', 6], ['Avaliar o avanço e decidir', 10]) },
  { area: 'trabalho', title: 'Tirar um projeto do papel', why: 'Parar de adiar uma ideia minha', steps: st(['Descrever a ideia em uma página', 0], ['Conversar com 5 possíveis clientes', 1], ['Lançar a primeira versão', 3], ['Primeira venda', 5], ['Rever e melhorar', 8]), habit: { title: 'Avançar no meu projeto', mode: 'times', per: 3, min: 'Abrir e escrever uma linha', when: 'terminar o jantar' } },
  { area: 'dinheiro', title: 'Montar minha reserva de emergência', why: 'Dormir com tranquilidade', kind: 'number', unit: 'R$', from: 0, target: 12000, steps: st(['Descobrir meu custo mensal', 0], ['Escolher onde guardar', 0], ['Programar a transferência automática', 1]) },
  { area: 'dinheiro', title: 'Quitar minhas dívidas', why: 'Liberar dinheiro e cabeça', steps: st(['Listar todas as dívidas e juros', 0], ['Renegociar a mais cara', 1], ['Quitar a primeira', 4], ['Quitar o restante', 10]) },
  { area: 'relacoes', title: 'Estar mais presente com quem amo', why: 'É o que fica', steps: st(['Listar as pessoas que quero perto', 0], ['Marcar um encontro por mês', 0], ['Planejar uma viagem em família', 5], ['Organizar um encontro de amigos', 8]), habit: { title: 'Refeição sem celular', mode: 'days', days: [0, 1, 2, 3, 4, 5, 6], min: 'Os primeiros 10 minutos', when: 'sentar à mesa' } },
  { area: 'aprender', title: 'Ler 12 livros', why: 'Trocar tela por repertório', kind: 'number', unit: 'livros', from: 0, target: 12, steps: st(['Montar a lista do ano', 0], ['Deixar um livro na cabeceira', 0]), habit: { title: 'Ler', mode: 'days', days: [0, 1, 2, 3, 4, 5, 6], min: 'Uma página', when: 'deitar na cama' } },
  { area: 'aprender', title: 'Avançar em um idioma', why: 'Abrir portas e viajar melhor', steps: st(['Fazer teste de nível', 0], ['Escolher curso ou professor', 0], ['Ver um filme sem legenda', 5], ['Conversar 30 minutos com nativo', 8], ['Refazer o teste de nível', 11]), habit: { title: 'Praticar o idioma', mode: 'times', per: 4, min: 'Uma lição de 5 minutos', when: 'tomar café' } },
  { area: 'casa', title: 'Deixar a casa com a minha cara', why: 'Gostar de voltar para casa', steps: st(['Destralhar um cômodo por mês', 0], ['Resolver os consertos pendentes', 2], ['Renovar um ambiente', 5], ['Organizar documentos', 7]), habit: { title: 'Arrumar por 10 minutos', mode: 'days', days: [0, 1, 2, 3, 4], min: 'Guardar 5 coisas', when: 'chegar em casa' } },
  { area: 'lazer', title: 'Fazer a viagem que venho adiando', why: 'Viver, não só planejar', steps: st(['Escolher destino e datas', 0], ['Definir o orçamento', 1], ['Comprar passagens', 2], ['Reservar hospedagem', 3], ['Viajar', 6]) },
  { area: 'lazer', title: 'Voltar a um hobby', why: 'Ter algo só meu', steps: st(['Escolher o hobby', 0], ['Separar material e horário', 0], ['Mostrar algo que fiz', 5]), habit: { title: 'Tempo do hobby', mode: 'times', per: 1, min: '15 minutos', when: 'almoçar no sábado' } },
  { area: 'proposito', title: 'Contribuir com uma causa', why: 'Fazer parte de algo maior', steps: st(['Escolher a causa', 1], ['Visitar ou conversar com o projeto', 2], ['Participar uma vez por mês', 3]) },
  { area: 'proposito', title: 'Cuidar da minha vida interior', why: 'Ter um eixo nos dias difíceis', steps: st(['Definir minha prática diária', 0], ['Fazer um retiro ou dia de silêncio', 5]), habit: { title: 'Momento de silêncio', mode: 'days', days: [0, 1, 2, 3, 4, 5, 6], min: 'Três respirações', when: 'acordar' } },
];
export function goalFrom(t, year) {
  const n = today(), start = n > ymd(year, 0, 1) && n <= ymd(year, 11, 31) ? n : ymd(year, 0, 1);
  return {
    title: t.title, why: t.why || '', area: t.area, kind: t.kind || 'steps', unit: t.unit || '', from: t.from || 0, now: t.from || 0, target: t.target || 0, log: [],
    start, due: t.due || ymd(year, 11, 31), year, status: 'active', focus: false, ifOb: t.ifOb || '', ifPlan: t.ifPlan || '',
    steps: (t.steps || []).map(s => ({ id: uid(), text: s.text, m: s.m ?? null, done: false })), at: Date.now(),
  };
}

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
export const capFor = (S, d) => Math.max(0, (dow(d) > 4 ? S.cfg.capWeekend : S.cfg.capWeek) - (S.offMins?.(d) || 0));

// ---------- metas ----------
export function progress(g) {
  if (g.status === 'done') return 1;
  if (g.kind === 'number') return g.target === g.from ? 0 : Math.max(0, Math.min(1, (g.now - g.from) / (g.target - g.from)));
  return g.steps.length ? g.steps.filter(s => s.done).length / g.steps.length : 0;
}
export function expected(g, ref = today()) {
  const t = diff(g.start, g.due); return t <= 0 ? 1 : Math.max(0, Math.min(1, diff(g.start, ref) / t));
}
export function pace(g) {
  if (g.status === 'done') return { k: 'ok', t: 'Conquistada' };
  if (g.status === 'paused') return { k: 'mute', t: 'Em pausa' };
  const n = today(); if (n < g.start) return { k: 'mute', t: `Começa em ${MONTHS[+g.start.slice(5, 7) - 1]}` };
  if (n > g.due) return { k: 'warn', t: 'Prazo passou' };
  const d = progress(g) - expected(g);
  return d < -.12 ? { k: 'warn', t: 'Pede atenção' } : d > .1 ? { k: 'ok', t: 'Adiantada' } : { k: 'ok', t: 'No ritmo' };
}
export const nextStep = g => g.steps.filter(s => !s.done).sort((a, b) => (a.m ?? 99) - (b.m ?? 99))[0];

// ---------- dinheiro ----------
export const brl = (n, c = 0) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: c, minimumFractionDigits: c }).format(n || 0);
export const num = (n, c = 1) => new Intl.NumberFormat('pt-BR', { maximumFractionDigits: c }).format(n || 0);
export const parseNum = s => { if (typeof s === 'number') return s; const t = String(s || '').replace(/[^\d,.-]/g, ''); const v = t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : /\.\d{3}(\D|$)/.test(t) ? t.replace(/\./g, '') : t; return parseFloat(v) || 0; };
export function cash(items) {
  const m = Array.from({ length: 12 }, () => ({ in: 0, out: 0 }));
  for (const i of items) for (const k of i.months || []) if (m[k]) m[k][i.kind === 'in' ? 'in' : 'out'] += +(i.vals?.[k] ?? i.amount) || 0;
  let acc = 0; return m.map(x => ({ ...x, net: x.in - x.out, acc: acc += x.in - x.out }));
}
// Gasto de verdade em um mês ('2027-03'): total que saiu, que entrou e por categoria.
export function spent(doc) { const o = { in: 0, out: 0, cats: {}, n: 0 }; for (const r of doc?.rows || []) { o.n++; if (r.k === 'in') o.in += r.v; else { o.out += r.v; o.cats[r.c] = (o.cats[r.c] || 0) + r.v; } } return o; }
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
