// WhatsApp e avisos: monta a mensagem pronta para enviar, prepara os avisos da agenda e ensina a trazer conversas.
// Nada sai sozinho daqui: a pessoa vê o texto, muda o que quiser e toca em enviar no próprio WhatsApp.
import { html, Icon, Check, cx, Sheet, Text, Pick, Seg, useDraft } from './ui.js';
import { get, env, cfg, write, toast, openSheet, closeSheet } from './store.js';
import { today, addDays, fmt, cap, dow } from './dates.js';
import { brl, nextStep, progress, habitDue } from './model.js';
import { bills, dueSoon, step } from './contas.js';
import { hhm, clock } from './agenda.js';
import { saveFile } from './sheets.js';
import { APP } from './nome.js';

const B = s => `*${String(s).replace(/\*/g, '').trim()}*`, li = L => L.map(x => `- ${x}`), join = (...P) => P.filter(p => p && p.length).map(p => [].concat(p).join('\n')).join('\n\n'), sec = (t, L) => L.length ? [B(t), ...li(L)] : null;
const when = t => t.time ? `${clock(+t.time.slice(0, 2) * 60 + +t.time.slice(3))} ` : '';
const agenda = (S, d) => [...(S.calBy[d] || []).map(e => [e.h && e.s === d ? e.h : '', e.t]), ...S.eventsL.filter(e => e.start <= d && e.end >= d).map(e => [e.time || '', e.title])];
const tasks = (S, d) => (S.tasksBy[d] || []).filter(t => !t.done).map(t => [t.time || '', t.title + (t.top ? ' (prioridade)' : '')]);
const byHour = L => L.sort((a, b) => (a[0] || '99') < (b[0] || '99') ? -1 : 1).map(([h, t]) => when({ time: h }) + t), dayT = d => `${cap(['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'][dow(d)])}, ${fmt.day(d)}`;
export const KINDS = [['hoje', 'Meu dia'], ['semana', 'Minha semana'], ['contas', 'Contas a pagar'], ['lista', 'Uma lista'], ['metas', 'Minhas metas']];
export function message(S, kind, listId) {
  const n = today(), y = S.cfg.year;
  if (kind === 'hoje') return join(B(dayT(n)), sec('Compromissos', byHour(agenda(S, n))), sec('Tarefas', byHour(tasks(S, n))), sec('Hábitos', S.habitsL.filter(h => habitDue(h, n) && !(S.days[n]?.h?.[h.id] > 0)).map(h => h.title)), sec('Vence logo', dueSoon(S, 3).map(b => `${b.t}, ${brl(b.v)}, dia ${+b.d.slice(8)}`)));
  if (kind === 'semana') { const a = n, D = Array.from({ length: 7 }, (_, i) => addDays(a, i)); return join(B(`De ${fmt.short(a)} a ${fmt.short(D[6])}`), ...D.map(d => sec(dayT(d), byHour([...agenda(S, d), ...tasks(S, d)]))), sec('Prazos', S.careL.filter(c => c.due >= a && c.due <= D[6]).map(c => `${c.name}, ${fmt.short(c.due)}`))); }
  if (kind === 'contas') { const m = n.slice(0, 7), L = [...bills(S, m), ...bills(S, step(m, 1))].filter(b => !b.pay && (b.late || b.d >= n)), t = L.reduce((a, b) => a + b.v, 0); return L.length ? join(B('Contas a pagar'), li(L.map(b => `${+b.d.slice(8)}/${b.d.slice(5, 7)} ${b.t}: ${brl(b.v)}${b.late ? ' (venceu)' : ''}`)), [`Total: ${brl(t)}`]) : ''; }
  if (kind === 'lista') { const l = S.listsL.find(l => l.id === listId) || S.listsL[0], L = l ? l.items.filter(i => !i.done).map(i => i.text) : []; return L.length ? join(B(l.name), li(L)) : ''; }
  return S.goalsL.some(g => g.status === 'active') ? join(B(`Metas de ${y}`), li(S.goalsL.filter(g => g.status === 'active').map(g => { const s = nextStep(g); return `${g.title}: ${Math.round(progress(g) * 100)}%${s ? `. Próximo passo: ${s.text}` : ''}`; }))) : '';
}
const digits = s => { const d = String(s || '').replace(/\D/g, '').replace(/^0+/, ''); return d.length === 10 || d.length === 11 ? '55' + d : d; };
export const waLink = (text, to) => `https://wa.me/${to ? digits(to) : ''}?text=${encodeURIComponent(text.length > 1800 ? text.slice(0, 1790) + '…' : text)}`;
const EMPTY = { hoje: 'Nada marcado para hoje.', semana: 'A semana está livre.', contas: 'Nenhuma conta com dia de vencimento. Ponha o dia em Dinheiro.', lista: 'Esta lista está vazia.', metas: 'Ainda não há metas em andamento.' };

