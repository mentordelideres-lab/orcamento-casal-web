// Nome da maquininha ou do lançamento → nome que a pessoa reconhece.
import { plain } from './leitor.js';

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
