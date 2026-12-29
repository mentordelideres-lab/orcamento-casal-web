// Sugere datas de férias cruzando feriados e fins de semana. Só conta de calendário: quem decide é a pessoa e a empresa.
// Dias corridos (CLT, art. 134): até 3 partes, uma com 14 dias ou mais e as outras com 5 ou mais, e nenhuma pode começar
// nos dois dias antes de feriado ou da folga da semana. Dias úteis (autônomo, PJ, banco de horas): sem essas travas.
import { addDays, addMonths, diff, dow, ymd, holidays, easter, range, fmt, MONTHS } from './dates.js';

const junta = l => l.length < 2 ? l[0] || '' : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1], AFAST = 21, FOLEGO = 30;
export const cabe = (total, partes, { modo = 'corridos', jaTirei } = {}) => partes === 1 || (modo === 'uteis' ? total >= partes * 3 : total >= (jaTirei || total < 14 ? 5 : 14) + (partes - 1) * 5);

export function ferias(y, { total = 30, partes = 1, modo = 'corridos', sabado = false, fac = true, foco = 'dias', meses = null, de = '', ate = '', jaTirei = false, ocupado = null } = {}) {
  const clt = modo !== 'uteis', nome = {}; for (const k of [y - 1, y, y + 1]) for (const h of holidays(k)) if (fac || h.kind !== 'fac') nome[h.date] = h.name.replace('Segunda de ', '');
  if (!cabe(total, partes, { modo, jaTirei })) return { planos: [], motivo: clt ? `Para dividir em ${partes}, uma parte precisa ter 14 dias e as outras, pelo menos 5.` : `São poucos dias para dividir em ${partes}.` };
  // calendário corrido, de novembro do ano anterior a fevereiro do seguinte
  const d0 = ymd(y - 1, 10, 1), N = diff(d0, ymd(y + 1, 2, 31)) + 1, D = Array.from({ length: N }, (_, i) => addDays(d0, i)), off = D.map(d => dow(d) === 6 || (dow(d) === 5 && !sabado) || !!nome[d]);
  const E = easter(y), carn = [addDays(E, -50), addDays(E, -46)], alta = D.map(d => { const m = d.slice(5); return m >= '12-15' || m <= '01-31' || m.slice(0, 2) === '07' || (d >= carn[0] && d <= carn[1]); }), escola = D.map(d => { const m = d.slice(5); return m >= '12-20' || m <= '01-31' || m.slice(0, 2) === '07'; });
  const y0 = ymd(y, 0, 1), a0 = Math.max(0, diff(d0, de > y0 ? de : y0)), a1 = diff(d0, ate && ate < ymd(y, 11, 31) ? ate : ymd(y, 11, 31)), pode = meses && meses.length < 12 ? D.map(d => meses.includes(+d.slice(5, 7) - 1)) : null, memo = new Map();
  let perdeu = '';
  const janelas = L => { // melhores começos para uma parte de L dias, sem repetir a mesma época
    if (memo.has(L)) return memo.get(L);
    const W = [];
    for (let s = a0; s <= a1; s++) {
      if (off[s] || (clt && (off[s + 1] || off[s + 2]))) continue;
      let e = s; if (clt) e = s + L - 1; else for (let k = 1; k < L; k++) do e++; while (off[e]);
      if (e >= N - 12 || (ate && D[e] > ate)) continue;
      if (pode) { let ok = true; for (let i = s; i <= e && ok; i++) ok = pode[i]; if (!ok) { perdeu = perdeu || 'meses'; continue; } }
      if (foco === 'escola') { let n = 0; for (let i = s; i <= e; i++) n += escola[i]; if (n < (e - s + 1) * .8) { perdeu = perdeu || 'escola'; continue; } }
      let i = s, f = e, trab = 0; while (off[i - 1]) i--; while (off[f + 1]) f++;
      if (foco === 'calmo') { let ok = true; for (let k = i; k <= f && ok; k++) ok = !alta[k]; if (!ok) { perdeu = perdeu || 'calmo'; continue; } }
      for (let k = s; k <= e; k++) trab += !off[k];
      W.push({ s, e, i, f, dias: f - i + 1, trab, L, nota: f - i + 1 + trab * .15 - (ocupado ? ocupado(D[s], D[e]) * 4 : 0) });
    }
    const med = W.map(w => w.dias).sort((a, b) => a - b)[W.length >> 1] || 0, out = [];
    for (const w of W.sort((a, b) => b.nota - a.nota || a.s - b.s)) { if (out.length >= 12) break; if (out.every(o => Math.abs(o.s - w.s) >= 14)) out.push(w); }
    out.med = med; memo.set(L, out); return out;
  };
  const min = clt ? 5 : Math.min(5, Math.floor(total / partes)), topo = clt && !jaTirei && total >= 14 ? 14 : min, somas = partes === 1 ? [[total]] : [];
  if (partes === 2) for (let b = min; b <= total - b; b++) if (total - b >= topo) somas.push([total - b, b]);
  if (partes === 3) for (let c = min; c * 3 <= total; c++) for (let b = c; b <= total - b - c; b++) if (total - b - c >= topo) somas.push([total - b - c, b, c]);
  const por = new Map(), livre = (a, b) => a.f + FOLEGO < b.i || b.f + FOLEGO < a.i, guarda = l => { const n = l.reduce((a, w) => a + w.nota, 0), k = l[0].s, x = por.get(k); if (!x || n > x.n) por.set(k, { n, l }); };
  for (const [a, b, c] of somas) for (const A of janelas(a)) { if (!b) { guarda([A]); continue; } for (const B of janelas(b)) { if (!livre(A, B)) continue; if (!c) { guarda([A, B]); continue; } for (const C of janelas(c)) if (livre(A, C) && livre(B, C)) guarda([A, B, C]); } }
  const planos = []; for (const p of [...por.values()].sort((a, b) => b.n - a.n || a.l[0].s - b.l[0].s)) { if (planos.length >= 4) break; if (planos.every(q => Math.abs(q.l[0].s - p.l[0].s) >= AFAST)) planos.push(p); }
  const nomes = (a, b) => { const r = []; for (let i = a; i <= b; i++) if (nome[D[i]] && !r.includes(nome[D[i]])) r.push(nome[D[i]]); return r; };
  return {
    motivo: planos.length ? '' : perdeu === 'meses' ? `${total} dias não cabem nos meses que você deixou marcados. Libere mais um.` : perdeu === 'calmo' ? 'Não sobrou data fora da alta temporada com essas escolhas.' : perdeu === 'escola' ? 'Essa quantidade não cabe nas férias da escola. Tente dividir ou usar menos dias.' : 'Não achei data com essas escolhas. Mude os limites.',
    planos: planos.map(({ l }) => {
      const P = [...l].sort((a, b) => a.s - b.s).map(w => ({ start: D[w.s], end: D[w.e], de: D[w.i], ate: D[w.f], usa: w.L, dias: w.dias, trab: w.trab, antes: nomes(w.i, w.s - 1), dentro: nomes(w.s, w.e), depois: nomes(w.e + 1, w.f), ds: D.slice(w.i, w.f + 1).map((d, k) => ({ d, t: w.i + k < w.s || w.i + k > w.e ? (nome[d] ? 'h' : 'l') : nome[d] ? 'hf' : off[w.i + k] ? 'lf' : 'f' })) }));
      const dias = P.reduce((a, p) => a + p.dias, 0); return { partes: P, dias, usa: total, id: P.map(p => p.start).join('+'), mais: dias - l.reduce((a, w) => a + janelas(w.L).med, 0) };
    }),
  };
}

