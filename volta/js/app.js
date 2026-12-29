import { render } from './preact-htm.js';
import { html, useState, useEffect, useLayoutEffect, useRef, Icon, IconBtn, cx } from './ui.js';
import { get, env, ui, subscribe, boot, openSheet, closeSheet, closeToast, toast, leaveDemo, enterDemo, retry, passageiro, ping, emit } from './store.js';
import { today } from './dates.js';
import { demoData } from './demo.js';
import { ZapSheet, AvisosSheet } from './zap.js';
import { DiasSheet, LimitesSheet, ReservaSheet } from './contas.js';
import { Hoje } from './pages/hoje.js';
import { Semana, ReviewSheet } from './pages/semana.js';
import { TaskSheet, EventSheet, QuickSheet, SettingsSheet, LicencasSheet, MoreSheet } from './sheets.js';
import { AgendasSheet, FeriadosSheet, CalSheet } from './conexoes.js';
import { Dropping } from './entrada.js';
import { ViradaSheet, fechaVirada } from './virada.js';
import { vigia } from './ritmo.js';
import { devoBoas } from './comeco.js';
import { appName } from './nome.js';
import { Inicio, start } from './inicio.js';

// O que não aparece na primeira tela é baixado depois dela, com calma, ou na hora em que a pessoa abre.
const Falta = ({ de }) => html`<section class="nudge"><div><h2>Esta parte não carregou</h2><p>Verifique a internet e tente de novo.</p></div><div class="row"><button class="btn dark" onClick=${de}>Tentar de novo</button></div></section>`;
const FILA = [];
function tarde(baixa, ...nomes) {
  const M = {}; let vem; const traz = () => vem ||= baixa().then(m => Object.assign(M, m), e => { vem = null; throw e; }); FILA.push(traz);
  return nomes.map(n => function Tarde(props) {
    const [e, set] = useState(0), C = M[n], folha = /Sheet$|^Goal|^Ai/.test(n), vai = () => { set(0); traz().then(() => set(1), () => { if (!folha) return set(2); closeSheet(); toast('Esta parte não carregou. Verifique a internet e tente de novo.'); }); };
    useEffect(() => { if (!C) vai(); }, []); return C ? html`<${C} ...${props}/>` : e === 2 ? html`<${Falta} de=${vai}/>` : null;
  });
}
const adianta = () => { if (navigator.connection?.saveData) return; const um = () => { const f = FILA.shift(); if (f) f().catch(() => {}).then(() => setTimeout(um, 30)); }; (window.requestIdleCallback || (f => setTimeout(f, 800)))(um, { timeout: 2500 }); };
const [Dinheiro, MoneySheet, DreamSheet, SaveSheet] = tarde(() => import('./pages/dinheiro.js'), 'Dinheiro', 'MoneySheet', 'DreamSheet', 'SaveSheet');
const [TrazerSheet] = tarde(() => import('./trazer.js'), 'TrazerSheet');
const [GastoSheet, MediaSheet] = tarde(() => import('./gastos.js'), 'GastoSheet', 'MediaSheet');
const [Metas, GoalSheet, GoalEdit, FitSheet, LogSheet] = tarde(() => import('./pages/metas.js'), 'Metas', 'GoalSheet', 'GoalEdit', 'FitSheet', 'LogSheet');
const [Habitos, HabitSheet] = tarde(() => import('./pages/habitos.js'), 'Habitos', 'HabitSheet');
const [GuiaSheet, BoasSheet, NotaSheet] = tarde(() => import('./guia.js'), 'GuiaSheet', 'BoasSheet', 'NotaSheet');
const [ParedeSheet] = tarde(() => import('./parede.js'), 'ParedeSheet');
const [Ano] = tarde(() => import('./pages/ano.js'), 'Ano');
const [Listas, CareSheet, ListSheet] = tarde(() => import('./pages/listas.js'), 'Listas', 'CareSheet', 'ListSheet');
const [MesSheet, AnoSheet, FestaSheet] = tarde(() => import('./balanco.js'), 'MesSheet', 'AnoSheet', 'FestaSheet');
const [Visao, PhotoSheet, RodaSheet] = tarde(() => import('./pages/visao.js'), 'Visao', 'PhotoSheet', 'RodaSheet');
const [Diario] = tarde(() => import('./pages/diario.js'), 'Diario');
const [AiPlan, AiSteps, AiWeek] = tarde(() => import('./ai.js'), 'AiPlan', 'AiSteps', 'AiWeek');

