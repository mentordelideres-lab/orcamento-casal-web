// Lê papel: PDF (extrato, fatura, lista) e foto. O PDF com texto é lido aqui no aparelho, com o pdf.js.
// Foto e PDF escaneado viram imagens; só vão para o Claude quando a pessoa pede.
import { day, money, plain } from './leitor.js';

const STACKM = /^(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-zç]*\.?$/i;

// Arquivos abertos ficam só na memória desta página, fora do rascunho.
export const bag = { key: '', blobs: [], buf: null, name: '' };
export const keep = o => Object.assign(bag, { blobs: [], buf: null, name: '' }, o, { key: Date.now().toString(36) }).key;

let lib;
async function openPdf(buf, password) {
  lib ||= import('./pdf/pdf.js').then(m => { m.GlobalWorkerOptions.workerSrc = new URL('./pdf/worker.js', import.meta.url).href; return m; });
  const m = await lib.catch(() => { lib = null; throw new Error('semleitor'); });
  try { return await m.getDocument({ data: new Uint8Array(buf.slice(0)), password, isEvalSupported: false, verbosity: 0, useWasm: false, wasmUrl: new URL('./pdf/', import.meta.url).href }).promise; }
  catch (e) { throw new Error(e?.name === 'PasswordException' ? (password ? 'senha2' : 'senha') : 'pdfruim'); }
}