// Explica em palavras, inclusive o que não é tão bom.
export function porque(p, modo) {
  const t = [], v = p.antes.length ? `emenda com ${junta(p.antes)} antes` : p.de < p.start ? 'começa logo depois do fim de semana' : '', d = p.depois.length ? `termina colado em ${junta(p.depois)}` : p.end < p.ate ? 'acaba junto com um fim de semana' : '';
  if (v || d) { const s = [v, d].filter(Boolean).join(' e '); t.push(s[0].toUpperCase() + s.slice(1) + '.'); }
  if (p.dentro.length) t.push(modo === 'uteis' ? `${junta(p.dentro)} ${p.dentro.length > 1 ? 'caem' : 'cai'} no meio e não ${p.dentro.length > 1 ? 'gastam' : 'gasta'} seus dias.` : `${junta(p.dentro)} ${p.dentro.length > 1 ? 'caem' : 'cai'} no meio e ${p.dentro.length > 1 ? 'contam' : 'conta'} como férias.`);
  if (p.start <= '2027-07-25' && p.end >= '2027-06-24') t.push('Tem Copa do Mundo Feminina no Brasil de 24 de junho a 25 de julho: passagem e hotel podem subir nas cidades dos jogos.');
  return t;
}
export const pedido = (pl, modo) => `Oi! Queria combinar minhas férias. Pensei em:\n${pl.partes.map(p => `• ${range(p.start, p.end)} de ${p.start.slice(0, 4)}, ${p.usa} dias${modo === 'uteis' ? ' úteis' : ''}`).join('\n')}\nEssas datas funcionam para a equipe?`;
export const quandoPedir = (start, hoje) => { const d = addMonths(start, -2); return d > hoje ? d : addDays(hoje, 1); };
