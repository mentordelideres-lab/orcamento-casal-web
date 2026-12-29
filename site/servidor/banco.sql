-- Realizário: contas, teste, aparelhos, vendas, suporte e painel do dono.
-- As tabelas moram no esquema "rz", que a API não enxerga. O navegador só alcança as funções
-- públicas do fim do arquivo, e cada uma confere quem está pedindo.
-- Pode rodar de novo sem perder dados.

create schema if not exists rz;
revoke all on schema rz from public, anon, authenticated;

create table if not exists rz.contas (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null, nome text not null default '', criado timestamptz not null default now(),
  teste_ate timestamptz not null, pago_ate timestamptz, cortesia_ate timestamptz, plano text,
  cancelou_em timestamptz, bloqueada_em timestamptz, origem text, visto_em timestamptz, nota text not null default ''
);
create index if not exists contas_email on rz.contas (lower(email));
create index if not exists contas_criado on rz.contas (criado);
create table if not exists rz.donos (id uuid primary key references auth.users(id) on delete cascade);
create table if not exists rz.sessoes (
  sid uuid primary key, uid uuid not null references rz.contas(id) on delete cascade,
  aparelho text not null default '', criado timestamptz not null default now(), visto timestamptz not null default now(),
  fim timestamptz, motivo text
);
create index if not exists sessoes_uid on rz.sessoes (uid, visto);
create table if not exists rz.dados (
  uid uuid not null references rz.contas(id) on delete cascade, col text not null, id text not null,
  v jsonb, n int not null default 0, em timestamptz not null default clock_timestamp(), primary key (uid, col, id)
);
create index if not exists dados_em on rz.dados (uid, em);
create table if not exists rz.uso (uid uuid not null references rz.contas(id) on delete cascade, dia date not null, acoes int not null default 0, primary key (uid, dia));
create index if not exists uso_dia on rz.uso (dia);
create table if not exists rz.vendas (
  id bigint generated always as identity primary key, ref text not null unique, uid uuid references rz.contas(id) on delete set null,
  email text not null, plano text not null check (plano in ('mensal','anual')), valor numeric(10,2) not null check (valor >= 0), liquido numeric(10,2),
  estado text not null default 'paga' check (estado in ('paga','estornada','contestada')), meio text, fonte text not null default 'manual',
  pago_em timestamptz not null default now(), vale_ate timestamptz not null, mudou_em timestamptz
);
create index if not exists vendas_uid on rz.vendas (uid);
create index if not exists vendas_email on rz.vendas (lower(email)) where uid is null;
create index if not exists vendas_pago on rz.vendas (pago_em);
create table if not exists rz.chamados (
  id bigint generated always as identity primary key, uid uuid not null references rz.contas(id) on delete cascade, assunto text not null,
  tipo text not null default 'duvida' check (tipo in ('duvida','problema','ideia','cobranca','cancelamento')),
  estado text not null default 'aberto' check (estado in ('aberto','respondido','fechado')),
  criado timestamptz not null default now(), mexido timestamptz not null default now(), novo boolean not null default false
);
create index if not exists chamados_uid on rz.chamados (uid);
create table if not exists rz.mensagens (id bigint generated always as identity primary key, chamado bigint not null references rz.chamados(id) on delete cascade, dono boolean not null, texto text not null, em timestamptz not null default clock_timestamp());
create index if not exists mensagens_chamado on rz.mensagens (chamado, em);
create table if not exists rz.artigos (id bigint generated always as identity primary key, titulo text not null, texto text not null, tema text not null default 'Geral', ordem int not null default 0, publicado boolean not null default true, na_venda boolean not null default false, sim int not null default 0, nao int not null default 0);
create table if not exists rz.votos (uid uuid not null references rz.contas(id) on delete cascade, artigo bigint not null references rz.artigos(id) on delete cascade, util boolean not null, primary key (uid, artigo));
create index if not exists votos_artigo on rz.votos (artigo);
create table if not exists rz.avisos (id bigint generated always as identity primary key, titulo text not null, texto text not null default '', para text not null default 'todos' check (para in ('todos','teste','pagantes')), criado timestamptz not null default now(), ate timestamptz not null);
create table if not exists rz.links (origem text primary key check (origem ~ '^[a-z0-9-]{2,40}$'), nome text not null, canal text not null default 'Outro', custo numeric(10,2) not null default 0, criado timestamptz not null default now());
-- Opinião de quem usa. Só vai para a página de venda com a autorização da pessoa (pode) e a aprovação de quem administra (no_ar).
create table if not exists rz.opinioes (uid uuid primary key references rz.contas(id) on delete cascade, nota int not null check (nota between 1 and 5), texto text not null default '', nome text not null default '', de text not null default '', pode boolean not null default false, no_ar boolean not null default false, em timestamptz not null default now());
create table if not exists rz.visitas (dia date not null, origem text not null, n int not null default 0, primary key (dia, origem));
create table if not exists rz.ajustes (k text primary key, v jsonb not null);
create table if not exists rz.registro (id bigint generated always as identity primary key, dono uuid, alvo uuid, acao text not null, detalhe text not null default '', em timestamptz not null default now());
create index if not exists registro_alvo on rz.registro (alvo, em);

do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'rz' loop execute format('alter table rz.%I enable row level security', t); end loop;
end $$;

insert into rz.ajustes values
  ('regras', '{"dias_teste":7,"aparelhos":3,"mb":40}'),
  ('planos', '{"mensal":{"preco":19.90,"link":""},"anual":{"preco":119.00,"link":""}}'),
  ('contato', '{"email":"","zap":"","prazo":"1 dia útil","vendedor":"","documento":"","endereco":"","hospedagem":"","correio":"","pagamento":"","revisado":false}')
on conflict do nothing;

