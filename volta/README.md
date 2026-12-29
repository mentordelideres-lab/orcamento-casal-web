# Realizário

A pasta se chama `volta`, o nome de trabalho do projeto. As chaves internas de dados também, para não perder o que já foi salvo.

Planejador anual pessoal: hoje, semana, ano, metas, hábitos, dinheiro, listas e prazos, visão e diário.

Sem etapa de build. Para abrir no computador:

```bash
python3 -m http.server 8123 --directory volta
```

Depois, `http://localhost:8123` (ou `http://localhost:8123/?exemplo` para ver o exemplo preenchido).

- `js/junta.js`: junta mudanças feitas em dois aparelhos ou em duas abas, campo por campo. `js/confere.js`: confere a forma de cada item vindo de backup, do navegador ou do banco. `js/numero.js`: lê valores com ponto ou vírgula (também usado no painel).
- `js/store.js`: dados. Ao gravar, lê o que está salvo, junta e confere de novo depois. O que não foi enviado fica no aparelho e é tentado sozinho. Cada aba guarda a sua fila (`volta:espera:<conta>:<aba>`), e a próxima que abrir junta as das abas fechadas. Se outra aba troca de conta, esta recarrega sem gravar nada. Dentro do Claude, ficam no banco privado do artifact. Fora dele, no `localStorage` do navegador.
- `js/model.js`: áreas, modelos de metas, cálculo de força dos hábitos e do dinheiro.
- `js/dates.js`: datas, feriados nacionais, cálculo das folgas e leitura de frases como "dentista sexta 14h", "15 de março ao meio-dia" e "caminhar 1h" (de 1h a 5h sem "às" é duração).
- `js/ferias.js`: sugestões de datas de férias (só conta de calendário, usado também na página de venda). Dias corridos seguem o art. 134 da CLT: até 3 partes, uma com 14 dias ou mais, as outras com 5 ou mais, e nenhuma começa nos dois dias antes de feriado ou folga. A tela fica em `js/descanso.js`.
- `js/papel.js` e `js/fatura.js`: a fatura em PDF. `papel.js` acha vencimento, total, cartões, parcelas e o que é da próxima fatura, e só chama de fatura quando reconhece uma. `fatura.js` é a conferência: a soma das compras precisa bater com o total escrito. PDF de banco que não dá para separar não é despejado na tela. Quando o banco gera o arquivo com o vencimento de um mês e as compras de outro, o app avisa e não deixa salvar.
- `js/varias.js`: vários arquivos de uma vez (até 40): uma linha por fatura ou extrato, com o total conferido, e um botão só para trazer tudo. Arquivo que não serve aparece com o motivo.
- `js/juntas.js`: extrato e fatura são o mesmo dinheiro. O pagamento da fatura no extrato conta como um valor só ("Fatura do cartão") até a fatura chegar; aí as compras entram no lugar dele, em qualquer ordem. Apagar a fatura devolve o pagamento. O casamento é pelo valor e pela data do vencimento.
- Cada importação leva uma marca (`im`) nos itens, para poder ser apagada inteira em Trazer de fora.
- `js/feriados.js`: feriados estaduais, municipais e os que a pessoa inclui. 1.732 das 5.570 cidades não têm feriado municipal na base (`semMun`): o app avisa e deixa incluir aniversário e padroeiro em dois toques.
- `js/agenda.js`: Google Agenda (pelo conector do Claude, só leitura) e arquivos `.ics`, com repetições.
- `js/conexoes.js`: telas de agendas, cidade e feriados.
- `js/jeitos.js`: os tipos de meta de cada área e as metas prontas. `js/medidas.js`: como cada tipo é mostrado e preenchido (rotina, lista, pessoas, dívidas, limite de gasto, número).
- `js/leitor.js`: entende o que vem de fora (texto colado, `.xlsx`, `.csv`, `.ofx`, `.zip`, quadro do Trello em `.json`) e sugere o destino, no próprio aparelho.
- `js/papel.js`: PDF e foto. O texto do PDF é lido no aparelho com o [pdf.js](https://mozilla.github.io/pdf.js/) (`js/pdf`, Apache 2.0, carregado só quando precisa). Foto e PDF escaneado são lidos pelo Claude, quando a pessoa pede.
- `js/entrada.js`: o botão de trazer, soltar arquivo e colar lista. É leve; o importador inteiro (`trazer.js`) só é baixado no uso.
- Lista colada com assuntos misturados é separada sozinha (`misto` e `separa`, em `leitor.js`). O número da meta ("Ler 12 livros") vira o alvo (`metaDe`, em `jeitos.js`).
- `js/passos.js`: as palavras do guia, usadas no app, em `site/guia` e no manual. `js/comeco.js`: os 7 primeiros passos e como o app sabe que cada um foi feito. `js/guia.js`: telas Guia, Boas-vindas e Sua opinião. `js/parede.js`: o calendário de parede em A4.
- `js/ritmo.js`: um recado por vez em Hoje, por prioridade: virada do ano, fechamento do mês (dias 1 a 10), retrospectiva, plano da semana (segunda a quarta), trazer extrato, agenda, notas das áreas (depois de 7 dias) e avisos. `js/balanco.js`: as telas Seu mês, Seu ano e a festa da meta conquistada. O que a pessoa fecha ou adia fica em `reviews` (`m-2027-01`, `a-2027`).
- `js/trazer.js`: tela de importação, com revisão antes de salvar, sem repetir o que já existe.
- `js/parcelas.js`: compras parceladas mês a mês. Junta as parcelas da mesma compra em faturas diferentes (data da compra, valor e número de vezes; o nome da loja pode mudar), diz qual cai em cada mês e quantas faltam. Parcela que não está em nenhuma fatura aparece como previsão, e compra que some de duas faturas seguidas para de ser prevista.
- `js/gastos.js`: gastos de verdade por mês e categoria, comparados com o plano. Só se compara categoria que tem previsão (`previsto`, em `contas.js`); o resto aparece à parte, com o convite "Prever o dia a dia".
- `js/virada.js`: leva contas e metas em aberto para o ano seguinte. Convida a partir de novembro, ou se o app ficou no ano que passou. `settings.vira` guarda o ano combinado e a troca acontece em 1º de janeiro; `settings.words` guarda a palavra de cada ano; `goal.de` liga a meta à do ano anterior. Quem combina a virada antes de janeiro continua andando com as metas: `goal.seg` marca a origem, e `fechaVirada` refaz cada uma de onde parou no dia da troca. Janeiro já usa os valores novos e dezembro continua com os dele (`doAno`, em `contas.js`).
- `js/antigo.js`: roda antes dos módulos. Dá cores a navegadores sem `light-dark()` e avisa quando o navegador não consegue abrir o app. Não use `(?<=` nem `(?<!`: Safari antes do iOS 16.4 não abre o arquivo.
- `js/copia.js` e `js/instala.js`: só no site próprio. Cópia do plano no aparelho (IndexedDB) e do app (service worker, em `site/app/sw.js`).
- `js/contas.js`: contas com vencimento, parcelas, limites, previsão do mês, reserva de emergência e planilha. `adiante` diz o que já está comprometido em um mês: parcelas, contas com vencimento e agendados. Gasto do dia a dia não entra.
- `js/frente.js`: na conferência do extrato, mostra parcelas pagas e que faltam, contas que se repetem e agendados. Parcela só vale com o número escrito (`parcelaDe`, em `leitor.js`); "PIX ANA 03/12" é um dia, não a parcela 3 de 12. Conta que se repete é sugestão, e a pessoa marca.
- `js/zap.js`: mensagens prontas para o WhatsApp e avisos em `.ics` (tarefas, contas, prazos, hábitos, plano da semana e fechamento do mês). Guarda uma marca de cada aviso já baixado e oferece só o que mudou. Nada é enviado sozinho.
- `js/fx.js`: movimento, arrastar, deslizar e comemorações. Tudo respeita "reduzir movimento" do aparelho.
- `js/nome.js`: o nome do app, em um lugar só.
- Em `js/app.js`, `tarde()` baixa depois da primeira tela o que ela não usa. Ao criar, apagar ou religar arquivos em `js/`, rode `node volta/tools/leve.mjs`: ele refaz a lista de carregamento em `index.html` e mostra o peso.
- `js/pages/`: uma tela por arquivo. `css/app.css`: todo o visual.

O app é separado do Orçamento do Casal e não usa o banco dele.

## Feriados

`data/cidades.json` traz os 5.570 municípios; 3.838 têm feriados municipais. É gerado por `tools/feriados.py` a partir de [joaopbini/feriados-brasil](https://github.com/joaopbini/feriados-brasil) (licença MIT, © 2019 João Felipe Pizzolotto Bini, uso comercial permitido mantendo o aviso), anos 2024 a 2026, que viram regras de data fixa ou de distância da Páscoa. Os feriados estaduais foram conferidos com a biblioteca [holidays](https://github.com/vacanza/holidays) (MIT). Decretos municipais mudam: confirme com a prefeitura.

## Licenças

`licencas.txt` traz as licenças da fonte, dos ícones, do Preact, do htm, do pdf.js e da base de feriados. O app abre em Ajustes, Licenças, e o site no rodapé. A fonte Mona Sans fica em `fonte/`, e nada é pedido ao Google.
