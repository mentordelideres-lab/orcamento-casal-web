// As telas de balanço: seu mês, seu ano e a festa de uma meta conquistada.
import { html, useState, Icon, IconBtn, Num, Face, cx, Sheet, Text, useDraft } from './ui.js';
import { get, ui, write, patch, openSheet, closeSheet } from './store.js';
import { today, diff, MONTHS, MON, fmt, cap } from './dates.js';
import { brl, num, spent, progress, doneN, areaColor, goalsDone } from './model.js';
import { step, nameM, closing, adiante, rendaDe } from './contas.js';
import { pl, avg, E, quando, dias, mesDe, nomeMes, temAlgo, resumo } from './ritmo.js';
import { sunrise } from './fx.js';

// ---------- seu mês ----------
const Bloco = ({ cor, t, go, children }) => html`<section class=${'mb ' + cor}><h3>${t}</h3>${children}${go ? html`<button type="button" class="mini" onClick=${go[1]}>${go[0]}</button>` : null}</section>`;
const ir = h => () => { closeSheet(); location.hash = h; };
const Dia = ({ S, d }) => { const v = S.days[d]; return html`<blockquote>${v.mood ? html`<${Face} m=${v.mood} s=${40}/>` : null}<div><p>${v.good || v.note}</p><small>${cap(fmt.wd(d))}, ${fmt.day(d)}</small></div></blockquote>`; };
export function MesSheet({ m: m0 }) {
  const S = get(), n = today(), agora = n.slice(0, 7), [m, setM] = useState(m0 || agora), id = 'm-' + m, R = S.reviews[id] || {}, r = resumo(S, ...mesDe(m)), c = closing(S, m), cur = m === agora, prox = step(m, 1), F = adiante(S, prox), renda = rendaDe(S, prox), ant = spent(S.spend[step(m, -1)]);
  const [f, set] = useDraft(() => ({ q: {} })), frase = f.q[m] ?? R.frase ?? '', inc = r.inc, sobra = inc - r.out, muda = k => { setM(k); };
  const save = () => { write([['reviews', id, { ...R, frase: frase.trim(), closed: !cur, at: Date.now() }]], cur ? 'Anotado.' : `${cap(nomeMes(m))} fechado.`); closeSheet(); if (!cur) sunrise(); };
  const hb = r.hab.L[0], hm = r.hab.L.filter(x => x.quer && x.p < .4).pop(), dif = ant.n && r.nl ? r.out - ant.out : 0;
  return html`<${Sheet} wide title=${cur ? `Seu ${nomeMes(m)} até aqui` : `Seu ${nomeMes(m)}`} tone="jab" onSubmit=${save} foot=${html`<button class="btn">${cur ? 'Guardar' : R.closed ? 'Salvar' : `Fechar ${nomeMes(m)}`}</button>`}>
    <div class="mnav mm"><${IconBtn} n="esq" label="Mês anterior" onClick=${() => muda(step(m, -1))}/><b>${cap(nameM(m))}</b><${IconBtn} n="dir" label="Próximo mês" disabled=${cur} onClick=${() => muda(step(m, 1))}/></div>
    ${temAlgo(r) ? html`<div class="mbs" key=${m}>
      ${r.nl ? html`<${Bloco} cor="ver" t="Dinheiro" go=${['Ver o mês', () => { ui.month = m; ui.din = 'mes'; ir('dinheiro')(); }]}><b class="vz">${inc ? html`<${Num} v=${Math.abs(sobra)} f=${brl}/>` : html`<${Num} v=${r.out} f=${brl}/>`}</b><p>${inc ? `${sobra < 0 ? 'saíram a mais do que entrou' : cur ? 'ainda no bolso' : 'sobraram'}. Entraram ${brl(inc)} e saíram ${brl(r.out)}.` : 'saíram no mês.'}${Math.abs(dif) >= 20 && !cur ? ` Os gastos ${dif > 0 ? 'subiram' : 'caíram'} ${brl(Math.abs(dif))} em relação a ${nomeMes(step(m, -1))}.` : ''}</p>${r.cats[0] ? html`<p>Onde mais foi: ${r.cats.slice(0, 2).map(([c, v]) => `${c}, ${brl(v)}`).join('. ')}.</p>` : null}<//>` : html`<${Bloco} cor="ver" t="Dinheiro" go=${['Trazer o extrato', () => openSheet('trazer', { to: 'gasto' })]}><p>Sem gastos anotados. Com o extrato do mês, aqui aparece quanto sobrou e onde mais foi.</p><//>`}
      ${r.hab.p != null ? html`<${Bloco} cor="mar" t="Hábitos"><b class="vz"><${Num} v=${r.hab.p * 100}/>%</b><p>do que você combinou.${hb?.feito ? ` ${hb.h.title} foi o mais firme: ${pl(hb.feito, 'dia', 'dias')}.` : ''}${hm && hm !== hb ? ` ${hm.h.title} pede uma versão menor.` : ''}</p><//>` : null}
      <${Bloco} cor="pit" t="Metas" go=${r.metas.length ? null : ['Ver metas', ir('metas')]}>${r.metas.length ? html`<ul>${r.metas.slice(0, 5).map(x => html`<li key=${x.g.id}><b>${x.g.title}</b><span>${x.fim ? 'Conquistada' : x.t}</span></li>`)}</ul>` : html`<p>Nenhuma andou neste mês. Um passo pequeno na próxima semana já muda isso.</p>`}<//>
      ${r.reg || r.tarefas ? html`<${Bloco} cor="ama" t="Seus dias">${r.humor ? html`<div class="mh"><${Face} m=${Math.round(r.humor)} s=${54}/><p>Humor médio em ${pl(r.reg, 'dia registrado', 'dias registrados')}.</p></div>` : null}${r.tarefas ? html`<p><b>${r.tarefas}</b> ${r.tarefas === 1 ? 'tarefa feita' : 'tarefas feitas'}.</p>` : null}<//>` : null}
      ${r.boas[0] ? html`<${Bloco} cor="lil" t="O destaque"><${Dia} S=${S} d=${r.boas[0]}/><//>` : null}</div>` : html`<p class="soft">Nada registrado em ${nameM(m)}.</p>`}
    ${F.total ? html`<div class="note"><p>${cap(nameM(prox))} já começa com <b>${brl(F.total)}</b> comprometidos${renda ? `, ${Math.round(F.total / renda * 100)}% da renda` : ''}.</p></div>` : null}
    <${Text} area wide rows=${2} label=${`Uma frase para lembrar de ${nomeMes(m)}`} value=${frase} onInput=${v => set({ q: { ...f.q, [m]: v } })} placeholder="O mês em que eu…"/><//>`;
}

