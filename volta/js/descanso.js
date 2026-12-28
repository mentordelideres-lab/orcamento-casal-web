// "Quando tirar férias?", na página Ano. As contas ficam em ferias.js.
import { useMemo } from './preact-htm.js';
import { html, useState, Icon, Seg, Text, Num } from './ui.js';
import { get, env, openSheet, write, cfg, toast, leaveDemo } from './store.js';
import { today, addDays, diff, ymd, yearDays, dow, fmt, range, MON, MONTHS, WD } from './dates.js';
import { uid } from './model.js';
import { buzz } from './fx.js';
import { ferias, porque, pedido, quandoPedir } from './ferias.js';

const BASE = { total: 30, partes: 1, modo: 'corridos', sabado: false, foco: 'dias', meses: null, de: '', ate: '', jaTirei: false };
export const irFerias = () => { location.hash = 'ano'; setTimeout(() => document.getElementById('ferias')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }), 120); };
const BOM = ['dias para recarregar as energias', 'dias para conhecer novos lugares', 'dias para estar com quem você gosta', 'dias de descanso'];
const Mapa = ({ p }) => html`<div class="fmap" role="img" aria-label=${`Livre de ${fmt.day(p.de)} a ${fmt.day(p.ate)}: ${p.dias} dias`}>${WD.map(w => html`<small key=${w}>${w[0].toUpperCase()}</small>`)}${Array.from({ length: dow(p.de) }, (_, i) => html`<i key=${'v' + i}></i>`)}${p.ds.map((x, i) => html`<span key=${x.d} class=${'t-' + x.t} style=${{ '--i': i }}>${+x.d.slice(8)}</span>`)}</div>`;

