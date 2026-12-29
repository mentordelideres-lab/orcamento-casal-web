// Datas sempre como texto local "AAAA-MM-DD", para nunca escorregar de fuso.
const p2 = n => String(n).padStart(2, '0');
export const iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d || 1); };
export const today = () => iso(new Date());
export const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return iso(d); };
export const addMonths = (s, n) => {
  const d = toDate(s), day = d.getDate();
  d.setDate(1); d.setMonth(d.getMonth() + n);
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return iso(d);
};
export const diff = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5); // dias de a até b
export const dow = s => (toDate(s).getDay() + 6) % 7;                      // segunda = 0
export const weekStart = s => addDays(s, -dow(s));
export const weekDays = s => Array.from({ length: 7 }, (_, i) => addDays(weekStart(s), i));
export const yearDays = y => (new Date(y, 1, 29).getMonth() === 1 ? 366 : 365);
export const monthDays = (y, m) => new Date(y, m + 1, 0).getDate();
export const ymd = (y, m, d) => `${y}-${p2(m + 1)}-${p2(d)}`;

const F = o => { const f = new Intl.DateTimeFormat('pt-BR', o); return s => f.format(toDate(s)); };
const strip = f => s => f(s).replace(/\./g, '');
export const fmt = {
  full: F({ weekday: 'long', day: 'numeric', month: 'long' }),
  day: F({ day: 'numeric', month: 'long' }),
  short: strip(F({ day: 'numeric', month: 'short' })),
  shortY: strip(F({ day: 'numeric', month: 'short', year: 'numeric' })),
  wd: strip(F({ weekday: 'short' })),
  wdl: F({ weekday: 'long' }),
  mon: strip(F({ month: 'short' })),
  month: F({ month: 'long' }),
};
export const MON = Array.from({ length: 12 }, (_, i) => fmt.mon(ymd(2027, i, 1)));
export const MONTHS = Array.from({ length: 12 }, (_, i) => fmt.month(ymd(2027, i, 1)));
export const WD = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
export const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;

export function range(a, b) {
  if (a === b) return fmt.day(a);
  const A = toDate(a), B = toDate(b);
  return A.getMonth() === B.getMonth() ? `${A.getDate()} a ${fmt.day(b)}` : `${fmt.short(a)} a ${fmt.short(b)}`;
}
export function rel(s) {
  const n = diff(today(), s);
  if (n === 0) return 'hoje'; if (n === 1) return 'amanhã'; if (n === -1) return 'ontem';
  if (n > 0) return n < 60 ? `em ${n} dias` : `em ${Math.round(n / 30.4)} meses`;
  return n > -60 ? `há ${-n} dias` : `há ${Math.round(-n / 30.4)} meses`;
}

export function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4,
    f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30,
    i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
    n = h + l - 7 * m + 114;
  return ymd(y, Math.floor(n / 31) - 1, n % 31 + 1);
}
let memo = {}, extra = null, hidden = {}, rank = null;
export const setLocal = (f, off, r) => { extra = f; hidden = off || {}; rank = r; memo = {}; };
// kind: nac (nacional), est, mun, meu (a pessoa incluiu) e fac (ponto facultativo). Uma entrada por data.
export function allHolidays(y) {
  const E = easter(y), f = (m, d, name) => ({ date: ymd(y, m - 1, d), name, kind: 'nac', key: `nac:${m}-${d}` }), v = (n, name, kind = 'fac') => ({ date: addDays(E, n), name, kind, key: `${kind}:${n}` });
  return [
    f(1, 1, 'Ano Novo'), v(-48, 'Segunda de Carnaval'), v(-47, 'Carnaval'), v(-2, 'Sexta-feira Santa', 'nac'), f(4, 21, 'Tiradentes'), f(5, 1, 'Dia do Trabalho'), v(60, 'Corpus Christi'),
    f(9, 7, 'Independência'), f(10, 12, 'Nossa Senhora Aparecida'), f(11, 2, 'Finados'), f(11, 15, 'Proclamação da República'), f(11, 20, 'Consciência Negra'), f(12, 25, 'Natal'), ...(extra ? extra(y) : []),
  ].sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : rank ? rank[a.kind] - rank[b.kind] : 0);
}
export function holidays(y) {
  if (memo[y]) return memo[y];
  const by = {};
  for (const h of allHolidays(y)) if (!hidden[h.key] && !by[h.date]) by[h.date] = { ...h, nat: h.kind === 'nac' };
  return memo[y] = Object.values(by).sort((a, b) => a.date < b.date ? -1 : 1);
}
export const holidayOn = s => holidays(+s.slice(0, 4)).find(h => h.date === s);

