// O calendário de parede: o ano inteiro em uma folha A4 deitada, desenhado no aparelho e salvo como imagem.
import { html, useState, useEffect, useRef, Icon, Sheet } from './ui.js';
import { get, toast } from './store.js';
import { saveFile } from './sheets.js';
import { holidays, monthDays, MONTHS, dow, ymd, addDays, cap } from './dates.js';

const L = 3508, A = 2480, JAB = '#2A1030', SOFT = '#6B5470', FER = '#C2342A', VIA = '#FFD968', DATA = '#7A4FE0', SEM = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];
const corta = (c, t, w) => { if (c.measureText(t).width <= w) return t; while (t.length > 3 && c.measureText(t + '…').width > w) t = t.slice(0, -1); return t.trimEnd() + '…'; };
// O que entra em cada mês: feriados sempre; férias, viagens, aniversários e compromissos só se a pessoa quiser.
export function datas(S, y, com = true) {
  const F = {}, V = new Set(), M = Array.from({ length: 12 }, () => []);
  for (const h of holidays(y)) { if (h.kind === 'fac') continue; F[h.date] = 1; M[+h.date.slice(5, 7) - 1].push({ d: h.date, n: String(+h.date.slice(8)), t: h.name, c: FER }); }
  if (com) for (const e of S.eventsL) {
    const a = e.start < `${y}-01-01` ? `${y}-01-01` : e.start, b = e.end > `${y}-12-31` ? `${y}-12-31` : e.end; if (a > b) continue; const longo = e.kind === 'ferias' || e.kind === 'viagem' || b > a;
    if (longo) for (let d = a; d <= b; d = addDays(d, 1)) V.add(d);
    M[+a.slice(5, 7) - 1].push({ d: a, n: b > a ? `${+a.slice(8)} a ${+b.slice(8)}${b.slice(0, 7) > a.slice(0, 7) ? `/${+b.slice(5, 7)}` : ''}` : String(+a.slice(8)), t: e.title, c: longo ? '#8A6100' : DATA, e: !longo });
  }
  M.forEach(l => l.sort((p, q) => p.d < q.d ? -1 : 1)); return { F, V, M, E: new Set(M.flat().filter(x => x.e).map(x => x.d)) };
}
export async function desenha(cv, S, y, { com, nome }) {
  const f = (p, t, w = 100) => `${p} ${t}px "Mona Sans", system-ui, sans-serif`; try { await Promise.all([document.fonts.load(f(800, 40)), document.fonts.load(f(500, 40))]); } catch (e) { /* segue com a letra do aparelho */ }
  cv.width = L; cv.height = A; const c = cv.getContext('2d'), T = (t, x, yy, font, cor, al = 'left') => { c.font = font; c.fillStyle = cor; c.textAlign = al; c.fillText(t, x, yy); }, D = datas(S, y, com);
  c.fillStyle = '#fff'; c.fillRect(0, 0, L, A); c.fillStyle = JAB; c.fillRect(0, 0, L, 330); c.textBaseline = 'alphabetic';
  T(String(y), 130, 238, f(850, 220), '#FFC62E'); const x0 = 130 + c.measureText(String(y)).width + 70;
  const quem = nome.trim(); T(corta(c, quem || 'Meu ano', 1500), x0, 160, f(800, 84), '#fff'); const w = S.cfg.word && y === S.cfg.year ? `Palavra do ano: ${S.cfg.word}` : 'O que eu vou realizar'; c.font = f(500, 52); T(corta(c, w, 1500), x0, 240, f(500, 52), '#E6D7EB');
  // legenda
  let lx = L - 130; for (const [t, cor, tp] of [...(com ? [['Data marcada', DATA, 'o'], ['Férias e viagens', VIA, 'q']] : []), ['Feriado', FER, 'f']]) { c.font = f(550, 44); const n = c.measureText(t).width; T(t, lx, 215, f(550, 44), '#fff', 'right'); lx -= n + 34; c.fillStyle = tp === 'f' ? '#FF9C8F' : tp === 'o' ? '#C7A8FF' : cor; c.beginPath(); c.arc(lx, 200, 17, 0, 7); c.fill(); lx -= 70; }
  const gx = 110, gy = 400, cw = (L - gx * 2) / 4, ch = (A - gy - 60) / 3, dw = (cw - 90) / 7, rh = 58;
  for (let m = 0; m < 12; m++) {
    const x = gx + (m % 4) * cw + 20, t = gy + Math.floor(m / 4) * ch; T(cap(MONTHS[m]), x + 12, t + 52, f(800, 60), JAB);
    SEM.forEach((s, i) => T(s, x + dw * i + dw / 2, t + 112, f(650, 32), SOFT, 'center')); const p = dow(ymd(y, m, 1)), N = monthDays(y, m); let lin = 0;
    for (let d = 1; d <= N; d++) {
      const i = p + d - 1, k = ymd(y, m, d), col = i % 7; lin = Math.floor(i / 7); const cx = x + dw * col + dw / 2, cy = t + 168 + lin * rh;
      if (D.V.has(k)) { c.fillStyle = VIA; const a = col > 0 && d > 1 && D.V.has(addDays(k, -1)), b = col < 6 && d < N && D.V.has(addDays(k, 1)); c.beginPath(); c.roundRect ? c.roundRect(cx - dw / 2 + (a ? -1 : 6), cy - 41, dw + (a ? 1 : -6) + (b ? 1 : -6), 54, [a ? 0 : 27, b ? 0 : 27, b ? 0 : 27, a ? 0 : 27]) : c.rect(cx - dw / 2, cy - 41, dw, 54); c.fill(); }
      if (D.F[k]) { c.fillStyle = FER; c.beginPath(); c.arc(cx, cy - 14, 28, 0, 7); c.fill(); } else if (D.E.has(k)) { c.strokeStyle = DATA; c.lineWidth = 5; c.beginPath(); c.arc(cx, cy - 14, 27, 0, 7); c.stroke(); }
      T(String(d), cx, cy, f(D.F[k] ? 800 : col > 4 ? 500 : 650, 40), D.F[k] ? '#fff' : col > 4 && !D.V.has(k) ? '#8B7391' : JAB, 'center');
    }
    const y1 = t + 168 + 5 * rh + 44, cabe = Math.max(1, Math.floor((t + ch - y1 - 10) / 42)), l = D.M[m]; // cinco linhas de semana bastam na maioria; com seis, as notas descem
    const y2 = y1 + (lin > 4 ? 26 : -8), mostra = l.length > cabe ? l.slice(0, cabe - 1) : l; mostra.forEach((o, i) => { T(o.n, x + 12, y2 + i * 42, f(750, 32), o.c); const n = c.measureText(o.n).width; c.font = f(500, 32); T(corta(c, o.t, cw - 90 - n - 20), x + 12 + n + 16, y2 + i * 42, f(500, 32), JAB); }); if (mostra.length < l.length) T(`e mais ${l.length - mostra.length}`, x + 12, y2 + mostra.length * 42, f(500, 32), SOFT);
  }
}
export function ParedeSheet() {
  const S = get(), ya = S.cfg.year, cv = useRef(), [o, set] = useState({ com: true, nome: S.cfg.name ? `O ano de ${S.cfg.name}` : '' }), [st, setSt] = useState('');
  useEffect(() => { const t = setTimeout(() => desenha(cv.current, S, ya, o), 60); return () => clearTimeout(t); }, [o.com, o.nome]);
  const salva = () => { setSt('on'); cv.current.toBlob(b => { setSt(''); b ? saveFile(`calendario-${ya}.png`, b, 'image/png') : toast('Não consegui criar a imagem neste aparelho.'); }, 'image/png'); };
  return html`<${Sheet} wide title="Calendário de parede" tone="ver" foot=${html`<button type="button" class="btn" disabled=${!!st} onClick=${salva}><${Icon} n="baixar" s=${18}/>Baixar para imprimir</button>`}>
    <canvas ref=${cv} class="parede" role="img" aria-label=${`Calendário de ${ya} em uma folha, com feriados e datas marcadas`}></canvas>
    <div class="fld"><label class="lb" for="pa-n">Título</label><input id="pa-n" maxlength="40" value=${o.nome} onInput=${e => set({ ...o, nome: e.target.value })}/></div>
    <label class="chk"><input type="checkbox" checked=${o.com} onChange=${e => set({ ...o, com: e.target.checked })}/><span>Mostrar minhas férias, viagens e datas</span></label>
    <p class="soft">Imagem em tamanho A4, deitada. Na gráfica, também fica boa em A3. Os feriados são os da sua cidade, se você já escolheu uma em Feriados.</p><//>`;
}
