// Lê o que a pessoa já tem em outro lugar: texto colado, planilha (.xlsx, .csv), extrato (.ofx, .pdf) e quadro do Trello (.json).
// Tudo acontece no aparelho. Entra arquivo ou texto, sai uma lista de itens prontos para revisar.
import { metaDe } from './jeitos.js';
import { today, ymd, addDays, addMonths, diff, iso, toDate, parseQuick, cap } from './dates.js';

export const plain = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
const MN = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'], EN = { feb: 1, apr: 3, may: 4, aug: 7, sep: 8, oct: 9, dec: 11 };
const FULL = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
// Só vale como mês o nome inteiro ou abreviado ("jan", "jan/27"), para "Marcenaria" não virar março.
export const monthOf = s => { const m = plain(s).match(/^([a-z]{3,9})\.?(?:[\s/-]*\d{2,4})?$/); if (!m) return -1; const w = m[1], i = FULL.indexOf(w); return i >= 0 ? i : w.length === 3 ? (MN.includes(w) ? MN.indexOf(w) : EN[w] ?? -1) : -1; };

// ---------- números e datas ----------
export function money(x) {
  if (typeof x === 'number') return Number.isFinite(x) ? x : null;
  const m = String(x ?? '').replace(/[\s\u00a0]/g, '').replace(/[−–]/g, '-').match(/^([-+(]?)(?:r\$|brl|us\$|\$|€)?([-+]?)(\d[\d.,]*)\)?(?:reais)?([cd+-]?)$/i); if (!m) return null;
  let n = m[3].replace(/[.,]+$/, ''); const c = n.lastIndexOf(','), p = n.lastIndexOf('.'), one = s => n.split(s).length === 2;
  const dec = c >= 0 && p >= 0 ? (c > p ? ',' : '.') : c >= 0 ? (one(',') && !/^[1-9]\d{0,2},\d{3}$/.test(n) ? ',' : '') : p >= 0 && one('.') && !/^[1-9]\d{0,2}\.\d{3}$/.test(n) ? '.' : '';
  n = dec ? n.slice(0, n.lastIndexOf(dec)).replace(/[.,]/g, '') + '.' + n.slice(n.lastIndexOf(dec) + 1) : n.replace(/[.,]/g, '');
  const v = parseFloat(n); return Number.isFinite(v) ? (m[1] === '-' || m[1] === '(' || m[2] === '-' || /[d-]/i.test(m[4]) ? -v : v) : null;
}
// mode: 'past' (gastos) ou 'next' (tarefas) decide o ano quando ele não foi escrito.
export function day(x, mode = 'past', us = false) {
  const s = plain(x).replace(/^(seg|ter|qua|qui|sex|sab|dom)[a-z-]*[,.]?\s+/, ''); let m, y, mo, d;
  if ((m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)/))) [, y, mo, d] = m;
  else if ((m = s.match(/^(\d{1,2})([-/.])(\d{1,2})(?:\2(\d{4}|\d{2}))?(?=$|[\s,T])/i)) && (m[2] !== '.' || m[4])) { [, d, , mo, y] = m; if (us) [d, mo] = [mo, d]; }
  else if ((m = s.match(/^(\d{1,2})\s*(?:de\s+|[-/])?([a-z]{3,9})\.?(?:\s*(?:de\s+|[-/])?(\d{4}|\d{2}))?$/)) && monthOf(m[2]) >= 0) { d = m[1]; mo = monthOf(m[2]) + 1; y = m[3]; }
  else return null;
  mo = +mo; d = +d; if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const n = today(); let r;
  if (y) r = ymd(+y < 100 ? 2000 + +y : +y, mo - 1, d); else { const Y = +n.slice(0, 4); r = ymd(Y, mo - 1, d); if (mode === 'past' && r > n) r = ymd(Y - 1, mo - 1, d); if (mode === 'next' && r < n) r = ymd(Y + 1, mo - 1, d); }
  return iso(toDate(r)) === r && r > '1990' ? r : null;
}