// ---------- folgas: onde cada dia pedido rende mais ----------
// off(d) diz se o dia já é livre. Para cada feriado, vê a maior janela possível gastando 0 a 5 dias;
// depois escolhe a combinação que soma mais dias livres com o saldo que a pessoa tem.
export function folgas(y, saldo, { fac = true, from = ymd(y, 0, 1) } = {}) {
  const hs = holidays(y).filter(h => fac || h.kind !== 'fac'), H = new Set(hs.map(h => h.date)), off = d => dow(d) > 4 || H.has(d) || (d.endsWith('-01-01') || d.endsWith('-12-25'));
  const grow = (d, dir) => { let x = d; while (off(addDays(x, dir))) x = addDays(x, dir); return x; };
  const win = h => {
    const L = [grow(h.date, -1)], R = [grow(h.date, 1)];
    for (let i = 1; i <= 5; i++) { L.push(grow(addDays(L[i - 1], -1), -1)); R.push(grow(addDays(R[i - 1], 1), 1)); }
    const out = [];
    for (let c = 0; c <= Math.min(5, saldo); c++) {
      let best = null; for (let i = 0; i <= c; i++) { const w = { start: L[i], end: R[c - i], cost: c }; w.days = diff(w.start, w.end) + 1; if (!best || w.days > best.days) best = w; }
      if (best.days >= 3 && best.days > 2 + c && best.end >= from) out.push(best); // só vale pedir folga que rende
    }
    return out;
  };
  const W = hs.map(h => ({ h, w: win(h) })).filter(x => x.w.length), mem = new Map();
  const go = (i, left, last) => {
    if (i === W.length) return { n: 0, l: [] };
    const k = `${i}/${left}/${last}`; if (mem.has(k)) return mem.get(k);
    let best = go(i + 1, left, last);
    if (W[i].h.date > last) for (const w of W[i].w) if (w.cost <= left && w.start > last) { const r = go(i + 1, left - w.cost, w.end); if (r.n + w.days > best.n) best = { n: r.n + w.days, l: [{ ...w, h: W[i].h }, ...r.l] }; }
    mem.set(k, best); return best;
  };
  return go(0, saldo, '').l.map(w => {
    const ds = Array.from({ length: w.days }, (_, i) => addDays(w.start, i)), inn = hs.filter(h => h.date >= w.start && h.date <= w.end);
    return { ...w, name: [...new Set(inn.map(h => h.name.replace('Segunda de ', '')))].join(' e '), hol: inn.map(h => h.date), bridge: ds.filter(d => !off(d)), ds };
  });
}

