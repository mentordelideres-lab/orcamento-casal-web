// Lista o que o app baixa antes da primeira tela e grava essa lista em index.html, para o navegador buscar tudo junto.
// Uso: node volta/tools/leve.mjs (depois de criar, apagar ou religar arquivos em volta/js)
import { readFileSync as le, writeFileSync as grava } from 'node:fs';
import { gzipSync } from 'node:zlib';
const R = new URL('../', import.meta.url).pathname, vistos = [], anda = f => {
  if (vistos.includes(f)) return; vistos.push(f);
  for (const m of le(R + f, 'utf8').matchAll(/^(?:import|export)[^'"\n;]*?from\s*'(\.[^']+)'|^import\s*'(\.[^']+)'/gm)) anda(new URL(m[1] || m[2], 'file:///' + f).pathname.slice(1));
}; anda('js/app.js');
const i = R + 'index.html', s = le(i, 'utf8').replace(/<link rel="modulepreload"[^>]*>\n/g, ''), L = vistos.filter(f => f !== 'js/app.js');
const alvo = '<script type="module"'; if (!s.includes(alvo)) throw new Error('index.html sem o script do app');
grava(i, s.replace(alvo, L.map(f => `<link rel="modulepreload" href="${f}">\n`).join('') + alvo));
const t = vistos.map(f => le(R + f)); console.log(`${vistos.length} arquivos antes da primeira tela: ${Math.round(t.reduce((a, x) => a + x.length, 0) / 1024)} KB, ${Math.round(t.reduce((a, x) => a + gzipSync(x).length, 0) / 1024)} KB comprimidos`);