// ---------- seu ano ----------
export function AnoSheet({ y: y0 }) {
  const S = get(), y = y0 || S.cfg.year, n = today(), r = resumo(S, `${y}-01-01`, `${y}-12-31`), G = S.goalsAll.filter(g => g.year === y && g.status !== 'dropped'), ok = G.filter(goalsDone), hb = r.hab.L.slice().sort((a, b) => b.feito - a.feito)[0], R = S.reviews['a-' + y] || {}, palavra = S.cfg.words?.[y] || (S.cfg.year === y ? S.cfg.word : ''), carta = S.raw.vision['y' + y]?.letter && n >= `${y}-12-31`;
  const hum = MON.map((_, i) => avg(dias(...mesDe(`${y}-${String(i + 1).padStart(2, '0')}`)).map(d => S.days[d]?.mood).filter(Boolean))), melhor = hum.reduce((a, v, i) => v != null && (a < 0 || v > hum[a]) ? i : a, -1), frases = MONTHS.map((t, i) => [t, S.reviews[`m-${y}-${String(i + 1).padStart(2, '0')}`]?.frase]).filter(x => x[1]);
  const texto = [`*Meu ${y}*`, ok.length && `Metas conquistadas: ${E(ok.slice(0, 5).map(g => g.title))}.`, hb?.feito && `${hb.h.title}: ${pl(hb.feito, 'dia', 'dias')} no ano.`, r.tarefas && `${pl(r.tarefas, 'tarefa feita', 'tarefas feitas')}.`, palavra && `Minha palavra foi ${palavra}.`].filter(Boolean).join('\n');
  const save = () => { write([['reviews', 'a-' + y, { ...R, closed: true, at: Date.now() }]]); closeSheet(); sunrise(); };
  return html`<${Sheet} wide title=${`Seu ${y}`} tone="jab" onSubmit=${save} foot=${html`<button type="button" class="btn ghost" onClick=${() => openSheet('zap', { texto })}><${Icon} n="celular" s=${18}/>Contar para alguém</button><button class="btn">Pronto</button>`}>
    ${temAlgo(r) ? html`<p class="lead">${ok.length ? `${pl(ok.length, 'meta conquistada', 'metas conquistadas')}, ` : ''}${r.hab.feito ? `${pl(r.hab.feito, 'vez', 'vezes')} em que você cumpriu um hábito, ` : ''}${pl(r.tarefas, 'tarefa feita', 'tarefas feitas')}.${palavra ? ` A palavra foi ${palavra}.` : ''}</p>
    <div class="mbs">
      ${G.length ? html`<${Bloco} cor="pit" t="Metas"><b class="vz"><${Num} v=${ok.length}/><small> de ${G.length}</small></b>${ok.length ? html`<ul>${ok.slice(0, 6).map(g => html`<li key=${g.id}><b>${g.title}</b><span>${g.how || 'Conquistada'}</span></li>`)}</ul>` : html`<p>${`A que mais andou: ${[...G].sort((a, b) => progress(b) - progress(a))[0].title}, ${Math.round(Math.max(...G.map(progress)) * 100)}%.`}</p>`}<//>` : null}
      ${r.hab.feito ? html`<${Bloco} cor="mar" t="Hábitos"><b class="vz"><${Num} v=${hb.feito}/></b><p>${hb.feito === 1 ? 'dia' : 'dias'} de ${hb.h.title}.</p>${r.hab.L.length > 1 ? html`<p>${r.hab.L.filter(x => x !== hb && x.feito).sort((a, b) => b.feito - a.feito).slice(0, 3).map(x => `${x.h.title}, ${x.feito}`).join('. ')}.</p>` : null}<//>` : null}
      ${r.nl ? html`<${Bloco} cor="ver" t="Dinheiro"><b class="vz"><${Num} v=${r.inc ? Math.abs(r.inc - r.out) : r.out} f=${brl}/></b><p>${r.inc ? `${r.inc >= r.out ? 'sobraram' : 'saíram a mais do que entrou'} em ${pl(r.X.filter(x => x.n).length, 'mês anotado', 'meses anotados')}.` : 'saíram no ano.'}${r.cats[0] ? ` Onde mais foi: ${r.cats[0][0]}, ${brl(r.cats[0][1])}.` : ''}</p><//>` : null}
      ${r.reg ? html`<${Bloco} cor="ama" t="Seus dias"><div class="mhum" role="img" aria-label=${`Humor médio por mês: ${hum.map((v, i) => v ? `${MONTHS[i]} ${num(v)}` : '').filter(Boolean).join(', ')}`}>${hum.map((v, i) => html`<span class=${cx(i === melhor && 'on')}><i style=${{ height: `${v ? v / 5 * 100 : 0}%` }}></i><small>${MON[i][0].toUpperCase()}</small></span>`)}</div><p>${melhor >= 0 ? `${cap(MONTHS[melhor])} foi o mês mais leve. ` : ''}${pl(r.reg, 'dia registrado', 'dias registrados')}.</p><//>` : null}
      ${r.boas.length ? html`<${Bloco} cor="lil" t="Para não esquecer">${r.boas.slice(0, 3).map(d => html`<${Dia} key=${d} S=${S} d=${d}/>`)}<//>` : null}
      ${frases.length ? html`<${Bloco} cor="cinza" t="Uma frase por mês"><ul>${frases.map(([t, x]) => html`<li key=${t}><b>${cap(t)}</b><span>${x}</span></li>`)}</ul><//>` : null}</div>` : html`<p class="soft">Ainda não há registros de ${y}.</p>`}
    ${carta ? html`<div class="note"><p><b>Você deixou uma carta para hoje.</b></p><button type="button" class="btn sm" onClick=${ir('visao')}>Abrir a carta</button></div>` : null}<//>`;
}

