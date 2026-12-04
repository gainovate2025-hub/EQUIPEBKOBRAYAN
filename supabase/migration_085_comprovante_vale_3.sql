-- Comprovante de fatura passa a valer R$ 3 na comissão (pedido do Brayan
-- em 04/12/2026: "as comissões enviadas hoje, a partir de hoje, no BKO da
-- fatura só, valem 3 reais").
--   * conta a partir de 04/12/2026 (horário de São Paulo), inclusive os que
--     já foram enviados hoje antes desta migration: eles ganham +R$ 1;
--   * os de antes de 04/12 continuam valendo R$ 2;
--   * excluir desconta o que aquele comprovante valeu (R$ 3 ou R$ 2);
--   * contestação, reagendamento e portabilidade não mudam.
-- Rode no SQL Editor do Supabase. Seguro rodar mais de uma vez (o acerto
-- de hoje só é aplicado uma vez).

-- Quanto vale um comprovante, pelo dia em que passou a contar.
create or replace function public.valor_comprovante(p_contou_em timestamptz)
returns numeric
language sql
immutable
as $$
  select case when p_contou_em >= timestamptz '2026-12-04 00:00:00-03' then 3 else 2 end::numeric
$$;

-- 1) Acerto dos que já contaram hoje com R$ 2: +R$ 1 cada (uma vez só).
create table if not exists public.ajustes_aplicados (
  nome text primary key,
  aplicado_em timestamptz not null default now()
);
revoke all on public.ajustes_aplicados from anon, authenticated;

do $$
declare r record;
begin
  insert into public.ajustes_aplicados (nome) values ('comprovante_vale_3_hoje')
  on conflict (nome) do nothing;
  if not found then
    return;
  end if;
  for r in
    select user_id, count(*)::int as qtd
    from public.comprovantes_fatura
    where arquivo_path is not null
      and coalesce(comprovado_em, enviado_em) >= timestamptz '2026-12-04 00:00:00-03'
    group by user_id
  loop
    update public.performance
    set commission = commission + r.qtd,
        updated_at = now()
    where user_id = r.user_id;
  end loop;
end;
$$;

-- 2) Enviar comprovante (com arquivo): +1 fatura e +R$ 3.
create or replace function public.registrar_comprovante_fatura(
  p_arquivo_path text,
  p_arquivo_url text,
  p_observacao text default null,
  p_custcode text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if trim(coalesce(p_arquivo_path, '')) = '' or trim(coalesce(p_arquivo_url, '')) = '' then
    raise exception 'Arquivo do comprovante não encontrado.';
  end if;
  if trim(coalesce(p_custcode, '')) !~ '^\d+\.\d+$' then
    raise exception 'Preencha o CUSTCODE (ex: 7.2248162).';
  end if;
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'bko') then
    raise exception 'Só BKO pode enviar comprovante.';
  end if;
  if not exists (
    select 1 from storage.objects
    where bucket_id = 'comprovantes'
      and name = p_arquivo_path
      and (storage.foldername(name))[1] = auth.uid()::text
  ) then
    raise exception 'Arquivo do comprovante não encontrado. Envie o arquivo de novo.';
  end if;
  if exists (select 1 from public.comprovantes_fatura where arquivo_path = p_arquivo_path) then
    raise exception 'Esse comprovante já foi registrado.';
  end if;
  if p_arquivo_url not like '%/storage/v1/object/public/comprovantes/' || p_arquivo_path then
    raise exception 'Link do comprovante inválido.';
  end if;

  insert into public.comprovantes_fatura (user_id, arquivo_path, arquivo_url, observacao, custcode)
  values (
    auth.uid(), p_arquivo_path, p_arquivo_url,
    nullif(trim(coalesce(p_observacao, '')), ''),
    nullif(trim(coalesce(p_custcode, '')), '')
  );

  insert into public.performance (user_id) values (auth.uid())
  on conflict (user_id) do nothing;

  update public.performance
  set faturas_done = faturas_done + 1,
      commission = commission + public.valor_comprovante(now()),
      updated_at = now()
  where user_id = auth.uid();