insert into rz.artigos (titulo, texto, ordem, na_venda) select * from (values
  ('Por onde eu começo?', 'Abra Guia, no menu. São sete passos curtos, um por dia, e o app marca sozinho o que você já fez.' || chr(10) || 'Se só tiver três minutos, traga a última fatura do cartão: você vê quanto dos próximos meses já está comprometido.' || chr(10) || 'No mesmo lugar estão o passo a passo do celular e do computador, o manual em PDF, as folhas para imprimir e o calendário de parede.', -1, false),
  ('Como trago minha agenda do celular ou do Google?', 'Abra Agendas, no menu, e escolha o arquivo. No Google Agenda, pelo computador: Configurações, Importar e exportar, Exportar. Vem um .zip com todas as agendas; traga do jeito que veio. No Outlook e na Apple, traga o arquivo .ics.' || chr(10) || 'O app só lê a agenda, nunca muda nada nela. Para atualizar, traga o arquivo de novo: nada se repete.', 0, true),
  ('Preciso instalar alguma coisa?', 'Não. O Realizário abre no navegador do celular e do computador.' || chr(10) || 'Para abrir como um aplicativo: no iPhone, toque em Compartilhar e em Adicionar à Tela de Início. No Android, abra o menu do Chrome e toque em Adicionar à tela inicial.' || chr(10) || 'Depois do primeiro acesso, ele abre também sem internet. O que você mudar fica no aparelho e vai para a sua conta quando a conexão voltar.', 1, true),
  ('O app conecta no meu banco?', 'Não. Você baixa o extrato no site ou no app do banco, em OFX, CSV ou PDF, e abre Trazer de fora. O arquivo é lido no seu aparelho e você confere cada item antes de salvar. Nunca pedimos senha de banco.', 2, true),
  ('Alguém vê o que eu escrevo?', 'A equipe vê seu cadastro, os dias de uso e os pagamentos. O que você escreve no plano não aparece no nosso painel. Se precisar de ajuda com algo da tela, conte o que aparece.', 3, true),
  ('Posso usar em mais de um aparelho?', 'Pode. Entre com o mesmo e-mail e senha. Existe um limite de aparelhos ao mesmo tempo, que aparece em Minha conta. Ao passar dele, o aparelho que está parado há mais tempo sai.' || chr(10) || 'A conta é individual: cada pessoa precisa da sua.', 4, true),
  ('O que acontece quando o teste acaba?', 'Seus dados continuam guardados. Você ainda vê e baixa tudo, e volta a editar assim que assinar um plano.', 5, true),
  ('Como cancelo ou peço meu dinheiro de volta?', 'Para não renovar, abra Minha conta e toque em Cancelar renovação. Você usa até o fim do período pago.' || chr(10) || 'Para desistir da compra em até 7 dias, escreva para a gente aqui em Ajuda, com o assunto Pagamento. Devolvemos o valor todo.', 6, true),
  ('Paguei e o acesso não foi liberado', 'O acesso é liberado pelo e-mail usado no pagamento. Confira se é o mesmo que aparece em Minha conta e toque em Já paguei, atualizar. Pagamento por boleto pode levar até 3 dias úteis. Se continuar igual, escreva para a gente com a data e a forma de pagamento.', 7, false),
  ('Como coloco os feriados da minha cidade?', 'Abra Feriados, no menu, e escolha a cidade onde você mora ou trabalha. Em cerca de um terço das cidades ainda não temos os feriados municipais: o app avisa, e você inclui o aniversário da cidade e o padroeiro na mesma tela. Decretos municipais mudam, então vale confirmar com a prefeitura.', 8, false),
  ('Apaguei algo sem querer', 'Logo depois de apagar aparece o botão Desfazer, por alguns segundos. Depois disso, só um backup traz de volta: em Ajustes, toque em Restaurar backup. Vale baixar um de vez em quando.', 9, false),
  ('Como funcionam as sugestões de férias?', 'Abra Ano e toque em Férias. Diga quantos dias você tem e se quer dividir. O app cruza com os feriados da sua cidade e mostra onde eles rendem mais. Toque em Marcar no meu ano para guardar.' || chr(10) || 'São sugestões. Na CLT, quem define a data é a empresa, e a convenção da sua categoria pode ter outras regras.', 10, false),
  ('Como trazer a fatura do cartão?', 'Baixe a fatura em PDF no site do banco. No app, abra Trazer de fora, no menu, e escolha o arquivo. Pode escolher várias faturas de uma vez, de cartões diferentes, e o extrato junto. O app separa as compras, soma por cartão e confere com o total de cada fatura.' || chr(10) || 'O pagamento da fatura que aparece no extrato não conta duas vezes: quando a fatura chega, as compras entram no lugar dele.' || chr(10) || 'Se trouxe algo errado, abra Trazer de fora e toque em Apagar ao lado do arquivo.', 11, false),
  ('Como vejo o que já está comprometido nos próximos meses?', 'Abra Dinheiro e veja Próximos meses: parcelas, contas com vencimento e pagamentos agendados. Toque em um mês para ver cada item. Em Parcelas, troque o mês para ver qual parcela cai nele e quantas ainda faltam. Toque na compra para ver todas.' || chr(10) || 'O extrato da conta mostra parcelas de empréstimo e financiamento. As parcelas do cartão estão na fatura: traga as duas. Com dois ou três meses de extrato, o app também reconhece as contas que se repetem, e você marca quais valem.', 12, false),
  ('Por que o app fala em gastos sem previsão?', 'O app compara o mês só com o que você previu. Mercado, transporte e lazer aparecem à parte até você dizer quanto costuma gastar com eles.' || chr(10) || 'Em Dinheiro, toque em Prever o dia a dia. O app sugere valores pelo que você já gastou, e você ajusta.', 13, false),
  ('Como passo o plano para o próximo ano?', 'A partir de novembro, a tela Hoje convida a preparar o ano seguinte. Escolha o que continua: salário, contas e metas em aberto. O app muda de ano sozinho em 1º de janeiro, ou na hora, se você preferir.' || chr(10) || 'Nada sai do ano que passou. Para rever, troque o ano em Ajustes.', 14, false),
  ('Como recebo lembretes no celular?', 'Abra WhatsApp, no menu, e toque em Avisos no celular. Escolha o que quer lembrar: tarefas, contas, prazos, hábitos do dia, planejar a semana e fechar o mês. O app gera um arquivo de agenda, e os avisos tocam com o app fechado.' || chr(10) || 'O arquivo é uma foto do dia em que foi baixado. Quando você mudar algo, abra a mesma tela: ela mostra só o que mudou para baixar de novo.', 15, false),
  ('Como vejo o resumo do meu mês?', 'No começo de cada mês, a tela Hoje oferece o fechamento do mês que passou: quanto sobrou, os hábitos, as metas que andaram e o melhor dia. Para rever depois, abra Diário e toque em Meu mês. Meu ano mostra a retrospectiva.', 16, false),
  ('Posso colar uma lista com tudo misturado?', 'Pode. Abra Trazer de fora e cole. O app põe cada linha no lugar dela: tarefa, gasto, conta, prazo, meta, hábito ou lista. Antes de entrar, você confere e pode trocar o destino de cada uma.', 17, false)
) v where not exists (select 1 from rz.artigos);