export function ZapSheet({ kind = 'hoje', list, texto }) {
  const S = get(), [f, set] = useDraft(() => ({ k: kind, l: list || S.listsL[0]?.id || '', t: texto || null, me: !texto && !!S.cfg.zap, n: S.cfg.zap || '' })), base = message(S, f.k, f.l), full = base.includes('\n') ? base : '', t = f.t ?? full, ok = !f.me || digits(f.n).length >= 12, to = f.me && ok ? f.n : '';
  const go = e => { if (!t.trim()) { e.preventDefault(); return; } if (f.me && !ok) { e.preventDefault(); return toast('Confira o número, com DDD.'); } if (f.me && f.n !== S.cfg.zap) cfg({ zap: f.n }); };
  const copy = () => navigator.clipboard.writeText(t).then(() => toast('Mensagem copiada.')).catch(() => toast('Não consegui copiar. Selecione o texto e copie.'));
  return html`<${Sheet} wide title="WhatsApp e avisos" tone="ver" foot=${html`<button type="button" class="btn ghost" disabled=${!t.trim()} onClick=${copy}><${Icon} n="copiar" s=${18}/>Copiar</button><a class=${cx('btn', !t.trim() && 'off')} href=${waLink(t, to)} target="_blank" rel="noopener" aria-disabled=${!t.trim() ? 'true' : 'false'} onClick=${go}><${Icon} n="celular" s=${18}/>Abrir no WhatsApp</a>`}>
    <div class="fld wide"><span class="lb">O que você quer enviar</span><div class="chips">${KINDS.filter(k => k[0] !== 'lista' || S.listsL.length).map(([k, n]) => html`<button type="button" class=${cx('chip', f.k === k && 'on')} aria-pressed=${f.k === k ? 'true' : 'false'} onClick=${() => set({ k, t: null })}>${n}</button>`)}</div></div>
    ${f.k === 'lista' && S.listsL.length > 1 ? html`<${Pick} wide label="Qual lista" value=${f.l} opts=${S.listsL.map(l => [l.id, l.name])} onChange=${v => set({ l: v, t: null })}/>` : null}
    ${full || f.t ? html`<${Text} area wide label="Mensagem" rows=${Math.max(4, Math.min(11, t.split('\n').length + 1))} value=${t} onInput=${v => set({ t: v })}/>` : html`<p class="soft">${EMPTY[f.k]}</p>`}
    <div class="fld wide"><${Seg} label="Para quem" value=${f.me ? 'me' : 'x'} opts=${[['x', 'Escolher a conversa'], ['me', 'Para mim']]} onChange=${v => set({ me: v === 'me' })}/></div>
    ${f.me ? html`<${Text} wide label="Seu WhatsApp, com DDD" type="tel" inputmode="tel" autocomplete="tel" value=${f.n} onInput=${v => set({ n: v })} placeholder="31 99999-9999" hint="Abre a conversa com você. O número fica só nos seus dados do app."/>` : null}
    <div class="zmore"><button type="button" onClick=${() => openSheet('avisos', {})}><${Icon} n="relogio" s=${24}/><span><b>Receber avisos no celular</b><small>Tarefas, contas, prazos e hábitos tocam na hora, pela sua agenda.</small></span></button><button type="button" onClick=${() => openSheet('trazer', {})}><${Icon} n="baixar" s=${24}/><span><b>Trazer algo do WhatsApp</b><small>Cole mensagens, ou abra a conversa exportada, um print ou PDF.</small></span></button></div><//>`;
}

