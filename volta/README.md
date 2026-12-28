# Volta

Planejador anual pessoal: hoje, semana, ano, metas, hábitos, dinheiro, listas e prazos, visão e diário.

Sem etapa de build. Para abrir no computador:

```bash
python3 -m http.server 8123 --directory volta
```

Depois, `http://localhost:8123` (ou `http://localhost:8123/?exemplo` para ver o exemplo preenchido).

- `js/store.js`: dados. Dentro do Claude, ficam no banco privado do artifact. Fora dele, no `localStorage` do navegador.
- `js/model.js`: áreas, modelos de metas, cálculo de força dos hábitos e do dinheiro.
- `js/dates.js`: datas, feriados e leitura de frases como "dentista sexta 14h".
- `js/pages/`: uma tela por arquivo. `css/app.css`: todo o visual.

O app é separado do Orçamento do Casal e não usa o banco dele.
