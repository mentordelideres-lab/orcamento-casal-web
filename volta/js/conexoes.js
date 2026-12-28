// O que vem de fora: Google Agenda, arquivos .ics do iPhone e feriados da cidade.
import { html, useState, useEffect, useRef, Icon, IconBtn, Check, cx, Sheet, Text, Flip, useDraft, Num } from './ui.js';
import { get, env, ui, ping, cfg, gcal, agendaSync, importIcs, write, openSheet, closeSheet, toast } from './store.js';
import { g, why, DENY, parseIcs, icsCals, hhm, mins, clock } from './agenda.js';
import { cities, findCity, KIND, kindText, ESTADOS } from './feriados.js';
import { allHolidays, dow, WD, MONTHS, cap, fmt, addDays, today, rel } from './dates.js';
import { uid, hm } from './model.js';

const ago = t => { const m = Math.round((Date.now() - t) / 6e4); return m < 1 ? 'agora' : m < 60 ? `há ${m} min` : `há ${Math.round(m / 60)}h`; };
export async function connect() { gcal({ on: true }); await agendaSync(true); if (g.st === 'error' && DENY.includes(g.code)) gcal({ on: false }); else if (g.st === 'ok') toast(g.n ? `${g.n} compromissos do Google já estão no seu ano.` : 'Google conectado. Não há compromissos neste período.'); }
export async function readFiles(files) {
  for (const f of [...files]) try { const { name, evs } = parseIcs(await f.text()); importIcs(name || f.name.replace(/\.(ics|ical|ifb)$/i, '').slice(0, 60) || 'Agenda', evs); } catch (e) { toast('Não reconheci este arquivo. Escolha um que termine em .ics.'); }
}
// Soltar um .ics em qualquer lugar da página já importa.
let over = 0; const hasFile = e => [...(e.dataTransfer?.items || [])].some(i => i.kind === 'file' && !i.type.startsWith('image/'));
addEventListener('dragover', e => { if (hasFile(e)) { e.preventDefault(); clearTimeout(over); if (!ui.dropping) { ui.dropping = true; ping(); } over = setTimeout(() => { ui.dropping = false; ping(); }, 250); } });
addEventListener('drop', e => { const F = [...(e.dataTransfer?.files || [])].filter(f => /\.(ics|ical)$/i.test(f.name) || f.type === 'text/calendar'); if (hasFile(e) || F.length) e.preventDefault(); if (F.length) readFiles(F); ui.dropping = false; ping(); });

