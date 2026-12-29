// A porta do importador: botão, soltar e colar. O importador inteiro (trazer.js) só é baixado quando alguém usa.
import { html, Icon } from './ui.js';
import { get, env, ui, ping, openSheet, toast } from './store.js';
import { separa } from './leitor.js';

export const lerFoto = () => !!env.sample || !env.site; // no site próprio não há leitura de foto
const isPic = f => /^image\//.test(f.type) || /\.(png|jpe?g|webp|gif|heic|heif)$/i.test(f.name || '');
const bring = F => import('./trazer.js').then(t => t.bring(F), () => toast('Não consegui abrir o importador. Verifique a internet e tente de novo.'));
export const TrazerBtn = ({ to, cls = 'btn ghost', children }) => html`<button type="button" class=${cls} onClick=${() => openSheet('trazer', to ? { to } : {})}><${Icon} n="baixar" s=${18}/>${children || 'Trazer de outro lugar'}</button>`;
export const misturado = (text, to) => openSheet('trazer', { to: to || null }, { src: { name: '', from: text, recs: separa(text) } });

// Soltar um arquivo em qualquer lugar, ou colar uma lista fora de um campo, já abre a revisão.
let over = 0; const mine = f => !(ui.page === 'visao' && isPic(f)), hasFile = e => [...(e.dataTransfer?.items || [])].some(i => i.kind === 'file' && mine(i)); // no quadro da Visão, foto é foto
addEventListener('dragover', e => { if (hasFile(e)) { e.preventDefault(); clearTimeout(over); if (!ui.dropping) { ui.dropping = true; ping(); } over = setTimeout(() => { ui.dropping = false; ping(); }, 250); } });
addEventListener('drop', e => { const F = [...(e.dataTransfer?.files || [])].filter(mine); if (hasFile(e) || F.length) e.preventDefault(); ui.dropping = false; ping(); if (F.length && env.ready) bring(F); });
addEventListener('paste', e => { if (!env.ready || ui.sheet || get().fresh || e.target.closest?.('input,textarea,select,[contenteditable]')) return; const F = [...(e.clipboardData?.files || [])].filter(mine), t = e.clipboardData?.getData('text/plain') || ''; if (F.length) { e.preventDefault(); bring(F); } else if (t.trim().includes('\n')) { e.preventDefault(); openSheet('trazer', {}, { src: { name: '', text: t } }); } });
export const Dropping = () => ui.dropping ? html`<div class="dropall" aria-hidden="true"><${Icon} n="baixar" s=${54}/><b>Solte para trazer para o seu ano</b></div>` : null;
