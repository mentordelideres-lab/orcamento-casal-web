# Site do Realizário

Página de venda, login, painel de quem administra e banco. O app em si fica em `volta/` e é o mesmo nas duas versões: ele só pede login quando existe `config.js`, que o site cria.

- `index.html`, `venda.css`, `venda.js`, `termos.html`: página de venda e termos. Preço, dias de teste, perguntas e dados do vendedor vêm do painel. Os termos são rascunho e precisam de revisão jurídica: os prazos de guarda e as empresas citadas têm de bater com a operação real.
- `guia/`: a entrega de boas-vindas. `index.html` é o guia, e com `?compra` vira a página de obrigado para pôr na plataforma de pagamento. `manual.pdf` e `folhas.pdf` são gerados por `node site/guia/gerar.mjs`, que também refaz as fotos; as palavras vêm de `volta/js/passos.js`.
- `painel/`: painel de quem administra. Sem banco, ou com `?exemplo`, abre com dados inventados.
- `app/`: o que o app só tem no site: `sw.js` (abre sem internet), manifesto e ícones da tela inicial.
- `servidor/banco.sql`: tabelas, regras e funções. Pode rodar de novo sem perder dados.
- `montar.sh`: junta tudo em `site/pronto`, a pasta que vai para a hospedagem. Comprime o código (precisa de Node para o `npx esbuild`); com `LEGIVEL=1`, pula a compressão.

## Colocar no ar

1. Criar um projeto no Supabase só para o Realizário e rodar `servidor/banco.sql` no editor SQL.
2. Em Authentication, preencher o endereço do site em Site URL e em Redirect URLs (`https://dominio/app/`), e ligar um serviço de envio de e-mails (SMTP). Manter a confirmação de e-mail ligada: é por ela que uma compra feita antes do cadastro encontra a conta certa. O app usa PKCE: o link do e-mail só vale no navegador que pediu. Sem SMTP próprio, o Supabase só envia para os e-mails da equipe da organização e poucos por hora: serve para testar com a própria conta, não com clientes. Os modelos das mensagens vêm em inglês e se traduzem em Authentication, Emails.
3. Montar com o endereço e a chave **publicável** do projeto (a secreta nunca vai para o site):

```bash
REALIZARIO_URL=https://xxxx.supabase.co REALIZARIO_CHAVE=sb_publishable_xxx bash site/montar.sh
```

4. Enviar `site/pronto` para a hospedagem. O arquivo `_headers` segue o formato do Cloudflare Pages e do Netlify.
   Para teste, uma cópia montada está na pasta `realizario/` do ramo `main` (GitHub Pages). Lá não existe `_headers`: a política de conteúdo e o `noindex` vão em `<meta>` logo depois do `<meta charset>` de cada página. Para atualizar, montar de novo e trocar só essa pasta.
5. Criar a primeira conta no app e torná-la dona, no editor SQL:

```sql
insert into rz.donos select id from rz.contas where email = 'voce@exemplo.com';
```

6. No painel, em Preços e regras, preencher contato, dados de quem vende, empresas que recebem dados e links de pagamento. A tela mostra o que falta.

## Regras

- O navegador só fala com as funções `public.*`. As tabelas ficam no esquema `rz`, sem acesso direto, e cada função confere quem está chamando.
- Cada item tem uma versão. Quem tenta gravar por cima de algo mais novo recebe o item atual, junta e tenta de novo.
- Humor, sono e energia só são guardados depois que a pessoa autoriza, na tela Hoje. Retirar em Ajustes apaga os registros.
- O painel mostra cadastro, uso e pagamentos, nunca o conteúdo do plano. Quem tem a senha do banco consegue ver tudo.
- Aviso automático de pagamento ainda não existe. A função `rz.registra_venda` está pronta para recebê-lo e não repete a mesma venda.
- Dependem do Claude e não funcionam no site: ler foto ou print, organizar texto com o Claude e puxar o Google Agenda direto.

## Boas-vindas e opiniões

- Quem paga vê as boas-vindas uma vez no app. O painel, em Boas-vindas, lista quem comprou nos últimos 45 dias, mostra quem parou no começo e traz a mensagem pronta para copiar. Nada é enviado sozinho.
- Depois de duas semanas de uso, o app pede a opinião. O texto só aparece na página de venda com a autorização da pessoa e a aprovação no painel. Mudar o texto ou retirar a autorização tira do ar na hora.
- As pessoas da seção “Cada um começa por um lugar” são personagens, e a página diz isso. Com três opiniões reais aprovadas, essa seção some. Não troque por depoimento inventado: apresentar cliente que não existe é propaganda enganosa (Código de Defesa do Consumidor, artigo 37).

## Sem internet

`montar.sh` preenche `app/sw.js` com a lista de arquivos e uma versão calculada pelo conteúdo. Cada versão tem a sua cópia inteira, e a nova só entra quando a pessoa abre o app ou toca em Atualizar. A hospedagem precisa entregar `app/sw.js` sem cache (já está em `_headers`). O plano da pessoa fica copiado em IndexedDB e é apagado ao sair da conta. O que ela muda sem internet espera na fila de `volta/js/store.js` e é juntado com o que veio de outros aparelhos.

O leitor de PDF (2,4 MB) só entra na cópia depois do primeiro uso.

## Todo ano

A página de venda fala de 2027 em `index.html`, `vivo.js` (`Y`) e nas imagens. Em outubro, trocar para o ano seguinte. O app muda sozinho.

## A página de venda interativa

`vivo.js` monta as partes que a pessoa usa sem conta (roda do ano, folgas, separar uma lista, metas, semana, dinheiro) com os módulos do próprio app (`app/js/dates.js`, `feriados.js`, `ferias.js`, `leitor.js`, `jeitos.js`). Se uma regra mudar no app, muda aqui também. Sem JavaScript, cada parte mostra o texto ou a imagem que está no `index.html`.

A página mostra quanto a pessoa pode ganhar, e o app mostra como. Nas férias aparece só o total de dias; as datas ficam no app. Da lista colada aparecem 5 itens, e das metas, 2 passos.

As escolhas ficam só no aparelho, em `localStorage["rz:comeco"]` (cidade, metas, férias, valor a juntar, lista colada, nome). O primeiro acesso ao app (`volta/js/inicio.js`, `daPagina`) lê, confere campo por campo, preenche o começo e apaga. Vale por 30 dias e só no mesmo endereço. Os exemplos da página não entram.