const NAV = [['hoje', 'Hoje', 'sol', Hoje], ['semana', 'Semana', 'semana', Semana], ['ano', 'Ano', 'ano', Ano], ['metas', 'Metas', 'meta', Metas], ['habitos', 'Hábitos', 'habito', Habitos], ['dinheiro', 'Dinheiro', 'dinheiro', Dinheiro], ['listas', 'Listas e prazos', 'lista', Listas], ['visao', 'Visão', 'visao', Visao], ['diario', 'Diário', 'diario', Diario]];
const SHEETS = { zap: ZapSheet, avisos: AvisosSheet, dias: DiasSheet, limites: LimitesSheet, reserva: ReservaSheet, review: ReviewSheet, goal: GoalSheet, goaledit: GoalEdit, fit: FitSheet, log: LogSheet, habit: HabitSheet, money: MoneySheet, dream: DreamSheet, save: SaveSheet, care: CareSheet, list: ListSheet, photo: PhotoSheet, aiplan: AiPlan, aisteps: AiSteps, aiweek: AiWeek, task: TaskSheet, event: EventSheet, quick: QuickSheet, settings: SettingsSheet, licencas: LicencasSheet, more: MoreSheet, agendas: AgendasSheet, feriados: FeriadosSheet, cal: CalSheet, trazer: TrazerSheet, gasto: GastoSheet, media: MediaSheet, virada: ViradaSheet, mes: MesSheet, ano: AnoSheet, festa: FestaSheet, roda: RodaSheet, guia: GuiaSheet, boas: BoasSheet, nota: NotaSheet, parede: ParedeSheet };

// Login, conta e ajuda só são baixados no site próprio.
const Extra = {};
if (window.REALIZARIO) Promise.all([import('./porta.js'), import('./ajuda.js'), import('./instala.js')]).then(([p, a, i]) => { Object.assign(Extra, p, a, i); env.NaTela = i.NaTela; i.guardaApp(); SHEETS.conta = a.ContaSheet; SHEETS.ajuda = a.AjudaSheet; ping(); });
ui.date = today();
const route = () => { const h = location.hash.slice(1), p = NAV.some(n => n[0] === h) ? h : 'hoje'; if (ui.page !== p) { if (ui.leva !== p) ui.date = today(); ui.page = p; window.scrollTo(0, 0); } ui.leva = null; ping(); }; // quem abre uma data leva essa data; trocar de tela volta para hoje
ui.page = NAV.some(n => n[0] === location.hash.slice(1)) ? location.hash.slice(1) : 'hoje';
addEventListener('hashchange', route);
addEventListener('keydown', e => {
  if (ui.sheet || get().fresh || !env.ready || e.altKey) return;
  if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === 'n' && !e.metaKey && !e.ctrlKey && !e.target.closest?.('input,textarea,select'))) { e.preventDefault(); openSheet('quick'); }
});
let day = today(); setInterval(() => { const n = today(); if (n !== day) { if (ui.date === day) ui.date = n; day = n; emit(); } }, 30000);