-- ---------- peças internas ----------
create or replace function rz.hoje() returns date language sql stable set search_path = '' as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;
create or replace function rz.dia(t timestamptz) returns date language sql stable set search_path = '' as $$ select (t at time zone 'America/Sao_Paulo')::date $$;
create or replace function rz.erro(c text) returns void language plpgsql set search_path = '' as $$ begin raise exception '%', c using errcode = 'P0001'; end $$;
create or replace function rz.regra(c text) returns int language sql stable set search_path = '' as $$ select (v->>c)::int from rz.ajustes where k = 'regras' $$;

-- Quem pagou tem 3 dias de folga depois do vencimento, para dar tempo de o pagamento cair.
create or replace function rz.situacao(c rz.contas) returns text language sql stable set search_path = '' as $$
  select case when c.bloqueada_em is not null then 'bloqueada'
    when c.pago_ate + interval '3 days' >= now() then 'ativa'
    when c.cortesia_ate >= now() then 'cortesia'
    when c.teste_ate >= now() then 'teste'
    when c.pago_ate is not null then 'vencida' else 'encerrada' end $$;

create or replace function rz.sid() returns uuid language sql stable set search_path = '' as $$ select nullif(auth.jwt()->>'session_id','')::uuid $$;
-- Conta de quem pede, com o aparelho ainda válido.
create or replace function rz.eu() returns rz.contas language plpgsql stable set search_path = '' as $$
declare c rz.contas; begin
  if auth.uid() is null then perform rz.erro('sem_login'); end if;
  if not exists (select 1 from rz.sessoes s where s.sid = rz.sid() and s.uid = auth.uid() and s.fim is null) then perform rz.erro('sessao_encerrada'); end if;
  select * into c from rz.contas where id = auth.uid(); return c;
end $$;
create or replace function rz.dono() returns uuid language plpgsql stable set search_path = '' as $$
declare c rz.contas; begin
  c := rz.eu(); if not exists (select 1 from rz.donos d where d.id = c.id) then perform rz.erro('nao_permitido'); end if; return c.id;
end $$;
create or replace function rz.anota(alvo uuid, acao text, detalhe text) returns void language sql set search_path = '' as $$ insert into rz.registro (dono, alvo, acao, detalhe) values (auth.uid(), alvo, acao, coalesce(detalhe, '')) $$;
create or replace function rz.recalcula(u uuid) returns void language sql set search_path = '' as $$
  update rz.contas c set pago_ate = (select max(vale_ate) from rz.vendas where uid = u and estado = 'paga'),
    plano = (select plano from rz.vendas where uid = u and estado = 'paga' order by vale_ate desc limit 1) where c.id = u $$;

create or replace function rz.nova_conta() returns trigger language plpgsql security definer set search_path = '' as $$
declare o text; begin
  if tg_op = 'INSERT' then
    o := lower(coalesce(new.raw_user_meta_data->>'origem', '')); if o !~ '^[a-z0-9-]{2,40}$' then o := null; end if;
    insert into rz.contas (id, email, nome, teste_ate, origem) values (new.id, coalesce(new.email, ''), left(coalesce(new.raw_user_meta_data->>'nome', ''), 80), now() + make_interval(days => rz.regra('dias_teste')), o) on conflict (id) do nothing;
  else update rz.contas set email = coalesce(new.email, '') where id = new.id; end if;
  -- Quem pagou antes de criar a conta: a compra só gruda com o e-mail confirmado.
  if new.email_confirmed_at is not null and exists (select 1 from rz.vendas where uid is null and lower(email) = lower(new.email)) then
    update rz.vendas set uid = new.id where uid is null and lower(email) = lower(new.email); perform rz.recalcula(new.id);
  end if;
  return new;
end $$;
drop trigger if exists rz_conta on auth.users;
create trigger rz_conta after insert or update of email, email_confirmed_at on auth.users for each row execute function rz.nova_conta();

-- Porta única de toda venda, manual ou vinda da plataforma de pagamento. A mesma referência nunca conta duas vezes.
create or replace function rz.registra_venda(p jsonb) returns bigint language plpgsql security definer set search_path = '' as $$
declare u uuid; q timestamptz := coalesce((p->>'pago_em')::timestamptz, now()); base timestamptz; i bigint; e text := lower(trim(p->>'email')); passo interval; begin
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then perform rz.erro('email_invalido'); end if;
  passo := case p->>'plano' when 'anual' then interval '1 year' when 'mensal' then interval '1 month' end;
  if passo is null then perform rz.erro('plano_invalido'); end if;
  select c.id into u from rz.contas c join auth.users a on a.id = c.id where lower(c.email) = e and a.email_confirmed_at is not null for update of c;
  select max(vale_ate) into base from rz.vendas where estado = 'paga' and ((u is not null and uid = u) or (u is null and uid is null and lower(email) = e));
  insert into rz.vendas (ref, uid, email, plano, valor, liquido, meio, fonte, pago_em, vale_ate)
    values (p->>'ref', u, e, p->>'plano', (p->>'valor')::numeric, (p->>'liquido')::numeric, left(p->>'meio', 40), coalesce(p->>'fonte', 'manual'), q, greatest(coalesce(base, q), q) + passo)
    on conflict (ref) do nothing returning id into i;
  if i is not null and u is not null then perform rz.recalcula(u); update rz.contas set cancelou_em = null where id = u; end if;
  return i;
end $$;
create or replace function rz.muda_venda(p_ref text, p_estado text) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid; begin
  update rz.vendas set estado = p_estado, mudou_em = now() where ref = p_ref returning uid into u;
  if not found then perform rz.erro('venda_nao_encontrada'); end if;
  if u is not null then perform rz.recalcula(u); end if;
end $$;

