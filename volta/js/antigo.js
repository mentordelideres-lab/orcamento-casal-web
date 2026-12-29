// Aparelhos mais antigos. Fica fora dos módulos e em JavaScript simples: precisa rodar justo onde o resto pode não rodar.
(function () {
  // iPhone antes do iOS 17.5 não conhece light-dark(): sem isto, o app abre sem cores.
  function escolhe(t, escuro) {
    var o = '', i = 0, k; while ((k = t.indexOf('light-dark(', i)) >= 0) { var n = 1, v = -1, j = k + 11; for (; j < t.length && n; j++) { var c = t.charAt(j); if (c === '(') n++; else if (c === ')') n--; else if (c === ',' && n === 1 && v < 0) v = j; } o += t.slice(i, k) + (escuro ? t.slice(v + 1, j - 1) : t.slice(k + 11, v)); i = j; }
    return o + t.slice(i);
  }
  if (window.CSS && CSS.supports && !CSS.supports('color', 'light-dark(#000,#fff)')) {
    var m = matchMedia('(prefers-color-scheme:dark)');
    [].forEach.call(document.querySelectorAll('link[rel=stylesheet]'), function (l) {
      if (l.href.indexOf(location.origin) !== 0) return;
      fetch(l.href).then(function (r) { return r.text(); }).then(function (t) { if (t.indexOf('light-dark(') < 0) return; var e = document.createElement('style'), p = function () { e.textContent = escolhe(t, m.matches); }; p(); l.parentNode.insertBefore(e, l.nextSibling); if (m.addEventListener) m.addEventListener('change', p); }).catch(function () { /* segue com o que carregou */ });
    });
  }
  // Se a página não sair do lugar, diz o que fazer em vez de ficar parada.
  function avisa(t) { var p = document.querySelector('#app .first'); if (p) p.textContent = t; }
  var velho = 'Este navegador é antigo demais para abrir esta página. Atualize o navegador ou o sistema do aparelho e tente de novo.';
  if (!('noModule' in document.createElement('script'))) document.addEventListener('DOMContentLoaded', function () { avisa(velho); });
  window.addEventListener('error', function (e) { if (e.error instanceof SyntaxError || /SyntaxError/.test(e.message || '')) avisa(velho); else if (e.target && e.target.tagName === 'SCRIPT') avisa('Um arquivo não carregou. Confira a internet e recarregue a página.'); }, true);
  setTimeout(function () { avisa('Está demorando mais que o normal. Confira a internet e recarregue a página.'); }, 15000);
})();