const Mark = () => html`<svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="12" fill="none" stroke="currentColor" stroke-width="3" stroke-dasharray="1.6 2.6"/><circle cx="25.5" cy="8.5" r="6" fill="#FFC62E"/></svg>`;
const quandoFoi = t => { const d = new Date(t), h = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); return d.toDateString() === new Date().toDateString() ? `hoje, ${h}` : `${d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}, ${h}`; };
function Status() {
  const f = env.failed.size;
  if (env.mode === 'demo') return html`<div class="strip demo" role="status"><p>Este é um exemplo fictício. Nada do que você mudar aqui é salvo.</p><button class="btn sm dark" onClick=${() => { leaveDemo(); ui.date = today(); location.hash = 'hoje'; }}>${env.wasFresh ? 'Começar o meu' : 'Sair do exemplo'}</button></div>`;
  if (env.dead) return html`<div class="strip err" role="alert"><p>A conexão com seus dados caiu. Recarregue a página para continuar.</p></div>`;
  if (env.trava && (f || env.presas)) { const n = f || env.presas; return html`<div class="strip" role="status"><p>${n} ${n === 1 ? 'mudança está guardada neste aparelho e entra na conta' : 'mudanças estão guardadas neste aparelho e entram na conta'} quando o acesso voltar.</p></div>`; }
  if (env.fora) return html`<div class="strip" role="status"><p>Sem internet. Esta é a cópia deste aparelho, de ${quandoFoi(env.fora)}.${f ? ` ${f} ${f === 1 ? 'mudança vai' : 'mudanças vão'} para a sua conta quando a conexão voltar.` : ' Pode usar normalmente.'}</p></div>`;
  if (f) return html`<div class="strip err" role="alert"><p>${env.failed.has('local') ? 'O navegador está sem espaço. Apague fotos ou faça um backup.' : `${f} ${f === 1 ? 'mudança ainda não foi salva' : 'mudanças ainda não foram salvas'}.${passageiro() ? ` ${env.guardado() ? f === 1 ? 'Está guardada neste aparelho e vai sozinha quando a conexão voltar.' : 'Estão guardadas neste aparelho e vão sozinhas quando a conexão voltar.' : 'Estou tentando de novo sozinho.'}` : ''}`}</p>${env.mode === 'cloud' ? html`<button class="btn sm dark" onClick=${retry}>${passageiro() ? 'Tentar agora' : 'Tentar de novo'}</button>` : null}</div>`;
  return null;
}
// O marcador do menu desliza até a página atual.
function Rail({ children }) {
  const nav = useRef(), ind = useRef();
  useLayoutEffect(() => { const put = () => { const a = nav.current?.querySelector('a[aria-current]'); if (a && ind.current) { ind.current.style.transform = `translateY(${a.offsetTop}px)`; ind.current.style.height = `${a.offsetHeight}px`; } }; put(); addEventListener('resize', put); return () => removeEventListener('resize', put); });
  return html`<nav class="rail" ref=${nav} aria-label="Principal"><i class="ind" ref=${ind} aria-hidden="true"></i>${children}</nav>`;
}
function App() {
  const [, tick] = useState(0); useEffect(() => { const u = subscribe(() => tick(n => n + 1)); tick(n => n + 1); return u; }, []);
  const vira = env.ready && ['cloud', 'local'].includes(env.mode) && !env.trava && (get().goalsL.some(g => g.seg) || (get().raw.settings.main?.vira || 0) === get().cfg.year); useEffect(() => { if (vira) fechaVirada(); }, [vira]);
  const viva = env.ready && !get().fresh && !env.trava; useEffect(() => { if (!viva) return; vigia(); if (!ui.sheet && devoBoas(get())) openSheet('boas'); });
  useEffect(() => { if (env.ready) adianta(); }, [env.ready]);
  const titulo = `${appName(get())} ${get().cfg.year}`; useEffect(() => { document.title = titulo; }, [titulo]);
  const S = get(), sh = ui.sheet, Sh = sh && SHEETS[sh.name], T = ui.toast;
  const over = html`${Sh ? html`<${Sh} key=${sh.name + (sh.props?.id || '')} ...${sh.props}/>` : null}<div class="toasts" role="status" aria-live="polite">${T ? html`<div class="toast"><span>${T.text}</span>${T.undo ? html`<button onClick=${() => { T.undo(); closeToast(); }}>Desfazer</button>` : null}</div>` : null}</div><${Dropping}/>`;
  if (env.mode === 'porta' && Extra.Porta) return html`<${Extra.Nova}/><${Extra.Porta}/>${over}`;
  if (!env.ready) return html`<main class="load"><${Mark}/><p>${env.dead ? 'Não consegui abrir seus dados. Recarregue a página.' : env.stale ? 'Está demorando mais que o normal. Continuo tentando…' : 'Abrindo seu ano…'}</p>${env.stale || env.dead ? html`<button class="btn sun" onClick=${() => enterDemo(demoData(S.cfg.year))}>Ver um exemplo enquanto isso</button>` : null}</main>`;
  const fx = Extra.Faixas ? html`<${Extra.Nova}/><${Extra.Faixas}/>` : null;
  if (S.fresh) return html`<${Status}/>${fx}<${Inicio}/>${over}`;
  const P = NAV.find(n => n[0] === ui.page)[3], link = ([h, t, i]) => html`<a href=${'#' + h} aria-current=${ui.page === h ? 'page' : null}><${Icon} n=${i} s=${22}/><span>${t}</span></a>`;
  return html`<a class="skip" href="#conteudo" onClick=${e => { e.preventDefault(); document.getElementById('conteudo').focus(); }}>Pular para o conteúdo</a>
    <${Rail}><a class="brand" href="#hoje"><${Mark}/><span>${appName(S)} ${S.cfg.year}</span></a><button class="btn sun add" onClick=${() => openSheet('quick')}><${Icon} n="mais" s=${20}/><span>Anotar</span></button>${NAV.map(link)}<div class="rend"><claude-share></claude-share><button onClick=${() => openSheet('trazer')}><${Icon} n="baixar" s=${22}/><span>Trazer de fora</span></button><button onClick=${() => openSheet('zap')}><${Icon} n="celular" s=${22}/><span>WhatsApp</span></button><button onClick=${() => openSheet('agendas')}><${Icon} n="agendar" s=${22}/><span>Agendas</span></button><button onClick=${() => openSheet('feriados')}><${Icon} n="bandeira" s=${22}/><span>Feriados</span></button><button onClick=${() => openSheet('settings')}><${Icon} n="ajustes" s=${22}/><span>Ajustes</span></button><button onClick=${() => openSheet('guia')}><${Icon} n="caderno" s=${22}/><span>Guia</span></button>${env.conta ? html`<button onClick=${() => openSheet('ajuda')}><${Icon} n="carta" s=${22}/><span>Ajuda</span></button><button onClick=${() => openSheet('conta')}><${Icon} n="pessoa" s=${22}/><span>Minha conta</span></button>` : null}</div><//>
    <main id="conteudo" tabindex="-1"><${Status}/>${fx}<div class="pg" key=${ui.page}><${P}/></div></main>
    <nav class="tabs" aria-label="Principal">${NAV.slice(0, 2).map(link)}<button class="plus" aria-label="Anotar ou buscar" onClick=${() => openSheet('quick')}><${Icon} n="mais" s=${26}/></button>${link(NAV[5])}<button class=${cx(!['hoje', 'semana', 'dinheiro'].includes(ui.page) && 'cur')} onClick=${() => openSheet('more')}><${Icon} n="menu" s=${22}/><span>Mais</span></button></nav>${over}`;
}
// Uma versão nova recarrega a página: devolve a pessoa ao mesmo lugar, com o que ela escrevia.
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ date: ui.date, sheet: ui.sheet, draft: ui.draft, start }));
const go = d => { if (d?.date) ui.date = d.date; if (d?.start) Object.assign(start, d.start); if (d?.sheet && SHEETS[d.sheet.name]) { ui.sheet = d.sheet; ui.draft = d.draft || null; } const root = document.getElementById('app'); root.textContent = ''; render(html`<${App}/>`, root); boot(); };
if (/[?&]exemplo\b/.test(location.search)) window.REALIZARIO ? enterDemo(demoData(get().cfg.year)) : setTimeout(() => { enterDemo(demoData(get().cfg.year)); ping(); }, 0);
hot?.ready ? hot.ready(go) : go(hot?.data);
