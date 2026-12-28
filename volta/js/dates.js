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
export function parseQuick(text, base = today()) {
  let t = ` ${text.trim()} `, date = null, time = null, mins = null;
  const B = '(?<![\\p{L}\\d/])', A = '(?![\\p{L}\\d/])';
  const take = (re, fn) => { const m = t.match(new RegExp(B + re + A, 'iu')); if (m && fn(m) !== false) t = t.replace(m[0], ' '); };
  const next = w => { const n = (w - dow(base) + 7) % 7; return addDays(base, n || 7); };
  take('(?:por\\s+)?(\\d{1,3})\\s?min(?:utos)?', m => { mins = +m[1]; });
  take('por\\s+(\\d)\\s?h(?:oras?)?', m => { mins = +m[1] * 60; });
  take('(?:[àa]s\\s+)?(\\d{1,2})(?:h|:)(\\d{2})?', m => { if (+m[1] > 23 || +(m[2] || 0) > 59 || (m[0].includes(':') && !m[2])) return false; time = `${p2(m[1])}:${m[2] || '00'}`; });
  take('depois de amanh[ãa]', () => { date = addDays(base, 2); });
  if (!date) take('amanh[ãa]', () => { date = addDays(base, 1); });
  if (!date) take('hoje', () => { date = base; });
  if (!date) take('(?:dia\\s+)?(\\d{1,2})/(\\d{1,2})', m => {
    if (m[2] < 1 || m[2] > 12 || m[1] < 1 || m[1] > 31) return false;
    const y = +base.slice(0, 4); let d = ymd(y, m[2] - 1, m[1]); if (d < base) d = ymd(y + 1, m[2] - 1, m[1]);
    if (iso(toDate(d)) !== d) return false; date = d;
  });
  if (!date) take('dia\\s+(\\d{1,2})', m => {
    let d = base.slice(0, 8) + p2(m[1]); if (d < base) d = addMonths(base.slice(0, 8) + '01', 1).slice(0, 8) + p2(m[1]);
    if (iso(toDate(d)) !== d) return false; date = d;
  });
  if (!date) take('(?:na |no |pr[óo]xim[ao] )?(segunda|ter[çc]a|quarta|quinta|sexta)(?:-feira)?(?!\\s+(?:via|vez|parte|dose|etapa|fase|prova|aula|série))', m => { date = next(DN[m[1].toLowerCase()]); });
  if (!date) take('(?:no )?(s[áa]bado|domingo)', m => { date = next(DN[m[1].toLowerCase()]); });
  if (!date) { const m = t.match(/\s(seg|ter|qua|qui|sex|s[áa]b|dom)\s*$/iu); if (m && t.trim().includes(' ')) { date = next(DA[m[1].toLowerCase()]); t = t.slice(0, m.index); } }
  t = t.replace(/\s+/g, ' ').replace(/\s+(às|as|em|no|na|de|dia)\s*$/iu, '').trim();
  return { title: cap(t || text.trim()), date, time, mins };
}
