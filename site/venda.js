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
  if (/^\S+@\S+$/.test(z.email || '')) $('[data-mail]').forEach(a => { a.hidden = false; a.href = 'mailto:' + z.email; a.textContent = z.email; });
}).catch(() => {});
