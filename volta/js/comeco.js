// Os 7 primeiros passos: o que já foi feito, o que cada um abre e o cartão em Hoje. As telas do guia moram em guia.js.
import { html, Icon, cx, foca } from './ui.js';
import { env, cfg, openSheet, closeSheet } from './store.js';
import { today, diff, dow, addDays } from './dates.js';
import { SETE } from './passos.js';

const vai = h => () => { closeSheet(); location.hash = h; };
const FEITO = {
  dinheiro: S => Object.values(S.spend).some(m => m.rows?.length) || S.moneyL.length > 0, agenda: S => S.cfg.places?.length > 0 || Object.keys(S.raw.agenda || {}).length > 0,
  metas: S => S.goalsL.length > 0, habito: S => S.habitsL.length > 0, cabeca: S => S.listsL.some(l => l.items.length) || S.tasksL.length >= 5, avisos: S => !!S.cfg.avisos?.em, semana: S => Object.values(S.reviews).some(r => r.focus?.length),
};
export const ABRE = {
  dinheiro: () => openSheet('trazer', { to: 'gasto' }), agenda: S => openSheet(S.cfg.places?.length ? 'agendas' : 'feriados'), metas: vai('metas'), habito: vai('habitos'), cabeca: () => openSheet('trazer'), avisos: () => openSheet('avisos'), semana: () => openSheet('review', { d: dow(today()) < 3 ? addDays(today(), -7) : today(), so: true }),
};
export const passos = S => SETE.map(x => ({ ...x, ok: !!FEITO[x.k](S) }));
const some = p => { foca('#conteudo'); cfg(p); };

// O cartão em Hoje. Aparece nas duas primeiras semanas, um passo por vez, e some quando tudo está feito.
export function comeca(S) {
  const c = S.cfg, n = today(), uso = c.desde ? diff(c.desde, n) : 99; if (env.mode === 'demo' || c.guiaFim || uso > 14 || c.guiaNao === n) return null;
  const P = passos(S), f = P.filter(x => x.ok).length, x = P.find(x => !x.ok);
  if (!x) return html`<section class="nudge comeca"><div><h2>Seu ${c.year} está montado</h2><p>Os sete passos estão feitos. Para comemorar, leve o ano para a parede: um calendário com os seus feriados, férias e datas.</p></div><div class="row"><button class="btn dark" onClick=${() => openSheet('parede')}><${Icon} n="ano" s=${18}/>Fazer meu calendário</button><button class="mini" onClick=${() => some({ guiaFim: n })}>Fechar</button></div></section>`;
  return html`<section class="nudge comeca"><div><small>${f ? `${f} de 7 passos feitos` : 'Primeiros 7 passos'}</small><div class="p7" aria-hidden="true">${P.map(y => html`<i class=${cx(y.ok && 'on', y === x && 'eu')}></i>`)}</div><h2>${x.t}</h2><p>${x.p}</p></div><div class="row"><button class="btn dark" onClick=${() => ABRE[x.k](S)}>${x.b}</button><button class="mini" onClick=${() => openSheet('guia')}>Ver os 7 passos</button><button class="mini" onClick=${() => some({ guiaNao: n })}>Hoje não</button></div></section>`;
}
// Quem acabou de comprar vê as boas-vindas uma vez. Quem usa há duas semanas pode dar a sua opinião.
export const devoBoas = S => env.site && env.mode === 'cloud' && env.conta?.situacao === 'ativa' && !env.conta.dono && !S.cfg.bemvindo;
export const devoPedir = S => { const c = S.cfg, n = today(); return env.site && env.mode === 'cloud' && env.conta && !env.conta.dono && !env.conta.avaliacao && c.desde && diff(c.desde, n) >= 14 && !(c.semNota && diff(c.semNota, n) < 60); };
