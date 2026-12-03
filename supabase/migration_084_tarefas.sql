-- Tarefas pessoais (03/12/2026). Cada um vê e mexe só nas próprias.
-- Rode no SQL Editor. Seguro rodar mais de uma vez.
create table if not exists public.tarefas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  texto text not null check (length(trim(texto)) between 1 and 300),
  prazo date,
  feita boolean not null default false,
  criado_em timestamptz not null default now()
);
create index if not exists tarefas_user_idx on public.tarefas (user_id);
alter table public.tarefas enable row level security;

drop policy if exists tarefas_proprias on public.tarefas;
create policy tarefas_proprias on public.tarefas
  for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

revoke all on public.tarefas from anon;
grant select, insert, update, delete on public.tarefas to authenticated;
grant all on public.tarefas to service_role;

notify pgrst, 'reload schema';