// ---------- avisos pela agenda do celular ----------
const G = [['t', 'Tarefas com data', '30 minutos antes, ou às 8h se não tiver hora'], ['b', 'Contas a pagar', 'às 9h da véspera'], ['c', 'Prazos', '7 dias antes e na véspera'], ['e', 'Compromissos do ano', 'na véspera, ou 1 hora antes se tiver hora'], ['g', 'Prazo das metas', '7 dias antes'], ['h', 'Hábitos do dia', 'todo dia, na hora que você escolher'], ['s', 'Planejar a semana', 'segunda às 8h'], ['m', 'Fechar o mês', 'dia 1º às 9h']];
const DIAS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
export function avisos(S, on, hora = '20:00') { // [id, título, dia inicial, dia final, hora, minutos, alarmes, repetição]
  const n = today(), L = [], y = S.cfg.year, D = '-PT15H';
  if (on.t) S.tasksL.filter(t => t.date && t.date >= n && !t.done).forEach(t => L.push(['t' + t.id, t.title, t.date, t.date, t.time, t.mins || 30, [t.time ? '-PT30M' : 'PT8H']]));
  if (on.b) for (let i = 0, m = n.slice(0, 7); i < 13; i++, m = step(m, 1)) bills(S, m).filter(b => !b.pay && b.d >= n).forEach(b => L.push([`b${b.id}-${m}`, `Pagar: ${b.t}`, b.d, b.d, null, 0, [D]]));
  if (on.c) S.careL.filter(c => c.due >= n).forEach(c => L.push([c.id, c.name, c.due, c.due, null, 0, ['-P6DT15H', D]]));
  if (on.e) S.eventsL.filter(e => e.end >= n).forEach(e => L.push([e.id, e.title, e.start, e.end, e.start === e.end ? e.time : null, 60, [e.time && e.start === e.end ? '-PT1H' : D]]));
  if (on.g) S.goalsL.filter(g => g.status === 'active' && g.due >= n).forEach(g => L.push([g.id, `Prazo: ${g.title}`, g.due, g.due, null, 0, ['-P6DT15H']]));
  const ate = `;UNTIL=${y > +n.slice(0, 4) ? y : n.slice(0, 4)}1231T235900`;
  if (on.h) for (let i = 0; i < 7; i++) { const d = addDays(n, i), H = S.habitsL.filter(h => h.mode === 'times' || (h.days || []).includes(dow(d))).map(h => h.title); if (H.length) L.push([`hab-${dow(d)}`, `Hábitos: ${H.slice(0, 3).join(', ')}${H.length > 3 ? ` e mais ${H.length - 3}` : ''}`, d, d, hora, 10, ['PT0M'], `FREQ=WEEKLY;BYDAY=${DIAS[dow(d)]}${ate}`]); }
  if (on.s) { const d = addDays(n, (7 - dow(n)) % 7); L.push(['semana', 'Planejar a semana', d, d, '08:00', 10, ['PT0M'], `FREQ=WEEKLY;BYDAY=MO${ate}`]); }
  if (on.m) { const d = step(n.slice(0, 7), 1) + '-01'; L.push(['mes', 'O mês fechou: veja quanto sobrou', d, d, '09:00', 10, ['PT0M'], `FREQ=MONTHLY;BYMONTHDAY=1${ate}`]); }
  return L;
}
// Impressão curta de cada aviso, para saber o que mudou desde o último arquivo. O dia de quem se repete não conta.
const marca = ([, t, a, b, h, m, al, rr]) => { const s = [t, rr ? '' : a + b, h, m, al, rr].join('|'); let x = 5381; for (let i = 0; i < s.length; i++) x = (x * 33 ^ s.charCodeAt(i)) >>> 0; return x.toString(36); };
const LIGA = { t: true, b: true, c: true, e: true, g: false, h: true, s: true, m: true };
export function mudaram(S, on = S.cfg.avisos?.on || LIGA, hora = S.cfg.avisos?.hora) { const L = avisos(S, on, hora), v = S.cfg.avisos?.s || {}, N = L.filter(x => v[x[0]] !== marca(x)); return { L, N, n: N.length }; }
// O arquivo já aberto na agenda não some sozinho: guarda o nome e a data de cada aviso baixado, para dizer o que ainda vai tocar à toa.
const nomes = L => Object.fromEntries([...L].sort((a, b) => a[2] < b[2] ? -1 : 1).slice(0, 600).map(([id, t, a, b, , , , rr]) => [id, [rr ? '' : b, String(t).slice(0, 80)]]));
export function sobram(S, on = S.cfg.avisos?.on || LIGA) { const T = S.raw.settings.avisos?.t || {}, n = today(), tem = new Set(avisos(S, on).map(x => x[0])); return Object.entries(T).filter(([id, [d]]) => !tem.has(id) && (!d || d >= n)).map(([id, [d, t]]) => ({ id, d, t, feita: id[0] === 't' && !!S.raw.tasks[id.slice(1)]?.done })).sort((a, b) => (a.d || '9') < (b.d || '9') ? -1 : 1); }
const junto = L => Object.values(L.reduce((o, x) => { (o[x.t] ||= { t: x.t, d: x.d, n: 0 }).n++; return o; }, {}));
export function ics(S, on, L = avisos(S, on)) {
  const d = s => s.replace(/-/g, ''), esc = s => String(s).replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n'), stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
  const fold = s => { const o = [], E = new TextEncoder(); let c = '', b = 0; for (const ch of s) { const k = E.encode(ch).length; if (b + k > 73) { o.push(c); c = ' '; b = 1; } c += ch; b += k; } o.push(c); return o; };
  const end = (day, h, m) => { const t = +h.slice(0, 2) * 60 + +h.slice(3) + m; return `${d(addDays(day, Math.floor(t / 1440)))}T${hhm(t % 1440).replace(':', '')}00`; };
  const casa = env.site ? `${location.origin}${location.pathname}` : '', ev = ([id, t, a, b, h, m, al, rr]) => ['BEGIN:VEVENT', `UID:${id}@volta`, `DTSTAMP:${stamp}`, `SEQUENCE:${Math.floor(Date.now() / 6e4) - 3e7}`, ...(h ? [`DTSTART:${d(a)}T${h.replace(':', '')}00`, `DTEND:${end(a, h, m)}`, ...(rr ? [`RRULE:${rr}`, 'TRANSP:TRANSPARENT'] : [])] : [`DTSTART;VALUE=DATE:${d(a)}`, `DTEND;VALUE=DATE:${d(addDays(b, 1))}`, 'TRANSP:TRANSPARENT']), `SUMMARY:${esc(t)}`, ...(casa ? [`URL:${casa}`] : []), ...al.flatMap(x => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(t)}`, `TRIGGER:${x}`, 'END:VALARM']), 'END:VEVENT'];
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:-//${APP}//PT-BR`, 'CALSCALE:GREGORIAN', ...L.flatMap(ev), 'END:VCALENDAR'].flatMap(fold).join('\r\n');
}
export function AvisosSheet() {
  const S = get(), A = S.cfg.avisos, [f, set] = useDraft(() => ({ on: { ...LIGA, ...(A?.on || {}) }, hora: A?.hora || '20:00', tudo: !A })), N = Object.fromEntries(G.map(([k]) => [k, avisos(S, { [k]: true }).length])), D = mudaram(S, f.on, f.hora), L = f.tudo ? D.L : D.N, tot = L.length, F = A ? sobram(S, f.on) : [], J = junto(F);
  const poeNomes = (L, F) => ['settings', 'avisos', { t: { ...Object.fromEntries(F.map(x => [x.id, [x.d, x.t]])), ...nomes(L) } }];
  const save = () => { if (!tot) return; write([poeNomes(D.L, F)]); saveFile(`realizario-avisos-${today()}.ics`, ics(S, f.on, L), 'text/calendar'); cfg({ avisos: { em: today(), on: f.on, hora: f.hora, s: Object.fromEntries(D.L.slice(0, 1500).map(x => [x[0], marca(x)])) } }); closeSheet(); };
  return html`<${Sheet} title="Avisos no celular" tone="ver" onSubmit=${save} foot=${html`<button type="button" class="btn ghost" onClick=${() => openSheet('zap', {})}>Voltar</button><button class="btn" disabled=${!tot}>${tot ? `Baixar ${tot} ${tot === 1 ? 'aviso' : 'avisos'}` : A && !f.tudo ? 'Tudo em dia' : 'Nada para avisar'}</button>`}>
    <p>O app gera um arquivo de agenda. Você abre no celular e o aviso toca mesmo com o app fechado.</p>
    ${A ? html`<${Seg} label="O que baixar" value=${f.tudo ? 't' : 'n'} opts=${[['n', `Só o que mudou (${D.n})`], ['t', 'Tudo de novo']]} onChange=${v => set({ tudo: v === 't' })}/><p class="soft">Último arquivo em ${fmt.day(A.em)}. Abra na mesma agenda: o que mudou de data costuma trocar de lugar, sem repetir.</p>` : null}
    ${J.length ? html`<div class="note"><p><b>${F.length === 1 ? 'Um aviso ainda vai tocar à toa.' : `${F.length} avisos ainda vão tocar à toa.`}</b> Você concluiu ou tirou do plano, mas o app não consegue apagar da agenda do celular. Procure pelo nome e apague por lá:</p><ul class="apaga">${J.slice(0, 8).map(x => html`<li key=${x.t}><b>${x.t}</b> <span>${x.n > 1 ? `${x.n} datas` : x.d ? fmt.day(x.d) : 'toda semana'}</span></li>`)}</ul>${J.length > 8 ? html`<p>e mais ${J.length - 8}.</p>` : null}<button type="button" class="btn sm ghost" onClick=${() => write([['settings', 'avisos', { t: Object.fromEntries(Object.entries(S.raw.settings.avisos?.t || {}).filter(([id]) => !F.some(x => x.id === id))) }]])}>Já apaguei</button></div>` : null}
    <ul class="its">${G.map(([k, t, d]) => html`<li key=${k}><${Check} on=${!!f.on[k]} label=${t} onClick=${() => set({ on: { ...f.on, [k]: !f.on[k] } })}/><div><b>${t}</b><small>${k === 'h' ? N[k] ? 'todo dia, com o nome de cada um' : 'nenhum hábito por enquanto' : k === 's' || k === 'm' ? d : N[k] ? `${N[k]} ${N[k] === 1 ? 'item' : 'itens'}: ${d}` : 'nenhum por enquanto'}</small></div>${k === 'h' && N[k] && f.on.h ? html`<input type="time" class="hra" name="hora-habitos" aria-label="Hora do aviso de hábitos" value=${f.hora} onChange=${e => e.target.value && set({ hora: e.target.value })}/>` : null}</li>`)}</ul>
    <details class="how"><summary>Como abrir no celular</summary><ol><li>iPhone: toque no arquivo baixado e em Adicionar Todos. Os avisos tocam no horário indicado.</li><li>Android: abra o Google Agenda no computador, Configurações, Importar. O Google usa os avisos padrão da sua agenda.</li><li>Dica: crie uma agenda só para isso, chamada Realizário. Fica fácil esconder ou apagar.</li></ol></details><//>`;
}
