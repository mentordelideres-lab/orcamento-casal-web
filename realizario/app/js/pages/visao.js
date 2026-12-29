import { html, useState, useRef, useEffect, Icon, IconBtn, AutoText, cx, Sheet, Text, useDraft } from '../ui.js';
import { get, env, vision, cfg, palavra, put, patch, toast, openSheet, closeSheet, write } from '../store.js';
import { today, ymd, fmt, rel } from '../dates.js';
import { useTween, buzz, calm } from '../fx.js';
import { FEEL, WORDS, LOOKBACK, areaColor, uid } from '../model.js';

// agora (cheio) e desejo (contorno). Com onSet, a roda responde ao dedo: puxe uma fatia para fora ou para dentro.
export function Wheel({ w: real, size = 420, key2 = 'want', onSet, mode = 'now' }) {
  const S = get(), [live, setLive] = useState(null), svg = useRef(), src = live ? { ...real, [live.id]: { ...real[live.id], [mode]: live.v } } : real, tw = useTween(S.areas.flatMap(a => [src[a.id]?.now ?? 5, src[a.id]?.want ?? 8]), live ? 90 : 700, 0), w = Object.fromEntries(S.areas.map((a, i) => [a.id, { now: tw[i * 2], want: tw[i * 2 + 1] }])), c = size / 2, R = c - 54, n = 8, pt = (i, r, o = 0) => { const a = (i / n) * 2 * Math.PI - Math.PI / 2 + o; return [c + Math.cos(a) * r, c + Math.sin(a) * r]; };
  const at = e => { const b = svg.current.getBoundingClientRect(), k = size / b.width, x = (e.clientX - b.left) * k - c, y = (e.clientY - b.top) * k - c, an = (Math.atan2(y, x) + Math.PI / 2 + 2 * Math.PI) % (2 * Math.PI); return { i: Math.floor(an / (2 * Math.PI) * n) % n, r: Math.hypot(x, y) }; };
  const down = e => { if (!onSet || e.button > 0) return; const p = at(e); if (p.r > R + 50) return; const a = S.areas[p.i], el = e.currentTarget, id = e.pointerId; let v = null; try { el.setPointerCapture(id); } catch (x) { /* sem captura */ }
    const put = ev => { const x = Math.max(0, Math.min(10, Math.round(at(ev).r / R * 10))); if (x !== v) { v = x; buzz(5); setLive({ id: a.id, v }); } }; put(e);
    const up = ev => { el.removeEventListener('pointermove', put); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', no); onSet(a.id, { now: 5, want: 8, ...real[a.id], [mode]: v }); setLive(null); }, no = () => { el.removeEventListener('pointermove', put); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', no); setLive(null); };
    el.addEventListener('pointermove', put); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', no); };
  const wedge = (i, v) => { const r = R * v / 10, [a, b] = pt(i, r, .025), [x, y] = pt(i + 1, r, -.025); return `M${c} ${c}L${a} ${b}A${r} ${r} 0 0 1 ${x} ${y}Z`; };
  return html`<svg ref=${svg} class=${cx('wheel', onSet && 'can', live && 'live')} onPointerDown=${down} viewBox=${`0 0 ${size} ${size}`} role="img" aria-label=${S.areas.map(a => `${a.name}: hoje ${real[a.id]?.now ?? 5}, quero ${real[a.id]?.want ?? 8}`).join('; ')}>
    ${S.areas.map((a, i) => { const v = w[a.id] || {}, [tx, ty] = pt(i + .5, R + 28); return html`<g><path d=${wedge(i, 10)} fill="var(--track)"/><path d=${wedge(i, v[key2] ?? 8)} fill=${areaColor(a.id)} opacity=".28"/><path d=${wedge(i, v.now ?? 5)} fill=${areaColor(a.id)}/><g transform=${`translate(${tx - 12} ${ty - 12})`} color="var(--ink)"><${Icon} n=${a.icon} s=${24}/></g></g>`; })}${live ? html`<g class="wl"><circle cx=${c} cy=${c} r="34"/><text x=${c} y=${c + 1}>${live.v}</text></g>` : null}</svg>`;
}
export const WheelSliders = ({ w, onChange, only }) => html`<div class="sliders">${get().areas.map(a => { const v = w[a.id] || {}; return html`<div class="sl" style=${{ '--c': areaColor(a.id) }}><b>${a.name}</b>${[['now', 'Hoje', 5], ['want', 'Quero', 8]].filter(x => !only || x[0] === only).map(([k, t, d]) => html`<label><span>${t}</span><input type="range" name=${`${k}-${a.id}`} min="0" max="10" value=${v[k] ?? d} style=${{ '--v': `${(v[k] ?? d) * 10}%` }} aria-label=${`${a.name}, ${t.toLowerCase()}`} onInput=${e => onChange(a.id, { ...v, [k]: +e.target.value })}/><output>${v[k] ?? d}</output></label>`)}</div>`; })}</div>`;