// "dentista sexta 14h 30min" → { title, date, time, mins }
const DN = { segunda: 0, 'terça': 1, terca: 1, quarta: 2, quinta: 3, sexta: 4, 'sábado': 5, sabado: 5, domingo: 6 };
const DA = { seg: 0, ter: 1, qua: 2, qui: 3, sex: 4, 'sáb': 5, sab: 5, dom: 6 };
const MES = ['janeiro|jan', 'fevereiro|fev', 'mar[çc]o|mar', 'abril|abr', 'maio|mai', 'junho|jun', 'julho|jul', 'agosto|ago', 'setembro|set', 'outubro|out', 'novembro|nov', 'dezembro|dez'], plano = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function parseQuick(text, base = today()) {
  let t = ` ${text.trim()} `, date = null, time = null, mins = null;
  // Sem olhar para trás ((?<!…)): Safari antes do iOS 16.4 não abre o arquivo inteiro por causa disso.
  const B = '(^|[^\\p{L}\\d/])', A = '(?![\\p{L}\\d/])';
  const take = (re, fn) => { const R = new RegExp(`${B}(${re})${A}`, 'giu'); for (let x; (x = R.exec(t));) { const m = x.slice(2), i = x.index + x[1].length, r = fn(m, t.slice(0, i)); if (r === null) { R.lastIndex = i + 1; continue; } if (r !== false) t = t.slice(0, i) + ' ' + t.slice(i + m[0].length); return; } }; // null: não era este, procura o próximo
  const next = w => { const n = (w - dow(base) + 7) % 7; return addDays(base, n || 7); };
  const hr = (h, m = 0) => { if (h > 23 || m > 59) return false; time = `${p2(h)}:${p2(m)}`; };
  // "às 3" quase sempre é da tarde. "às 5h" pode ser um voo cedo: fica como foi escrito.
  const turno = (h, w) => { w = plano(w || ''); return /noite/.test(w) ? (h === 12 ? 0 : h < 12 && h > 4 ? h + 12 : h) : /tarde/.test(w) ? (h < 12 ? h + 12 : h) : /manha|madrugada/.test(w) ? (h === 12 && /madrugada/.test(w) ? 0 : h) : null; };
  const HM = '(\\d{1,2})(?:(?:\\s?h(?:oras?)?|:)(\\d{2})?)?', DA_ = '\\s+d[ae]\\s+(manh[ãa]|tarde|noite|madrugada)';
  take(`(?:das?\\s+)?(\\d{1,2})(?:h|:)?(\\d{2})?\\s*(?:[àa]s|at[ée](?:\\s+[àa]s)?|-|–)\\s*(\\d{1,2})(?:h|:)(\\d{2})?`, m => { // das 14h às 16h
    const a = +m[1] * 60 + +(m[2] || 0), b = +m[3] * 60 + +(m[4] || 0); if (b <= a || (a < 360 && b - a > 480 && !/^d/i.test(m[0].trim())) || +m[3] > 23 || +(m[2] || 0) > 59 || +(m[4] || 0) > 59) return false; mins = b - a; return hr(+m[1], +(m[2] || 0)); });
  if (!mins) take('(?:por\\s+|durante\\s+)?meia\\s+hora', () => { mins = 30; });
  if (!mins) take('(?:por\\s+|durante\\s+)?(\\d{1,3})\\s?min(?:utos)?', m => { if (!+m[1]) return false; mins = +m[1]; });
  if (!mins) take('(?:por|durante)\\s+(\\d{1,2})\\s?h(?:oras?)?(?:\\s?(\\d{2})|(\\s+e\\s+meia))?', m => { if (!+m[1] || +m[1] > 16) return false; mins = +m[1] * 60 + (m[3] ? 30 : +(m[2] || 0)); });
  if (!mins) take('(\\d{1,2})\\s+horas?(\\s+e\\s+meia)?(?!\\s+d[ae]\\s+(?:manh|tarde|noite|madrug))', (m, antes) => { if (/\s(?:[àa]s|das?)\s+$/iu.test(antes)) return null; if (!+m[1] || +m[1] > 5) return false; mins = +m[1] * 60 + (m[2] ? 30 : 0); });
  if (!time) take(`(?:[àa]s\\s+)?${HM}(\\s+e\\s+meia)?${DA_}`, m => hr(turno(+m[1], m[4]), m[3] ? 30 : +(m[2] || 0)));
  if (!time) take('(?:ao\\s+)?meio[\\s-]dia(\\s+e\\s+meia)?', m => hr(12, m[1] ? 30 : 0));
  if (!time) take('(?:[àa]\\s+)?meia[\\s-]noite', () => hr(0));
  if (!time) take('[àa]s\\s+(\\d{1,2})(?:\\s?(?:h|:|horas?)\\s?(\\d{2})?)?(\\s+e\\s+meia)?', m => { const h = +m[1]; return hr(h >= 1 && h <= 4 ? h + 12 : h, m[3] ? 30 : +(m[2] || 0)); });
  if (!mins) take('([1-5])h(?:(\\d{2})|(\\s+e\\s+meia))?', m => { if (+(m[2] || 0) > 59) return false; mins = +m[1] * 60 + (m[3] ? 30 : +(m[2] || 0)); }); // "caminhar 1h" é duração
  if (!time) take('(\\d{1,2})(?:h|:)(\\d{2})?', m => m[0].includes(':') && !m[2] ? false : hr(+m[1], +(m[2] || 0)));
  take('depois de amanh[ãa]', () => { date = addDays(base, 2); });
  if (!date) take('amanh[ãa]', () => { date = addDays(base, 1); });
  if (!date) take('hoje', () => { date = base; });
  const marca = (d, m, y) => { // sem ano, vale a próxima vez que essa data existe
    if (m < 1 || m > 12 || d < 1 || d > 31) return false; const Y = +base.slice(0, 4), ok = x => iso(toDate(x)) === x;
    if (y) { const x = ymd(y < 100 ? 2000 + y : y, m - 1, d); if (!ok(x)) return false; date = x; return; }
    for (let k = 0; k < 9; k++) { const x = ymd(Y + k, m - 1, d); if (ok(x) && x >= base) { date = x; return; } } return false;
  };
  if (!date) take('(?:no\\s+)?(?:dia\\s+)?(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}|\\d{2}))?', m => marca(+m[1], +m[2], +m[3] || 0));
  if (!date) take('(?:no\\s+)?(?:dia\\s+)?(\\d{1,2})[-.](\\d{1,2})[-.](\\d{4})', m => marca(+m[1], +m[2], +m[3]));
  if (!date) take(`(?:no\\s+|em\\s+)?(?:dia\\s+)?(\\d{1,2})[ºo°]?\\s+(?:de\\s+)?(${MES.join('|')})\\.?(?:\\s+(?:de\\s+)?(\\d{4}))?`, m => marca(+m[1], MES.findIndex(r => new RegExp(`^(?:${r})$`, 'i').test(m[2])) + 1, +m[3] || 0));
  if (!date) take('(?:no\\s+|todo\\s+)?dia\\s+(\\d{1,2})[ºo°]?', m => { // "dia 30" em fevereiro é o último dia do mês
    const n = +m[1]; if (n < 1 || n > 31) return false; const em = x => { const [y, k] = [+x.slice(0, 4), +x.slice(5, 7) - 1]; return ymd(y, k, Math.min(n, monthDays(y, k))); };
    const d = em(base); date = d >= base ? d : em(addMonths(base.slice(0, 8) + '01', 1));
  });
  if (!date) take('(?:na |no |pr[óo]xim[ao] )?(segunda|ter[çc]a|quarta|quinta|sexta)(?:-feira)?(?:\\s+que\\s+vem)?(?!\\s+(?:via|vez|parte|dose|etapa|fase|prova|aula|série))', m => { date = next(DN[m[1].toLowerCase()]); });
  if (!date) take('(?:no )?(s[áa]bado|domingo)(?:\\s+que\\s+vem)?', m => { date = next(DN[m[1].toLowerCase()]); });
  if (!date) { const m = t.match(/\s(seg|ter|qua|qui|sex|s[áa]b|dom)\s*$/iu); if (m && t.trim().includes(' ')) { date = next(DA[m[1].toLowerCase()]); t = t.slice(0, m.index); } }
  t = t.replace(/\s+/g, ' ').replace(/\s+(às|as|em|no|na|de|do|da|dia|ao|à|por|,)\s*$/iu, '').trim();
  return { title: cap(t || text.trim()), date, time, mins };
}
