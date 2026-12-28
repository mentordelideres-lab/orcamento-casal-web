import { html, Icon, Dial, cx } from '../ui.js';
import { get, ui, openSheet, write } from '../store.js';
import { today, addDays, diff, ymd, yearDays, MONTHS, MON, monthDays, dow, holidays, longWeekends, fmt, range, cap, WD, rel } from '../dates.js';
import { dayStat, progress, pace, uid, areaColor } from '../model.js';

const goDay = d => { ui.date = d; location.hash = 'hoje'; };
export function Ano() {
  const S = get(), y = S.cfg.year, now = today(), y0 = ymd(y, 0, 1), y1 = ymd(y, 11, 31), N = yearDays(y), left = diff(now, y1) + 1, H = holidays(y);
  const gs = S.goalsL.filter(g => g.status !== 'dropped');
  const next = [...S.eventsL.filter(e => e.end >= now).map(e => ({ d: e.start < now ? now : e.start, t: e.title, k: 'agendar', f: () => openSheet('event', { id: e.id }) })),
    ...gs.filter(g => g.status === 'active' && g.due >= now).map(g => ({ d: g.due, t: g.title, k: 'meta', f: () => openSheet('goal', { id: g.id }) })),
    ...H.filter(h => h.date >= now).map(h => ({ d: h.date, t: h.name, k: 'bandeira', f: () => goDay(h.date) }))].sort((a, b) => a.d < b.d ? -1 : 1).slice(0, 6);
  const lw = longWeekends(y).filter(l => l.end >= now), lived = Math.min(N, Math.max(0, diff(y0, now) + 1));
  const good = Array.from({ length: lived }, (_, i) => dayStat(S, addDays(y0, i))).filter(s => s.any).length;
  return html`<div class="page ano">
    <section class="field jab"><div class="wrap yearhero">
      <${Dial} full sel=${ui.date} onPick=${goDay}><h1>${y}</h1><p class="sub">${now < y0 ? `começa ${rel(y0)}` : now > y1 ? 'volta completa' : `${left === 1 ? 'último dia' : `${left} dias pela frente`}`}</p>${good ? html`<p class="sub2">${good} ${good === 1 ? 'dia aceso' : 'dias acesos'}</p>` : null}<//>
      <div class="upn"><h2>O que vem por aí</h2><ul>${next.map(n => html`<li><button onClick=${n.f}><${Icon} n=${n.k}/><span>${n.t}</span><small>${fmt.short(n.d)}</small></button></li>`)}</ul>
        <button class="btn sun" onClick=${() => openSheet('event', {})}><${Icon} n="mais" s=${18}/>Marcar no ano</button>
        <p class="legend"><span><i class="l1"></i>dia vivido</span><span><i class="l2"></i>feriado</span><span><i class="l3"></i>evento</span><span><i class="l4"></i>prazo de meta</span></p></div>
    </div></section>
    <div class="wrap stack">
      ${gs.length ? html`<section><h2>Suas metas na linha do ano</h2><div class="road" role="list">
        <div class="rh" aria-hidden="true">${MON.map(m => html`<span>${m}</span>`)}</div>
        ${gs.map(g => { const a = Math.max(0, diff(y0, g.start)) / N * 100, b = Math.min(N, diff(y0, g.due) + 1) / N * 100, p = progress(g); return html`<div class="rr" role="listitem"><button onClick=${() => openSheet('goal', { id: g.id })}><span>${g.title}</span><small>${Math.round(p * 100)}%, ${pace(g).t.toLowerCase()}</small></button><div class="rt"><div class="rb" style=${{ left: `${a}%`, width: `${Math.max(1.5, b - a)}%`, '--c': areaColor(g.area) }}><i style=${{ width: `${p * 100}%` }}></i>${g.steps.filter(s => s.m != null).map(s => { const q = (diff(y0, ymd(y, s.m, 15)) / N * 100 - a) / (b - a) * 100; return q >= 0 && q <= 100 ? html`<b class=${s.done ? 'on' : ''} style=${{ left: `${q}%` }} title=${`${s.text} (${MONTHS[s.m]})`}></b>` : null; })}</div></div></div>`; })}
        ${now >= y0 && now <= y1 ? html`<div class="rnow" aria-hidden="true"><i style=${{ left: `${(diff(y0, now) + .5) / N * 100}%` }}></i></div>` : null}</div></section>` : null}
      ${lw.length ? html`<section><h2>Feriadões de ${y}</h2><p class="soft">Dias claros são emendas que você precisa combinar. Pontos facultativos dependem de cada empresa e cidade.</p><ul class="lw">${lw.map(l => { const has = S.eventsL.some(e => e.start <= l.end && e.end >= l.start); return html`<li><div><b>${l.name}</b><small>${range(l.start, l.end)}</small></div>
        <div class="lwd" aria-label=${`${l.days} dias`}>${Array.from({ length: l.days }, (_, i) => { const d = addDays(l.start, i); return html`<span class=${cx(l.bridge.includes(d) && 'br', d === l.date && 'hd')}><small>${WD[dow(d)]}</small>${+d.slice(8)}</span>`; })}</div>
        ${has ? html`<span class="okt"><${Icon} n="ok" s=${16}/>Tem plano</span>` : html`<button class="btn sm ghost" onClick=${() => openSheet('event', { preset: { title: '', start: l.start, end: l.end, kind: 'viagem', hint: l.name } })}>Planejar</button>`}</li>`; })}</ul></section>` : null}
      <section><h2>Mês a mês</h2><div class="months">${MONTHS.map((m, i) => { const f = ymd(y, i, 1), md = monthDays(y, i); return html`<div class=${cx('mo', now.slice(0, 7) === f.slice(0, 7) && 'now')}><h3>${cap(m)}</h3><div class="mg">
        ${WD.map(w => html`<abbr title=${w}>${w[0].toUpperCase()}</abbr>`)}${Array.from({ length: dow(f) }, () => html`<i></i>`)}
        ${Array.from({ length: md }, (_, k) => { const d = ymd(y, i, k + 1), h = H.find(x => x.date === d), e = S.eventsL.find(x => x.start <= d && x.end >= d), s = d <= now ? dayStat(S, d) : null; return html`<button class=${cx(h && 'hol', e && 'ev', d === now && 'td')} style=${s?.any ? { '--l': .25 + s.score * .75 } : null} data-l=${s?.any ? '' : null} title=${[fmt.day(d), h?.name, e?.title].filter(Boolean).join(', ')} onClick=${() => goDay(d)}>${k + 1}</button>`; })}</div></div>`; })}</div></section>
    </div></div>`;
}
