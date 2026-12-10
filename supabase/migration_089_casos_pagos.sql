-- migration_089: faturas pagas da tela Casos (10/12/2026, pedido do Brayan).
-- Todo caso que o BKO marca como "Pagou no PIX" ou "Pagou no boleto" fica
-- salvo aqui (não apaga sozinho), pra ver depois na tela "Faturas pagas".
-- Só a função sheets-faturas grava. Rode no SQL Editor do Supabase.
-- Seguro rodar mais de uma vez.

create table if not exists public.casos_pagos (
  id bigserial primary key,
  custcode text not null,
  vencimento text not null default '',
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  user_id uuid references auth.users (id) on delete set null,
  bko_nome text,
  forma text,          -- PIX ou BOLETO
  situacao text,       -- texto que foi pra planilha (ex.: FATURA PAGA VIA PIX)
  cliente text,
  cnpj text,
  telefone text,
  valor text,
  linha int,
  aba text,
  unique (custcode, vencimento)
);
create index if not exists casos_pagos_criado on public.casos_pagos (criado_em desc);

alter table public.casos_pagos enable row level security;
drop policy if exists casos_pagos_select on public.casos_pagos;
create policy casos_pagos_select on public.casos_pagos
  for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('supervisor', 'lider')));

notify pgrst, 'reload schema';

-- Confere: tem que mostrar 0 (tabela criada e vazia).
select count(*) as faturas_pagas from public.casos_pagos;
