// Feriados do estado, da cidade e da própria pessoa. Os nacionais moram em dates.js.
// Regras: "MMDD" data fixa; "E+60" dias depois da Páscoa; "S0811" domingo na data ou logo depois (SC);
// "F0123" vai para a sexta quando cai de terça a quinta (AC).
import { easter, ymd, addDays, dow, setLocal } from './dates.js';

// Leis estaduais, conferidas com a biblioteca aberta "holidays" (0.111).
export const ESTADOS = {
  AC: ['Acre', 'F0123 Dia do Evangélico|F0308 Dia Internacional da Mulher|0615 Aniversário do Acre|F0905 Dia da Amazônia|F1117 Tratado de Petrópolis'],
  AL: ['Alagoas', '0624 São João|0629 São Pedro|0916 Emancipação de Alagoas|1130 Dia do Evangélico'],
  AM: ['Amazonas', '0905 Elevação do Amazonas a província'], AP: ['Amapá', '0319 São José|0725 São Tiago|0913 Criação do Território do Amapá'],
  BA: ['Bahia', '0702 Independência da Bahia'], CE: ['Ceará', '0319 São José|0325 Data Magna do Ceará|0815 Nossa Senhora da Assunção'],
  DF: ['Distrito Federal', '1130 Dia do Evangélico'], ES: ['Espírito Santo', 'E+8 Nossa Senhora da Penha'],
  GO: ['Goiás', '0726 Fundação da cidade de Goiás|1024 Pedra fundamental de Goiânia'], MA: ['Maranhão', '0728 Adesão do Maranhão à Independência'],
  MG: ['Minas Gerais', ''], MS: ['Mato Grosso do Sul', '1011 Criação do Estado'], MT: ['Mato Grosso', ''], PA: ['Pará', '0815 Adesão do Pará à Independência'],
  PB: ['Paraíba', '0805 Fundação da Paraíba'], PE: ['Pernambuco', '0306 Revolução Pernambucana'], PI: ['Piauí', '1019 Dia do Piauí'], PR: ['Paraná', ''],
  RJ: ['Rio de Janeiro', 'E-47 Carnaval|0423 São Jorge'], RN: ['Rio Grande do Norte', '0807 Dia do Rio Grande do Norte|1003 Mártires de Cunhaú e Uruaçu'],
  RO: ['Rondônia', '0104 Criação do Estado|0618 Dia do Evangélico'], RR: ['Roraima', '1005 Criação do Estado'], RS: ['Rio Grande do Sul', '0920 Dia do Gaúcho'],
  SC: ['Santa Catarina', 'S0811 Dia do Estado de Santa Catarina|S1125 Santa Catarina de Alexandria'], SE: ['Sergipe', '0708 Emancipação de Sergipe'],
  SP: ['São Paulo', '0709 Revolução Constitucionalista'], TO: ['Tocantins', '0318 Dia da Autonomia|0908 Nossa Senhora da Natividade|1005 Criação do Estado'],
};
export function ruleDate(r, y) {
  if (r[0] === 'E') return addDays(easter(y), +r.slice(1));
  const c = /[SF]/.test(r[0]) ? r[0] : '', n = c ? r.slice(1) : r, d = ymd(y, +n.slice(0, 2) - 1, +n.slice(2, 4)), w = dow(d);
  return c === 'S' ? addDays(d, (6 - w + 7) % 7) : c === 'F' && w > 0 && w < 4 ? addDays(d, 4 - w) : d;
}
const parse = s => (s || '').split('|').filter(Boolean).map(x => { const i = x.indexOf(' '); return i < 0 ? [x, ''] : [x.slice(0, i), x.slice(i + 1)]; });
const RANK = { nac: 0, est: 1, mun: 2, meu: 3, fac: 4 };

