-- migration_090: a lista de faturas pagas (migration_089) guarda também as
-- faturas CONTESTADAS da tela Casos (10/12/2026, pedido do Brayan).
-- Rode no SQL Editor do Supabase (depois da 089). Seguro rodar mais de uma vez.

alter table public.casos_pagos add column if not exists tipo text not null default 'paga'; -- paga | contestada
alter table public.casos_pagos add column if not exists protocolo text;

alter table public.casos_pagos drop constraint if exists casos_pagos_custcode_vencimento_key;
alter table public.casos_pagos drop constraint if exists casos_pagos_chave;
alter table public.casos_pagos add constraint casos_pagos_chave unique (custcode, vencimento, tipo);

notify pgrst, 'reload schema';

-- Confere: tem que mostrar as colunas tipo e protocolo.
select column_name from information_schema.columns
where table_schema = 'public' and table_name = 'casos_pagos' and column_name in ('tipo', 'protocolo');

-- "Pegar caso" (10/12): quem pegou e quando. O caso fica com o BKO por
-- 3 dias úteis; depois disso outro BKO pode pegar. Só a função grava.
create table if not exists public.casos_pegos (
  custcode text primary key,
  bko_nome text not null,
  user_id uuid references auth.users (id) on delete set null,
  pegou_em timestamptz not null default now()
);
alter table public.casos_pegos enable row level security;
drop policy if exists casos_pegos_select on public.casos_pegos;
create policy casos_pegos_select on public.casos_pegos
  for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('bko', 'supervisor', 'lider')));

notify pgrst, 'reload schema';