// ---------- arquivos ----------
export function decode(buf) {
  const u = new Uint8Array(buf);
  if (u[0] === 0xff && u[1] === 0xfe) return new TextDecoder('utf-16le').decode(u);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(u); } catch (e) { return new TextDecoder('windows-1252').decode(u); }
}
function split(line, sep) {
  const out = []; let c = '', q = false;
  for (let i = 0; i < line.length; i++) { const k = line[i]; if (q) { if (k === '"') { if (line[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += k; } else if (k === '"' && !c.trim()) { q = true; c = ''; } else if (k === sep) { out.push(c.trim()); c = ''; } else c += k; }
  out.push(c.trim()); return out;
}
const logical = t => { const L = []; let c = ''; for (const l of t.replace(/^\uFEFF/, '').split(/\r\n|\r|\n/)) { c = c ? c + '\n' + l : l; if ((c.match(/"/g) || []).length % 2 === 0) { L.push(c); c = ''; } } if (c) L.push(...c.split('\n')); return L; };
// Devolve linhas e colunas, ou null quando o texto não é uma tabela.
export function grid(text, file) {
  let L = logical(text).filter(l => l.trim()); const s0 = L[0]?.match(/^sep=(.)$/i); if (s0) { L = L.slice(1); return L.map(l => split(l, s0[1])); }
  if (L.length > 1 && L.filter(l => /^\s*\|.*\|\s*$/.test(l)).length >= L.length * .6) return L.filter(l => /^\s*\|/.test(l) && !/^[\s|:-]+$/.test(l)).map(l => l.trim().slice(1, -1).split('|').map(x => x.trim()));
  let best = null;
  for (const sep of ['\t', ';', ',', '|']) {
    const n = L.slice(0, 60).map(l => split(l, sep).length), cnt = {}; n.forEach(x => { if (x > 1) cnt[x] = (cnt[x] || 0) + 1; });
    const top = Object.entries(cnt).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]; if (!top) continue;
    const share = top[1] / n.length, cols = +top[0]; if (file ? share < .4 : L.length < 2 || share < (sep === '\t' ? .5 : .9) || (sep === ',' && (cols < 3 || L.length < 3))) continue;
    const score = share * (sep === '\t' ? 3 : sep === ';' ? 2 : 1) * Math.min(cols, 4); if (!best || score > best.score) best = { sep, score };
  }
  return best ? L.map(l => split(l, best.sep)) : null;
}
const ent = s => s.replace(/&(?:#(\d+)|#x([\da-f]+)|(lt|gt|amp|quot|apos));/gi, (_, d, h, n) => n ? { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" }[n.toLowerCase()] : String.fromCodePoint(d ? +d : parseInt(h, 16)));
async function unzip(buf) {
  const v = new DataView(buf), u = new Uint8Array(buf), F = {}; let e = u.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('zip');
  for (let i = 0, n = v.getUint16(e + 10, true), p = v.getUint32(e + 16, true); i < n && v.getUint32(p, true) === 0x02014b50; i++) { const a = v.getUint16(p + 28, true); F[new TextDecoder().decode(u.subarray(p + 46, p + 46 + a))] = { m: v.getUint16(p + 10, true), c: v.getUint32(p + 20, true), s: v.getUint32(p + 24, true), o: v.getUint32(p + 42, true) }; p += 46 + a + v.getUint16(p + 30, true) + v.getUint16(p + 32, true); }
  return { F, text: async name => { const f = F[name]; if (!f) return ''; if (f.s > 8e7) throw new Error('grande'); const st = f.o + 30 + v.getUint16(f.o + 26, true) + v.getUint16(f.o + 28, true), d = u.subarray(st, st + f.c); return f.m === 0 ? new TextDecoder().decode(d) : new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text(); } };
}
export async function xlsx(buf) {
  const z = await unzip(buf), get = async n => (await z.text(n)).replace(/<(\/?)(?:x|main|ns\d+):/g, '<$1'), at = (s, k) => ent(s.match(new RegExp(`(?:^|\\s)${k}="([^"]*)"`))?.[1] || '');
  const wb = await get('xl/workbook.xml'), rel = await get('xl/_rels/workbook.xml.rels'); if (!wb) throw new Error('formato');
  const R = Object.fromEntries([...rel.matchAll(/<Relationship\s([^>]*)>/g)].map(m => [at(m[1], 'Id'), at(m[1], 'Target')]));
  const SS = [...(await get('xl/sharedStrings.xml')).matchAll(/<si>([\s\S]*?)<\/si>|<si\/>/g)].map(m => ent([...(m[1] || '').replace(/<rPh[\s\S]*?<\/rPh>/g, '').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(x => x[1]).join('')));
  const st = await get('xl/styles.xml'), cus = Object.fromEntries([...st.matchAll(/<numFmt\s([^>]*)>/g)].map(m => [at(m[1], 'numFmtId'), at(m[1], 'formatCode')]));
  const isD = [...(st.match(/<cellXfs[\s\S]*?<\/cellXfs>/)?.[0] || '').matchAll(/<xf\s([^>]*)>/g)].map(m => { const id = +at(m[1], 'numFmtId'), c = (cus[id] || '').replace(/"[^"]*"|\[[^\]]*\]|\\./g, ''); return (id >= 14 && id <= 22) || (id >= 45 && id <= 47) || (/[dy]/i.test(c) || (/[hm]/i.test(c) && !/[0#]/.test(c))); });
  const out = [];
  for (const m of wb.matchAll(/<sheet\s([^>]*)>/g)) {
    if (/hidden/i.test(at(m[1], 'state'))) continue; const t = (R[at(m[1], 'r:id')] || '').replace(/^\/?(xl\/)?/, ''), x = await get('xl/' + t), rows = [];
    for (const r of x.matchAll(/<row(?:\s[^>]*?)?>([\s\S]*?)<\/row>/g)) {
      const row = [];
      for (const c of r[1].matchAll(/<c((?:\s[^>]*?)?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = at(c[1], 'r').replace(/\d/g, ''), i = ref ? [...ref].reduce((a, k) => a * 26 + k.charCodeAt(0) - 64, 0) - 1 : row.length, ty = at(c[1], 't'), v = c[2]?.match(/<v[^>]*>([\s\S]*?)<\/v>/)?.[1];
        if (i > 200) continue; let w = '';
        if (ty === 's') w = SS[+v] || ''; else if (ty === 'inlineStr') w = ent([...(c[2] || '').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(k => k[1]).join('')); else if (ty === 'b') w = v === '1' ? 'sim' : 'não'; else if (ty === 'e' || v == null) w = ''; else if (ty === 'str' || ty === 'd') w = ent(v);
        else { w = +v; if (isD[+at(c[1], 's') || 0]) w = w < 1 ? new Date(w * 864e5).toISOString().slice(11, 16) : new Date(Math.round((w - 25569) * 864e5)).toISOString().slice(0, 10); }
        row[i] = typeof w === 'string' ? w.trim() : w;
      }
      if (row.some(v => v !== '' && v != null)) rows.push(Array.from(row, v => v ?? ''));
    }
    if (rows.length) out.push({ name: at(m[1], 'name'), rows });
  }
  if (!out.length) throw new Error('vazio'); return out;
}
export function ofx(t) {
  const tag = (b, k) => ent(b.match(new RegExp(`<${k}>([^<\\r\\n]*)`, 'i'))?.[1] || '').trim();
  return [['Data', 'Descrição', 'Valor'], ...[...t.matchAll(/<STMTTRN>([\s\S]*?)(?=<\/STMTTRN>|<STMTTRN>|<\/BANKTRANLIST>|$)/gi)].map(m => { const d = tag(m[1], 'DTPOSTED'), a = tag(m[1], 'NAME'), b = tag(m[1], 'MEMO'); return [`${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`, a && b && !plain(b).includes(plain(a)) ? `${a} ${b}` : b || a, tag(m[1], 'TRNAMT')]; })];
}
function trello(j) { // cada coluna do quadro vira uma lista
  const L = Object.fromEntries((j.lists || []).filter(l => !l.closed).map(l => [l.id, l.name]));
  return [['Lista', 'Nome', 'Prazo', 'Feito'], ...j.cards.filter(c => !c.closed && L[c.idList]).map(c => [L[c.idList], c.name || '', (c.due || '').slice(0, 10), c.dueComplete ? 'sim' : ''])];
}
// As agendas dentro de um arquivo. O Google entrega um .zip com uma agenda em cada .ics.
export async function agendas(f) {
  const b = await f.arrayBuffer(), h = new Uint8Array(b.slice(0, 2)); if (h[0] !== 0x50 || h[1] !== 0x4b) return [{ name: f.name, text: new TextDecoder().decode(b) }];
  const z = await unzip(b), L = Object.keys(z.F).filter(k => /\.(ics|ical|ifb)$/i.test(k) && !/__MACOSX/.test(k)); const vi = {}; return (await Promise.all(L.slice(0, 40).map(async k => ({ name: k.split('/').pop(), text: await z.text(k) })))).map(a => { const n = a.text.match(/^X-WR-CALNAME:(.*)$/m)?.[1].trim() || ''; vi[n] = (vi[n] || 0) + 1; return n && vi[n] > 1 ? { ...a, dup: ` (${vi[n]})` } : a; }); // duas agendas com o mesmo nome não se misturam
}
// Devolve { name, sheets:[{name, rows}] } para tabela ou { name, text }.
export async function readFile(f) {
  const name = f.name.replace(/\.\w+$/, '').slice(0, 60), ext = f.name.match(/\.(\w+)$/)?.[1].toLowerCase() || '', buf = await f.arrayBuffer(), h = new Uint8Array(buf.slice(0, 4));
  if (f.size > 3e7) throw new Error('grande');
  if (h[0] === 0xd0 && h[1] === 0xcf) throw new Error('xls');
  if (h[0] === 0x25 && h[1] === 0x50 && h[2] === 0x44) return (await import('./papel.js')).pdf(buf, name);
  if (h[0] === 0x50 && h[1] === 0x4b) {
    if (ext === 'numbers' || ext === 'ods') throw new Error('outra'); if (ext === 'xlsx' || ext === 'xlsm') return { name, sheets: await xlsx(buf) };
    const z = await unzip(buf); if (Object.keys(z.F).some(k => /\.ics$/i.test(k))) return { agenda: true }; if (z.F['xl/workbook.xml']) return { name, sheets: await xlsx(buf) }; // conversa exportada do WhatsApp, tabela do Notion
    const n = Object.keys(z.F).filter(k => /\.(csv|txt|md)$/i.test(k) && !/__MACOSX/.test(k)).sort((a, b) => /_all\.csv$/.test(b) - /_all\.csv$/.test(a) || /csv$/i.test(b) - /csv$/i.test(a))[0]; if (!n) throw new Error('zip');
    const t = await z.text(n), rows = grid(t, /csv$/i.test(n)), nm = /_chat\.txt$/i.test(n) ? name : n.split('/').pop().replace(/\.\w+$/, '').replace(/\s[\da-f]{32}(_all)?$/, '').slice(0, 60); return rows ? { name: nm, sheets: [{ name: '', rows }] } : { name: nm, text: t };
  }
  const t = decode(buf); if (t.includes('\u0000')) throw new Error('formato');
  if (ext === 'ofx' || /<OFX>/i.test(t.slice(0, 3000))) { const rows = ofx(t); if (rows.length < 2) throw new Error('vazio'); return { name, bank: true, sheets: [{ name: '', rows }] }; }
  if (ext === 'json' || /^\s*\{/.test(t)) { let j; try { j = JSON.parse(t); } catch (e) { throw new Error('formato'); } if (j.app === 'volta') return { backup: j }; if (Array.isArray(j.cards) && Array.isArray(j.lists)) return { name: j.name || name, sheets: [{ name: '', rows: trello(j) }] }; throw new Error('formato'); }
  if (!t.trim()) throw new Error('vazio');
  const rows = grid(t, ext === 'csv' || ext === 'tsv'); return rows ? { name, sheets: [{ name: '', rows }] } : { name, text: t };
}

// ---------- entender uma tabela ----------
const H = {
  date: /^(data|date|dia|quando|vencimento|venc|vence|vence em|prazo|due( date)?|data (da |do |de )?(compra|lancamento|movimentacao|transacao|pagamento|vencimento|operacao|mov).*|(transaction|posting|start) date)$/,
  cr: /^(credito|entrada|entradas|receita|receitas|recebido)( ?\(?r\$\)?)?$/, db: /^(debito|saida|saidas|despesa|despesas)( ?\(?r\$\)?)?$/,
  val: /^(valor.*|amount|preco.*|price|custo.*|quantia|montante|total|gasto|gastos|orcado|previsto|realizado|quanto.*|mensal)$/,
  cat: /^(categoria|category|categorias|classificacao|grupo|etiquetas?|labels?|tags?|area)$/, done: /^(feito|feita|status|situacao|concluid[ao]|done|checked|completed?( at)?|pago|comprado|lido|ok|completed date)$/,
  typ: /^(tipo.*|type|natureza|movimento|d\/c|entrada\/saida)$/, g: /^(lista|list|projeto|project|secao|section|section\/column|quadro|board)$/,
  name: /^(descricao.*|description|titulo|title|nome.*|name|historico|lancamento|item|itens|tarefas?|tasks?( name)?|content|estabelecimento|detalhes?|memo|o que.*|contas?|livros?|filmes?|series?|produtos?|metas?|objetivos?|habitos?|compras?|gastos?|despesas?|lugar(es)?|assunto|atividade|presentes?|coisas?)$/,
};
const TOTAL = /^(sub ?)?tota(l|is)\b|^saldo\b|^resultado\b|^sobra\b/;
const data = c => day(c) || day(c, 'past', true); // 03/25/2027 também é data: extrato de banco americano
export function table(rows, over = {}) {
  const W = Math.max(...rows.map(r => r.length)), N = rows.slice(0, 15), hit = c => typeof c === 'string' && c && Object.values(H).some(re => re.test(plain(c)));
  let hi = N.findIndex(r => r.filter(c => monthOf(c) >= 0).length >= 3); const months = hi >= 0;
  if (hi < 0) { hi = N.findIndex(r => r.filter(hit).length >= 2); if (hi < 0) hi = N.findIndex(r => r.filter(c => c !== '').length === 1 && W === 1 && hit(r.find(c => c !== ''))); if (hi < 0 && W > 1 && hit(rows[0][0]) && !rows[0].some(c => money(c) != null || data(c))) hi = 0; }
  const head = hi >= 0 ? rows[hi].map(c => String(c).trim()) : [], body = rows.slice(hi + 1), cols = Array.from({ length: W }, (_, i) => {
    const v = body.map(r => r[i]).filter(c => c !== '' && c != null), n = v.length || 1; return { i, fill: v.length / (body.length || 1), num: v.filter(c => money(c) != null && !data(c)).length / n, dat: v.filter(data).length / n, len: v.reduce((a, c) => a + (typeof c === 'string' && money(c) == null ? Math.min(60, c.length) : 0), 0) / n, code: v.filter(c => /^[\da-f-]{20,}$/i.test(String(c))).length / n, uniq: new Set(v.map(String)).size / n };
  });
  const C = {}, used = new Set(), take = (k, c) => { if (c && C[k] == null) { C[k] = c.i; used.add(c.i); } }, by = (k, ok = () => true) => cols.find(c => !used.has(c.i) && head[c.i] && H[k].test(plain(head[c.i])) && ok(c));
  if (!months) {
    take('date', by('date', c => c.dat > .3 || !c.fill)); take('cr', by('cr', c => c.num > .3 || !c.fill)); take('db', by('db', c => c.num > .3 || !c.fill)); if (C.cr == null || C.db == null) { [C.cr, C.db].forEach(i => used.delete(i)); delete C.cr; delete C.db; take('val', by('val', c => c.num > .5) || by('db', c => c.num > .5) || by('cr', c => c.num > .5)); }
    take('done', by('done')); take('cat', by('cat')); take('typ', by('typ')); take('g', by('g')); take('name', by('name', c => c.len > 1 && c.code < .5));
    take('date', cols.find(c => !used.has(c.i) && c.dat > .6)); if (C.cr == null) take('val', cols.filter(c => !used.has(c.i) && c.num > .7 && c.fill > .3 && !/saldo|id|n[ºo°]|codigo|qtd|quantidade|parcela|prioridade|priority|indent/.test(plain(head[c.i] || ''))).sort((a, b) => b.fill - a.fill)[0]);
  }
  take('name', months ? cols.find(c => monthOf(head[c.i]) < 0 && c.len > 1) : cols.filter(c => !used.has(c.i) && c.code < .5 && c.len > 0).sort((a, b) => b.len * (.3 + b.uniq) * b.fill - a.len * (.3 + a.uniq) * a.fill)[0]);
  for (const k in over) if (over[k] === '') delete C[k]; else C[k] = +over[k];
  const dv = C.date != null ? body.map(r => String(r[C.date] ?? '').match(/^\s*(\d{1,2})[/-](\d{1,2})[/-]\d/)).filter(Boolean) : [], us = dv.some(m => +m[2] > 12) && !dv.some(m => +m[1] > 12);
  return { head, body, C, months, us, W };
}
const YES = /^(sim|s|x|ok|true|yes|1|feit[ao]|concluid[ao]|done|pag[ao]|lid[ao]|comprad[ao]|complete|completed|finalizad[ao]|✓|✔|✅)$|^\d{4}-\d\d/;
const isIn = s => /receita|entrada|ganho|renda|salario|credit|recebi|13o|decimo|bonus|freela|provento|rendimento/.test(s), isOut = s => /despesa|saida|gasto|custo|debit|fixa|variave|contas?\b|cartao|pagamento/.test(s);
function records(T) { // uma linha por item, qualquer que seja o destino
  const { body, C, months, head, us } = T, out = []; let sec = '', kind = '';
  const typ = C.typ != null ? new Set(body.map(r => plain(r[C.typ]))) : new Set(), todoist = typ.has('task') && head.some(h => plain(h) === 'content');
  for (const r of body) {
    const t = String(C.name != null ? r[C.name] ?? '' : '').replace(/\s+/g, ' ').trim(), p = plain(t);
    if (todoist) { const y = plain(r[C.typ]); if (y === 'section') { sec = t; continue; } if (y !== 'task') continue; }
    if (months) {
      const v = Array(12).fill(0); let any = false; head.forEach((h, i) => { const m = monthOf(h), x = m >= 0 ? money(r[i]) : null; if (x != null && x !== 0) { v[m] = Math.abs(x); any = true; } });
      if (!any) { if (t) { if (isIn(p)) kind = 'in'; else if (isOut(p)) kind = 'out'; else sec = t; } continue; }
      if (!t || TOTAL.test(p)) continue; out.push({ t, vals: v, k: kind || (isIn(p) ? 'in' : 'out') }); continue;
    }
    if (!t || (head[C.name] && p === plain(head[C.name]))) continue;
    const c = C.cr != null ? Math.abs(money(r[C.cr]) || 0) : 0, d = C.db != null ? Math.abs(money(r[C.db]) || 0) : 0, v = C.cr != null ? (c || d ? c - d : null) : C.val != null ? money(r[C.val]) : null, y = C.typ != null && !todoist ? plain(r[C.typ]) : '';
    const blank = r.every((x, i) => i === C.name || x === '' || x == null); if (blank && (C.val != null || C.cr != null)) { if (isIn(p)) kind = 'in'; else if (isOut(p)) kind = 'out'; continue; }
    if (TOTAL.test(p) && (C.val != null || C.cr != null)) continue;
    out.push({ t, date: C.date != null ? String(r[C.date] ?? '') : '', us, v, sg: C.cr != null || v < 0, k: isIn(y) || /^c(red)?$/.test(y) ? 'in' : isOut(y) || /^d(eb)?$/.test(y) ? 'out' : kind, cat: C.cat != null ? String(r[C.cat] ?? '').trim() : '', done: C.done != null && YES.test(plain(r[C.done])), g: C.g != null ? String(r[C.g] ?? '').trim() : todoist ? sec : '' });
  }
  return out;
}

// ---------- entender texto solto ----------
const LEAD = /^(minhas?|meus?|lista|listas|coisas|livros?|filmes?|series|compras|mercado|metas?|objetivos?|tarefas?|afazeres|pendencias|gastos?|contas|despesas|habitos?|presentes?|lugares|viagem|ideias|prazos?|to ?do)\b/;
const CASHEND = /^(.*?)[\s:=–-]*\(?(-?\s?(?:r\$\s?)?-?(?:\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?))\)?\s*(reais|conto|contos)?$/i, CASHTOP = /^(r\$\s?[\d.,]*\d|\d+,\d{2})\s*[-–:]?\s+(.+)$/i;
const DIA_N = /[\s,(–-]*\b(?:no |todo |at[ée] )?dia \d{1,2}\)?\s*$/i; // "dia 10" no fim é data, nunca valor
export function cashLine(s) { s = s.replace(DIA_N, ' ').trim() || s; const a = s.match(CASHEND), b = !a?.[1]?.trim() && s.match(CASHTOP); if (a && a[1].trim() && /[\p{L}]/u.test(a[1])) { const n = money(a[2]); return n == null ? null : { t: a[1].replace(/[\s,;–-]+$/, '').trim(), v: n, sure: /r\$/i.test(a[2]) || /,\d{2}$/.test(a[2]) || !!a[3] }; } return b ? { t: b[2].trim(), v: money(b[1]), sure: true } : null; }
const DLU = /(?:^|[\s(])(\d{1,2})\/(\d{1,2})(?:\/\d{2,4})?(?=$|[\s),;:-])/, usa = R => { const m = R.filter(r => r.txt).map(r => r.t.match(DLU)).filter(Boolean); return m.some(x => +x[2] > 12) && !m.some(x => +x[1] > 12); };
export function dateLine(s, mode, us) { // tira uma data do começo, do fim ou uma palavra como "ontem"
  let m = s.match(/^\(?(\d{4}-\d\d-\d\d|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)\)?\s*[-–:,]?\s*(.*)$/), d = m && day(m[1], mode, us); if (d && m[2]) return { t: m[2], d };
  m = s.match(/^(.*?)[\s,–-]*\(?(\d{4}-\d\d-\d\d|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)\)?$/); d = m && day(m[2], mode, us); if (d && m[1].trim()) return { t: m[1].trim(), d };
  m = s.match(/(?:^|\s)(ontem|anteontem|hoje)(?=$|\s)/i); if (m && mode === 'past') return { t: s.replace(m[0], ' ').replace(/\s+/g, ' ').trim(), d: addDays(today(), { ontem: -1, anteontem: -2, hoje: 0 }[m[1].toLowerCase()]) };
  return { t: s, d: null };
}
export function lines(text) {
  const raw = text.replace(/\r/g, '').split('\n').map(l => l.replace(/[\u200b\u200e\u200f\u2028]/g, '').replace(/^\s*\[?\d{1,2}\/\d{1,2}\/\d{2,4},?\s\d{1,2}:\d{2}(?::\d{2})?\]?\s*(?:-\s*)?[^:\d]{1,40}:\s+/, '')), BUL = /^\s*(?:[-–—•●▪◦*·‣+]|\d{1,3}[.)])\s+/, BOX = /^\s*(?:[-*]\s+)?(?:\[( |x|X)?\]|([☐□◻⬜🔲])|([☑✅✔✓🗹☒]))\uFE0F?\s*/u;
  const mk = raw.filter(l => l.trim() && (BUL.test(l) || BOX.test(l))).length, tot = raw.filter(l => l.trim()).length, out = []; let g = '', first = true;
  raw.forEach((l, i) => {
    if (/^\s*(<m[íi]dia oculta>|<media omitted>|(imagem|áudio|vídeo|figurinha|documento|GIF) (ocultad[ao]|omitid[ao])|mensagem apagada|as mensagens e ligações são protegidas)/i.test(l)) return;
    if (!l.trim()) { first = true; return; }
    const b = l.match(BOX), bul = b || BUL.test(l), nextIs = raw.slice(i + 1).find(x => x.trim()), md = l.match(/^\s*#{1,6}\s+(.*)$/) || (!bul && l.match(/^\s*\*{1,2}([^*]+)\*{1,2}:?\s*$/)); let s = (b ? l.slice(b[0].length) : l.replace(BUL, '')).replace(/\s+/g, ' ').trim(), done = !!b && (/x/i.test(b[1] || '') || !!b[3]);
    const st = s.match(/^~{1,2}(.+?)~{1,2}$/); if (st) { s = st[1]; done = true; } s = s.replace(/^\*{1,2}(.+?)\*{1,2}$/, '$1');
    const head = md || (!bul && /:$/.test(s)) || (!bul && nextIs && mk >= tot * .5 && !cashLine(s)?.sure) || (!bul && first && nextIs && LEAD.test(plain(s)) && s.split(' ').length <= 5 && !/\d/.test(s) && raw[i + 1]?.trim());
    first = false; if (head) { g = (md ? md[1] : s).replace(/[:*\s]+$/, '').trim(); return; }
    if (s) out.push({ t: s.slice(0, 300), done, g, txt: true });
  });
  return out;
}

// ---------- o que é isto? ----------
export const KINDS = [['lista', 'Lista'], ['tarefa', 'Tarefas'], ['gasto', 'Gastos'], ['conta', 'Contas do ano'], ['prazo', 'Prazos'], ['meta', 'Metas'], ['habito', 'Hábitos']];
const hint = s => { const p = plain(s); return /\b(metas?|objetivos?|goals?|resolucoes)\b/.test(p) ? 'meta' : /\bhabit/.test(p) ? 'habito' : /\b(vencimentos?|prazos?|documentos)\b/.test(p) ? 'prazo' : /\b(orcamento|contas? fixas?|contas|budget|custos? fixos?)\b/.test(p) ? 'conta' : /\b(gastos?|despesas|extrato|fatura)\b/.test(p) ? 'gasto' : /\b(tarefas?|afazeres|pendencias|to ?dos?|tasks?)\b/.test(p) ? 'tarefa' : ''; };
export function open(src, sheet = 0, over) { // junta leitura + palpite do destino
  if (src.recs) { const n = {}; src.recs.forEach(r => { n[r.to] = (n[r.to] || 0) + 1; }); const k = Object.keys(n); return { R: src.recs, kind: k.length > 1 ? 'misto' : k[0] || 'lista', mix: true }; }
  if (src.fat) return { R: src.fat.rows.map(r => ({ ...r, date: r.d })), kind: 'gasto', fat: src.fat };
  if (src.text != null) {
    const g = grid(src.text); if (g) return open({ ...src, text: null, sheets: [{ name: '', rows: g }] }, 0, over);
    if (!src.junto && misto(src.text)) return { R: separa(src.text), kind: 'misto', mix: true };
    const R = lines(src.text), us = usa(R), n = R.length || 1, sure = R.filter(r => cashLine(r.t)?.sure).length / n, any = R.filter(r => { const c = cashLine(r.t); return c && (c.sure || Math.abs(c.v) >= 5); }).length / n, dat = R.filter(r => dateLine(r.t, 'past', us).d).length / n, qd = R.filter(r => parseQuick(r.t).date || parseQuick(r.t).time).length / n, h = hint((src.name || '') + ' ' + (R[0]?.g || ''));
    if (us) R.forEach(r => { r.us = true; });
    return { R, kind: sure >= .4 || (any >= .8 && n > 1) || (any >= .6 && dat > .3) ? (dat >= .3 || h === 'gasto' ? 'gasto' : 'conta') : h && h !== 'gasto' && h !== 'conta' ? h : qd >= .4 ? 'tarefa' : R.some(r => r.g) ? 'lista' : 'lista' };
  }
  const s = src.sheets[sheet], T = table(s.rows, over), R = records(T), C = T.C, h = hint(`${src.name} ${s.name} ${T.head.join(' ')}`), val = C.val != null || C.cr != null, hd = plain(T.head[C.date] || ''), late = R.filter(r => { const d = day(r.date, 'past', r.us); return d && d <= today(); }).length;
  const kind = T.months ? 'conta' : src.bank ? 'gasto' : val && C.date != null ? (/venc|prazo|due/.test(hd) && late < R.length / 2 ? 'prazo' : 'gasto') : val ? 'conta' : h === 'meta' || h === 'habito' ? h : C.g != null && C.done == null && C.date == null ? 'lista' : C.date != null ? (/venc/.test(hd) ? 'prazo' : 'tarefa') : h === 'tarefa' ? 'tarefa' : 'lista';
  return { R, kind, T, bank: src.bank, sheets: src.sheets.map(x => x.name) };
}

// ---------- separar anotação misturada, linha por linha ----------
// Só regras, no aparelho: valor é gasto, "todo mês" é conta, "3x por semana" é hábito, "até 15/03" é prazo, data ou hora é tarefa.
const TITULO = /\b(livros?|filmes?|series?|compras?|mercado|feira|presentes?|lugares|ideias|mala|receitas|restaurantes)\b/, MES_NOME = 'janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro', FIXO = /[\s,(–-]*(?:todo (?:m[eê]s|dia \d{1,2})|por m[eê]s|ao m[eê]s|mensal(?:mente)?|\/ ?m[eê]s|vence(?:ndo)? (?:todo )?dia \d{1,2})\)?/i;
export function separa(text) {
  const out = [];
  for (const r of lines(text)) {
    const t = r.t, p = plain(t), l = t.match(/^\s*(?:lista(?: d[eoa]s? [^:,]{2,24})?|comprar|compras|levar|mala)\s*:\s*(.+,.+)$/i);
    if (l) { const g = cap(t.slice(0, t.indexOf(':')).replace(/^lista d[eoa]s? /i, '').trim()); l[1].split(/,\s*|\s+e\s+(?=[^,]+$)/).map(x => x.trim()).filter(Boolean).forEach(x => out.push({ to: 'lista', g: g === 'Lista' ? 'Minha lista' : g, t: cap(x), done: r.done, txt: true })); continue; }
    const fixo = FIXO.test(t), sem = t.replace(FIXO, '').trim(), c = cashLine(fixo ? sem : dateLine(t, 'past').t), q = parseQuick(t), m = p.match(new RegExp(`\\b(?:ate|em|para|vence em)\\s+(?:o fim de\\s+)?(${MES_NOME})\\b`));
    const add = (to, o = {}) => out.push({ ...r, to, ...o }), hg = r.g ? TITULO.test(plain(r.g)) ? 'lista' : hint(r.g) : ''; if (hg === 'lista' || hg === 'meta' || hg === 'habito') { add(hg); continue; } // o título da lista já diz o que é
    if (fixo && c) add('conta', { t: sem });
    else if (/\b\d\s?(x|vezes)\s?(por|na|\/|a)\s?semana|\btod[oa]s? (o )?dias?\b|\btoda (manha|noite|semana)\b|\bdiariamente\b/.test(p) || (/\b(por|ao|cada) dia\b/.test(p) && !c?.sure)) add('habito');
    else if (/^(?:minha )?metas?\b\s*[:–-]?|^(ler|estudar|assistir) \d+|^(juntar|guardar|economizar|investir)\b.*\d|^(aprender|emagrecer|perder \d|viajar|conhecer|correr (uma|\d+ ?km)|mudar de|trocar de|parar de|abrir (meu|minha|uma?)\b|comecar a|voltar a|quitar|sair das? divida)/.test(p)) add('meta', { t: cap(t.replace(/^(?:minha )?metas?\s*[:–-]?\s*/i, '')) || t });
    else if (/\b(ate|vence|vencimento|validade|prazo|renovar|renovacao)\b/.test(p) && (q.date || m)) { const y = +today().slice(0, 4), i = m ? MES_NOME.split('|').indexOf(m[1]) : -1, last = k => ymd(k, i, new Date(k, i + 1, 0).getDate()), d = q.date || (last(y) < today() ? last(y + 1) : last(y)); const nome = cap(dateLine(t, 'next').t.replace(/[\s,–-]*\b(at[ée]|vence(?: em)?|validade|prazo)(?:\s+(?:o fim de\s+)?[\p{L}]+)?\s*$/iu, '').trim()) || t, val = cashLine(nome), tem = val && (val.sure || /\b(pagar|boleto|parcela|fatura|conta)\b/.test(p)); add('prazo', { t: tem ? val.t : nome, date: d, txt: false, ...(tem ? { v: val.v, ai: true } : {}) }); }
    else if (c && (c.sure || dateLine(t, 'past').d || (catOf(t) !== 'Outros' && Math.abs(c.v) >= 5)) && !q.time) add('gasto');
    else if (r.g && hg !== 'tarefa') add('lista'); else add('tarefa', q.date || q.time || hg ? {} : { solta: true });
  }
  return out;
}
// Texto misturado: dois tipos ou mais, sem um que domine. Extrato e lista de um assunto só continuam inteiros.
export function misto(text) {
  if (grid(text)) return false; const L = lines(text); if (L.length < 2 || L.length > 600) return false;
  const us = usa(L), D = L.filter(r => dateLine(r.t, 'past', us).d && cashLine(r.t)).length; if (D / L.length >= .5) return false;
  const n = {}; separa(text).forEach(x => { const k = x.solta ? 'solta' : x.to; n[k] = (n[k] || 0) + 1; });
  const T = Object.keys(n), tot = Object.values(n).reduce((a, b) => a + b, 0), top = Math.max(...Object.values(n)); if (T.length < 2 || !T.some(k => k !== 'solta' && k !== 'lista')) return false;
  return top / tot <= (T.length > 2 ? .85 : .75) && !(n.lista && n.lista / tot > .7);
}

// ---------- categorias de gasto ----------
export const CATS = ['Mercado', 'Comer fora', 'Transporte', 'Casa e contas', 'Saúde', 'Compras', 'Assinaturas', 'Lazer e viagens', 'Educação', 'Pets', 'Pix e transferências', 'Outros'];
const RULES = [
  // Primeiro os nomes que enganam: Drogaria Carrefour não é mercado, Mercadocar é de carro, 99Food não é corrida.
  ['Saúde', /\bdroga(ria|sil)?\b|drogasil|farmac|rdsaude|oftalmo|\bdental\b|dentsply|ortodont|ortoped|fisioter/], ['Transporte', /mercadocar|auto ?pecas|auto ?center|pneus?\b|lava ?(rapido|jato|car)\b|detran|bradesco (seguro )?auto?\b|seguro (do )?(auto|carro|veiculo)/], ['Comer fora', /99 ?food/], ['Assinaturas', /uber ?\*? ?one\b|apple ?\.?com|game ?pass/],
  ['Assinaturas', /netflix|spotify|disney|\bhbo|\bmax\b|prime ?video|amazon ?prime|youtube|deezer|globoplay|icloud|apple\.com|google (one|storage|\*)|chatgpt|openai|claude|canva|dropbox|paramount|assinatura/],
  ['Comer fora', /keeta|cacau show|kopenhagen|chocolat|paste(l|is)\b|pastel|gourmet|restaur|\bpaes\b|\bpao\b(?! de acucar)|deliv|lanch|hamburg|espet|doceria|confeitaria|ifood|i food|rappi|uber ?\*?eats|restaurante|lanchonete|burger|mc ?donald|subway|pizza|padaria|cafe\b|cafeteria|starbucks|bar\b|boteco|sorvete|acai|sushi|churrasc|outback|habibs|almoco|jantar|lanche|delivery|\bgrill\b|steak|china in box|salgad|\bbolos?\b|gelat[eo]|coffee|\bpollo\b|gastronom|bottega|trattoria|cantina|bistro|galeteria|temaker|tapioca|\bdeli\b|food\b|cervejaria|choperia|\bpub\b/],
  ['Mercado', /mercado(?! ?(livre|pago))|super ?m|carrefour|pao de acucar|assai|atacad|extra hiper|hortifruti|sacolao|acougue|feira\b|sams club|big bompreco|zaffari|\bdia\b.*(superm|brasil)|guanabara|cometa|mercadinho|sao luiz|\boxxo\b|am ?pm\b|carnes\b|frigorifico|\bsam ?s\b|\bswift\b|markets?\b|emporio|temperos|mercadao|quitanda|peixaria/],
  ['Transporte', /cloudpark|estapar|zona azul|\bpark(ing)?\b|de estaci|\buber|\b99$|\b99 ?(app|pop|ride|taxi|\*|tecnologia)|locavaga|estacionament|\bta?ri?fa transp|\btop sp\b|bilhete|cabify|posto\b|combustivel|gasolina|etanol|shell|ipiranga|petrobras|estacionamento|pedagio|sem parar|veloe|metro\b|onibus|bilhete unico|oficina|ipva|taxi|blablacar/],
  ['Saúde', /farmacia|drogaria|droga ?(sil|raia)|drogasil|pague menos|pacheco|panvel|hospital|clinica|medic|dentist|odonto|laboratorio|exame|unimed|amil|hapvida|psicolog|terapia|academia|smart ?fit|gympass|wellhub|plano de saude/],
  ['Casa e contas', /aluguel|condominio|energia|\benel\b|cemig|copel|\bcpfl|equatorial|\bluz\b|agua\b|sabesp|cagece|sanepar|\bgas\b|internet|\bvivo\b|\bclaro\b|\btim\b|\boi\b|telefone|celular|iptu|leroy|telhanorte|diarista|faxina|seguro|material de construcao|contas/],
  ['Pets', /\bpet|petz|cobasi|veterinar|racao/], ['Educação', /treinament|escola|colegio|faculdade|universidade|curso|udemy|alura|hotmart|livraria|livros?\b|mensalidade|material escolar|ingles/],
  ['Lazer e viagens', /cinema|cinemark|ingresso|sympla|teatro|show\b|steam|playstation|xbox|hotel|airbnb|booking|decolar|\bgol\b|latam|azul linhas|\bazul\b|passagem|viagem|parque|clube|lazer/],
  ['Compras', /shopping|store\b|cosmetic|perfumaria|\botica|zerezes|joalheria|papelaria|amazon|mercado ?livre|mercadolivre|shopee|shein|magalu|magazine|americanas|renner|riachuelo|\bcea\b|c&a|zara|aliexpress|kabum|casas bahia|centauro|netshoes|natura|boticario|sephora|roupa|sapato|tenis|loja|adidas|\bnike\b|ri ?happy|brinquedo|gocase|tik ?tok shop|floricultura|\bflores\b|vintage|\bsh (?=\w{4})|havan|decathlon|temu\b/],
  ['Pix e transferências', /^(des|dest|rem|remet)\.?:|\bpix\b|transferencia|\bted\b|\bdoc\b|saque/],
];
// O débito da fatura no extrato, com o nome que cada banco usa ("GASTO C CREDITO", "PAGAMENTO FATURA CARTAO"). As compras estão na fatura.
const DEBFAT = /^gastos? (c|com|no)?\/? ?(cart(ao|oes)?)? ?(de )?cred(ito)?\b/;
const PAGFAT = /^(int |deb(ito)? ?(aut\w*)? |da )?(pag(amen)?to|pgto|pag|deb(ito)?)?\.? ?(aut\w* )?(da |de |do )?(fatura|cartao (de )?cred(ito)?)\b|pag(amento|to)? ?(da |de )?(fatura|cartao)/;
export const FATC = 'Fatura do cartão', nomeFatura = p => DEBFAT.test(p) || PAGFAT.test(p);
export const ehFatura = t => catOf(t) === FATC;
export const catR = r => r.c === 'Outros' && r.k === 'out' && !r.o && ehFatura(r.t) ? FATC : r.c;
const SKIP = /pagamento (recebido|de fatura|da fatura|fatura|cartao|efetuado)|pag(to|amento)? ?fatura|^fatura\b|saldo (anterior|do dia|inicial|final)|aplicacao|resgate|\brdb\b|\bcdb\b|poupanca|transferencia entre contas|^gastos? (c|com|no)?\/? ?(cart(ao|oes)?)? ?(de )?cred(ito)?\b/;
export const catOf = (t, mine = {}) => { const p = plain(t); return mine[p] || RULES.find(r => r[1].test(p))?.[0] || (nomeFatura(p) ? FATC : 'Outros'); };
const AREA = [['saude', /exerc|treino|corr(er|ida)|academia|emagre|peso|dormir|sono|saude|aliment|agua|medic|dent|caminh|yoga|fum/], ['dinheiro', /dinheiro|guardar|econom|reserva|divida|investi|poupar|renda|r\$/], ['aprender', /ler\b|livro|estud|curso|ingles|idioma|aprender|faculdade|concurso/], ['trabalho', /trabalho|carreira|empres|negocio|projeto|promo|cliente|emprego|vend/], ['relacoes', /familia|amig|filh|namor|casament|esposa|marido|mae\b|pai\b|avo\b/], ['lazer', /viaj|viagem|praia|hobby|show|passear|conhecer/], ['casa', /casa\b|reforma|mudar|mudanca|apartamento|organizar|quarto|cozinha/]];
export const areaOf = t => AREA.find(a => a[1].test(plain(t)))?.[0] || 'proposito';

// ---------- parcela escrita no lançamento ----------
// "EMPRESTIMO PARC 005/024" é a 5 de 24. "PIX TRANSF ANA 03/12" é um dia: na dúvida, não é parcela.
const FINANC = /\b(prest(acao|acoes)?|emprest(imo)?|financ(iamento|iam|iamen)?|consorcio|cdc|cred(ito)? ?(pess(oal)?|consig\w*|imob\w*|parc\w*|direto)|consig(nado)?|crediario|carne|acordo|renegoc\w*|habitac\w*|leasing)\b/, PARC = /\bparc(elas?|elamento)?\b/, COMDIA = /\b(pix|ted|doc|transf\w*|saque|rshop|qrs?|compra|visa|maestro|elo|master\w*|debito|deposito|sispag|boleto|tit(ulo)?)\b/;
export const financia = t => FINANC.test(plain(t));
export function parcelaDe(r) { // { t, d, p, o } → { t, a, of } ou null
  const g = typeof r.p === 'string' && r.p.match(/^(\d{1,3})\/(\d{1,3})$/), s = String(r.t || ''), p = plain(s), par = PARC.test(p), kw = par || FINANC.test(p); let m = null;
  for (const x of s.matchAll(/(^|[^\d/.,-])(\d{1,3})(?:\s*(?:\/|\s(?:de|DE)\s)|(de)(?=\d\d))\s*(\d{1,3})(?![\d/.,]*\d)/g)) { if (x[3] && x[2].length < 2) continue; x.splice(3, 1); const fim = !/[\p{L}\d]/u.test(s.slice(x.index + x[0].length)); if (kw || fim) m = x; }
  if (!m) return g ? { t: s.trim(), a: +g[1], of: +g[2] } : null;
  const a = g ? +g[1] : +m[2], of = g ? +g[2] : +m[3]; if (a < 1 || a > of || of < 2 || of > (kw ? 420 : 48)) return null;
  if (!g && !r.o) { const colado = /parc[a-z.]*\s*:?\s*$/i.test(plain(s.slice(0, m.index + m[1].length))), dia = r.d && of <= 12 && a <= 31 && Math.abs(Date.parse(`${r.d.slice(0, 4)}-${String(of).padStart(2, '0')}-${String(a).padStart(2, '0')}`) - Date.parse(r.d)) < 9 * 864e5; if (!colado && (dia || (!kw && COMDIA.test(p)))) return null; }
  const t = `${s.slice(0, m.index)}${/[^\s(]/.test(m[1]) ? m[1] : ' '}${s.slice(m.index + m[0].length)}`.replace(/\bparc(ela)?s?\b\.?\s*:?(?!\w)/gi, ' ').replace(/[\s(\-–]+\)?\s*$/, '').replace(/\s+/g, ' ').replace(/^[\s\-–:]+/, '').trim();
  return { t: t || (financia(s) ? 'Financiamento' : 'Parcela'), a, of };
}
// Parcela 4 de uma compra de maio cai em agosto. Se passar do vencimento, o banco já escreveu a data da parcela.
export function parcelDay(d, n, due) { const x = addMonths(d, n - 1); return due && x > due ? d : x; }
// ---------- fatura e extrato ----------
// O extrato traz o pagamento da fatura; a fatura traz as compras. É o mesmo dinheiro, então só um dos dois conta.
// pago: { v, d }. fats: [{ v, due }]. Primeiro o valor igual; pagar só uma parte vale perto do vencimento.
export function casa(pago, fats, usadas = new Set()) {
  const dd = f => f.due ? diff(f.due, pago.d) : 0, livre = fats.filter(f => !usadas.has(f)); if (!pago.d) return null;
  const f = livre.find(f => Math.abs(f.v - pago.v) < .015 && (f.due ? Math.abs(dd(f)) <= 12 : pago.d >= f.de && diff(f.de, pago.d) <= 75)) || livre.find(f => f.due && f.v > pago.v && pago.v > f.v * .08 && Math.abs(dd(f)) <= 5);
  if (f) usadas.add(f); return f || null;
}
// ---------- itens finais ----------
// opt: { flip, list, rules }. Cada item: { K: destino, t, ... , off, why }.
export function items(src, kind, opt = {}) {
  if (kind === 'misto') return src.R.flatMap((r, i) => items({ ...src, R: [r] }, opt.to?.[i] || r.to, opt));
  if (src.fat) return src.R.map(r => { const v = Math.abs(r.v), i = r.v < 0, due = src.fat.due, o = r.p ? parcelDay(r.d, r.p[0], due) : r.d; // fatura: conta no mês em que é paga, ou no dia de cada compra
    return { K: 'gasto', t: r.t + (r.p ? ` ${String(r.p[0]).padStart(2, '0')}/${String(r.p[1]).padStart(2, '0')}` : ''), nm: r.t, raw: r.raw, p: r.p, card: r.card, d: due && opt.when !== 'compra' ? due : o, o: r.d, buy: r.d, v, k: i ? 'in' : 'out', c: i ? 'Entrada' : opt.rules?.[plain(r.t)] || [r.t, r.raw || ''].map(t => catOf(t)).find(c => c !== 'Outros' && c !== FATC) || 'Outros', fat: true, ...(src.fat.id ? { cf: src.fat.id } : {}) }; });
  const R = src.R, L = [], num = R.filter(r => r.v != null && !SKIP.test(plain(r.t))), neg = num.filter(r => r.v < 0).length, signed = src.bank || R.some(r => r.sg && r.v > 0 && src.T?.C.cr != null) || (neg > 0 && neg >= num.length * .25); // extrato: negativo sai. Fatura: positivo é gasto.
  const usadas = new Set(); for (const r of R) {
    if (kind === 'lista') L.push({ K: kind, g: (typeof r.g === 'string' && r.g) || opt.list || 'Minha lista', t: r.t, done: r.done });
    else if (kind === 'tarefa') { const q = r.ai ? { title: r.t, time: r.time, mins: r.mins } : r.txt || !r.date ? parseQuick(r.t) : { title: r.t }, d = r.date ? day(r.date, 'next', r.us) : q.date; L.push({ K: kind, t: q.title || r.t, date: d && d < today() && !r.done ? null : d || null, time: q.time || null, mins: q.mins || 30, done: r.done, late: !!(d && d < today() && !r.done), ...(r.done ? { off: true, why: 'já feita' } : {}) }); }
    else if (kind === 'gasto' || kind === 'conta') {
      let { t, v, k } = r, d = r.date ? day(r.date, 'past', r.us) : null, i;
      if (r.txt) { let x = kind === 'gasto' ? dateLine(t, 'past', r.us) : { t }, c = cashLine(x.t); if (!c) { L.push({ K: kind, t, v: 0, off: true, why: 'sem valor', dead: true }); continue; } if (kind === 'gasto' && !x.d) { const y = dateLine(c.t, 'past', r.us); if (y.d) { x = y; c.t = y.t; } } t = c.t; v = c.v; d = x.d; }
      if (kind === 'conta') { const vals = r.vals; if (!vals && !v) { L.push({ K: kind, t, v: 0, off: true, why: 'sem valor', dead: true }); continue; } const on = vals ? vals.map((x, m) => x ? m : -1).filter(m => m >= 0) : null, same = vals && new Set(on.map(m => vals[m])).size === 1; L.push({ K: kind, t, k: k || (isIn(plain(t)) || (signed && v > 0) ? 'in' : 'out'), v: vals ? (same ? vals[on[0]] : Math.round(on.reduce((a, m) => a + vals[m], 0) / on.length * 100) / 100) : Math.abs(v), months: on || [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], vals: vals && !same ? vals : null }); continue; }
      if (!v) { L.push({ K: kind, t, v: 0, off: true, why: 'sem valor', dead: true }); continue; }
      i = k ? k === 'in' : signed ? v > 0 : r.txt ? isIn(plain(t)) : v < 0; if (opt.flip) i = !i; const pf = !i && ehFatura(t), tem = pf && opt.fats ? casa({ v: Math.abs(v), d }, opt.fats, usadas) : null, skip = !pf && SKIP.test(plain(t)) && !(!i && /fatura/.test(plain(t)) && catOf(t) !== 'Outros');
      L.push({ K: kind, t: t.replace(/\s+/g, ' ').slice(0, 120), d: d || today(), v: Math.round(Math.abs(v) * 100) / 100, k: i ? 'in' : 'out', c: i ? 'Entrada' : opt.rules?.[plain(t)] || (r.cat ? cap(r.cat.toLowerCase()) : catOf(t)), nod: !d, ...(r.txt || !d ? {} : (q => ({ ex: true, ...(q ? { p: `${q.a}/${q.of}` } : {}) }))(parcelaDe({ t, d }))), ...(pf ? { pf: true } : {}), ...(tem ? { off: true, why: 'as compras desta fatura já estão aqui' } : pf && !(d && d > today()) ? { why: 'fatura sem as compras: entra como um valor só' } : skip ? { off: true, why: 'não é gasto novo' } : d && d > today() ? (diff(today(), d) < 400 ? { ag: true, why: 'agendado' } : { off: true, why: 'data distante' }) : {}) });
    }
    else if (kind === 'prazo') { const q = r.txt ? parseQuick(r.t) : null, x = r.txt ? dateLine(r.t, 'next', r.us) : null, d = r.date ? day(r.date, 'next', r.us) : x?.d || q?.date; L.push({ K: kind, t: x?.d ? x.t : q?.title || r.t, due: d || '', ...(r.ai && r.v ? { v: r.v } : {}), ...(d ? {} : { off: true, dead: true, why: 'sem data' }) }); }
    else if (kind === 'meta') { const d = r.date ? day(r.date, 'next', r.us) : null; const M = metaDe(r.t, d ? '' : today()); L.push({ K: kind, t: M.title, area: M.area || areaOf(r.t + ' ' + (r.cat || '')), due: d && d > today() ? d : M.due || '', ...(M.kind ? { M } : {}), done: r.done, ...(r.done ? { off: true, why: 'já concluída' } : {}) }); }
    else { const m = plain(r.t).match(/(\d)\s?(?:x|vezes)(?:\s?(?:por|na|\/)\s?semana)?/); L.push({ K: kind, t: m ? r.t.replace(/[\s,(–-]*\d\s?(?:x|vezes)(?:\s?(?:por|na|\/)\s?semana)?\)?/i, '').trim() || r.t : r.t, per: m ? Math.min(7, +m[1]) : 0, area: areaOf(r.t) }); }
  }
  return L.filter(x => x.t);
}
// ---------- gastos por mês, sem duplicar ----------
const dia = r => r.o || r.d, key = r => `${dia(r)}|${r.k}|${Math.round(r.v * 100)}|${plain(r.t)}`;
export function spendOps(rows, have, uid, im) {
  const n = {}, seen = {}, by = {}, hand = Object.values(have).flatMap(m => m.rows || []).filter(r => r.b || r.g || r.ag), T = d => Date.parse(d) / 864e5; let add = 0, dup = 0;
  for (const m of Object.values(have)) for (const r of m.rows || []) n[key(r)] = (n[key(r)] || 0) + 1;
  rows.forEach((r, j) => { const k = key(r); seen[k] = (seen[k] || 0) + 1; if (seen[k] <= (n[k] || 0)) { dup++; return; } const h = r.k === 'out' ? hand.findIndex(x => Math.abs(x.v - r.v) < .02 && Math.abs(T(dia(x)) - T(dia(r))) <= 6) : -1; if (h >= 0) { hand.splice(h, 1); dup++; return; } add++; // conta paga ou parcela que você já tinha anotado
    (by[r.d.slice(0, 7)] ||= []).push({ i: uid() + j, d: r.d, t: r.t, v: r.v, k: r.k, c: r.c, ...(r.o && r.o !== r.d ? { o: r.o } : {}), ...(r.p ? { p: Array.isArray(r.p) ? r.p.join('/') : r.p } : {}), ...(r.cf ? { cf: r.cf } : {}), ...(r.ex ? { ex: 1 } : {}), ...(r.d > today() && r.ag ? { ag: 1 } : {}), ...(im ? { im } : {}) }); });
  return { add, dup, ops: Object.entries(by).map(([m, L]) => ['spend', m, { rows: [...(have[m]?.rows || []), ...L].sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : 0) }]) };
}
