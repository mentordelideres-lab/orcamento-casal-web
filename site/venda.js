// Preços, perguntas e contato vêm do painel. Sem conexão, fica o que está escrito na página.
const C = window.REALIZARIO, $ = s => [...document.querySelectorAll(s)], brl = v => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: v % 1 ? 2 : 0 });
const de = (new URLSearchParams(location.search).get('de') || '').toLowerCase(), ok = /^[a-z0-9-]{2,40}$/.test(de), call = (f, a) => fetch(`${C.url}/rest/v1/rpc/${f}`, { method: 'POST', headers: { apikey: C.key, authorization: `Bearer ${C.key}`, 'content-type': 'application/json' }, body: JSON.stringify(a) }).then(r => r.ok ? r.text().then(t => t ? JSON.parse(t) : null) : Promise.reject(r.status));
let antes = ''; try { antes = localStorage.getItem('rz:origem') || ''; if (ok) localStorage.setItem('rz:origem', de); } catch (e) { /* segue sem lembrar */ }
const origem = ok ? de : antes; if (/^[a-z0-9-]{2,40}$/.test(origem)) $('[data-cria]').forEach(a => { a.href += '&de=' + origem; });
if (C && document.querySelector('.hero')) {
  let nova = true; try { nova = !sessionStorage.getItem('rz:v'); sessionStorage.setItem('rz:v', '1'); } catch (e) { /* conta */ }
  if (nova && !navigator.webdriver) call('visita', { p_origem: origem || null }).catch(() => {});
}
if (C) call('vitrine', {}).then(v => {
  const P = v.planos, z = v.contato || {}, txt = (s, t) => $(s).forEach(e => { e.textContent = t; });
  txt('[data-dias]', v.dias_teste); txt('[data-ap]', v.aparelhos); for (const k of ['anual', 'mensal']) txt(`[data-p=${k}]`, brl(P[k].preco));
  const eco = Math.round((1 - P.anual.preco / (P.mensal.preco * 12)) * 100); txt('[data-eq]', `Equivale a ${brl(Math.round(P.anual.preco / 12 * 100) / 100)} por mês${eco > 0 ? `, ${eco}% a menos` : ''}`);
  if (v.perguntas.length) $('[data-perguntas]').forEach(box => box.replaceChildren(...v.perguntas.map(q => { const d = document.createElement('details'), s = document.createElement('summary'); s.textContent = q.t; d.append(s, ...q.x.split('\n').filter(Boolean).map(t => { const p = document.createElement('p'); p.textContent = t; return p; })); return d; })));
  txt('[data-vendedor]', [z.vendedor, z.documento, z.endereco].filter(Boolean).join(', ')); if (z.vendedor) txt('[data-quem]', [z.vendedor, z.documento].filter(Boolean).join(', '));
  for (const [s, k] of [['[data-hosp]', 'hospedagem'], ['[data-correio]', 'correio'], ['[data-pag]', 'pagamento']]) if (z[k]) txt(s, z[k] + ':');
  const O = (v.opinioes || []).filter(o => o.x), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; }; // só o que a pessoa autorizou e o painel aprovou
  if (O.length) { const L = $('[data-lista-gente]')[0]; if (L) { L.replaceChildren(...O.map(o => { const li = el('li'), n = el('p', 'ass', o.nome), e = el('div', 'es'); e.setAttribute('role', 'img'); e.setAttribute('aria-label', `Nota ${o.nota} de 5`); e.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2.5l2.9 6.1 6.6.9-4.8 4.6 1.2 6.6L12 17.500l-5.900 3.200 1.200-6.600L2.500 9.500l6.600-.9z"/></svg>'.repeat(o.nota); if (o.de) n.append(el('span', '', ', ' + o.de)); li.append(e, el('q', '', o.x), n); return li; })); $('[data-gente]')[0].hidden = false; if (O.length >= 3) $('[data-jeitos]')[0].hidden = true; } }
  if (/^\S+@\S+$/.test(z.email || '')) $('[data-mail]').forEach(a => { a.hidden = false; a.href = 'mailto:' + z.email; a.textContent = z.email; });
}).catch(() => {});