export function FileButton({ cls = 'btn', children }) {
  const r = useRef(); return html`<button type="button" class=${cls} onClick=${() => r.current.click()}>${children}</button><input ref=${r} type="file" name="agenda-ics" aria-label="Arquivo da agenda (.ics)" accept=".ics,.ical,text/calendar" multiple hidden onChange=${e => { readFiles(e.target.files); e.target.value = ''; }}/>`;
}
export function Google({ compact }) {
  const S = get(), on = S.cfg.gcal?.on, off = S.cfg.gcal?.off || {}, demo = env.mode === 'demo';
  if (demo) return html`<p class="soft">No exemplo, os compromissos são inventados. No seu plano, este botão traz a sua Google Agenda.</p>`;
  if (!env.mcp && window.claude?.use && !env.asked) return html`<p class="soft" role="status">Preparando a conexão com o Google…</p>`;
  if (!env.mcp) return html`<p class="soft">A conexão direta com o Google funciona com o app aberto no claude.ai, na sua conta. Aqui você pode usar o arquivo .ics.</p>`;
  if (g.st === 'loading') return html`<div class="linkup" role="status"><i></i><i></i><i></i><i></i><i></i><span>Lendo sua agenda…</span></div>`;
  if (!on || (g.st === 'error' && !g.at)) return html`${g.st === 'error' ? html`<p class="err" role="alert">${why(g.code)}</p>` : null}<button type="button" class=${cx('btn', compact && 'sun')} onClick=${connect}><${Icon} n="agendar" s=${18}/>${g.st === 'error' ? 'Tentar de novo' : 'Conectar Google Agenda'}</button>`;
  const cnt = {}; Object.values(g.evs).forEach(e => { cnt[e.cal] = (cnt[e.cal] || 0) + 1; });
  return html`<ul class="cals">${g.lists.map(c => html`<li key=${c.id}><${Check} on=${!off[c.id]} color=${c.color} label=${`Mostrar ${c.name}`} onClick=${() => { gcal({ off: { ...off, [c.id]: !off[c.id] } }); if (off[c.id]) agendaSync(); }}/><span>${c.name}</span><small>${off[c.id] ? 'escondida' : `${cnt[c.id] || 0} compromissos`}</small></li>`)}</ul>
    <div class="row"><small>${g.st === 'error' ? why(g.code) : `Atualizada ${ago(g.at)}. ${g.msg}`}</small><button type="button" class="btn sm ghost" onClick=${() => agendaSync(true)}>${g.busy ? 'Atualizando…' : 'Atualizar'}</button><button type="button" class="btn sm ghost" onClick=${() => { gcal({ on: false }); g.st = 'off'; g.evs = {}; g.at = 0; ping(); }}>Desligar</button></div>`;
}
const GCAL_URL = 'https://calendar.google.com/calendar/u/0/r/settings/addbyurl';
function Iphone() {
  const [v, set] = useState(''), ok = /^(webcal|https):\/\/[^\s/]*icloud\.com\/\S+/i.test(v.trim()), link = v.trim().replace(/^webcal:/i, 'https:');
  return html`<details class="how"><summary>Usar o Calendário do iPhone, sempre atualizado</summary>
    <p class="soft">A Apple não deixa sites lerem o Calendário direto. O caminho mais curto é guardar os compromissos novos na sua conta Google. Você continua usando o app Calendário como sempre, e tudo aparece aqui sozinho.</p>
    <ol><li>No iPhone, abra <b>Ajustes</b>, <b>Apps</b>, <b>Calendário</b>, <b>Contas de Calendário</b>. Toque em <b>Adicionar Conta</b>, <b>Google</b>, e deixe <b>Calendários</b> ligado.</li><li>Volte uma tela, toque em <b>Calendário Padrão</b> e escolha a agenda da conta Google.</li><li>Aqui, toque em <b>Conectar Google Agenda</b> com a mesma conta.</li></ol>
    <p class="soft">Faz uma vez só, no próprio celular, e a agenda continua privada. O que já estava no iCloud não muda de lugar: traga pelo passo abaixo.</p></details>
  <details class="how"><summary>Trazer o que já está no iCloud</summary>
    <ol><li>No iPhone, abra o app <b>Calendário</b> e toque em <b>Calendários</b>.</li><li>Toque no <b>i</b> ao lado da agenda, ligue <b>Calendário Público</b> e escolha <b>Compartilhar Link</b>, <b>Copiar</b>.</li><li>Cole o link aqui:</li></ol>
    <${Text} label="Link da agenda do iCloud" value=${v} onInput=${set} placeholder="webcal://p01-caldav.icloud.com/…"/>
    ${ok ? html`<div class="two2"><div><b>Sempre atualizada</b><p class="soft">Copie o link e cole em “URL da agenda” no Google Agenda, pelo computador. Ela passa a vir junto com o Google.</p><div class="row"><button type="button" class="btn sm" onClick=${() => navigator.clipboard.writeText(link).then(() => toast('Link copiado.')).catch(() => toast('Não consegui copiar.'))}><${Icon} n="copiar" s=${16}/>Copiar link</button><a class="btn sm ghost" href=${GCAL_URL} target="_blank" rel="noopener noreferrer">Abrir Google Agenda</a></div></div>
      <div><b>Uma vez só</b><p class="soft">Baixe o arquivo pelo computador e solte nesta página.</p><a class="btn sm ghost" href=${link} target="_blank" rel="noopener noreferrer"><${Icon} n="baixar" s=${16}/>Baixar arquivo</a></div></div>` : v.trim() ? html`<p class="soft">O link do iCloud começa com webcal:// e tem icloud.com no endereço.</p>` : null}
    <p class="soft">Com o Calendário Público ligado, quem tiver o link consegue ver essa agenda. Você pode desligar depois de trazer.</p></details>`;
}
export function AgendasSheet() {
  const S = get(), L = icsCals(S.raw.agenda), off = S.cfg.gcal?.off || {};
  return html`<${Sheet} wide title="Minhas agendas" tone="ceu" onSubmit=${closeSheet} foot=${html`<button class="btn">Pronto</button>`}>
    <section class="cn"><div class="cnh"><span class="cni" style="--c:#7CC4FF"><${Icon} n="agendar" s=${24}/></span><div><h3>Google Agenda</h3><p class="soft">Ao vivo: mudou lá, muda aqui. O app só lê, nunca altera.</p></div></div><${Google}/></section>
    <section class="cn"><div class="cnh"><span class="cni" style="--c:#C7A8FF"><${Icon} n="celular" s=${24}/></span><div><h3>iPhone, iCloud e Outlook</h3><p class="soft">Se o seu iPhone já usa uma conta Google, o botão acima traz tudo. Senão, traga o arquivo .ics da agenda.</p></div></div>
      ${L.length ? html`<${Flip} class="cals">${L.map(c => html`<li key=${c.id} data-k=${c.id}><${Check} on=${!off['i:' + c.id]} label=${`Mostrar ${c.name}`} onClick=${() => gcal({ off: { ...off, ['i:' + c.id]: !off['i:' + c.id] } })}/><span>${c.name}</span><small>${c.n} ${c.n === 1 ? 'compromisso' : 'compromissos'}, ${ago(c.at)}</small><${IconBtn} n="lixo" s=${18} label=${`Tirar ${c.name}`} onClick=${() => write(c.keys.map(k => ['agenda', k, null]), `${c.name} saiu do app.`)}/></li>`)}<//>` : null}
      <div class="row"><${FileButton}><${Icon} n="subir" s=${18}/>Escolher arquivo .ics<//><small>ou solte o arquivo em qualquer lugar da página. Trazer de novo atualiza, sem duplicar.</small></div><${Iphone}/></section>
    <section class="cn"><h3>Seu expediente</h3><p class="soft">Compromissos fora deste horário diminuem o tempo livre do dia. Os de dentro, não. As tarefas também ganham horário fora dele.</p><div class="g2"><${Text} label="Começa" type="time" value=${S.cfg.workA} onInput=${v => v && cfg({ workA: v })}/><${Text} label="Termina" type="time" value=${S.cfg.workB} onInput=${v => v && cfg({ workB: v })}/></div></section><//>`;
}
export function CalSheet({ id }) {
  const e = get().cal.find(x => x.id === id); if (!e) return null; const cal = e.src === 'g' ? g.lists.find(c => c.id === e.cal)?.name : icsCals(get().raw.agenda).find(c => 'i:' + c.id === e.cal)?.name;
  const prep = () => { const d = addDays(e.s, -1) < today() ? today() : addDays(e.s, -1); write([['tasks', uid(), { title: `Preparar: ${e.t}`, date: d, time: null, mins: 30, done: false, top: false, area: '', goalId: null, stepId: null, note: '', at: Date.now() }]], `Preparo marcado para ${rel(d) === 'hoje' || rel(d) === 'amanhã' ? rel(d) : fmt.day(d)}.`); closeSheet(); };
  return html`<${Sheet} title=${e.t} tone="ceu" onSubmit=${prep} foot=${html`${e.u ? html`<a class="btn ghost" href=${e.u} target="_blank" rel="noopener noreferrer">Abrir no Google</a>` : null}<button class="btn"><${Icon} n="mais" s=${18}/>Criar tarefa de preparo</button>`}>
    <div class="cnh"><span class="cni" style=${{ '--c': e.color }}><${Icon} n=${e.k === 'aniversario' ? 'bolo' : 'agendar'} s=${24}/></span><div><h3>${e.h ? `${clock(mins(e.h))}${e.m ? ` às ${clock((mins(e.h) + e.m) % 1440)}` : ''}` : e.e > e.s ? `${fmt.day(e.s)} a ${fmt.day(e.e)}` : 'Dia todo'}</h3><p class="soft">${cap(fmt.full(e.s))}, ${rel(e.s)}</p></div></div>
    ${e.l ? html`<div><span class="lb">Onde</span><p>${e.l}</p></div>` : null}<p class="soft">Vem da agenda ${cal || ''}. Para mudar, edite lá.</p><//>`;
}