const shrink = (file, max) => new Promise((ok, no) => { const u = URL.createObjectURL(file), im = new Image(); im.onload = () => { const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c); }; im.onerror = no; im.src = u; });
const src = p => p.asset ? '/_blob/' + p.asset : p.data;

function Photos() {
  const S = get(), inp = useRef(), [busy, set] = useState(0), can = env.mode !== 'cloud' || env.inteiro || !!env.assets;
  const add = async files => {
    for (const f of [...files].filter(f => f.type.startsWith('image/')).slice(0, 12)) {
      set(n => n + 1);
      try {
        const cloud = env.mode === 'cloud' && !env.inteiro, c = await shrink(f, cloud ? 1600 : 720), r = c.height / c.width; let p;
        if (cloud) { const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .84)); p = { asset: (await env.assets.upload(b, { type: 'image/jpeg' })).id }; } else p = { data: c.toDataURL('image/jpeg', .72) };
        put('photos', uid(), { ...p, r, cap: '', at: Date.now() });
      } catch (e) { toast(e?.code === 'quota_or_state' ? 'O espaço de fotos acabou. Apague alguma para continuar.' : 'Não consegui abrir esta imagem. Tente JPG ou PNG.'); }
      set(n => n - 1);
    }
  };
  return html`<section onDragOver=${e => e.preventDefault()} onDrop=${e => { e.preventDefault(); if (can) add(e.dataTransfer.files); }}><div class="sh"><h2>Quadro de visão</h2>${can ? html`<button class="btn sm" onClick=${() => inp.current.click()}><${Icon} n="visao" s=${16}/>${busy ? 'Enviando…' : 'Adicionar fotos'}</button>` : null}</div>
    <input ref=${inp} type="file" id="fotos" aria-label="Escolher fotos" accept="image/*" multiple hidden onChange=${e => { add(e.target.files); e.target.value = ''; }}/>
    ${S.photosL.length ? html`<div class="photos">${S.photosL.map(p => html`<figure key=${p.id}><button onClick=${() => openSheet('photo', { id: p.id })}><img src=${src(p)} alt=${p.cap || 'Foto do quadro de visão'} width="400" height=${Math.round(400 * (p.r || 1))} loading="lazy"/></button>${p.cap ? html`<figcaption>${p.cap}</figcaption>` : null}</figure>`)}</div>`
    : can ? html`<button class="drop" onClick=${() => inp.current.click()}><${Icon} n="visao" s=${30}/><b>Coloque aqui as imagens do ano que você quer</b><span>Lugares, pessoas, sensações. Arraste ou toque para escolher.</span></button>` : html`<p class="soft">As fotos ainda não estão disponíveis nesta visualização.</p>`}</section>`;
}
export function PhotoSheet({ id }) {
  const p = get().photosL.find(x => x.id === id), [f, set] = useDraft(() => ({ cap: p?.cap || '' })); if (!p) return null;
  return html`<${Sheet} title="Foto" tone="ros" onSubmit=${() => { patch('photos', id, { cap: f.cap.trim() }); closeSheet(); }} foot=${html`<button type="button" class="btn ghost danger" onClick=${() => { put('photos', id, null, 'Foto tirada do quadro.'); closeSheet(); }}>Tirar do quadro</button><button class="btn">Salvar</button>`}><img class="big" src=${src(p)} alt=${p.cap || ''}/><${Text} wide label="Legenda" value=${f.cap} onInput=${v => set({ cap: v })} placeholder="O que esta imagem representa?"/><//>`;
}

