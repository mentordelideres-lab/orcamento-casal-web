// WhatsApp e avisos: monta a mensagem pronta para enviar, prepara os avisos da agenda e ensina a trazer conversas.
// Nada sai sozinho daqui: a pessoa vê o texto, muda o que quiser e toca em enviar no próprio WhatsApp.
import { html, Icon, Check, cx, Sheet, Text, Pick, Seg, useDraft } from './ui.js';
import { get, cfg, toast, openSheet } from './store.js';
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

export function ZapSheet({ kind = 'hoje', list }) {
  const S = get(), [f, set] = useDraft(() => ({ k: kind, l: list || S.listsL[0]?.id || '', t: null, me: !!S.cfg.zap, n: S.cfg.zap || '' })), base = message(S, f.k, f.l), full = base.includes('\n') ? base : '', t = f.t ?? full, ok = !f.me || digits(f.n).length >= 12, to = f.me && ok ? f.n : '';
  const go = e => { if (!t.trim()) { e.preventDefault(); return; } if (f.me && !ok) { e.preventDefault(); return toast('Confira o número, com DDD.'); } if (f.me && f.n !== S.cfg.zap) cfg({ zap: f.n }); };
  const copy = () => navigator.clipboard.writeText(t).then(() => toast('Mensagem copiada.')).catch(() => toast('Não consegui copiar. Selecione o texto e copie.'));
  return html`<${Sheet} wide title="WhatsApp e avisos" tone="ver" foot=${html`<button type="button" class="btn ghost" disabled=${!t.trim()} onClick=${copy}><${Icon} n="copiar" s=${18}/>Copiar</button><a class=${cx('btn', !t.trim() && 'off')} href=${waLink(t, to)} target="_blank" rel="noopener" aria-disabled=${!t.trim() ? 'true' : 'false'} onClick=${go}><${Icon} n="celular" s=${18}/>Abrir no WhatsApp</a>`}>
    <div class="fld wide"><span class="lb">O que você quer enviar</span><div class="chips">${KINDS.filter(k => k[0] !== 'lista' || S.listsL.length).map(([k, n]) => html`<button type="button" class=${cx('chip', f.k === k && 'on')} aria-pressed=${f.k === k ? 'true' : 'false'} onClick=${() => set({ k, t: null })}>${n}</button>`)}</div></div>
    ${f.k === 'lista' && S.listsL.length > 1 ? html`<${Pick} wide label="Qual lista" value=${f.l} opts=${S.listsL.map(l => [l.id, l.name])} onChange=${v => set({ l: v, t: null })}/>` : null}
    ${full || f.t ? html`<${Text} area wide label="Mensagem" rows=${Math.max(4, Math.min(11, t.split('\n').length + 1))} value=${t} onInput=${v => set({ t: v })}/>` : html`<p class="soft">${EMPTY[f.k]}</p>`}
    <div class="fld wide"><${Seg} label="Para quem" value=${f.me ? 'me' : 'x'} opts=${[['x', 'Escolher a conversa'], ['me', 'Para mim']]} onChange=${v => set({ me: v === 'me' })}/></div>
    ${f.me ? html`<${Text} wide label="Seu WhatsApp, com DDD" type="tel" inputmode="tel" autocomplete="tel" value=${f.n} onInput=${v => set({ n: v })} placeholder="31 99999-9999" hint="Abre a conversa com você. O número fica só nos seus dados do app."/>` : null}
    <div class="zmore"><button type="button" onClick=${() => openSheet('avisos', {})}><${Icon} n="relogio" s=${24}/><span><b>Receber avisos no celular</b><small>Tarefas, contas e prazos tocam na hora, pela sua agenda.</small></span></button><button type="button" onClick=${() => openSheet('trazer', {})}><${Icon} n="baixar" s=${24}/><span><b>Trazer algo do WhatsApp</b><small>Cole mensagens, ou abra a conversa exportada, um print ou PDF.</small></span></button></div><//>`;
}