// ---------- do desenho da página para linhas com colunas ----------
// Há faturas com o dia em uma linha e o mês embaixo ("09" / "SET"), e a compra entre os dois. Junta os dois na altura da compra.
export function stack(I) {
  const mid = i => (i.x + i.x2) / 2, gone = new Set(), add = [];
  for (const a of I) {
    if (!/^\d{1,2}$/.test(a.s.trim()) || +a.s < 1 || +a.s > 31) continue;
    const b = I.find(b => !gone.has(b) && STACKM.test(b.s.trim()) && a.y - b.y > 1 && a.y - b.y < Math.max(a.h, b.h) * 2.6 && Math.abs(mid(a) - mid(b)) < Math.max(a.h, b.h) * 1.5); if (!b) continue;
    const y = (a.y + b.y) / 2, k = I.filter(i => i !== a && i !== b && i.s.trim() && i.x > Math.max(a.x2, b.x2) && i.y <= a.y + a.h && i.y >= b.y - b.h).sort((p, q) => Math.abs(p.y - y) - Math.abs(q.y - y))[0];
    gone.add(a); gone.add(b); add.push({ s: `${a.s.trim()} ${b.s.trim()}`, x: Math.min(a.x, b.x), x2: Math.max(a.x2, b.x2), y: k ? k.y : y, h: Math.max(a.h, b.h) });
  }
  return add.length ? [...I.filter(i => !gone.has(i)), ...add] : I;
}
export function toLines(items) { // items: { s, x, x2, y, h }
  const L = []; for (const it of [...items].filter(i => i.s.trim()).sort((a, b) => b.y - a.y || a.x - b.x)) { const l = L.find(l => Math.abs(l.y - it.y) <= Math.max(2, Math.min(l.h, it.h) * .4)); if (l) { l.it.push(it); l.h = Math.max(l.h, it.h); } else L.push({ y: it.y, h: it.h, it: [it] }); }
  return L.map(l => {
    const C = []; for (const i of l.it.sort((a, b) => a.x - b.x)) { const p = C[C.length - 1], gap = p ? i.x - p.x2 : 0, glue = p && (/^[-+−]?\s?(r\$)?$/i.test(p.s.trim()) || (/^[cd]$/i.test(i.s.trim()) && /\d,\d{2}$/.test(p.s) && gap < l.h * 3)); if (p && (gap < l.h * 1.1 || glue)) { p.s += (gap > l.h * .12 && !/\s$/.test(p.s) && !/^\s/.test(i.s) ? ' ' : '') + i.s; p.x2 = Math.max(p.x2, i.x2); } else C.push({ s: i.s, x: i.x, x2: i.x2 }); }
    return C.map(c => ({ ...c, s: c.s.replace(/\s+/g, ' ').trim() }));
  });
}
const M3 = 'jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez', DATE = new RegExp(`^(\\d{1,2}[/.-]\\d{1,2}(?:[/.-](?:\\d{4}|\\d{2}))?|\\d{1,2}\\s*(?:de\\s+|[/-])?(?:${M3})[a-zç]*\\.?(?:\\s*(?:de\\s+|[/-])?\\d{4})?)(?=$|[\\s,])[\\s,-]*`, 'i');
const CASH = /[-+−]?\s?(?:R\$)?\s?[-+−]?\s?\d{1,3}(?:\.?\d{3})*,\d{2}(?!\d)\s?(?:[-+−](?!\s?\d)|[CD](?![\p{L}]))?/giu;
const HEAD = [['cr', /^(credito|entradas?)( ?\(?r\$\)?)?$/], ['db', /^(debito|saidas?)( ?\(?r\$\)?)?$/], ['sd', /^saldo( ?\(?r\$\)?)?( do dia)?$/], ['us', /(us\$|dolar|cotacao)/], ['v', /^valor( ?\(?(em )?r\$\)?)?$/]];
const NO = /^(saldo|total|subtotal|sub total|limite|valor (total|da fatura|minimo)|pagamento minimo|encargos|juros|multa|iof (di|re)|resumo|vencimento|emissao|periodo|cotacao|proxima fatura|melhor dia)\b/;
function cut(c) { // separa "Uber 23,90" em texto e valor, com a posição de cada um
  const out = [], w = (c.x2 - c.x) / Math.max(1, c.s.length); let i = 0;
  for (const m of c.s.matchAll(CASH)) { const t = c.s.slice(i, m.index).trim(); if (t) out.push({ s: t, x: c.x + i * w, x2: c.x + m.index * w }); out.push({ s: m[0].trim(), v: money(m[0].replace(/[−]/g, '-')), sg: /[-−]/.test(m[0]) || /d$/i.test(m[0]) ? -1 : /\+/.test(m[0]) || /c$/i.test(m[0]) ? 1 : 0, x: c.x + m.index * w, x2: c.x + (m.index + m[0].length) * w }); i = m.index + m[0].length; }
  const t = c.s.slice(i).trim(); if (t) out.push({ s: t, x: c.x + i * w, x2: c.x2 }); return out;
}
// ---------- fatura de cartão ----------
// O que uma fatura diz de si mesma: vencimento, total, cartões. Serve para conferir a soma das compras.
const VAL = '(\\d{1,3}(?:\\.?\\d{3})*,\\d{2})(?!\\d)', brn = v => money(v.replace(/\./g, ''));
export function about(pages) {
  const T = pages.flat().map(l => plain(l.map(c => c.s).join(' '))), all = T.join(' \n '), get = re => all.match(re);
  const DT = `(\\d{1,2}\\/\\d{1,2}\\/\\d{2,4}|\\d{1,2} (?:de )?(?:${M3})[a-z]*\\.? (?:de )?\\d{4})`, due = get(new RegExp(`venc(?:imento|e em|e)?\\b[^\\d\\n]{0,30}${DT}`)) || get(new RegExp(`venc(?:imento|e em)\\b[^\\d]{0,60}${DT}`)), tot = [];
  for (const m of all.matchAll(new RegExp(`(?:total (?:da |desta |dessa |de sua )?fatura|total a pagar|valor total|pagamento total|valor (?:da|desta) (?:sua )?fatura)(?! ?anterior)(?: ?\\([^)]*\\))?[^\\d\\n]{0,14}${VAL}`, 'g'))) { const before = all.slice(all.lastIndexOf('\n', m.index), m.index); if (!/final \d{4}|anterior/.test(before)) tot.push(brn(m[1])); }
  const card = /\bfatura\b/.test(all) && (due || tot.length) && !/\bsaldo (do dia|em conta|disponivel)\b/.test(all);
  return card ? { due: due ? day(due[1], 'past') : null, totals: tot, open: /extrato em aberto|fatura (em )?aberta|fatura parcial|ate o fechamento da fatura/.test(all) } : null;
}
const LATER = /lancamentos? (programados|futuros)|proximas? faturas?|parcelas? (futuras|a vencer)/, AFTER = /^(resumo|taxas?\b|encargos|limites?\b|simulac|opcoes de|formas de pagamento|juros|beneficios|programa de)/, BACK = /^(lancamentos?|transacoes|compras|gastos|despesas|movimenta)/;
const FUT = /^(proximos |outros )?(lancamentos?|debitos?|pagamentos?|transacoes|movimentacoes|compromissos) (futuros?|programad[oa]s?|agendad[oa]s?|previst[oa]s?|a vencer)\b|^agendamentos?\b|^proximos (lancamentos|debitos|pagamentos)\b/;
const diasEntre = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const PAY = /^(pagamentos?|pagto|pgto|pag)\b/;
export function split(t) { // "LOJA ( 02/05 )" → nome e parcela
  const m = t.match(/^(.*?)[\s\-–]*(?:\(\s*|\s|\*)(?:parc(?:ela)?\.?\s*)?(\d{1,2})(?:\s*(?:\/|\sde\s)|(de)(?=\d\d))\s*(\d{1,2})\s*\)?$/i); if (m) m.splice(3, 1, ...(m[3] && m[2].length < 2 ? [0] : [])); if (!m || !m[1].trim() || +m[2] < 1 || +m[2] > +m[3] || +m[3] < 2 || +m[3] > 48) return { t, p: null };
  return { t: m[1].replace(/[\s(\-–]*(parc(ela)?\.?)?[\s(\-–]*$/i, '').trim(), p: [+m[2], +m[3]] };
}
const BRAND = [[/^(dl|pg|pag)? ?\*? ?99 ?(\*$|ride|pop|app|$)/, '99'], [/^(dl|pg)? ?\*? ?uber ?\*? ?one/, 'Uber One'], [/^dl ?\*? ?uber/, 'Uber'], [/^99 ?food ?\*? ?(?=$)/, '99Food'], [/^apple ?\.?com/, 'Apple'], [/^drogasil ?\d*$/, 'Drogasil'], [/^bradesco aut/, 'Bradesco Seguro Auto'], [/^top sp /, 'Bilhete TOP'], [/mercado ?\*? ?(mercado)? ?liv|mercadoli/, 'Mercado Livre'], [/\bpao de acucar\b/, 'Pão de Açúcar'], [/keeta/, 'Keeta'], [/\bifood|^ifd ?\*/, 'iFood'], [/uber ?\*? ?eats/, 'Uber Eats'], [/^uber\b/, 'Uber'], [/raia drogasil/, 'Raia Drogasil'], [/^dia brasil/, 'Dia Supermercado'], [/^amazon ?prime/, 'Amazon Prime'], [/^(amazon|amzn)/, 'Amazon'], [/^netflix/, 'Netflix'], [/^spotify|dl ?\*? ?spotify/, 'Spotify'], [/^google ?\*/, 'Google'], [/shopee/, 'Shopee']];
export function shop(t) { // nome da maquininha → nome que a pessoa reconhece
  if (/^estorno\b/i.test(t)) return `Estorno: ${shop(t.replace(/^estorno\s*(de|da|do|-|:)?\s*/i, '') || 'compra')}`;
  const b = BRAND.find(b => b[0].test(plain(t))); if (b) return b[1];
  let s = t.replace(/^99 ?food ?\* ?(99 ?food ?)?/i, '99Food ').replace(/^\d{4,6}\s(?=\p{L})/u, '').replace(/^(dl|mp|mercadopago|pag|pagseguro|ps|pg|ec|ebn|sumup|zp|pp|picpay|stone|ton|iz|infinitepay|htm|hotmart)\s?\*\s?/i, '').replace(/\*/g, ' ').replace(/\s(lj|loja|fil|filial)\.?\s*\d+$/i, '').replace(/\s\d{3,}(\s[A-Z]{2,4})?$/, '').replace(/\s(ltda|eireli|s\/?a|me|epp)\.?$/i, '').replace(/\s+/g, ' ').trim() || t;
  if (s === s.toUpperCase()) s = s.toLowerCase().split(' ').map((w, i) => i && /^(de|do|da|dos|das|e|em|com)$/.test(w) ? w : w.length < 3 && !/^\d/.test(w) ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1)).join(' ');
  return s;
}
export const nome = t => { // "PIX ENVIADO JOSE LIMA 05/12" → "Pix Jose Lima"
  const cru = String(t).trim(), px = /^(pix|ted|doc)\b/i.exec(cru)?.[1], s = cru.replace(/^(pix|ted|doc)\s+/i, '').replace(/^(enviad[oa]|transf\w*|qrs?)\s+/i, '').replace(/^(para|-|:)\s+/i, '').replace(/^(pag(amen)?to|pagto|deb(ito)?\.? ?(aut(om(atico)?)?|em conta)\.?|compra (no |com )?(cartao|cartão|debito|débito)( debito)?|da|int|rshop)\s+[-:]?\s*/i, '').replace(/\s\d{1,2}\/\d{1,2}(\/\d{2,4})?$/, '').trim() || cru;
  return ((px ? (px.toLowerCase() === 'pix' ? 'Pix ' : px.toUpperCase() + ' ') : '') + shop(s)).slice(0, 60); };
const r2 = v => Math.round(v * 100) / 100;
// Confere as compras com o total escrito na fatura e separa o que não é compra deste mês.
function bill(A, X, cards, out) {
  const sum = L => r2(L.reduce((a, r) => a + r.v, 0)), now = X.filter(r => !r.late), late = X.filter(r => r.late), hit = v => A.totals.some(t => Math.abs(t - v) < .015); let L = now;
  if (late.length && !hit(sum(now)) && hit(sum(X))) L = X; else late.forEach(r => out.push({ t: r.p ? `${shop(r.t)}, parcela ${r.p[0]} de ${r.p[1]}` : shop(r.t), v: r.v, why: 'só entra na próxima fatura' }));
  const s = sum(L), total = A.totals.find(t => Math.abs(t - s) < .015) ?? A.totals[0] ?? null;
  // O banco às vezes gera o arquivo com o vencimento de um mês e as compras de outro. As datas entregam: compra à vista nunca tem meses.
  const av = L.filter(r => !r.p && r.v > 0), velhas = A.due ? av.filter(r => diasEntre(r.d, A.due) > 75) : [], okT = total != null && Math.abs(total - s) < .015, conta = {}; velhas.forEach(r => { const m = +r.d.slice(5, 7) - 1; conta[m] = (conta[m] || 0) + 1; });
  const outra = !okT && av.length >= 4 && velhas.length >= av.length * .5 ? Object.keys(conta).map(Number).sort((a, b) => conta[b] - conta[a]).slice(0, 2).sort((a, b) => a - b) : null;
  return { id: cards[0]?.f || '', ...(outra ? { outra } : {}), due: A.due, open: A.open, total, sum: s, ok: total != null && Math.abs(total - s) < .015, cards: cards.map((c, i) => ({ ...c, sum: sum(L.filter(r => r.card === i)) })).map((c, i) => ({ ...c, i })).filter(c => L.some(r => r.card === c.i)), out, rows: L.map(r => ({ d: r.d, t: shop(r.t), raw: r.t, v: r.v, card: r.card, p: r.p })) };
}

const nomeado = (t, A) => /[\p{L}]/u.test(t) || (!!A && /^\d{2,3} ?\*/.test(t)); // "99*" é loja, mesmo sem letra
// Devolve os lançamentos de um extrato ou fatura. signed = o documento diz o que entrou e o que saiu.
export function statement(pages) {
  const rows = [], A = about(pages), X = [], cards = [], left = []; let cols = null, cur = null, sec = 0, pend = null, signed = 0, zone = '', card = -1, topo = '', fut = false;
  const put = (r, o) => { rows.push(r); if (A) X.push(o); };
  for (const lines of pages) for (const line of lines) {
    if (A) {
      const w = line.map(c => c.s).join(' '), q = plain(w), cash = [...w.matchAll(CASH)], fim = !DATE.test(w) && !/^total/.test(q) && q.match(/\bfinal:? ?(\d{4,5})\b/);
      if (fim) { const n = (w.match(/final:?\s*\d{4,5}\s*[-–]\s*([\p{L} .]+)/iu) || w.match(/\|\s*([\p{L} .]+?)(?=\s+valor|\s*$|\s*\|)/iu) || w.match(/^([\p{L} .]+?)\s*\(?\s*(?:cart[aã]o\s*)?final/iu))?.[1]?.trim() || '', k = cards.findIndex(c => c.f === fim[1]); card = k >= 0 ? k : cards.push({ f: fim[1], n: /cart|gasto|fatura|compra/i.test(n) ? '' : n.split(' ')[0].toLowerCase().replace(/^./, x => x.toUpperCase()), sub: cash.length ? money(cash[cash.length - 1][0]) : null }) - 1; zone = ''; pend = null; if (!cols || cash.length) continue; }
      if (!DATE.test(w) && (!cash.length || /^data\b/.test(q))) { if (LATER.test(q)) { zone = 'late'; pend = null; } else if (AFTER.test(q) && q.split(' ').length < 9) { zone = 'end'; pend = null; } else if (zone && (BACK.test(q) || (zone === 'end' && /^data\b/.test(q)))) zone = ''; }
      if (zone === 'end' || /^(proximas?|demais) faturas?\b/.test(q)) continue;
    }
    if (!A) { const w = line.map(c => c.s).join(' '), q = plain(w); if (!DATE.test(w) && q.split(' ').length < 10) { if (FUT.test(q)) { fut = true; pend = null; continue; } if (fut && BACK.test(q)) fut = false; } }
    const hd = line.map(c => [HEAD.find(h => h[1].test(plain(c.s)))?.[0], c]).filter(h => h[0]); if (hd.length >= 2 || (hd.length && line.some(c => /^data\b/.test(plain(c.s))))) { cols = hd.map(([k, c]) => ({ k, m: (c.x + c.x2) / 2, x2: c.x2 })); pend = null; continue; }
    const segs = [[]]; line.flatMap(cut).forEach(c => { const g = segs[segs.length - 1]; if (c.v == null && DATE.test(c.s) && g.some(k => k.v != null)) segs.push([c]); else g.push(c); });
    for (const g of segs) {
      let t = g.filter(c => c.v == null).map(c => c.s).join(' ').trim(), own = null, m; const V = g.filter(c => c.v != null && c.v !== 0);
      while ((m = t.match(DATE))) { let d = day(m[1], 'past'); if (!d) break; if (A?.due && !/\d{4}|\d[/.-]\d{1,2}[/.-]\d/.test(m[1])) { d = A.due.slice(0, 4) + d.slice(4); if (d > A.due) d = `${+A.due.slice(0, 4) - 1}${d.slice(4)}`; } if (fut && topo && !/\d{4}|\d[/.-]\d{1,2}[/.-]\d/.test(m[1])) { d = topo.slice(0, 4) + d.slice(4); if (d < topo) d = `${+topo.slice(0, 4) + 1}${d.slice(4)}`; } own ||= d; t = t.slice(m[0].length).trim(); } if (own) { cur = own; if (!fut && own > topo) topo = own; }
      t = t.replace(/^\d{1,2}[:h]\d{2}(:\d{2})?\s+/, ''); const p = plain(t);
      if (/^(total de )?(entradas|creditos)\b/.test(p) && p.split(' ').length < 5) { sec = 1; pend = null; continue; } if (/^(total de )?(saidas|debitos)\b/.test(p) && p.split(' ').length < 5) { sec = -1; pend = null; continue; }
      if (NO.test(p)) { if (A && V.length && /^saldo anterior/.test(p) && (own || cur)) left.push({ t: 'Saldo anterior', v: Math.abs(V[0].v), why: 'é a fatura do mês passado' }); pend = null; continue; }
      if (!V.length) { if (own) pend = { d: own, t, n: 0 }; else if (pend && t && pend.n++ < 2) pend.t = `${pend.t} ${t}`.trim(); else pend = null; continue; }
      let use = V[0], sg = 0; const near = c => cols.reduce((a, b) => Math.min(Math.abs(b.m - (c.x + c.x2) / 2), Math.abs(b.x2 - c.x2)) < Math.min(Math.abs(a.m - (c.x + c.x2) / 2), Math.abs(a.x2 - c.x2)) ? b : a).k;
      if (cols?.some(c => c.k === 'cr' || c.k === 'db')) { const at = V.map(c => [near(c), c]), a = at.find(([k]) => k === 'cr') || at.find(([k]) => k === 'db') || at.find(([k]) => k === 'v'); if (!a) { pend = null; continue; } use = a[1]; sg = a[0] === 'cr' ? 1 : a[0] === 'db' ? -1 : 0; }
      else if (cols && V.length > 1) use = V.find(c => near(c) === 'v') || V.find(c => !['sd', 'us'].includes(near(c))) || V[0];
      if (!nomeado(t, A)) { if (!pend || !nomeado(pend.t, A)) { pend = null; continue; } t = `${pend.t} ${t}`; } const d = own || pend?.d || cur; pend = null; if (!d) continue;
      const num = A && t.match(/[•*·.]{2,}\s?(\d{4})\b/)?.[1]; if (num) { card = cards.findIndex(c => c.f === num); if (card < 0) card = cards.push({ f: num, n: '', sub: null }) - 1; }
      t = t.replace(/[•*·.]{2,}\s?\d{4}\b/g, ' ').replace(/(^|\s)\d{6,}(?=\s|$)/g, ' ').replace(/\s*R\$\s*$/i, '').replace(/\s+/g, ' ').replace(/^[\s\-–:•|]+|[\s\-–:•|]+$/g, ''); if (!nomeado(t, A) || NO.test(plain(t))) continue;
      sg = use.sg || sg || sec; if (sg) signed++; const o = split(t), neg = use.sg < 0 || sg > 0 && use.sg > 0 && /\+/.test(use.s);
      if (A && PAY.test(plain(t)) && (use.sg < 0 || /recebido|efetuado|fatura/.test(plain(t)))) { if (!left.some(x => x.v === Math.abs(use.v) && x.t[0] === 'P')) left.push({ t: 'Pagamento da fatura', v: Math.abs(use.v), why: 'você pagou a fatura anterior' }); rows.push([d, t.slice(0, 160), -Math.abs(use.v), sg]); continue; }
      put([d, t.slice(0, 160), (sg < 0 ? -1 : 1) * Math.abs(use.v), sg], { d, t: o.t.slice(0, 120), p: o.p, v: (neg ? -1 : 1) * Math.abs(use.v), card, late: zone === 'late' });
    }
  }
  const pos = rows.some(r => r[3] > 0), neg = rows.some(r => r[3] < 0);
  const F = A && X.length ? bill(A, X, cards, left) : null;
  return { fat: F && (F.ok || !pos) ? F : null, card: !!A, rows: rows.map(r => r.slice(0, 3)), signed: signed >= rows.length * .5 && (pos || cols?.some(c => c.k === 'db') || (neg && signed === rows.length)) };
}

export async function pdf(buf, name, password) {
  const doc = await openPdf(buf, password), pages = [], n = Math.min(doc.numPages, 60);
  for (let i = 1; i <= n; i++) { const pg = await doc.getPage(i), tc = await pg.getTextContent(); pages.push(toLines(stack(tc.items.filter(i => i.str != null && Math.abs(i.transform[1]) < .01).map(i => ({ s: i.str, x: i.transform[4], x2: i.transform[4] + i.width, y: i.transform[5], h: Math.abs(i.transform[3]) || i.height || 10 }))))); }
  const text = pages.map(p => p.map(l => l.map(c => c.s).join(' ')).join('\n')).join('\n').trim(), key = keep({ buf, name, password }), doc0 = doc.numPages, base = { name, key, pdf: doc0 }; doc.destroy?.();
  if (text.replace(/\s/g, '').length < 30 * Math.min(n, 2)) return { ...base, img: Math.min(doc0, 20) };
  const st = statement(pages); if (st.fat) return { ...base, fat: st.fat }; if (st.rows.length >= 2 && st.rows.length >= pages.flat().length * .08) return { ...base, bank: st.signed, sheets: [{ name: '', rows: [['Data', 'Descrição', 'Valor'], ...st.rows] }] };
  if (st.card || /\b(extrato|lancamentos)\b[\s\S]*\bsaldo\b/.test(plain(text))) return { ...base, img: Math.min(doc0, 20), dark: true }; // é do banco e não deu para separar: melhor dizer do que despejar tudo
  return { ...base, text };
}
const blob = c => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('foto')), 'image/jpeg', .88));
export async function pages(max) { // páginas do PDF como imagem
  const doc = await openPdf(bag.buf, bag.password), out = [];
  for (let i = 1; i <= Math.min(max, doc.numPages); i++) { const pg = await doc.getPage(i), v0 = pg.getViewport({ scale: 1 }), v = pg.getViewport({ scale: Math.min(3, 1700 / Math.max(v0.width, v0.height)) }), c = document.createElement('canvas'); c.width = Math.ceil(v.width); c.height = Math.ceil(v.height); await pg.render({ canvas: c, viewport: v, background: '#fff' }).promise; out.push(await blob(c)); c.width = 0; }
  doc.destroy?.(); return out;
}
export const isPic = f => /^image\//.test(f.type) || /\.(png|jpe?g|webp|gif|heic|heif)$/i.test(f.name || '');
export async function photo(f) { // qualquer foto vira um JPEG menor, na orientação certa e sem os dados de local
  if (f.size > 4e7) throw new Error('grande'); let b; try { b = await createImageBitmap(f, { imageOrientation: 'from-image' }); } catch (e) { throw new Error('foto'); }
  const k = Math.min(1, 2000 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(b.width * k)); c.height = Math.max(1, Math.round(b.height * k)); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(b, 0, 0, c.width, c.height); b.close?.(); return blob(c);
}