export function Ferias({ y }) {
  const S = get(), now = today(), [f, setF] = useState(() => ({ ...BASE, ...(S.cfg.ferias || {}) })), [ver, setVer] = useState(0), clt = f.modo !== 'uteis';
  const set = (p, fica = true) => { const n = { ...f, ...p }; setF(n); setVer(0); if (fica) cfg({ ferias: n }); };
  const cedo = addDays(now, clt ? 30 : 1), de = f.de > cedo ? f.de : cedo, comp = S.eventsL.filter(e => e.kind === 'compromisso').map(e => [e.start, e.end]);
  const TR = useMemo(() => [1, 2, 3].map(partes => ferias(y, { ...f, partes, de, fac: S.cfg.fac, ocupado: (a, b) => S.eventsL.filter(e => e.kind === 'compromisso' && e.start <= b && e.end >= a).length })), [y, JSON.stringify(f), de, S.cfg.fac, JSON.stringify([S.cfg.places, S.cfg.holX, S.cfg.holOff, comp])]);
  const R = TR[f.partes - 1], pl = R.planos[Math.min(ver, R.planos.length - 1)], N = yearDays(y), pc = d => Math.max(0, Math.min(100, diff(ymd(y, 0, 1), d) / N * 100)), marcadas = S.eventsL.filter(e => e.kind === 'ferias' && e.end >= now), P = S.cfg.places;
  const mes = i => { const m = f.meses || [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], n = m.includes(i) ? m.filter(x => x !== i) : [...m, i].sort((a, b) => a - b); set({ meses: n.length === 12 ? null : n }); };
  const cruza = p => [...S.eventsL.filter(e => e.kind !== 'ferias' && e.start <= p.ate && e.end >= p.de).map(e => `${e.title} (${fmt.short(e.start)})`), ...S.cal.filter(e => !e.h && e.s <= p.end && (e.e || e.s) >= p.start).map(e => `${e.t} (${fmt.short(e.s)})`)].filter((x, i, l) => l.indexOf(x) === i);
  const marca = () => {
    const q = quandoPedir(pl.partes[0].start, now), ops = pl.partes.map(p => ['events', uid(), { title: 'Férias', start: p.start, end: p.end, kind: 'ferias', time: '', note: `Com fins de semana e feriados, você fica livre de ${range(p.de, p.ate)}.` }]);
    write([...ops, ['tasks', uid(), { title: clt ? 'Combinar minhas férias com a empresa' : 'Avisar clientes e equipe das minhas férias', date: q, time: null, mins: 30, done: false, top: false, area: '', goalId: null, stepId: null, note: pedido(pl, f.modo), at: Date.now() }]], `Férias marcadas. Lembrete para combinar em ${fmt.day(q)}.`);
  };
  const copia = () => navigator.clipboard.writeText(pedido(pl, f.modo)).then(() => toast('Pedido copiado. É só colar na mensagem.')).catch(() => toast('Não consegui copiar.'));
  return html`<section class="fer" id="ferias"><div class="fer1">
      <h2>Quando tirar férias?</h2>
      ${marcadas.length ? html`<div class="fmarc">${marcadas.map(e => html`<button type="button" key=${e.id} onClick=${() => openSheet('event', { id: e.id })}><${Icon} n="ok" s=${18}/><span>Marcadas: ${range(e.start, e.end)}</span></button>`)}</div>` : null}
      <label class="fq" for="fer-n"><b><${Num} v=${f.total} ms=${250}/></b> dias ${clt ? 'corridos' : 'úteis'}</label>
      <input id="fer-n" type="range" min="5" max="30" value=${f.total} style=${{ '--v': `${(f.total - 5) * 4}%` }} onInput=${e => { buzz(4); set({ total: +e.target.value }, false); }} onChange=${e => set({ total: +e.target.value })}/>
      <${Seg} label="Como os dias contam" value=${f.modo} opts=${[['corridos', 'CLT'], ['uteis', 'Autônomo ou PJ']]} onChange=${v => set({ modo: v })}/>
      <div class="fdiv" role="radiogroup" aria-label="Dividir em">${['De uma vez', 'Em 2 partes', 'Em 3 partes'].map((t, i) => html`<button type="button" role="radio" aria-checked=${f.partes === i + 1 ? 'true' : 'false'} onClick=${() => set({ partes: i + 1 })}><b>${t}</b><small>${TR[i].planos[0] ? `rende ${TR[i].planos[0].dias}` : 'não cabe'}</small></button>`)}</div>
      <div class="fl" role="radiogroup" aria-label="O que importa mais">${[['dias', 'Descansar o máximo de dias'], ['calmo', 'Fugir da alta temporada'], ['escola', 'Junto com as férias da escola']].map(([k, t]) => html`<button type="button" role="radio" aria-checked=${f.foco === k ? 'true' : 'false'} onClick=${() => set({ foco: k })}><i></i>${t}</button>`)}</div>
      <div><p class="lb">Meses em que posso sair</p><div class="fmes">${MON.map((m, i) => { const on = !f.meses || f.meses.includes(i); return html`<button type="button" aria-pressed=${on ? 'true' : 'false'} aria-label=${MONTHS[i]} onClick=${() => mes(i)}>${m}</button>`; })}</div></div>
      <details class="how"><summary>Mais opções</summary><div class="fmais">
        <label class="ckl"><input type="checkbox" checked=${f.sabado} onChange=${e => set({ sabado: e.target.checked })}/>Trabalho aos sábados</label>
        ${clt ? html`<label class="ckl"><input type="checkbox" checked=${f.jaTirei} onChange=${e => set({ jaTirei: e.target.checked })}/>Já tirei uma parte de 14 dias ou mais</label>` : null}
        <div class="g2"><${Text} label="Só a partir de" type="date" value=${f.de} onInput=${v => set({ de: v })}/><${Text} label="Preciso voltar até" type="date" value=${f.ate} onInput=${v => set({ ate: v })}/></div></div></details>
    </div>
    <div class="fer2" aria-live="polite">${pl && env.site && env.mode === 'demo' && !env.conta ? html`<p class="ftot"><b><${Num} v=${pl.dias} ms=${450}/></b><span>${BOM[0]}, usando ${pl.usa}</span></p><p>No exemplo, as datas ficam guardadas. Na sua conta você vê até 4 opções, com os feriados da sua cidade.</p><div class="row"><button type="button" class="btn" onClick=${leaveDemo}>Ver as minhas datas</button></div>` : pl ? html`
      ${R.planos.length > 1 ? html`<div class="fops" role="tablist" aria-label="Sugestões">${R.planos.map((q, i) => html`<button type="button" role="tab" key=${q.id} aria-selected=${q === pl ? 'true' : 'false'} onClick=${() => setVer(i)}><b>${q.partes.map(p => MON[+p.start.slice(5, 7) - 1]).join(' + ')}</b><small>${q.dias} dias</small></button>`)}</div>` : null}
      <p class="ftot"><b><${Num} v=${pl.dias} ms=${450}/></b><span>${BOM[Math.max(0, R.planos.indexOf(pl)) % BOM.length]}, usando ${pl.usa}${pl.mais > 0 ? html`<br/><small>${pl.mais} a mais que em datas comuns</small>` : null}</span></p>
      <div class="fano" aria-hidden="true">${MON.map(m => html`<small>${m[0].toUpperCase()}</small>`)}${pl.partes.map(p => html`<i key=${p.start} style=${{ left: `${pc(p.de)}%`, width: `${Math.max(1.6, pc(p.ate) - pc(p.de))}%` }}></i>`)}</div>
      <ul class="fps" key=${pl.id}>${pl.partes.map(p => { const c = cruza(p); return html`<li key=${p.start}><h3>${range(p.start, p.end)}</h3><p>${p.usa} dias ${clt ? 'de férias' : 'úteis'}, ${p.dias} de descanso</p><${Mapa} p=${p}/>${porque(p, f.modo).map(t => html`<p class="fpq">${t}</p>`)}${c.length ? html`<p class="fpq"><b>No seu calendário:</b> ${c.slice(0, 3).join(', ')}${c.length > 3 ? ` e mais ${c.length - 3}` : ''}.</p>` : null}</li>`; })}</ul>
      <p class="legend"><span><i class="t-f"></i>férias</span><span><i class="t-l"></i>fim de semana</span><span><i class="t-h"></i>feriado</span></p>
      <div class="row"><button type="button" class="btn" onClick=${marca}>Marcar no meu ano</button><button type="button" class="btn ghost" onClick=${copia}><${Icon} n="copiar" s=${18}/>Copiar pedido</button></div>` : html`<p class="fnada">${R.motivo}</p>`}
      <p><b>São sugestões.</b> ${clt ? 'Quem define a data é a empresa.' : 'Confira seus contratos antes de fechar.'}</p>
      <details class="how"><summary>Como eu chego nessas datas</summary><p class="soft">Uso ${P.length ? `os feriados de ${P.map(p => p.name).join(' e ')}` : html`os feriados nacionais (<button type="button" class="link" onClick=${() => openSheet('feriados')}>incluir a minha cidade</button>)`}. ${clt ? 'Sigo as regras gerais da CLT: até 3 partes, uma com 14 dias ou mais, as outras com 5 ou mais, e nenhuma começa nos dois dias antes de feriado ou folga. A convenção da sua categoria pode mudar algo. Como a empresa avisa com 30 dias, começo daqui a um mês.' : 'Conto só os dias em que você trabalharia.'}${S.cfg.fac ? ' Carnaval e Corpus Christi são ponto facultativo em muitos lugares: confirme se a empresa para.' : ''}${f.foco === 'escola' ? ' As datas da escola variam: confira o calendário dela.' : ''}</p></details>
    </div></section>`;
}