// places: [{ id, name, uf, rules, role }]; mine: [{ id, md, name }]; off: { chave: 1 }
export function useLocal({ places = [], mine = [], off = {} }) {
  setLocal(y => {
    const out = [], ufs = [...new Set(places.map(p => p.uf))];
    for (const uf of ufs) for (const [r, n] of parse(ESTADOS[uf]?.[1])) out.push({ date: ruleDate(r, y), name: n, kind: 'est', where: ESTADOS[uf][0], key: `est:${uf}:${r}` });
    const est = [...out], same = (n, d) => est.some(e => n && Math.abs(new Date(e.date) - new Date(d)) < 7 * 864e5 && (plain(e.name).includes(plain(n).replace(/^dia d[aeo] /, '')) || plain(n).includes(plain(e.name))));
    for (const p of places) for (const [r, n] of parse(p.rules)) if (!same(n, ruleDate(r, y))) out.push({ date: ruleDate(r, y), name: n || 'Feriado municipal', kind: 'mun', where: p.name, key: `mun:${p.id}:${r}` });
    for (const m of mine) out.push({ date: m.md === '02-29' && new Date(y, 1, 29).getMonth() !== 1 ? `${y}-02-28` : `${y}-${m.md}`, name: m.name, kind: 'meu', where: m.p ? places.find(p => p.id === m.p)?.name || '' : '', key: `meu:${m.id}` });
    return out;
  }, off, RANK);
}
export const KIND = { nac: 'Nacional', est: 'Estadual', mun: 'Municipal', meu: 'Seu', fac: 'Ponto facultativo' };
export const kindText = h => h.kind === 'est' ? `Feriado em ${h.where}` : h.kind === 'mun' ? `Feriado em ${h.where}` : h.kind === 'meu' ? `Incluído por você${h.where ? `, em ${h.where}` : ''}` : h.kind === 'fac' ? 'Ponto facultativo' : 'Feriado nacional';

// Cidade em que faltam os feriados municipais: sem regra na base e sem nada que a pessoa tenha dito.
// O que foi incluído sem dizer a cidade vale para a única que está em falta.
export const vazia = p => !p.rules && p.uf !== 'DF', dela = (cfg, p) => cfg.holX.filter(x => x.p === p.id || (!x.p && vazia(p) && cfg.places.filter(vazia).length === 1));
export const semMun = (cfg, p) => vazia(p) && !p.ok && !dela(cfg, p).length;
// Datas de padroeiro mais comuns no Brasil, para incluir com um toque.
export const PADROEIROS = [['01-20', 'São Sebastião'], ['03-19', 'São José'], ['06-13', 'Santo Antônio'], ['06-24', 'São João'], ['06-29', 'São Pedro'], ['07-16', 'Nossa Senhora do Carmo'], ['07-26', 'Sant’Ana'], ['08-06', 'Bom Jesus'], ['08-15', 'Nossa Senhora da Assunção'], ['09-15', 'Nossa Senhora das Dores'], ['10-04', 'São Francisco'], ['10-07', 'Nossa Senhora do Rosário'], ['12-08', 'Imaculada Conceição'], ['12-13', 'Santa Luzia']];
let all; // a lista de cidades só é baixada quando alguém vai escolher uma
export const cities = () => all ||= fetch(new URL('../data/cidades.json', import.meta.url)).then(r => { if (!r.ok) throw new Error('rede'); return r.json(); }).then(L => L.map(([id, name, uf, rules]) => ({ id: String(id), name, uf, rules, k: plain(name) }))).catch(e => { all = null; throw e; });
export const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’-]/g, ' ');
export function findCity(L, q) {
  const m = plain(q.trim()).match(/^(.*?)[\s,/]*(?:\b([a-z]{2}))?$/), full = plain(q.trim()), uf = m?.[2]?.toUpperCase();
  const pick = (t, u) => L.filter(c => (!u || c.uf === u) && c.k.includes(t)).sort((a, b) => (b.k === t) - (a.k === t) || b.k.startsWith(t) - a.k.startsWith(t) || !!b.rules - !!a.rules || (a.name < b.name ? -1 : 1));
  if (full.length < 2) return [];
  const a = pick(full); if (a.length || !uf || !ESTADOS[uf]) return a.slice(0, 7);
  return pick(m[1].trim(), uf).slice(0, 7);
}
