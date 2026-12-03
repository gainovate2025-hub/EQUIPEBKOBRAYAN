-- Relatório diário da equipe dentro do painel (03/12/2026).
-- Só supervisor e líder veem e editam, e só o da própria equipe.
-- Não mexe na comissão. Rode no SQL Editor. Seguro rodar mais de uma vez.
create table if not exists public.relatorios_equipe (
  team_id uuid not null references public.teams(id) on delete cascade,
  data date not null,
  importante text,
  observacoes text,
  minutos integer not null default 10 check (minutos > 0),
  imagem text check (length(imagem) < 1500000),
  linhas jsonb not null default '[]'::jsonb,
  atualizado_em timestamptz not null default now(),
  primary key (team_id, data)
);

alter table public.relatorios_equipe enable row level security;

drop policy if exists relatorios_equipe_tudo on public.relatorios_equipe;
create policy relatorios_equipe_tudo on public.relatorios_equipe
  for all to authenticated
  using (
    public.meu_papel() in ('supervisor', 'lider')
    and team_id = (select p.team_id from public.profiles p where p.id = auth.uid())
  )
  with check (
    public.meu_papel() in ('supervisor', 'lider')
    and team_id = (select p.team_id from public.profiles p where p.id = auth.uid())
  );

revoke all on public.relatorios_equipe from anon;
grant select, insert, update, delete on public.relatorios_equipe to authenticated;
grant all on public.relatorios_equipe to service_role;

notify pgrst, 'reload schema';
