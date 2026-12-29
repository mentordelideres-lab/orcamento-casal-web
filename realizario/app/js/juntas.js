// Faturas e extrato são o mesmo dinheiro contado de dois jeitos. Aqui os dois se encontram:
// o pagamento da fatura vale até a fatura chegar; quando ela chega, as compras entram no lugar dele.
import { casa, spendOps, ehFatura } from './leitor.js';

const DIA = /^\d{4}-\d\d-\d\d$/, ordena = L => L.sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : 0), r2 = v => Math.round(v * 100) / 100;
// Faturas que já estão no app: { v: total, due, de: última compra }. As antigas, sem total guardado, valem pela soma.
export function faturas(S, spend = S.spend) {
  const G = {}; for (const m of Object.values(spend)) for (const r of m.rows || []) if (r.im && (r.o || r.cf || S.cfg.trouxe?.[r.im]?.tot)) (G[r.im] ||= []).push(r);
  return Object.entries(G).map(([im, L]) => { const t = S.cfg.trouxe?.[im] || {}, um = new Set(L.map(r => r.d)).size === 1; return { im, v: Number.isFinite(t.tot) ? t.tot : r2(L.reduce((a, r) => a + (r.k === 'in' ? -r.v : r.v), 0)), due: DIA.test(t.due) ? t.due : (um && L[0].o ? L[0].d : null), de: L.reduce((a, r) => (r.o || r.d) > a ? r.o || r.d : a, '') }; });
}
// Pagamentos de fatura gravados que ainda não têm as compras.
export const semFatura = spend => Object.values(spend).flatMap(d => (d.rows || []).filter(r => r.k === 'out' && !r.o && !r.b && ehFatura(r.t))).sort((a, b) => a.d < b.d ? -1 : 1);

// Põe um lote dentro de spend e devolve o novo spend. Com fat, tira do extrato o pagamento que essas compras explicam.
export function encaixa(spend, L, { fat, uid, im }) {
  let s = { ...spend }, tira = [];
  if (fat?.total && fat.due) {
    const usadas = new Set(), f = { v: fat.total, due: fat.due }, P = semFatura(s), pago = P.find(r => Math.abs(r.v - f.v) < .015 && casa(r, [f], usadas)) || P.find(r => casa(r, [f], usadas));
    const novas = pago ? spendOps(L, s, uid, im).add : 0; // compras que já estavam aqui não tiram nada
    if (pago && novas) { const m = pago.d.slice(0, 7); tira = [pago]; const rows = s[m].rows.filter(r => r !== pago); if (rows.length) s[m] = { ...s[m], rows }; else delete s[m]; }
  }
  const { ops, add, dup } = spendOps(L, s, uid, im); for (const [, m, d] of ops) s[m] = d;
  return { spend: s, add, dup, tira };
}
export const mudou = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(m => a[m] !== b[m]).map(m => ['spend', m, b[m]?.rows?.length ? b[m] : null]);
export const ficha = (nome, at, fat, tira) => ({ f: String(nome || '').slice(0, 80), at, ...(fat?.total ? { tot: fat.total } : {}), ...(fat?.due ? { due: fat.due } : {}), ...(fat?.open ? { ab: true } : {}), ...(tira?.length ? { tira } : {}) });
export const guarda = (velhas, novas) => ({ ...Object.fromEntries(Object.entries(velhas || {}).slice(-59)), ...novas });
// Apagar uma fatura devolve o pagamento do extrato, se o extrato ainda estiver aqui.
export function devolve(S, b, vivo) {
  const t = (Array.isArray(b.tira) ? b.tira : []).filter(r => DIA.test(r?.d) && Number.isFinite(r.v) && (!r.im || vivo(r.im))); if (!t.length) return b.ops;
  const ops = [...b.ops]; for (const r of t) { const m = r.d.slice(0, 7), i = ops.findIndex(o => o[0] === 'spend' && o[1] === m), doc = i >= 0 ? ops[i][2] : S.spend[m], rows = doc?.rows || []; if (rows.some(x => x.i === r.i)) continue; const op = ['spend', m, { ...(doc || {}), rows: ordena([...rows, r]) }]; if (i >= 0) ops[i] = op; else ops.push(op); }
  return ops;
}
