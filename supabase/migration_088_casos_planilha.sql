-- migration_088: tela "Casos" (09/12/2026, pedido do Brayan).
-- O BKO trata os casos da planilha CONTROLE DE FATURAS pelo site:
--   * planilha de fatura = linhas que o filtro (visualização) da planilha mostra
--     (hoje "COBRANCA"); grava RESUMO DO ATENDIMENTO e OBS;
--   * planilha de contestação = as outras linhas da aba; grava DATA DO CONTATO,
--     BKO TRATANDO, ACAO, PROTOCOLO e OBS.
-- A planilha é sempre a mesma; o supervisor escolhe a aba e o nome do filtro.
-- Rode no SQL Editor do Supabase. Seguro rodar mais de uma vez.

alter table public.planilha_modulos_config
  drop constraint if exists planilha_modulos_config_modulo_check;
alter table public.planilha_modulos_config
  add constraint planilha_modulos_config_modulo_check
  check (modulo in ('fatura', 'contestacao', 'reagendamento', 'vendas', 'casos'));

alter table public.planilha_modulos_config
  add column if not exists filtro_nome text;

insert into public.planilha_modulos_config (modulo, aba_nome, filtro_nome, sheet_url)
values ('casos', 'SETM2M3', 'COBRANCA', '')
on conflict (modulo) do nothing;

notify pgrst, 'reload schema';

-- Confere: tem que aparecer a linha "casos" com SETM2M3 e COBRANCA.
select modulo, aba_nome, filtro_nome from public.planilha_modulos_config where modulo = 'casos';

-- Histórico dos casos (pedido do Brayan: "salvar o histórico por um mês").
-- Cada mudança feita pela tela Casos: quem, quando, qual caso, o que era e o
-- que ficou. Só a função sheets-faturas grava; mais de 30 dias é apagado
-- sozinho a cada gravação.
create table if not exists public.casos_historico (
  id bigserial primary key,
  criado_em timestamptz not null default now(),
  user_id uuid references auth.users (id) on delete set null,
  bko_nome text,
  aba text,
  tipo text,
  linha int,
  custcode text,
  campo text,
  antes text,
  depois text
);
create index if not exists casos_historico_custcode on public.casos_historico (custcode, criado_em desc);
create index if not exists casos_historico_criado on public.casos_historico (criado_em);

alter table public.casos_historico enable row level security;
drop policy if exists casos_historico_select on public.casos_historico;
create policy casos_historico_select on public.casos_historico
  for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('bko', 'supervisor', 'lider')));

notify pgrst, 'reload schema';