-- ---------- quem usa o app ----------
create or replace function public.entrar(p_aparelho text default '') returns jsonb language plpgsql security definer set search_path = '' as $$
declare c rz.contas; s rz.sessoes; lim int := rz.regra('aparelhos'); d boolean; x uuid; begin
  if auth.uid() is null or rz.sid() is null then perform rz.erro('sem_login'); end if;
  select * into c from rz.contas where id = auth.uid() for update; if not found then perform rz.erro('sem_login'); end if;
  d := exists (select 1 from rz.donos where id = c.id);
  select * into s from rz.sessoes where sid = rz.sid();
  if s.fim is not null or (s.sid is not null and s.uid <> c.id) then perform rz.erro('sessao_encerrada'); end if;
  insert into rz.sessoes (sid, uid, aparelho) values (rz.sid(), c.id, left(p_aparelho, 60)) on conflict (sid) do update set visto = now();
  for x in select sid from rz.sessoes where uid = c.id and fim is null order by (sid = rz.sid()) desc, visto desc offset lim loop
    update rz.sessoes set fim = now(), motivo = 'limite' where sid = x; delete from auth.sessions where id = x;
  end loop;
  update rz.contas set visto_em = now() where id = c.id;
  insert into rz.uso (uid, dia) values (c.id, rz.hoje()) on conflict do nothing;
  return jsonb_build_object('id', c.id, 'nome', c.nome, 'email', c.email, 'dono', d, 'situacao', rz.situacao(c), 'teste_ate', c.teste_ate, 'pago_ate', c.pago_ate, 'cortesia_ate', c.cortesia_ate, 'plano', c.plano, 'cancelou_em', c.cancelou_em, 'aparelhos', lim,
    'planos', (select v from rz.ajustes where k = 'planos'), 'contato', (select v from rz.ajustes where k = 'contato'),
    'respostas', (select count(*) from rz.chamados where uid = c.id and novo),
    'avaliacao', (select jsonb_build_object('nota', nota, 'texto', texto, 'nome', nome, 'de', de, 'pode', pode) from rz.opinioes where uid = c.id),
    'avisos', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'titulo', titulo, 'texto', texto) order by criado desc) from rz.avisos where ate >= now() and (para = 'todos' or (para = 'teste' and rz.situacao(c) = 'teste') or (para = 'pagantes' and rz.situacao(c) = 'ativa'))), '[]'));
end $$;

