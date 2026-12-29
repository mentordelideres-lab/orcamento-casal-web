import { html, useState, useEffect, Icon, Dial, cx, Num, Flip } from '../ui.js';
import { get, ui, openSheet, write, cfg, abreDia, irFerias } from '../store.js';
import { Ferias } from '../descanso.js';
import { kindText, semMun } from '../feriados.js';
import { buzz } from '../fx.js';
import { today, addDays, diff, ymd, yearDays, MONTHS, MON, monthDays, dow, holidays, holidayOn, folgas, fmt, range, cap, WD, rel } from '../dates.js';
import { dayStat, progress, pace, uid, areaColor } from '../model.js';

const goDay = abreDia;
// Celular: a página resume e abre com um toque.
const MQ = matchMedia('(max-width:719px)');
const useEstreito = () => { const [e, set] = useState(MQ.matches); useEffect(() => { const f = () => set(MQ.matches); MQ.addEventListener?.('change', f); return () => MQ.removeEventListener?.('change', f); }, []); return e; };
// ---------- folgas: quanto rende cada dia pedido ----------
function Folgas({ y }) {
  const S = get(), est = useEstreito(), [mais, setMais] = useState(false), now = today(), [n, setN] = useState(S.cfg.folga ?? 5), L = folgas(y, n, { fac: S.cfg.fac, from: now }), days = L.reduce((a, l) => a + l.days, 0), used = L.reduce((a, l) => a + l.cost, 0), base = folgas(y, 0, { fac: S.cfg.fac, from: now }).reduce((a, l) => a + l.days, 0), P = S.cfg.places;
  const plan = l => openSheet('event', { preset: { title: '', start: l.start, end: l.end, kind: 'viagem', hint: l.name } });
  return html`<section class="folgas"><div class="fh"><div><h2>Se eu pedir <b class="big"><${Num} v=${n} ms=${300}/></b> ${n === 1 ? 'dia' : 'dias'} de folga em ${y}…</h2>
      <input type="range" min="0" max="20" value=${n} name="folgas" aria-label="Dias de folga que posso pedir" style=${{ '--v': `${n * 5}%` }} onInput=${e => { buzz(4); setN(+e.target.value); }} onChange=${e => cfg({ folga: +e.target.value })}/></div>
      <div class="fr"><b><${Num} v=${days} ms=${500}/></b><span>dias livres em sequência${used ? `, contra ${base} sem pedir nada` : ', só com os feriados'}</span></div></div>
    <p class="soft">${P.length ? html`Conta os feriados de <b>${P.map(p => p.name).join(' e ')}</b>${(F => F.length ? html`, menos os municipais${P.length > 1 ? ` de ${F.map(p => p.name).join(' e ')}` : ''}, que ainda faltam` : '')(P.filter(p => semMun(S.cfg, p)))}. ` : 'Contando só os feriados nacionais. '}<button class="link" onClick=${() => openSheet('feriados')}>${P.length ? 'Ver ou ajustar feriados' : 'Incluir a minha cidade'}</button></p>
    ${L.length ? html`<${Flip} class="lw">${(est && !mais && L.length > 4 ? L.slice(0, 3) : L).map(l => { const has = S.eventsL.some(e => e.start <= l.end && e.end >= l.start); return html`<li key=${l.start + l.h.key} data-k=${l.h.date}><div><b>${l.name}</b><small>${range(l.start, l.end)}</small></div>
      <div class="lwd" aria-label=${`${l.days} dias livres, pedindo ${l.cost}`}>${l.ds.map((d, i) => html`<span key=${d} style=${{ '--i': i }} class=${cx(l.bridge.includes(d) && 'br', l.hol.includes(d) && 'hd')}><small>${WD[dow(d)]}</small>${+d.slice(8)}</span>`)}</div>
      <div class="lwf"><small>${l.cost ? html`<b>${l.days} dias</b> pedindo ${l.cost}` : html`<b>${l.days} dias</b> sem pedir nada`}</small>${has ? html`<span class="okt"><${Icon} n="ok" s=${16}/>Tem plano</span>` : html`<button class="btn sm ghost" onClick=${() => plan(l)}>Planejar</button>`}</div></li>`; })}<//>${est && !mais && L.length > 4 ? html`<button type="button" class="btn ghost" onClick=${() => setMais(true)}>Ver as outras ${L.length - 3} folgas</button>` : null}` : html`<p class="soft">Os feriados deste ano já passaram.</p>`}
    <p class="legend k2"><span><i class="k-hd"></i>feriado</span><span><i class="k-we"></i>fim de semana</span><span><i class="k-br"></i>dia que você pede</span></p></section>`;
}
// No celular, só o mês atual vem aberto: os outros mostram o que têm.
function Meses({ y, now, H, gs, goDay }) {
  const S = get(), est = useEstreito(), [ab, setAb] = useState({}), cur = now.slice(0, 4) === String(y) ? +now.slice(5, 7) - 1 : 0;
  const conta = (n, a, b) => n ? `${n} ${n === 1 ? a : b}` : '', tem = i => { const p = ymd(y, i, 1).slice(0, 7), a = p + '-01', z = p + '-31'; return [conta(H.filter(h => h.date.startsWith(p) && (h.kind !== 'fac' || S.cfg.fac)).length, 'feriado', 'feriados'), conta(S.eventsL.filter(e => e.start <= z && e.end >= a).length, 'evento', 'eventos'), conta(gs.filter(g => g.due.startsWith(p)).length, 'prazo', 'prazos')].filter(Boolean).join(', '); };
  return html`<section><h2>Mês a mês</h2><div class="months">${MONTHS.map((m, i) => { const f = ymd(y, i, 1), md = monthDays(y, i), on = !est || (ab[i] ?? i === cur), x = est && !on ? tem(i) : ''; return html`<div class=${cx('mo', now.slice(0, 7) === f.slice(0, 7) && 'now')}><h3>${est ? html`<button type="button" aria-expanded=${on ? 'true' : 'false'} onClick=${() => setAb({ ...ab, [i]: !on })}><span>${cap(m)}</span>${x ? html`<small>${x}</small>` : null}<${Icon} n="dir" s=${18}/></button>` : cap(m)}</h3>${on ? html`<div class="mg">
        ${WD.map(w => html`<abbr title=${w}>${w[0].toUpperCase()}</abbr>`)}${Array.from({ length: dow(f) }, () => html`<i></i>`)}
        ${Array.from({ length: md }, (_, k) => { const d = ymd(y, i, k + 1), h = H.find(x => x.date === d), e = S.eventsL.find(x => x.start <= d && x.end >= d), c = S.calBy[d], s = d <= now ? dayStat(S, d) : null; return html`<button class=${cx(h && 'hol', h?.kind === 'fac' && 'fac', ['est', 'mun', 'meu'].includes(h?.kind) && 'loc', e && 'ev', d === now && 'td')} style=${s?.any ? { '--l': .25 + s.score * .75 } : null} data-l=${s?.any ? '' : null} title=${[fmt.day(d), h && `${h.name} (${kindText(h).toLowerCase()})`, e?.title, ...(c || []).slice(0, 4).map(x => x.t)].filter(Boolean).join(', ')} onClick=${() => goDay(d)}>${k + 1}${c ? html`<i class="dt3" aria-hidden="true">${c.slice(0, 3).map(x => html`<b style=${{ background: x.color }}></b>`)}</i>` : null}</button>`; })}</div>` : null}</div>`; })}</div></section>`;
}
export function Ano() {
  const S = get(), y = S.cfg.year, now = today(), y0 = ymd(y, 0, 1), y1 = ymd(y, 11, 31), N = yearDays(y), left = diff(now, y1) + 1, H = holidays(y);
  const gs = S.goalsL.filter(g => g.status !== 'dropped');
  const next = [...S.eventsL.filter(e => e.end >= now).map(e => ({ d: e.start < now ? now : e.start, t: e.title, k: 'agendar', f: () => openSheet('event', { id: e.id }) })),
    ...gs.filter(g => g.status === 'active' && g.due >= now).map(g => ({ d: g.due, t: g.title, k: 'meta', f: () => openSheet('goal', { id: g.id }) })),
    ...S.cal.filter(e => e.s >= now && !e.h && e.s <= addDays(now, 120)).slice(0, 4).map(e => ({ d: e.s, t: e.t, k: 'agendar', f: () => openSheet('cal', { id: e.id }) })),
    ...H.filter(h => h.date >= now && (h.kind !== 'fac' || S.cfg.fac)).map(h => ({ d: h.date, t: h.name, k: 'bandeira', f: () => goDay(h.date) }))].sort((a, b) => a.d < b.d ? -1 : 1).slice(0, 6);
  const lived = Math.min(N, Math.max(0, diff(y0, now) + 1));
  const good = Array.from({ length: lived }, (_, i) => dayStat(S, addDays(y0, i))).filter(s => s.any).length;
  const center = d => { const h = holidayOn(d), e = [...S.eventsL.filter(e => e.start <= d && e.end >= d).map(e => e.title), ...(S.calBy[d] || []).map(e => e.t)], g = gs.filter(g => g.due === d), s = dayStat(S, d);
    return html`<p class="peek"><b>${+d.slice(8)}</b><span>${cap(fmt.wdl(d))}<br/>${MONTHS[+d.slice(5, 7) - 1]}</span></p>${h ? html`<p class="ph"><${Icon} n="bandeira" s=${16}/>${h.name}</p>` : null}${g.map(g => html`<p class="ph"><${Icon} n="meta" s=${16}/>${g.title}</p>`)}${e.slice(0, 2).map(t => html`<p class="ph">${t}</p>`)}${e.length > 2 ? html`<p class="ph">e mais ${e.length - 2}</p>` : null}<p class="sub2">${s.total ? `${s.done} de ${s.total} feitos` : d === now ? 'hoje' : rel(d)}</p><button class="btn sm sun only-touch" onClick=${() => goDay(d)}>Abrir o dia</button>`; };
  return html`<div class="page ano">
    <section class="field jab"><div class="wrap yearhero">
      <${Dial} full sel=${ui.date} onPick=${goDay} center=${center}><h1>${y}</h1><p class="sub">${now < y0 ? `começa ${rel(y0)}` : now > y1 ? 'volta completa' : left === 1 ? 'último dia' : html`<${Num} v=${left}/> dias pela frente`}</p>${good ? html`<p class="sub2">${good} ${good === 1 ? 'dia aceso' : 'dias acesos'}</p>` : null}<//>
      <div class="upn"><h2>O que vem por aí</h2><ul>${next.map(n => html`<li key=${n.d + n.t}><button onClick=${n.f}><${Icon} n=${n.k}/><span>${n.t}</span><small>${fmt.short(n.d)}</small></button></li>`)}</ul>
        <div class="row"><button class="btn sun" onClick=${() => openSheet('event', {})}><${Icon} n="mais" s=${18}/>Marcar no ano</button><button class="btn line" onClick=${irFerias}><${Icon} n="aviao" s=${18}/>Férias</button><button class="btn line" onClick=${() => openSheet('feriados')}><${Icon} n="bandeira" s=${18}/>Feriados</button><button class="btn line" onClick=${() => openSheet('agendas')}><${Icon} n="agendar" s=${18}/>Agendas</button></div>
        <p class="legend"><span><i class="l1"></i>dia vivido</span><span><i class="l2"></i>feriado</span>${S.cfg.places.length ? html`<span><i class="l2 loc"></i>feriado local</span>` : null}<span><i class="l3"></i>evento</span><span><i class="l4"></i>prazo de meta</span></p></div>
    </div></section>
    <div class="wrap stack">
      ${gs.length ? html`<section><h2>Suas metas na linha do ano</h2><div class="road" role="list">
        <div class="rh" aria-hidden="true">${MON.map(m => html`<span>${m}</span>`)}</div>
        ${gs.map(g => { const a = Math.max(0, diff(y0, g.start)) / N * 100, b = Math.min(N, diff(y0, g.due) + 1) / N * 100, p = progress(g); return html`<div class="rr" role="listitem"><button onClick=${() => openSheet('goal', { id: g.id })}><span>${g.title}</span><small>${Math.round(p * 100)}%, ${pace(g).t.toLowerCase()}</small></button><div class="rt"><div class="rb" style=${{ left: `${a}%`, width: `${Math.max(1.5, b - a)}%`, '--c': areaColor(g.area) }}><i style=${{ width: `${p * 100}%` }}></i>${g.steps.filter(s => s.m != null).map(s => { const q = (diff(y0, ymd(y, s.m, 15)) / N * 100 - a) / (b - a) * 100; return q >= 0 && q <= 100 ? html`<b class=${s.done ? 'on' : ''} style=${{ left: `${q}%` }} title=${`${s.text} (${MONTHS[s.m]})`}></b>` : null; })}</div></div></div>`; })}
        ${now >= y0 && now <= y1 ? html`<div class="rnow" aria-hidden="true"><i style=${{ left: `${(diff(y0, now) + .5) / N * 100}%` }}></i></div>` : null}</div></section>` : null}
      <${Ferias} y=${y}/>
      <${Folgas} y=${y}/>
      <${Meses} y=${y} now=${now} H=${H} gs=${gs} goDay=${goDay}/>
    </div></div>`;
}