// ---------- avisos pela agenda do celular ----------
const G = [['t', 'Tarefas com data', '30 minutos antes, ou às 8h se não tiver hora'], ['b', 'Contas a pagar', 'às 9h da véspera'], ['c', 'Prazos', '7 dias antes e na véspera'], ['e', 'Compromissos do ano', 'na véspera, ou 1 hora antes se tiver hora'], ['g', 'Prazo das metas', '7 dias antes']];
export function avisos(S, on) { // [id, título, dia inicial, dia final, hora, minutos, alarmes]
  const n = today(), L = [], y = S.cfg.year, D = '-PT15H';
  if (on.t) S.tasksL.filter(t => t.date && t.date >= n && !t.done).forEach(t => L.push(['t' + t.id, t.title, t.date, t.date, t.time, t.mins || 30, [t.time ? '-PT30M' : 'PT8H']]));
  if (on.b) for (let i = 0, m = n.slice(0, 7); i < 13; i++, m = step(m, 1)) bills(S, m).filter(b => !b.pay && b.d >= n).forEach(b => L.push([`b${b.id}-${m}`, `Pagar: ${b.t}`, b.d, b.d, null, 0, [D]]));
  if (on.c) S.careL.filter(c => c.due >= n).forEach(c => L.push([c.id, c.name, c.due, c.due, null, 0, ['-P6DT15H', D]]));
  if (on.e) S.eventsL.filter(e => e.end >= n).forEach(e => L.push([e.id, e.title, e.start, e.end, e.start === e.end ? e.time : null, 60, [e.time && e.start === e.end ? '-PT1H' : D]]));
  if (on.g) S.goalsL.filter(g => g.status === 'active' && g.due >= n).forEach(g => L.push([g.id, `Prazo: ${g.title}`, g.due, g.due, null, 0, ['-P6DT15H']]));
  return L;
}
export function ics(S, on) {
  const d = s => s.replace(/-/g, ''), esc = s => String(s).replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n'), stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
  const fold = s => { const o = [], E = new TextEncoder(); let c = '', b = 0; for (const ch of s) { const k = E.encode(ch).length; if (b + k > 73) { o.push(c); c = ' '; b = 1; } c += ch; b += k; } o.push(c); return o; };
  const end = (day, h, m) => { const t = +h.slice(0, 2) * 60 + +h.slice(3) + m; return `${d(addDays(day, Math.floor(t / 1440)))}T${hhm(t % 1440).replace(':', '')}00`; };
  const ev = ([id, t, a, b, h, m, al]) => ['BEGIN:VEVENT', `UID:${id}@volta`, `DTSTAMP:${stamp}`, ...(h ? [`DTSTART:${d(a)}T${h.replace(':', '')}00`, `DTEND:${end(a, h, m)}`] : [`DTSTART;VALUE=DATE:${d(a)}`, `DTEND;VALUE=DATE:${d(addDays(b, 1))}`, 'TRANSP:TRANSPARENT']), `SUMMARY:${esc(t)}`, ...al.flatMap(x => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(t)}`, `TRIGGER:${x}`, 'END:VALARM']), 'END:VEVENT'];
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:-//${APP}//PT-BR`, 'CALSCALE:GREGORIAN', ...avisos(S, on).flatMap(ev), 'END:VCALENDAR'].flatMap(fold).join('\r\n');
}
export function AvisosSheet() {
  const S = get(), [f, set] = useDraft(() => ({ on: { t: true, b: true, c: true, e: true, g: false } })), N = Object.fromEntries(G.map(([k]) => [k, avisos(S, { [k]: true }).length])), tot = avisos(S, f.on).length;
  return html`<${Sheet} title="Avisos no celular" tone="ver" onSubmit=${() => { saveFile(`realizario-avisos-${S.cfg.year}.ics`, ics(S, f.on), 'text/calendar'); }} foot=${html`<button type="button" class="btn ghost" onClick=${() => openSheet('zap', {})}>Voltar</button><button class="btn" disabled=${!tot}>${tot ? `Baixar ${tot} ${tot === 1 ? 'aviso' : 'avisos'}` : 'Nada para avisar'}</button>`}>
    <p>O app gera um arquivo de agenda. Você abre no celular e o aviso toca mesmo com o app fechado.</p>
    <ul class="its">${G.map(([k, t, d]) => html`<li key=${k}><${Check} on=${!!f.on[k]} label=${t} onClick=${() => set({ on: { ...f.on, [k]: !f.on[k] } })}/><div><b>${t}</b><small>${N[k] ? `${N[k]} ${N[k] === 1 ? 'item' : 'itens'}: ${d}` : 'nenhum por enquanto'}</small></div></li>`)}</ul>
    <details class="how"><summary>Como abrir no celular</summary><ol><li>iPhone: toque no arquivo baixado e em Adicionar Todos. Os avisos tocam no horário indicado.</li><li>Android: abra o Google Agenda no computador, Configurações, Importar. O Google usa os avisos padrão da sua agenda.</li><li>Mudou muita coisa? Baixe de novo. Para não repetir, use uma agenda separada e apague a antiga antes.</li></ol></details><//>`;
}
