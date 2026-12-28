// Lê papel: PDF (extrato, fatura, lista) e foto. O PDF com texto é lido aqui no aparelho, com o pdf.js.
// Foto e PDF escaneado viram imagens; só vão para o Claude quando a pessoa pede.
import { day, money, plain } from './leitor.js';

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
const NO = /^(saldo|total|subtotal|sub total|limite|valor (total|da fatura|minimo)|pagamento minimo|encargos|juros|multa|iof (di|re)|resumo|vencimento|emissao|periodo|cotacao|proxima fatura|lancamentos? futuros?|melhor dia)\b/;
function cut(c) { // separa "Uber 23,90" em texto e valor, com a posição de cada um
  const out = [], w = (c.x2 - c.x) / Math.max(1, c.s.length); let i = 0;
  for (const m of c.s.matchAll(CASH)) { const t = c.s.slice(i, m.index).trim(); if (t) out.push({ s: t, x: c.x + i * w, x2: c.x + m.index * w }); out.push({ s: m[0].trim(), v: money(m[0].replace(/[−]/g, '-')), sg: /[-−]/.test(m[0]) || /d$/i.test(m[0]) ? -1 : /\+/.test(m[0]) || /c$/i.test(m[0]) ? 1 : 0, x: c.x + m.index * w, x2: c.x + (m.index + m[0].length) * w }); i = m.index + m[0].length; }
  const t = c.s.slice(i).trim(); if (t) out.push({ s: t, x: c.x + i * w, x2: c.x2 }); return out;
}
// Devolve os lançamentos de um extrato ou fatura. signed = o documento diz o que entrou e o que saiu.
export function statement(pages) {
  const rows = []; let cols = null, cur = null, sec = 0, pend = null, signed = 0;
  for (const lines of pages) for (const line of lines) {
    const hd = line.map(c => [HEAD.find(h => h[1].test(plain(c.s)))?.[0], c]).filter(h => h[0]); if (hd.length >= 2 || (hd.length && line.some(c => /^data\b/.test(plain(c.s))))) { cols = hd.map(([k, c]) => ({ k, m: (c.x + c.x2) / 2, x2: c.x2 })); pend = null; continue; }
    const segs = [[]]; line.flatMap(cut).forEach(c => { const g = segs[segs.length - 1]; if (c.v == null && DATE.test(c.s) && g.some(k => k.v != null)) segs.push([c]); else g.push(c); });
    for (const g of segs) {
      let t = g.filter(c => c.v == null).map(c => c.s).join(' ').trim(), own = null, m; const V = g.filter(c => c.v != null && c.v !== 0);
      while ((m = t.match(DATE))) { const d = day(m[1], 'past'); if (!d) break; own ||= d; t = t.slice(m[0].length).trim(); } if (own) cur = own;
      t = t.replace(/^\d{1,2}[:h]\d{2}(:\d{2})?\s+/, ''); const p = plain(t);
      if (/^(total de )?(entradas|creditos)\b/.test(p) && p.split(' ').length < 5) { sec = 1; pend = null; continue; } if (/^(total de )?(saidas|debitos)\b/.test(p) && p.split(' ').length < 5) { sec = -1; pend = null; continue; }
      if (NO.test(p)) { pend = null; continue; }
      if (!V.length) { if (own) pend = { d: own, t, n: 0 }; else if (pend && t && pend.n++ < 2) pend.t = `${pend.t} ${t}`.trim(); else pend = null; continue; }
      let use = V[0], sg = 0; const near = c => cols.reduce((a, b) => Math.min(Math.abs(b.m - (c.x + c.x2) / 2), Math.abs(b.x2 - c.x2)) < Math.min(Math.abs(a.m - (c.x + c.x2) / 2), Math.abs(a.x2 - c.x2)) ? b : a).k;
      if (cols?.some(c => c.k === 'cr' || c.k === 'db')) { const at = V.map(c => [near(c), c]), a = at.find(([k]) => k === 'cr') || at.find(([k]) => k === 'db') || at.find(([k]) => k === 'v'); if (!a) { pend = null; continue; } use = a[1]; sg = a[0] === 'cr' ? 1 : a[0] === 'db' ? -1 : 0; }
      else if (cols && V.length > 1) use = V.find(c => near(c) === 'v') || V.find(c => !['sd', 'us'].includes(near(c))) || V[0];
      if (!/[\p{L}]/u.test(t)) { if (!pend || !/[\p{L}]/u.test(pend.t)) { pend = null; continue; } t = `${pend.t} ${t}`; } const d = own || pend?.d || cur; pend = null; if (!d) continue;
      t = t.replace(/[•*·.]{2,}\s?\d{4}\b/g, ' ').replace(/(^|\s)\d{6,}(?=\s|$)/g, ' ').replace(/\s*R\$\s*$/i, '').replace(/\s+/g, ' ').replace(/^[\s\-–:•|]+|[\s\-–:•|]+$/g, ''); if (!/[\p{L}]/u.test(t) || NO.test(plain(t))) continue;
      sg = use.sg || sg || sec; if (sg) signed++; rows.push([d, t.slice(0, 160), (sg < 0 ? -1 : 1) * Math.abs(use.v), sg]);
    }
  }
  const pos = rows.some(r => r[3] > 0), neg = rows.some(r => r[3] < 0);
  return { rows: rows.map(r => r.slice(0, 3)), signed: signed >= rows.length * .5 && (pos || cols?.some(c => c.k === 'db') || (neg && signed === rows.length)) };
}

export async function pdf(buf, name, password) {
  const doc = await openPdf(buf, password), pages = [], n = Math.min(doc.numPages, 60);
  for (let i = 1; i <= n; i++) { const pg = await doc.getPage(i), tc = await pg.getTextContent(); pages.push(toLines(tc.items.filter(i => i.str != null && Math.abs(i.transform[1]) < .01).map(i => ({ s: i.str, x: i.transform[4], x2: i.transform[4] + i.width, y: i.transform[5], h: Math.abs(i.transform[3]) || i.height || 10 })))); }
  const text = pages.map(p => p.map(l => l.map(c => c.s).join(' ')).join('\n')).join('\n').trim(), key = keep({ buf, name, password }), base = { name, key, pdf: doc.numPages }; doc.destroy?.();
  if (text.replace(/\s/g, '').length < 30 * Math.min(n, 2)) return { ...base, img: Math.min(doc.numPages, 20) };
  const st = statement(pages); if (st.rows.length >= 2 && st.rows.length >= pages.flat().length * .08) return { ...base, bank: st.signed, sheets: [{ name: '', rows: [['Data', 'Descrição', 'Valor'], ...st.rows] }] };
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