// A palavra do ano estica e encolhe com o ponteiro.
function lean(e) { if (calm() || e.pointerType !== 'mouse') return; const b = e.currentTarget.getBoundingClientRect(), f = (e.clientX - b.left) / b.width; e.currentTarget.style.setProperty('--wd', `${Math.round(82 + f * 43)}%`); }
export function Visao() {
  const [mode, setMode] = useState('now');
  const S = get(), y = S.cfg.year, V = S.vision, w = V.wheel || {}, feel = V.feel || [], look = V.look || {}, open = ymd(y, 11, 31), sealed = V.sealed && today() < open;
  const gaps = S.areas.map(a => ({ a, d: (w[a.id]?.want ?? 8) - (w[a.id]?.now ?? 5) })).sort((x, z) => z.d - x.d), top = gaps[0];
  return html`<div class="page visao"><section class="field ros" onPointerMove=${lean} onPointerLeave=${e => e.currentTarget.style.removeProperty('--wd')}><div class="wrap head word"><label for="palavra" class="sub">Minha palavra para ${y}</label>
      <${AutoText} single cls="bigword" k="w" label="Palavra do ano" placeholder="Qual é?" value=${S.cfg.word} onSave=${v => cfg(palavra(v.trim()))}/>
      ${S.cfg.word ? null : html`<div class="chips">${WORDS.map(x => html`<button class="chip" onClick=${() => cfg(palavra(x))}>${x}</button>`)}</div>`}
      <div class="feel"><h2>Como quero me sentir</h2><div class="chips">${FEEL.map(f => html`<button class=${cx('chip', feel.includes(f) && 'on')} aria-pressed=${feel.includes(f) ? 'true' : 'false'} onClick=${() => vision({ feel: feel.includes(f) ? feel.filter(x => x !== f) : [...feel, f] })}>${f}</button>`)}</div></div></div></section>
    <div class="wrap stack"><${Photos}/>
      <section><h2>Roda da vida</h2><div class="wheelbox"><div class="wc"><${Wheel} w=${w} mode=${mode} onSet=${(id, v) => vision({ wheel: { ...w, [id]: v } })}/><div class="seg" role="radiogroup" aria-label="O que a roda muda">${[['now', 'Como está hoje'], ['want', 'Onde quero chegar']].map(([k, t]) => html`<button type="button" role="radio" aria-checked=${mode === k ? 'true' : 'false'} class=${mode === k ? 'on' : ''} onClick=${() => setMode(k)}>${t}</button>`)}</div></div><div><p class="soft">Puxe uma fatia com o dedo ou use os controles. Cor cheia é hoje. A sombra é onde você quer chegar. ${V.wheel ? html`A maior distância está em <b>${top.a.name}</b>.` : ''}</p><${WheelSliders} w=${w} onChange=${(id, v) => vision({ wheel: { ...w, [id]: v } })}/></div></div></section>
      <section><h2>Antes de ${y}, o que foi ${y - 1}</h2><p class="soft">Sem pressa. Um ano bem encerrado abre espaço para o próximo.</p><div class="look">${LOOKBACK.map(([k, q]) => html`<div><h3>${q}</h3><${AutoText} k=${k} label=${q} rows=${3} value=${look[k]} placeholder="Escreva…" onSave=${v => vision({ look: { ...(get().vision.look || {}), [k]: v } })}/></div>`)}</div></section>
      <section class="letter"><h2>Carta para 31 de dezembro</h2>${sealed ? html`<div class="seal"><${Icon} n="cadeado" s=${30}/><p><b>Sua carta está guardada.</b> Ela abre em ${fmt.day(open)}, ${rel(open)}.</p><button class="btn sm ghost" onClick=${() => vision({ sealed: false })}>Abrir antes da hora</button></div>` : html`<${AutoText} k="l" label="Carta para você no fim do ano" rows=${8} value=${V.letter} placeholder="Oi, eu de dezembro. Quando você ler isto…" onSave=${v => vision({ letter: v })}/>${V.letter && today() < open ? html`<button class="btn sm" onClick=${() => { vision({ sealed: true }); toast('Carta guardada até 31 de dezembro.'); }}><${Icon} n="cadeado" s=${16}/>Guardar até lá</button>` : null}`}</section>
    </div></div>`;
}

// ---------- como está cada área, na segunda semana de uso ----------
export function RodaSheet() {
  const S = get(), [f, set] = useDraft(() => ({ w: S.vision.wheel || {}, fim: false })), y = S.cfg.year, L = S.areas.map(a => ({ a, v: f.w[a.id]?.now ?? 5 })).sort((a, b) => a.v - b.v), sem = L.filter(x => !S.goalsL.some(g => g.area === x.a.id && g.status === 'active')), alvo = L[0], iguais = L.every(x => x.v === L[0].v);
  const save = () => { const w = { ...f.w }; S.areas.forEach(a => { w[a.id] = { want: 8, now: 5, ...w[a.id] }; }); vision({ wheel: w }); set({ fim: true }); };
  if (f.fim) return html`<${Sheet} title="O que as notas dizem" tone="ros" onSubmit=${() => iguais ? closeSheet() : openSheet('goaledit', { area: (sem[0]?.v <= alvo.v + 1 ? sem[0] : alvo).a.id })} foot=${html`<button type="button" class="btn ghost" onClick=${() => { closeSheet(); location.hash = 'visao'; }}>Ver a roda</button><button class="btn">${iguais ? 'Pronto' : `Metas para ${(sem[0]?.v <= alvo.v + 1 ? sem[0] : alvo).a.name}`}</button>`}>
    ${iguais ? html`<p class="lead">Tudo com a mesma nota. Volte quando alguma área pedir mais atenção: a roda fica em Visão.</p>` : html`<p class="lead"><b>${alvo.a.name}</b> tem a nota mais baixa: ${alvo.v}.</p><p>${sem.some(x => x.a.id === alvo.a.id) ? 'Ainda não há meta para ela. Uma só, pequena, já serve.' : `Você já tem meta para ela. ${sem[0] && sem[0].v <= alvo.v + 1 ? `${sem[0].a.name} vem perto e ainda não tem nenhuma.` : 'Vale trazer essa meta para o foco.'}`}</p>`}<//>`;
  return html`<${Sheet} wide title="Como está cada área da sua vida?" tone="ros" onSubmit=${save} foot=${html`<button class="btn">Ver o que pede atenção</button>`}><p>De 0 a 10, no instinto. Leva um minuto, e dá para mudar depois em Visão.</p><${WheelSliders} only="now" w=${f.w} onChange=${(id, v) => set({ w: { ...f.w, [id]: v } })}/><//>`;
}
