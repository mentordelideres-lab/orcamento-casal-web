// O app guardado no aparelho: abre sem internet, troca de versão sozinho e vai para a tela inicial. Só no site próprio.
import { html, Icon } from './ui.js';
import { env, ui, ping, get } from './store.js';

let reg = null, tinha = false, convite = null;
let arq = 0; addEventListener('click', e => { if (e.target.matches?.('input[type=file]')) arq = Date.now(); }, true); addEventListener('change', () => { arq = 0; }, true);
const parado = () => !ui.sheet && Date.now() - arq > 3e5 && (!env.ready || !get().fresh || performance.now() < 4000) && !env.falta?.() && !document.activeElement?.matches?.('input,textarea,select') && (env.mode !== 'porta' || performance.now() < 4000);
export const troca = () => { env.nova = 0; reg?.waiting ? reg.waiting.postMessage('troca') : location.reload(); };
const olha = () => { if (!reg?.waiting || !navigator.serviceWorker.controller) return; if ((performance.now() < 4000 || document.hidden) && parado()) return troca(); env.nova = 1; ping(); };
export async function guardaApp() {
  if (!('serviceWorker' in navigator) || !isSecureContext) return; const W = navigator.serviceWorker; tinha = !!W.controller;
  W.addEventListener('controllerchange', () => { if (!tinha) { tinha = true; return; } if (parado() || env.pedi) return location.reload(); env.nova = 1; ping(); });
  try { reg = await W.register('sw.js', { updateViaCache: 'none' }); } catch (e) { return; } // sem a cópia, o app segue como site comum
  olha(); reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', olha));
  let visto = Date.now(); document.addEventListener('visibilitychange', () => { if (document.hidden) return olha(); if (Date.now() - visto > 36e5) { visto = Date.now(); reg.update().catch(() => {}); } });
}
addEventListener('beforeinstallprompt', e => { e.preventDefault(); convite = e; ping(); });
addEventListener('appinstalled', () => { convite = null; ping(); });
export const Nova = () => env.nova ? html`<div class="strip av" role="status"><p>Há uma versão nova do app.</p><button class="btn sm dark" onClick=${() => { env.pedi = 1; troca(); }}>Atualizar</button></div>` : null;
export function NaTela() {
  if (matchMedia('(display-mode:standalone)').matches || navigator.standalone) return null; const ios = /iPhone|iPad/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  return html`<div class="note prev"><p><b>Deixe o app na tela inicial.</b> ${ios ? 'No Safari, toque em Compartilhar e em Adicionar à Tela de Início.' : convite ? 'Abre como os outros aplicativos, mesmo sem internet.' : 'No menu do navegador, toque em Instalar ou em Adicionar à tela inicial.'}</p>${convite ? html`<button type="button" class="btn sm" onClick=${() => { convite.prompt(); convite = null; ping(); }}><${Icon} n="celular" s=${16}/>Instalar</button>` : null}</div>`;
}