create or replace function public.baixar(p_desde timestamptz default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare c rz.contas := rz.eu(); t timestamptz := clock_timestamp(); begin
  return jsonb_build_object('em', t, 'itens', coalesce((select jsonb_agg(jsonb_build_array(col, id, v, em)) from rz.dados where uid = c.id and case when p_desde is null then v is not null else em >= p_desde - interval '20 seconds' end), '[]'));
end $$;

-- Cada item é [coleção, id, valor, versão]. A versão é o "em" que o aparelho recebeu; se o item mudou depois dela, nada é gravado
-- e o valor atual volta em "conflitos", para o aparelho juntar as duas mudanças e mandar de novo. Sem o quarto campo, grava direto.
create or replace function public.salvar(p_itens jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare c rz.contas := rz.eu(); feitos int := 0; r record; e timestamptz; ok jsonb := '[]'; choque jsonb := '[]'; begin
  if rz.situacao(c) not in ('ativa','cortesia','teste') then perform rz.erro('sem_acesso'); end if;
  if jsonb_typeof(p_itens) is distinct from 'array' or jsonb_array_length(p_itens) > 200 then perform rz.erro('formato'); end if;
  if exists (select 1 from jsonb_array_elements(p_itens) x where jsonb_typeof(x) <> 'array' or coalesce(x->>0, '') not in ('settings','goals','habits','tasks','days','reviews','events','money','dreams','care','lists','vision','photos','agenda','spend')
    or coalesce(x->>1, '') !~ '^[\w-]{1,80}$' or coalesce(jsonb_typeof(x->2), 'x') not in ('object','null') or octet_length((x->2)::text) > 900000) then perform rz.erro('formato'); end if;
  if exists (select 1 from jsonb_array_elements(p_itens) x where jsonb_array_length(x) > 3 and x->>3 is not null and x->>3 !~ '^\d{4}-\d\d-\d\dT[\d:.]+([+-]\d\d:\d\d|Z)$') then perform rz.erro('formato'); end if;
  for r in select distinct on (x->>0, x->>1) x->>0 col, x->>1 id, nullif(x->2, 'null') v, case when x->2 = 'null' then 0 else octet_length((x->2)::text) end n, jsonb_array_length(x) < 4 livre, (x->>3)::timestamptz base
    from jsonb_array_elements(p_itens) with ordinality y(x, i) order by x->>0, x->>1, i desc loop
    update rz.dados d set v = r.v, n = r.n, em = clock_timestamp() where d.uid = c.id and d.col = r.col and d.id = r.id and (r.livre or d.em = r.base or (d.v is null and r.base is null)) returning d.em into e;
    if not found then insert into rz.dados as d (uid, col, id, v, n, em) values (c.id, r.col, r.id, r.v, r.n, clock_timestamp()) on conflict (uid, col, id) do nothing returning d.em into e; end if;
    if found then feitos := feitos + 1; ok := ok || jsonb_build_array(jsonb_build_array(r.col, r.id, e));
    else choque := choque || (select jsonb_build_array(jsonb_build_array(d.col, d.id, d.v, d.em)) from rz.dados d where d.uid = c.id and d.col = r.col and d.id = r.id); end if;
  end loop;
  if (select sum(n) from rz.dados where uid = c.id) > rz.regra('mb') * 1048576::bigint then perform rz.erro('cheio'); end if;
  insert into rz.uso (uid, dia, acoes) values (c.id, rz.hoje(), feitos) on conflict (uid, dia) do update set acoes = rz.uso.acoes + feitos;
  return jsonb_build_object('em', clock_timestamp(), 'itens', ok, 'conflitos', choque);
end $$;

create or replace function public.minha_conta() returns jsonb language plpgsql security definer set search_path = '' as $$
declare c rz.contas := rz.eu(); begin
  return jsonb_build_object(
    'sessoes', (select jsonb_agg(jsonb_build_object('sid', sid, 'aparelho', aparelho, 'visto', visto, 'este', sid = rz.sid()) order by (sid = rz.sid()) desc, visto desc) from rz.sessoes where uid = c.id and fim is null),
    'vendas', coalesce((select jsonb_agg(jsonb_build_object('plano', plano, 'valor', valor, 'estado', estado, 'em', pago_em, 'ate', vale_ate) order by pago_em desc) from rz.vendas where uid = c.id), '[]'));
end $$;
create or replace function public.mudar_nome(p_nome text) returns void language plpgsql security definer set search_path = '' as $$ declare c rz.contas := rz.eu(); begin update rz.contas set nome = left(trim(p_nome), 80) where id = c.id; end $$;
create or replace function public.sair_de(p_sid uuid) returns void language plpgsql security definer set search_path = '' as $$ declare c rz.contas := rz.eu(); begin
  update rz.sessoes set fim = now(), motivo = 'saiu' where sid = p_sid and uid = c.id and fim is null; if found then delete from auth.sessions where id = p_sid and user_id = c.id; end if; end $$;
create or replace function public.apagar_conta(p_email text) returns void language plpgsql security definer set search_path = '' as $$ declare c rz.contas := rz.eu(); begin
  if lower(trim(p_email)) is distinct from lower(c.email) then perform rz.erro('email_nao_confere'); end if;
  if exists (select 1 from rz.donos where id = c.id) then perform rz.erro('dono'); end if;
  perform rz.anota(null, 'conta_apagada', ''); delete from auth.users where id = c.id; end $$;

create or replace function public.novo_chamado(p_assunto text, p_texto text, p_tipo text default 'duvida') returns bigint language plpgsql security definer set search_path = '' as $$
declare c rz.contas := rz.eu(); i bigint; begin
  if length(trim(coalesce(p_texto, ''))) < 2 or length(p_texto) > 5000 or length(trim(coalesce(p_assunto, ''))) < 2 then perform rz.erro('formato'); end if;
  if (select count(*) from rz.chamados where uid = c.id and criado > now() - interval '1 day') >= 10 then perform rz.erro('muitos'); end if;
  insert into rz.chamados (uid, assunto, tipo) values (c.id, left(trim(p_assunto), 120), p_tipo) returning id into i;
  insert into rz.mensagens (chamado, dono, texto) values (i, false, trim(p_texto));
  if p_tipo = 'cancelamento' then update rz.contas set cancelou_em = now() where id = c.id; end if;
  return i;
end $$;
create or replace function public.meus_chamados() returns jsonb language plpgsql security definer set search_path = '' as $$ declare c rz.contas := rz.eu(); r jsonb; begin
  select coalesce(jsonb_agg(jsonb_build_object('id', h.id, 'assunto', assunto, 'tipo', tipo, 'estado', estado, 'mexido', mexido, 'novo', novo, 'msgs', (select jsonb_agg(jsonb_build_object('dono', m.dono, 'texto', m.texto, 'em', m.em) order by m.em) from rz.mensagens m where m.chamado = h.id)) order by mexido desc), '[]') into r from rz.chamados h where uid = c.id;
  return r; end $$;
create or replace function public.li_chamado(p_id bigint) returns void language plpgsql security definer set search_path = '' as $$ declare c rz.contas := rz.eu(); begin update rz.chamados set novo = false where id = p_id and uid = c.id; end $$;
create or replace function public.responder_chamado(p_id bigint, p_texto text) returns void language plpgsql security definer set search_path = '' as $$ declare c rz.contas := rz.eu(); begin
  if length(trim(coalesce(p_texto, ''))) < 1 or length(p_texto) > 5000 then perform rz.erro('formato'); end if;
  update rz.chamados set estado = 'aberto', mexido = now() where id = p_id and uid = c.id; if not found then perform rz.erro('nao_permitido'); end if;
  insert into rz.mensagens (chamado, dono, texto) values (p_id, false, trim(p_texto)); end $$;
create or replace function public.votar_artigo(p_id bigint, p_util boolean) returns void language plpgsql security definer set search_path = '' as $$ declare c rz.contas := rz.eu(); begin
  insert into rz.votos values (c.id, p_id, p_util) on conflict (uid, artigo) do update set util = excluded.util;
  update rz.artigos set sim = (select count(*) from rz.votos where artigo = p_id and util), nao = (select count(*) from rz.votos where artigo = p_id and not util) where id = p_id; end $$;

-- Mudar o texto ou retirar a autorização tira a opinião do ar até nova aprovação.
create or replace function public.avaliar(p_nota int, p_texto text default '', p_nome text default '', p_de text default '', p_pode boolean default false) returns void language plpgsql security definer set search_path = '' as $$ declare c rz.contas := rz.eu(); begin
  if p_nota is null or p_nota not between 1 and 5 or length(coalesce(p_texto, '')) > 500 then perform rz.erro('formato'); end if;
  insert into rz.opinioes as o (uid, nota, texto, nome, de, pode) values (c.id, p_nota, trim(coalesce(p_texto, '')), left(trim(coalesce(p_nome, '')), 40), left(trim(coalesce(p_de, '')), 60), coalesce(p_pode, false))
  on conflict (uid) do update set nota = excluded.nota, texto = excluded.texto, nome = excluded.nome, de = excluded.de, pode = excluded.pode, em = now(),
    no_ar = o.no_ar and excluded.pode and (o.nota, o.texto, o.nome, o.de) is not distinct from (excluded.nota, excluded.texto, excluded.nome, excluded.de); end $$;

-- ---------- abertas a quem ainda não entrou ----------
create or replace function public.artigos() returns jsonb language sql stable security definer set search_path = '' as $$ select coalesce(jsonb_agg(jsonb_build_object('id', id, 'titulo', titulo, 'texto', texto, 'tema', tema) order by ordem, id), '[]') from rz.artigos where publicado $$;
create or replace function public.vitrine() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('planos', (select v from rz.ajustes where k = 'planos'), 'dias_teste', rz.regra('dias_teste'), 'aparelhos', rz.regra('aparelhos'), 'contato', (select v - 'revisado' from rz.ajustes where k = 'contato'),
    'perguntas', coalesce((select jsonb_agg(jsonb_build_object('t', titulo, 'x', texto) order by ordem, id) from rz.artigos where publicado and na_venda), '[]'),
    'opinioes', coalesce((select jsonb_agg(jsonb_build_object('nota', nota, 'x', texto, 'nome', nome, 'de', de) order by em desc) from (select * from rz.opinioes where no_ar and pode order by em desc limit 12) o), '[]')) $$;
-- Conta uma visita. Só origens cadastradas têm linha própria; o resto cai em "direto".
create or replace function public.visita(p_origem text default null) returns void language sql security definer set search_path = '' as $$
  insert into rz.visitas values (rz.hoje(), coalesce((select origem from rz.links where origem = lower(p_origem)), 'direto'), 1) on conflict (dia, origem) do update set n = rz.visitas.n + 1 $$;

-- ---------- painel do dono ----------
create or replace function rz.ficha(c rz.contas) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', c.id, 'nome', c.nome, 'email', c.email, 'situacao', rz.situacao(c), 'criado', c.criado, 'visto', c.visto_em, 'teste_ate', c.teste_ate, 'pago_ate', c.pago_ate, 'cortesia_ate', c.cortesia_ate, 'plano', c.plano, 'cancelou', c.cancelou_em, 'origem', c.origem,
    'dias30', (select count(*) from rz.uso where uid = c.id and dia > rz.hoje() - 30), 'itens', (select count(*) from rz.dados where uid = c.id and v is not null),
    'trocas', (select count(*) from rz.sessoes where uid = c.id and motivo = 'limite' and fim > now() - interval '30 days'), 'dono', exists (select 1 from rz.donos where id = c.id)) $$;

create or replace function public.m_resumo(p_dias int default 30) returns jsonb language plpgsql security definer set search_path = '' as $$
declare h date := rz.hoje(); n int := least(greatest(p_dias, 7), 366); a date; b date; begin
  perform rz.dono(); a := h - n + 1; b := a - n;
  return (with ct as (select c.*, rz.situacao(c) s from rz.contas c where not exists (select 1 from rz.donos d where d.id = c.id)),
    vd as (select v.*, rz.dia(pago_em) d from rz.vendas v),
    ult as (select distinct on (uid) uid, valor, plano from rz.vendas where estado = 'paga' and uid is not null order by uid, vale_ate desc),
    novos as (select ct.*, exists (select 1 from rz.vendas v where v.uid = ct.id and v.estado = 'paga') pagou, (select count(*) from rz.uso u where u.uid = ct.id) dias from ct where rz.dia(criado) >= a)
  select jsonb_build_object('dias', n, 'de', a,
    'situacoes', (select coalesce(jsonb_object_agg(s, q), '{}') from (select s, count(*) q from ct group by s) z),
    'mrr', (select coalesce(round(sum(case ult.plano when 'anual' then ult.valor / 12 else ult.valor end), 2), 0) from ult join ct on ct.id = ult.uid where ct.s = 'ativa'),
    'receita', (select coalesce(sum(valor), 0) from vd where estado = 'paga' and d >= a), 'receita_antes', (select coalesce(sum(valor), 0) from vd where estado = 'paga' and d >= b and d < a),
    'liquido', (select sum(liquido) from vd where estado = 'paga' and d >= a), 'vendas', (select count(*) from vd where estado = 'paga' and d >= a), 'estornos', (select count(*) from vd where estado <> 'paga' and rz.dia(mudou_em) >= a),
    'novos', (select count(*) from novos), 'novos_antes', (select count(*) from ct where rz.dia(criado) >= b and rz.dia(criado) < a),
    'ativos7', (select count(distinct uid) from rz.uso join ct on ct.id = uid where dia > h - 7), 'ativos7_antes', (select count(distinct uid) from rz.uso join ct on ct.id = uid where dia > h - 14 and dia <= h - 7),
    'segunda', (select jsonb_build_array(count(*) filter (where exists (select 1 from rz.uso u where u.uid = ct.id and u.dia between rz.dia(ct.criado) + 7 and rz.dia(ct.criado) + 13)), count(*)) from ct where rz.dia(criado) between a - 14 and h - 14), -- quem voltou entre o 8º e o 14º dia de conta
    'sairam', (select count(*) from ct where (s = 'vencida' and rz.dia(pago_ate) >= a) or (s = 'ativa' and cancelou_em is not null and rz.dia(cancelou_em) >= a)),
    'testes_fim', (select count(*) from ct where teste_ate < now() and rz.dia(teste_ate) >= a), 'testes_pagos', (select count(*) from ct where teste_ate < now() and rz.dia(teste_ate) >= a and exists (select 1 from rz.vendas v where v.uid = ct.id and v.estado = 'paga')),
    'funil', (select jsonb_build_array((select coalesce(sum(v.n), 0) from rz.visitas v where dia >= a), count(*), count(*) filter (where dias >= 3), count(*) filter (where pagou)) from novos),
    'serie', (select jsonb_agg(jsonb_build_array(g.d::date, (select count(*) from novos where rz.dia(criado) = g.d::date), (select coalesce(sum(valor), 0) from vd where estado = 'paga' and vd.d = g.d::date)) order by g.d) from generate_series(a::timestamp, h::timestamp, interval '1 day') g(d)),
    'origens', (select coalesce(jsonb_agg(z order by z.receita desc, z.cadastros desc, z.visitas desc), '[]') from (select o.o origem, l.nome, l.canal, coalesce(l.custo, 0) custo, (select coalesce(sum(v.n), 0) from rz.visitas v where v.origem = o.o and dia >= a) visitas,
        (select count(*) from novos where coalesce(origem, 'direto') = o.o) cadastros, (select count(*) from novos where pagou and coalesce(origem, 'direto') = o.o) pagantes,
        (select coalesce(sum(vd.valor), 0) from vd join ct on ct.id = vd.uid where vd.estado = 'paga' and vd.d >= a and coalesce(ct.origem, 'direto') = o.o) receita
        from (select origem o from rz.links union select 'direto' union select origem from novos where origem is not null) o left join rz.links l on l.origem = o.o) z),
    'chamados', (select count(*) from rz.chamados where estado = 'aberto'), 'chamado_velho', (select min(mexido) from rz.chamados where estado = 'aberto'),
    'atencao', jsonb_build_object(
      'teste', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nome', nome, 'email', email, 'quando', teste_ate, 'dias', d) order by d desc, teste_ate), '[]') from (select id, nome, email, teste_ate, (select count(*) from rz.uso where uid = ct.id) d from ct where s = 'teste' and teste_ate < now() + interval '3 days' limit 20) z),
      'sumidos', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nome', nome, 'email', email, 'quando', visto_em) order by visto_em nulls first), '[]') from (select * from ct where s = 'ativa' and coalesce(visto_em, criado) < now() - interval '14 days' limit 20) z),
      'vencidos', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nome', nome, 'email', email, 'quando', pago_ate) order by pago_ate desc), '[]') from (select * from ct where pago_ate < now() and pago_ate > now() - interval '30 days' and bloqueada_em is null limit 20) z),
      'trocas', (select coalesce(jsonb_agg(z), '[]') from (select ct.id, nome, email, count(*) quantas from ct join rz.sessoes x on x.uid = ct.id and x.motivo = 'limite' and x.fim > now() - interval '30 days' group by ct.id, nome, email having count(*) >= 5 limit 20) z))));
end $$;

create or replace function public.m_pessoas(p_busca text default '', p_filtro text default '', p_pulo int default 0) returns jsonb language plpgsql security definer set search_path = '' as $$
declare q text := '%' || replace(replace(replace(lower(trim(coalesce(p_busca, ''))), '\', '\\'), '%', '\%'), '_', '\_') || '%'; begin
  perform rz.dono();
  return (with t as (select c from rz.contas c where (lower(c.nome) like q or lower(c.email) like q) and (coalesce(p_filtro, '') = '' or rz.situacao(c) = p_filtro))
    select jsonb_build_object('total', (select count(*) from t), 'linhas', coalesce((select jsonb_agg(rz.ficha(z.c) order by (z.c).criado desc) from (select c from t order by (c).criado desc limit 50 offset greatest(p_pulo, 0)) z), '[]')));
end $$;
create or replace function public.m_pessoa(p_id uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare c rz.contas; begin
  perform rz.dono(); select * into c from rz.contas where id = p_id; if not found then return null; end if;
  return rz.ficha(c) || jsonb_build_object('nota', c.nota,
    'uso', coalesce((select jsonb_agg(jsonb_build_array(dia, acoes) order by dia) from rz.uso where uid = p_id and dia > rz.hoje() - 30), '[]'),
    'sessoes', coalesce((select jsonb_agg(jsonb_build_object('sid', sid, 'aparelho', aparelho, 'visto', visto) order by visto desc) from rz.sessoes where uid = p_id and fim is null), '[]'),
    'vendas', coalesce((select jsonb_agg(to_jsonb(v) order by pago_em desc) from rz.vendas v where uid = p_id), '[]'),
    'chamados', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'assunto', assunto, 'estado', estado, 'mexido', mexido) order by mexido desc) from rz.chamados where uid = p_id), '[]'),
    'registro', coalesce((select jsonb_agg(jsonb_build_object('acao', acao, 'detalhe', detalhe, 'em', em) order by em desc) from rz.registro where alvo = p_id), '[]'));
end $$;
create or replace function public.m_ajustar(p_id uuid, p_acao text, p_valor text default null) returns void language plpgsql security definer set search_path = '' as $$
declare s uuid; begin
  perform rz.dono(); if not exists (select 1 from rz.contas where id = p_id) then perform rz.erro('nao_encontrada'); end if;
  case p_acao
    when 'teste' then update rz.contas set teste_ate = greatest(teste_ate, now()) + make_interval(days => least(greatest(p_valor::int, 1), 90)) where id = p_id;
    when 'cortesia' then update rz.contas set cortesia_ate = case when p_valor is null then null else now() + make_interval(days => least(greatest(p_valor::int, 1), 3650)) end where id = p_id;
    when 'bloquear' then if exists (select 1 from rz.donos where id = p_id) then perform rz.erro('dono'); end if; update rz.contas set bloqueada_em = now() where id = p_id;
    when 'liberar' then update rz.contas set bloqueada_em = null where id = p_id;
    when 'nota' then update rz.contas set nota = left(coalesce(p_valor, ''), 2000) where id = p_id;
    when 'desconectar' then for s in update rz.sessoes set fim = now(), motivo = 'painel' where uid = p_id and fim is null and sid <> rz.sid() returning sid loop delete from auth.sessions where id = s; end loop;
    else perform rz.erro('formato');
  end case;
  if p_acao <> 'nota' then perform rz.anota(p_id, p_acao, p_valor); end if;
end $$;

create or replace function public.m_vendas(p_mes text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare a date := (p_mes || '-01')::date; begin perform rz.dono();
  return jsonb_build_object('linhas', coalesce((select jsonb_agg(to_jsonb(v) || jsonb_build_object('nome', c.nome) order by v.pago_em desc) from rz.vendas v left join rz.contas c on c.id = v.uid where rz.dia(v.pago_em) >= a and rz.dia(v.pago_em) < a + interval '1 month'), '[]'),
    'meses', (select jsonb_agg(jsonb_build_array(to_char(g.m, 'YYYY-MM'), (select coalesce(sum(valor), 0) from rz.vendas where estado = 'paga' and date_trunc('month', pago_em at time zone 'America/Sao_Paulo') = g.m)) order by g.m) from generate_series(a - interval '5 months', a::timestamp, interval '1 month') g(m)));
end $$;
create or replace function public.m_venda_nova(p jsonb) returns bigint language plpgsql security definer set search_path = '' as $$ declare i bigint; begin perform rz.dono();
  if coalesce((p->>'valor')::numeric, -1) < 0 or (p->>'pago_em')::timestamptz > now() + interval '1 day' then perform rz.erro('formato'); end if;
  i := rz.registra_venda(p || jsonb_build_object('ref', 'manual-' || gen_random_uuid(), 'fonte', 'manual')); perform rz.anota((select uid from rz.vendas where id = i), 'venda', p->>'valor'); return i; end $$;
create or replace function public.m_venda_estado(p_id bigint, p_estado text) returns void language plpgsql security definer set search_path = '' as $$ declare v rz.vendas; begin perform rz.dono();
  select * into v from rz.vendas where id = p_id; if not found then perform rz.erro('venda_nao_encontrada'); end if; perform rz.muda_venda(v.ref, p_estado); perform rz.anota(v.uid, 'venda_' || p_estado, v.valor::text); end $$;

create or replace function public.m_chamados(p_estado text default 'aberto') returns jsonb language plpgsql security definer set search_path = '' as $$ begin perform rz.dono();
  return jsonb_build_object('conta', (select jsonb_build_object('aberto', count(*) filter (where estado = 'aberto'), 'respondido', count(*) filter (where estado = 'respondido'), 'fechado', count(*) filter (where estado = 'fechado')) from rz.chamados),
    'linhas', coalesce((select jsonb_agg(z order by case when p_estado = 'aberto' then z.mexido end asc, z.mexido desc) from (select h.id, h.assunto, h.tipo, h.estado, h.mexido, h.criado, c.id pessoa, c.nome, c.email, rz.situacao(c) situacao, (select left(texto, 160) from rz.mensagens where chamado = h.id order by em desc limit 1) ultima from rz.chamados h join rz.contas c on c.id = h.uid where h.estado = p_estado order by h.mexido desc limit 100) z), '[]')); end $$;
create or replace function public.m_chamado(p_id bigint) returns jsonb language plpgsql security definer set search_path = '' as $$ begin perform rz.dono();
  return (select jsonb_build_object('id', h.id, 'assunto', h.assunto, 'tipo', h.tipo, 'estado', h.estado, 'pessoa', rz.ficha(c), 'msgs', (select jsonb_agg(jsonb_build_object('dono', dono, 'texto', texto, 'em', em) order by em) from rz.mensagens where chamado = h.id)) from rz.chamados h join rz.contas c on c.id = h.uid where h.id = p_id); end $$;
create or replace function public.m_responder(p_id bigint, p_texto text default null, p_fechar boolean default false) returns void language plpgsql security definer set search_path = '' as $$ declare t text := trim(coalesce(p_texto, '')); begin perform rz.dono();
  if t = '' and not p_fechar then perform rz.erro('formato'); end if;
  update rz.chamados set estado = case when p_fechar then 'fechado' else 'respondido' end, mexido = now(), novo = novo or t <> '' where id = p_id; if not found then perform rz.erro('nao_encontrada'); end if;
  if t <> '' then insert into rz.mensagens (chamado, dono, texto) values (p_id, true, left(t, 5000)); end if; end $$;

create or replace function public.m_conteudo() returns jsonb language plpgsql security definer set search_path = '' as $$ begin perform rz.dono();
  return jsonb_build_object('artigos', coalesce((select jsonb_agg(to_jsonb(a) order by ordem, id) from rz.artigos a), '[]'), 'avisos', coalesce((select jsonb_agg(to_jsonb(a) order by criado desc) from rz.avisos a), '[]'), 'links', coalesce((select jsonb_agg(to_jsonb(l) order by criado desc) from rz.links l), '[]'), 'ajustes', (select jsonb_object_agg(k, v) from rz.ajustes)); end $$;
-- Quem comprou nos últimos 45 dias, com o que já usou, e o que as pessoas disseram.
create or replace function public.m_boas() returns jsonb language plpgsql security definer set search_path = '' as $$ begin perform rz.dono();
  return jsonb_build_object(
    'novos', coalesce((select jsonb_agg(z order by z.desde desc) from (
      select c.id, coalesce(nullif(c.nome, ''), v.email) nome, v.email, v.desde, v.plano, c.visto_em visto, (select count(*) from rz.uso u where u.uid = c.id and u.dia >= rz.dia(v.desde)) dias, (select count(*) from rz.dados d where d.uid = c.id and d.v is not null) itens
      from (select lower(email) email, min(pago_em) desde, (array_agg(plano order by pago_em desc))[1] plano, (array_agg(uid) filter (where uid is not null))[1] uid from rz.vendas where estado = 'paga' group by lower(email)) v
      left join rz.contas c on c.id = v.uid where v.desde > now() - interval '45 days' limit 300) z), '[]'),
    'opinioes', coalesce((select jsonb_agg(jsonb_build_object('uid', o.uid, 'nota', o.nota, 'texto', o.texto, 'nome', o.nome, 'de', o.de, 'pode', o.pode, 'no_ar', o.no_ar, 'em', o.em, 'conta', c.nome, 'email', c.email) order by o.em desc) from (select * from rz.opinioes order by em desc limit 200) o join rz.contas c on c.id = o.uid), '[]')); end $$;
create or replace function public.m_salvar(p_que text, p jsonb) returns void language plpgsql security definer set search_path = '' as $$ begin perform rz.dono();
  case p_que
    when 'artigo' then
      if length(trim(coalesce(p->>'titulo', ''))) < 2 then perform rz.erro('formato'); end if;
      if p ? 'id' then update rz.artigos set titulo = left(p->>'titulo', 160), texto = left(coalesce(p->>'texto', ''), 8000), tema = left(coalesce(nullif(p->>'tema', ''), 'Geral'), 40), ordem = coalesce((p->>'ordem')::int, 0), publicado = coalesce((p->>'publicado')::boolean, true), na_venda = coalesce((p->>'na_venda')::boolean, false) where id = (p->>'id')::bigint;
      else insert into rz.artigos (titulo, texto, tema, ordem, publicado, na_venda) values (left(p->>'titulo', 160), left(coalesce(p->>'texto', ''), 8000), left(coalesce(nullif(p->>'tema', ''), 'Geral'), 40), coalesce((p->>'ordem')::int, 0), coalesce((p->>'publicado')::boolean, true), coalesce((p->>'na_venda')::boolean, false)); end if;
    when 'aviso' then insert into rz.avisos (titulo, texto, para, ate) values (left(p->>'titulo', 120), left(coalesce(p->>'texto', ''), 600), p->>'para', now() + make_interval(days => least(greatest((p->>'dias')::int, 1), 60)));
    when 'opiniao' then update rz.opinioes set no_ar = coalesce((p->>'no_ar')::boolean, false) where uid = (p->>'uid')::uuid and (pode or not coalesce((p->>'no_ar')::boolean, false)); if not found then perform rz.erro('nao_permitido'); end if; perform rz.anota((p->>'uid')::uuid, 'opiniao', p->>'no_ar');
    when 'link' then insert into rz.links (origem, nome, canal, custo) values (p->>'origem', left(p->>'nome', 80), left(p->>'canal', 40), coalesce((p->>'custo')::numeric, 0)) on conflict (origem) do update set nome = excluded.nome, canal = excluded.canal, custo = excluded.custo;
    when 'planos' then
      if (p#>>'{mensal,preco}')::numeric is null or (p#>>'{anual,preco}')::numeric is null or least((p#>>'{mensal,preco}')::numeric, (p#>>'{anual,preco}')::numeric) <= 0 or coalesce(p#>>'{mensal,link}', '') !~ '^(https://\S+)?$' or coalesce(p#>>'{anual,link}', '') !~ '^(https://\S+)?$' then perform rz.erro('formato'); end if;
      update rz.ajustes set v = p where k = 'planos'; perform rz.anota(null, 'planos', p::text);
    when 'regras' then
      if coalesce((p->>'dias_teste')::int, -1) not between 0 and 90 or coalesce((p->>'aparelhos')::int, 0) not between 1 and 20 then perform rz.erro('formato'); end if;
      update rz.ajustes set v = v || jsonb_build_object('dias_teste', (p->>'dias_teste')::int, 'aparelhos', (p->>'aparelhos')::int) where k = 'regras'; perform rz.anota(null, 'regras', p::text);
    when 'contato' then update rz.ajustes set v = p where k = 'contato';
    else perform rz.erro('formato');
  end case; end $$;
create or replace function public.m_apagar(p_que text, p_id text) returns void language plpgsql security definer set search_path = '' as $$ begin perform rz.dono();
  case p_que when 'artigo' then delete from rz.artigos where id = p_id::bigint; when 'aviso' then delete from rz.avisos where id = p_id::bigint; when 'link' then delete from rz.links where origem = p_id; else perform rz.erro('formato'); end case; end $$;

-- ---------- quem pode chamar o quê ----------
do $$ declare f record; begin
  for f in select p.oid::regprocedure::text s, n.nspname e, p.proname o from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'rz' or (n.nspname = 'public' and p.proname in ('entrar','baixar','salvar','minha_conta','mudar_nome','sair_de','apagar_conta','novo_chamado','meus_chamados','li_chamado','responder_chamado','votar_artigo','avaliar','m_boas','artigos','vitrine','visita','m_resumo','m_pessoas','m_pessoa','m_ajustar','m_vendas','m_venda_nova','m_venda_estado','m_chamados','m_chamado','m_responder','m_conteudo','m_salvar','m_apagar')) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
    if f.e = 'public' then execute format('grant execute on function %s to authenticated', f.s); end if;
    if f.o in ('artigos','vitrine','visita') then execute format('grant execute on function %s to anon', f.s); end if;
  end loop;
end $$;
grant usage on schema rz to service_role;
grant execute on function rz.registra_venda(jsonb), rz.muda_venda(text, text) to service_role;