// ---------- a festa ----------
export function FestaSheet({ id }) {
  const S = get(), g = S.goalsAll.find(x => x.id === id), [f, set] = useDraft(() => ({ how: g?.how || '' })); if (!g) return null;
  const cr = quando(g.at), ini = g.start < today() ? g.start : cr >= '2020' && cr < today() ? cr : today(), d = diff(ini, today()) + 1, tempo = d > 1 ? `em ${pl(d, 'dia', 'dias')}` : '', rs = /R\$/.test(g.unit), n = (g.steps || []).filter(s => s.done).length;
  const feito = g.kind === 'number' ? `De ${rs ? brl(g.from) : num(g.from)} a ${rs ? brl(g.now) : `${num(g.now)} ${g.unit}`}` : g.kind === 'list' ? `${pl((g.items || []).filter(i => i.s === 2).length, 'item concluído', 'itens concluídos')}` : g.kind === 'debts' ? 'Tudo quitado' : g.kind === 'freq' ? pl(doneN(g), 'vez', 'vezes') : n ? pl(n, 'passo concluído', 'passos concluídos') : '';
  const fecha = o => { patch('goals', id, { status: 'done', doneAt: g.doneAt || today(), focus: false, ...(f.how.trim() ? { how: f.how.trim() } : {}) }); o ? o() : closeSheet(); };
  return html`<${Sheet} title="Você conseguiu" tone="sol" onSubmit=${() => fecha()} foot=${html`<button type="button" class="btn ghost" onClick=${() => fecha(() => openSheet('zap', { texto: `Consegui! *${g.title}*${feito ? `\n${[feito, tempo].filter(Boolean).join(', ')}.` : ''}${f.how.trim() ? `\n${f.how.trim()}` : ''}` }))}><${Icon} n="celular" s=${18}/>Contar para alguém</button><button class="btn">Guardar conquista</button>`}>
    <div class="festa" style=${{ '--c': areaColor(g.area) }}><h3>${g.title}</h3>${feito || tempo ? html`<p>${cap([feito, tempo].filter(Boolean).join(', '))}.</p>` : null}</div>
    ${g.why ? html`<div><span class="lb">Você queria isto por</span><p>${g.why}</p></div>` : null}
    <${Text} area wide rows=${3} label="O que fez dar certo?" value=${f.how} onInput=${v => set({ how: v })} placeholder="Uma frase para reler em dezembro…"/>
    ${g.status === 'done' ? null : html`<button type="button" class="link" onClick=${closeSheet}>Ainda não acabou, quero continuar</button>`}<//>`;
}
