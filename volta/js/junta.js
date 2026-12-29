// Duas mudanças no mesmo item, feitas em lugares diferentes, viram uma só.
// base: como estava antes; meu: como ficou aqui; deles: como ficou lá. O que só um lado mexeu vale; o que os dois mexeram é juntado.
const obj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
export function igual(a, b) { // sem depender da ordem dos campos: o banco devolve em outra ordem
  if (a === b) return true; if (a == null || b == null) return (a ?? null) === (b ?? null);
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((x, i) => igual(x, b[i]));
  if (!obj(a) || !obj(b)) return false;
  const k = new Set([...Object.keys(a), ...Object.keys(b)]); for (const x of k) if (!igual(a[x], b[x])) return false; return true;
}
const SOMA = new Set(['saved', 'focus']), LIVRE = new Set(['note', 'good']); // valores que só crescem por soma, e textos em que nada pode sumir
const chave = x => obj(x) ? (x.id ?? x.i ?? (x.d !== undefined && x.v !== undefined ? `${x.d}|${x.v}` : JSON.stringify(x))) : x;
const crescente = l => l.every((x, i) => !i || l[i - 1] <= x), dias = l => l.length > 1 && l.every(x => obj(x) && typeof x.d === 'string');

function lista(b, m, t, livre) {
  const nums = l => l.every(x => typeof x === 'number');
  if (b.length === m.length && m.length === t.length && b.length && nums(b) && nums(m) && nums(t) && new Set(m).size < m.length) return m.map((x, i) => x === b[i] ? t[i] : x); // um valor por mês
  const id = l => { const n = {}; return new Map(l.map(x => { const k = chave(x), q = n[k] = (n[k] || 0) + 1; return [q > 1 ? `${k}#${q}` : k, x]; })); }, B = id(b), M = id(m), T = id(t), out = [];
  for (const [k, x] of M) { if (T.has(k)) out.push(obj(x) ? junta(B.get(k) ?? null, x, T.get(k), livre) : x); else if (!B.has(k) || !igual(B.get(k), x)) out.push(x); }
  let novos = []; for (const [k, x] of T) if (!M.has(k) && (!B.has(k) || !igual(B.get(k), x))) novos.push(x);
  if (!novos.length) return out;
  const r = [...out, ...novos], ref = m.length > 1 ? m : t.length > 1 ? t : b;
  if (dias(r)) { const cai = ref.length > 1 && ref[0].d > ref[ref.length - 1].d || r.some(x => 'k' in x && 'c' in x); return r.sort((x, y) => x.d === y.d ? (r.every(z => z.i) ? (x.i < y.i ? 1 : -1) : 0) : (x.d < y.d) === cai ? 1 : -1); }
  return nums(r) && crescente(m) && crescente(t) ? r.sort((x, y) => x - y) : r.every(x => typeof x === 'string') && crescente(m) && crescente(t) ? r.sort() : r;
}
export function texto(b, m, t) { // dois textos escritos ao mesmo tempo: guarda os dois
  b = b || ''; m = m || ''; t = t || '';
  if (m === t || t === b) return m; if (m === b) return t;
  if (m.includes(t)) return m; if (t.includes(m)) return t;
  if (b && m.startsWith(b) && t.startsWith(b)) return `${t.trimEnd()}\n${m.slice(b.length).trim()}`;
  return `${t.trimEnd()}\n${m.trimStart()}`;
}
// Mesmo conteúdo, ainda que em outra ordem.
const solto = x => Array.isArray(x) ? x.map(solto).sort((a, b) => JSON.stringify(a) < JSON.stringify(b) ? -1 : 1) : obj(x) ? Object.fromEntries(Object.keys(x).sort().map(k => [k, solto(x[k])])) : x;
export const mesmo = (a, b) => igual(solto(a), solto(b));
export function junta(b, m, t, livre) {
  if (igual(m, t) || igual(b, t)) return m; if (igual(b, m)) return t;
  if (obj(m) && obj(t)) {
    const B = obj(b) ? b : {}, o = {};
    for (const k of new Set([...Object.keys(t), ...Object.keys(m)])) {
      let v = junta(B[k], m[k], t[k], livre || LIVRE.has(k));
      if (SOMA.has(k) && [m[k], t[k]].every(x => typeof x === 'number') && m[k] !== t[k] && !igual(m[k], B[k]) && !igual(t[k], B[k])) v = Math.round((m[k] + t[k] - (+B[k] || 0)) * 100) / 100;
      if (v !== undefined) o[k] = v;
    }
    return o;
  }
  if (Array.isArray(m) && Array.isArray(t)) return lista(Array.isArray(b) ? b : [], m, t, livre);
  if (livre && typeof m === 'string' && typeof t === 'string') return texto(b, m, t);
  if (m === undefined || m === null) return m === null && t !== undefined ? m : t; // apagado aqui e mudado lá: fica o que mudou
  return m;
}
// O item inteiro. Apagar um item vence mudar o item, menos quando ele guarda uma lista de lançamentos.
const PROSA = new Set(['days', 'reviews', 'vision']);
export function juntaItem(c, b, m, t) {
  b = b ?? null; m = m ?? null; t = t ?? null; if (igual(m, t) || igual(b, t)) return m; if (igual(b, m)) return t;
  if (c === 'spend') { const r = junta({ rows: b?.rows || [] }, { ...(m || {}), rows: m?.rows || [] }, { ...(t || {}), rows: t?.rows || [] }); return r.rows.length ? r : null; }
  if (m === null) { if (!PROSA.has(c) && c !== 'settings') return null; const r = junta(b, {}, t, true); return Object.keys(r).length ? r : null; } // some o que era daqui, fica o que mudou lá
  return t === null ? m : junta(b, m, t, PROSA.has(c));
}
export function juntaTudo(b, m, t) {
  const o = {}; for (const c of new Set([...Object.keys(m), ...Object.keys(t)])) { const B = b[c] || {}, M = m[c] || {}, T = t[c] || {}, r = o[c] = {}; for (const id of new Set([...Object.keys(M), ...Object.keys(T)])) { const v = juntaItem(c, B[id], M[id], T[id]); if (v !== null) r[id] = v; } } return o;
}
