# Realizário

A pasta se chama `volta`, o nome de trabalho do projeto. As chaves internas de dados também, para não perder o que já foi salvo.

Planejador anual pessoal: hoje, semana, ano, metas, hábitos, dinheiro, listas e prazos, visão e diário.

Sem etapa de build. Para abrir no computador:

```bash
python3 -m http.server 8123 --directory volta
```

Depois, `http://localhost:8123` (ou `http://localhost:8123/?exemplo` para ver o exemplo preenchido).

- `js/store.js`: dados. Dentro do Claude, ficam no banco privado do artifact. Fora dele, no `localStorage` do navegador.
- `js/model.js`: áreas, modelos de metas, cálculo de força dos hábitos e do dinheiro.
- `js/dates.js`: datas, feriados nacionais, cálculo das folgas e leitura de frases como "dentista sexta 14h".
- `js/feriados.js`: feriados estaduais, municipais e os que a pessoa inclui.
- `js/agenda.js`: Google Agenda (pelo conector do Claude, só leitura) e arquivos `.ics`, com repetições.
- `js/conexoes.js`: telas de agendas, cidade e feriados.
- `js/leitor.js`: entende o que vem de fora (texto colado, `.xlsx`, `.csv`, `.ofx`, quadro do Trello em `.json`) e sugere o destino. Lê tudo no aparelho, sem biblioteca externa.
- `js/trazer.js`: tela de importação, com revisão antes de salvar, sem repetir o que já existe.
- `js/gastos.js`: gastos de verdade por mês e categoria, comparados com o plano.
- `js/fx.js`: movimento, arrastar, deslizar e comemorações. Tudo respeita "reduzir movimento" do aparelho.
- `js/nome.js`: o nome do app, em um lugar só.
- `js/pages/`: uma tela por arquivo. `css/app.css`: todo o visual.

O app é separado do Orçamento do Casal e não usa o banco dele.

## Feriados

`data/cidades.json` traz os 5.570 municípios; 3.838 têm feriados municipais. É gerado por `tools/feriados.py` a partir de [joaopbini/feriados-brasil](https://github.com/joaopbini/feriados-brasil) (licença MIT, © autores do projeto), anos 2024 a 2026, que viram regras de data fixa ou de distância da Páscoa. Os feriados estaduais foram conferidos com a biblioteca [holidays](https://github.com/vacanza/holidays) (MIT). Decretos municipais mudam: confirme com a prefeitura.
