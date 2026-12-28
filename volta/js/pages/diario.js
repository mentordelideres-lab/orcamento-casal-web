import { html, useState, Icon, Face, cx, Empty } from '../ui.js';
import { get, ui } from '../store.js';
import { MON, ymd, monthDays, today, fmt, cap, addDays, diff } from '../dates.js';
import { MOODS, hm, num, mark, dayStat } from '../model.js';

const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
export function insights(S) {
  const D = Object.entries(S.days).map(([d, v]) => ({ d, ...v })).filter(x => x.mood), out = [];
  if (D.length < 7) return { out, n: D.length };
  const cmp = (yes, no, f) => { if (yes.length >= 3 && no.length >= 3) { const a = avg(yes.map(x => x.mood)), b = avg(no.map(x => x.mood)); if (Math.abs(a - b) >= .3) out.push({ t: f(a > b), a, b, w: Math.abs(a - b) }); } };
  cmp(D.filter(x => x.sleep >= 7), D.filter(x => x.sleep != null && x.sleep < 7), up => ({ h: up ? 'Dias melhores quando você dorme 7h ou mais' : 'Dormir mais não veio com dias melhores', y: 'com 7h ou mais', n: 'com menos de 7h' }));
  for (const h of S.habitsL) { const E = D.filter(x => x.d >= (h.start || '0')); cmp(E.filter(x => mark(S.days, h, x.d)), E.filter(x => !mark(S.days, h, x.d)), up => ({ h: up ? `“${h.title}” anda junto com dias melhores` : `Nos dias de “${h.title}” seu humor cai`, y: 'nos dias com', n: 'nos dias sem' })); }
  return { out: out.sort((a, b) => b.w - a.w).slice(0, 3), n: D.length };
}
export function Diario() {
  const S = get(), y = S.cfg.year, now = today(), [q, set] = useState(''), go = d => { ui.date = d; location.hash = 'hoje'; }, I = insights(S);
  const E = Object.entries(S.days).filter(([d, v]) => v.note || v.good).filter(([, v]) => !q || `${v.note || ''} ${v.good || ''}`.toLowerCase().includes(q.toLowerCase())).sort((a, b) => a[0] < b[0] ? 1 : -1);
  const n = Object.entries(S.days).filter(([d, v]) => d.startsWith(y + '-') && v.mood).length, has = Object.values(S.days).some(v => v.note || v.good);
  return html`<div class="page diario"><section class="field ceu2"><div class="wrap head"><div><h1>Seu ano em humores</h1><p class="sub">${n ? `${n} ${n === 1 ? 'dia registrado' : 'dias registrados'} em ${y}` : 'Cada quadrado é um dia. Registre como foi e ele ganha cor.'}</p></div>
    <div class="acts"><button class="btn dark" onClick=${() => go(now)}>Registrar hoje</button></div>
    <div class="wfull"><div class="pix">${(now < ymd(y, 0, 1) ? [[+now.slice(0, 4), +now.slice(5, 7) - 1]] : []).concat(MON.map((_, i) => [y, i])).map(([y, i]) => html`<div class="pr"><span>${MON[i]}${y !== S.cfg.year ? ' ' + String(y).slice(2) : ''}</span>${Array.from({ length: 31 }, (_, k) => { if (k >= monthDays(y, i)) return html`<i class="nil"></i>`; const d = ymd(y, i, k + 1), v = S.days[d]?.mood; return html`<button class=${cx(v && 'm' + v, d === now && 'td')} aria-label=${`${fmt.day(d)}${v ? ', ' + MOODS[v - 1] : ''}`} title=${`${fmt.day(d)}${v ? ', ' + MOODS[v - 1] : ''}`} onClick=${() => go(d)}></button>`; })}</div>`)}</div>
    <div class="lg">${MOODS.map((m, i) => html`<span><i class=${'m' + (i + 1)}></i>${m}</span>`)}</div></div></div></section>
    <div class="wrap stack">
      <section><h2>O que seus dias contam</h2>${I.out.length ? html`<div class="ins">${I.out.map(o => html`<article><h3>${o.t.h}</h3>${[[o.a, o.t.y, 1], [o.b, o.t.n, 0]].map(([v, t, s]) => html`<div class="ib2"><span>${t}</span><div><i class=${s ? 'on' : ''} style=${{ width: `${v / 5 * 100}%` }}></i></div><b>${num(v)}</b></div>`)}</article>`)}</div><p class="soft">Humor médio de 1 a 5. Mostra coincidência, não causa.</p>` : html`<p class="soft">${I.n < 7 ? `Com ${7 - I.n} ${7 - I.n === 1 ? 'registro' : 'registros'} de humor a mais, o app começa a comparar sono e hábitos com os seus dias.` : 'Ainda não há diferença clara entre os seus dias. Continue registrando.'}</p>`}</section>
      <section><div class="sh"><h2>Anotações</h2>${has ? html`<input class="srch" type="search" name="busca-diario" aria-label="Buscar no diário" placeholder="Buscar no diário…" value=${q} onInput=${e => set(e.target.value)}/>` : null}</div>
        ${E.length ? html`<ul class="entries">${E.slice(0, 90).map(([d, v]) => html`<li key=${d}><button onClick=${() => go(d)}><div class="ed">${v.mood ? html`<${Face} m=${v.mood} s=${36}/>` : html`<${Icon} n="caderno" s=${26}/>`}<span>${cap(fmt.wd(d))}, ${fmt.short(d)}</span></div><div>${v.note ? html`<p>${v.note}</p>` : null}${v.good ? html`<p class="good"><${Icon} n="sol" s=${16}/>${v.good}</p>` : null}</div></button></li>`)}</ul>` : has ? html`<p class="soft">Nada encontrado para “${q}”.</p>` : html`<${Empty} icon="diario" title="Uma linha por dia já é um diário" action="Escrever sobre hoje" onAction=${() => go(now)}>No fim do ano você vai reler e lembrar de coisas que teriam sumido.<//>`}</section>
    </div></div>`;
}
