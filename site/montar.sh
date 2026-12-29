#!/usr/bin/env bash
# Junta página de venda, app e painel em site/pronto, a pasta que vai para a hospedagem.
# Uso: REALIZARIO_URL=https://xxxx.supabase.co REALIZARIO_CHAVE=chave-publicavel bash site/montar.sh
set -euo pipefail
cd "$(dirname "$0")"; : "${REALIZARIO_URL:?falta o endereço do banco}" "${REALIZARIO_CHAVE:?falta a chave pública}"
case "$REALIZARIO_CHAVE" in sb_secret_*|*service_role*) echo "Esta é a chave secreta. Use a chave publicável."; exit 1;; esac
P=pronto; rm -rf "./$P"; mkdir -p $P/app $P/painel/base/css $P/painel/base/fonte
cp -r index.html termos.html venda.css venda.js vivo.js img $P/; cp -r painel/. $P/painel/
mkdir -p $P/guia; cp -r guia/{index.html,guia.js,guia.css,img,manual.pdf,folhas.pdf} $P/guia/ # o resto da pasta só serve para refazer os PDFs
cp -r ../volta/{index.html,licencas.txt,css,fonte,js,data} $P/app/; cp app/* $P/app/; cp ../volta/js/{preact-htm,icons,rede,numero,antigo}.js ../volta/css/app.css $P/painel/base/; cp ../volta/css/fonte.css $P/painel/base/css/; cp ../volta/fonte/* $P/painel/base/fonte/
python3 - "$P" "$REALIZARIO_URL" "$REALIZARIO_CHAVE" <<'PY'
import hashlib, json, pathlib, sys
p, u, k = sys.argv[1:]
open(p + '/config.js', 'w').write('window.REALIZARIO=' + json.dumps({'url': u.rstrip('/'), 'key': k}) + ';\n')
f = p + '/app/index.html'; s = open(f).read(); m = '<script type="module" src="js/app.js">'; assert m in s; s = s.replace(m, '<script src="../config.js"></script>\n' + m)
m = '<link rel="stylesheet"'; assert m in s; open(f, 'w').write(s.replace(m, '<link rel="manifest" href="manifest.webmanifest">\n<link rel="apple-touch-icon" href="icone-180.png">\n' + m, 1))
f = p + '/painel/index.html'; s = open(f).read(); m = '<script type="module"'; open(f, 'w').write(s.replace(m, '<script src="../config.js"></script>\n' + m))
# A cópia que abre sem internet: todos os arquivos do app, menos o leitor de PDF, que é grande e entra depois do primeiro uso.
a = pathlib.Path(p, 'app'); L = sorted(x.relative_to(a).as_posix() for x in a.rglob('*') if x.is_file() and x.name != 'sw.js' and 'js/pdf/' not in x.as_posix())
v = hashlib.sha256(b''.join(n.encode() + (a / n).read_bytes() for n in L) + pathlib.Path(p, 'config.js').read_bytes() + b''.join(x.read_bytes() for x in sorted((a / 'js/pdf').glob('*.js')))).hexdigest()[:12]
s = (a / 'sw.js').read_text(); assert '__VERSAO__' in s and '__ARQUIVOS__' in s
(a / 'sw.js').write_text(s.replace('__VERSAO__', v).replace('__ARQUIVOS__', json.dumps(['./' if n == 'index.html' else n for n in L] + ['../config.js'])))
open(p + '/_headers', 'w').write(f"""/*
  X-Frame-Options: DENY
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Content-Security-Policy: default-src 'self'; script-src 'self'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self' {u.rstrip('/')}; frame-ancestors 'none'; base-uri 'self'; form-action 'self'
/guia/*
  X-Robots-Tag: noindex
/app/sw.js
  Cache-Control: no-cache
/painel/*
  X-Robots-Tag: noindex
""")
PY
# O que vai ao ar sai comprimido, sem comentários nem nomes internos: fica mais leve e difícil de copiar. LEGIVEL=1 pula esta parte.
if [ "${LEGIVEL:-}" != 1 ]; then
  E="npx --yes esbuild@0.28.2 --log-level=error --minify --charset=utf8 --legal-comments=inline --allow-overwrite"; DONO='/*! Realizário. Todos os direitos reservados. Programa protegido pela Lei 9.609/98. */'
  find $P -name '*.js' ! -path '*/js/pdf/*' ! -name config.js ! -name sw.js ! -name antigo.js ! -name preact-htm.js -print0 | xargs -0 $E --format=esm --target=es2020 --banner:js="$DONO" --outdir=$P --outbase=$P
  $E $P/app/sw.js --outfile=$P/app/sw.js; $E --target=es5 $P/app/js/antigo.js --outfile=$P/app/js/antigo.js; cp $P/app/js/antigo.js $P/painel/base/antigo.js
  find $P -name '*.css' ! -name fonte.css -print0 | xargs -0 $E --target=esnext --outdir=$P --outbase=$P
fi
echo "Pronto em site/$P"