// ---------- cidade ----------
export function CityPick({ dark }) {
  const S = get(), P = S.cfg.places, [q, set] = useState(''), [L, setL] = useState(null), [err, setErr] = useState(false), [i, setI] = useState(0), hits = L && q.trim().length > 1 ? findCity(L, q).filter(c => !P.some(p => p.id === c.id)) : [];
  const load = () => { if (!L) cities().then(x => { setL(x); setErr(false); }).catch(() => setErr(true)); };
  const add = c => { cfg({ places: [...P, { id: c.id, name: c.name, uf: c.uf, rules: c.rules, role: P.some(p => p.role === 'moro') ? 'trabalho' : 'moro' }].slice(0, 4) }); set(''); setI(0); };
  const role = (p, r) => cfg({ places: P.map(x => x.id === p.id ? { ...x, role: r } : x) });
  return html`<div class=${cx('city', dark && 'dark')}>${P.length ? html`<${Flip} class="places">${P.map(p => html`<li key=${p.id} data-k=${p.id}><div><b>${p.name}, ${p.uf}</b><small>${p.rules ? `${p.rules.split('|').length} ${p.rules.includes('|') ? 'feriados' : 'feriado'} da cidade` : 'só feriados do estado'}</small></div><div class="roles">${[['moro', 'Moro'], ['trabalho', 'Trabalho']].map(([k, t]) => html`<button type="button" class=${cx('mini', p.role === k && 'on')} aria-pressed=${p.role === k ? 'true' : 'false'} onClick=${() => role(p, k)}>${t}</button>`)}</div><${IconBtn} n="x" s=${18} label=${`Tirar ${p.name}`} onClick=${() => cfg({ places: P.filter(x => x.id !== p.id) })}/></li>`)}<//>` : null}
    ${P.length < 4 ? html`<div class="cq"><${Icon} n="busca" s=${20}/><input name="cidade" autocomplete="off" role="combobox" aria-expanded=${hits.length ? 'true' : 'false'} aria-controls="cidades-lista" aria-label=${P.length ? 'Incluir outra cidade' : 'Cidade onde você mora'} placeholder=${P.length ? 'Trabalha em outra cidade? Inclua aqui' : 'Cidade onde você mora'} value=${q} onFocus=${load} onInput=${e => { load(); set(e.target.value); setI(0); }}
      onKeyDown=${e => { if (e.key === 'Enter') { e.preventDefault(); if (hits[i]) add(hits[i]); } else if (e.key === 'ArrowDown') { e.preventDefault(); setI(Math.min(hits.length - 1, i + 1)); } else if (e.key === 'ArrowUp') { e.preventDefault(); setI(Math.max(0, i - 1)); } }}/></div>` : null}
    ${hits.length ? html`<ul class="chits" id="cidades-lista" role="listbox">${hits.map((c, k) => html`<li key=${c.id} role="option" aria-selected=${k === i ? 'true' : 'false'}><button type="button" tabindex="-1" class=${k === i ? 'on' : ''} onClick=${() => add(c)}><b>${c.name}</b><small>${ESTADOS[c.uf][0]}</small></button></li>`)}</ul>` : q.trim().length > 1 ? html`<p class="soft">${err ? 'Não consegui abrir a lista de cidades. Confira a internet e digite de novo.' : L ? 'Nenhuma cidade com esse nome.' : 'Abrindo a lista de cidades…'}</p>` : null}</div>`;
}
// Cidade sem dados na base: o Claude pode pesquisar na web; a pessoa confere e escolhe o que entra.
function AskCity({ p }) {
  const [st, set] = useState({}), [can, setCan] = useState(false);
  useEffect(() => { env.sample?.limits?.().then(l => setCan(!!l?.webSearch)).catch(() => {}); }, [env.sample]);
  if (!can) return null;
  const ask = async () => { set({ on: true }); try { const r = await env.sample.json(`Pesquise os feriados municipais oficiais de ${p.name}, ${ESTADOS[p.uf][0]}, Brasil (padroeiro, aniversário da cidade, outros previstos em lei municipal). Não inclua feriados nacionais, estaduais, pontos facultativos nem datas móveis. Inclua só o que você encontrou em uma fonte. Responda só com JSON: {"feriados":[{"md":"MM-DD","nome":"…","fonte":"https://…"}]}`, { webSearch: true }); set({ got: (Array.isArray(r?.feriados) ? r.feriados : []).filter(x => /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(x?.md) && typeof x.nome === 'string').slice(0, 8) }); } catch (e) { set({ err: true }); } };
  const add = x => { cfg({ holX: [...get().cfg.holX, { id: uid(), md: x.md, name: x.nome.slice(0, 80) }] }); set({ got: st.got.filter(y => y !== x) }); };
  return html`<div class="note"><p>Não tenho os feriados municipais de <b>${p.name}</b>.</p>${st.on ? html`<small role="status">Pesquisando na web…</small>` : st.got ? null : html`<button type="button" class="btn sm" onClick=${ask}><${Icon} n="ia" s=${16}/>Pesquisar com o Claude</button>`}
    ${st.got ? st.got.length ? html`<ul class="plain" style="width:100%">${st.got.map(x => html`<li class="row"><span><b>${x.md.split('-').reverse().join('/')}</b> ${x.nome}${/^https:\/\//.test(x.fonte || '') ? html` <a href=${x.fonte} target="_blank" rel="noopener noreferrer">fonte</a>` : null}</span><button type="button" class="btn sm ghost" onClick=${() => add(x)}>Incluir</button></li>`)}</ul>` : html`<small>Não achei uma fonte segura. Inclua as datas abaixo.</small>` : null}${st.err ? html`<small>A pesquisa não deu certo agora. Você pode incluir as datas abaixo.</small>` : null}</div>`;
}
export function FeriadosSheet() {
  const S = get(), c = S.cfg, y = c.year, off = c.holOff, [f, set] = useDraft(() => ({ name: '', date: '' })), by = {};
  for (const h of allHolidays(y)) (by[h.date] ||= []).push(h);
  const L = Object.values(by).map(a => ({ ...a[0], keys: a.map(h => h.key), hid: a.every(h => off[h.key]) })), on = L.filter(h => !h.hid), real = on.filter(h => h.kind !== 'fac'), wk = real.filter(h => dow(h.date) < 5).length;
  const tog = h => { const o = { ...off }; h.keys.forEach(k => { if (h.hid) delete o[k]; else o[k] = 1; }); cfg({ holOff: o }); };
  const add = () => { if (!f.name.trim() || !f.date) return toast('Diga o nome e a data do feriado.'); cfg({ holX: [...c.holX, { id: uid(), md: f.date.slice(5), name: f.name.trim() }] }); set({ name: '', date: '' }); };
  return html`<${Sheet} wide title=${`Feriados de ${y}`} tone="mar" onSubmit=${() => f.name || f.date ? add() : closeSheet()} foot=${html`<button class="btn">${f.name || f.date ? 'Incluir feriado' : 'Pronto'}</button>`}>
    <div class="hsum"><div><b><${Num} v=${real.length}/></b><span>feriados</span></div><div><b><${Num} v=${wk}/></b><span>em dia útil</span></div><div><b><${Num} v=${real.filter(h => h.kind !== 'nac').length}/></b><span>do lugar onde você vive</span></div></div>
    <div><h3>Suas cidades</h3><p class="soft">Os feriados do estado e do município entram em todas as páginas.</p><${CityPick}/></div>
    ${c.places.filter(p => !p.rules && p.uf !== 'DF').map(p => html`<${AskCity} key=${p.id} p=${p}/>`)}
    <label class="chk"><input type="checkbox" checked=${c.fac} onChange=${e => cfg({ fac: e.target.checked })}/>Minha empresa folga nos pontos facultativos</label>
    <ul class="hlist">${MONTHS.map((m, i) => { const H = L.filter(h => +h.date.slice(5, 7) === i + 1); return H.length ? html`<li key=${i}><h4>${cap(m)}</h4><ul>${H.map(h => html`<li key=${h.date} class=${cx(h.hid && 'hid', dow(h.date) > 4 && 'we', h.kind)}><b>${+h.date.slice(8)}<small>${WD[dow(h.date)]}</small></b><span>${h.name}<small>${kindText(h)}${dow(h.date) > 4 ? ', cai no fim de semana' : ''}</small></span>${h.kind === 'meu' ? html`<${IconBtn} n="lixo" s=${18} label=${`Apagar ${h.name}`} onClick=${() => cfg({ holX: c.holX.filter(x => 'meu:' + x.id !== h.key) })}/>` : html`<button type="button" class="mini" onClick=${() => tog(h)}>${h.hid ? 'Mostrar' : 'Esconder'}</button>`}</li>`)}</ul></li>` : null; })}</ul>
    <div class="ifbox"><h3>Faltou algum?</h3><div class="g2"><${Text} label="Nome do feriado" value=${f.name} onInput=${v => set({ name: v })} placeholder="Dia do padroeiro"/><${Text} label="Data" type="date" value=${f.date} onInput=${v => set({ date: v })}/></div></div>
    <p class="soft">Nacionais e estaduais seguem as leis em vigor. Os municipais vêm de uma base aberta com 3.838 cidades e podem mudar por decreto: confirme com a prefeitura antes de comprar passagem.</p><//>`;
}

// ---------- convite na página de hoje ----------
export function Nudge() {
  const S = get(), c = S.cfg, noCal = !c.gcal?.on && !Object.keys(S.raw.agenda).length, noCity = !c.places.length; if (env.mode === 'demo' || c.nudge || (!noCal && !noCity)) return null;
  return html`<section class="nudge"><div><h2>${noCal ? 'Traga o que você já tem marcado' : 'Quais feriados valem para você?'}</h2><p>${noCal ? 'Conecte sua agenda e o ano se preenche sozinho.' : 'Diga sua cidade e os feriados locais entram no plano.'}</p></div><div class="row">${noCal ? html`<button class="btn dark" onClick=${() => openSheet('agendas')}><${Icon} n="agendar" s=${18}/>Trazer minha agenda</button>` : null}${noCity ? html`<button class=${cx('btn', noCal ? 'ghost' : 'dark')} onClick=${() => openSheet('feriados')}><${Icon} n="bandeira" s=${18}/>Escolher minha cidade</button>` : null}<button class="mini" onClick=${() => cfg({ nudge: 1 })}>Agora não</button></div></section>`;
}
export const Dropping = () => ui.dropping ? html`<div class="dropall" aria-hidden="true"><${Icon} n="agendar" s=${54}/><b>Solte para trazer a agenda</b></div>` : null;
