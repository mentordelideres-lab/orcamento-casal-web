// Lê valor escrito à mão: "1.490", "1.490,00", "119,90", "119.90", "R$ 1,490.00". Usado no app e no painel.
export const parseNum = s => {
  if (typeof s === 'number') return s; let t = String(s ?? '').replace(/[^\d,.-]/g, ''); const v = t.lastIndexOf(','), p = t.lastIndexOf('.');
  if (v >= 0 && p >= 0) t = v > p ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, ''); // o último sinal é o dos centavos
  else if (v >= 0) t = t.indexOf(',') !== v ? t.replace(/,/g, '') : t.replace(',', '.');
  else if (p >= 0 && /^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, ''); // só ponto de milhar
  else if (p >= 0 && t.indexOf('.') !== p) t = t.slice(0, p).replace(/\./g, '') + t.slice(p);
  return parseFloat(t) || 0;
};
// Para dinheiro que vai valer: vazio é null e o que não dá para ler é NaN, em vez de virar zero.
export const valor = s => { const t = String(s ?? '').trim().replace(/^R\$\s*/i, ''); return t === '' ? null : /^\d[\d.,]*$/.test(t) ? Math.round(parseNum(t) * 100) / 100 : NaN; };