end;
$$;

revoke execute on function public.registrar_comprovante_fatura(text, text, text, text) from public, anon;
grant execute on function public.registrar_comprovante_fatura(text, text, text, text) to authenticated;

-- 3) Anexar o comprovante num que estava aguardando: +1 fatura e +R$ 3.
create or replace function public.anexar_comprovante_fatura(
  p_id uuid,
  p_arquivo_path text,
  p_arquivo_url text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_dono uuid;
  v_path text;
begin
  select user_id, arquivo_path into v_dono, v_path
  from public.comprovantes_fatura where id = p_id;

  if v_dono is null then
    raise exception 'Esse registro não existe mais.';
  end if;
  if v_dono <> auth.uid() then
    raise exception 'Só quem enviou o CUSTCODE pode anexar o comprovante.';
  end if;
  if v_path is not null then
    raise exception 'Esse CUSTCODE já tem comprovante.';
  end if;
  if trim(coalesce(p_arquivo_path, '')) = '' or trim(coalesce(p_arquivo_url, '')) = '' then
    raise exception 'Arquivo do comprovante não encontrado.';
  end if;
  if not exists (
    select 1 from storage.objects
    where bucket_id = 'comprovantes'
      and name = p_arquivo_path
      and (storage.foldername(name))[1] = auth.uid()::text
  ) then
    raise exception 'Arquivo do comprovante não encontrado. Envie o arquivo de novo.';
  end if;
  if exists (select 1 from public.comprovantes_fatura where arquivo_path = p_arquivo_path) then
    raise exception 'Esse comprovante já foi registrado.';
  end if;
  if p_arquivo_url not like '%/storage/v1/object/public/comprovantes/' || p_arquivo_path then
    raise exception 'Link do comprovante inválido.';
  end if;

  update public.comprovantes_fatura
  set arquivo_path = p_arquivo_path,
      arquivo_url = p_arquivo_url,
      comprovado_em = now()
  where id = p_id and arquivo_path is null;

  insert into public.performance (user_id) values (auth.uid())
  on conflict (user_id) do nothing;

  update public.performance
  set faturas_done = faturas_done + 1,
      commission = commission + public.valor_comprovante(now()),
      updated_at = now()
  where user_id = auth.uid();
end;
$$;

revoke execute on function public.anexar_comprovante_fatura(uuid, text, text) from public, anon;
grant execute on function public.anexar_comprovante_fatura(uuid, text, text) to authenticated;

-- 4) Excluir: desconta o que cada comprovante valeu (aguardando não contou).
create or replace function public.excluir_comprovantes_fatura(p_ids uuid[])
returns setof text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_supervisor boolean;
  r record;
begin
  if auth.uid() is null then
    raise exception 'Faça login de novo.';
  end if;

  v_supervisor := exists (
    select 1 from public.profiles where id = auth.uid() and role in ('supervisor', 'lider')
  );

  if exists (
    select 1 from public.comprovantes_fatura
    where id = any(p_ids) and not v_supervisor and user_id <> auth.uid()
  ) then
    raise exception 'Você só pode excluir os seus próprios comprovantes.';
  end if;

  for r in
    select user_id, count(*)::int as qtd,
           sum(public.valor_comprovante(coalesce(comprovado_em, enviado_em))) as valor
    from public.comprovantes_fatura
    where id = any(p_ids) and arquivo_path is not null
    group by user_id
  loop
    update public.performance
    set faturas_done = greatest(faturas_done - r.qtd, 0),
        commission = greatest(commission - r.valor, 0),
        updated_at = now()
    where user_id = r.user_id;
  end loop;

  return query
    delete from public.comprovantes_fatura
    where id = any(p_ids)
    returning arquivo_path;
end;
$$;

revoke execute on function public.excluir_comprovantes_fatura(uuid[]) from public, anon;
grant execute on function public.excluir_comprovantes_fatura(uuid[]) to authenticated;

notify pgrst, 'reload schema';
