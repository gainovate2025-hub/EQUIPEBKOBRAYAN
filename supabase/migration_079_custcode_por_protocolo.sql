-- migration_079: CustCode de contestação conta por PROTOCOLO (30/11/2026,
-- pedido do Brayan): "quero que eles contem o custcode por protocolo, então
-- aquela msg de esse custcode já foi enviado exclui ela, e só deixa a de
-- protocolo; dois BKO podem mandar o mesmo custcode mas tem que ser
-- protocolo diferente".
--  - Sai a trava "Esse CustCode já foi enviado".
--  - Entra a trava de protocolo: o mesmo protocolo não pode ser mandado duas
--    vezes (por ninguém). Espaços e maiúscula/minúscula não contam.
--  - Continua: protocolo obrigatório, formato do CustCode e só BKO manda.
--  - Envio marcado "Precisa refazer" não bloqueia (igual era antes).
-- Rode no SQL Editor do Supabase. Seguro rodar mais de uma vez.

create or replace function public.enviar_custcode_fatura(p_custcode text, p_protocolo text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text := public.normalizar_custcode(p_custcode);
  v_protocolo text := regexp_replace(coalesce(p_protocolo, ''), '\s', '', 'g');
  v_quem text;
  v_code_antes text;
begin
  if v_code = '' then
    raise exception 'Informe o CustCode.';
  end if;
  if v_code !~ '^[0-9]{1,2}\.[0-9]{7,8}$' then
    raise exception 'CustCode inválido. Digite no formato 7.2192123.';
  end if;
  if v_protocolo = '' then
    raise exception 'Informe o protocolo.';
  end if;
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'bko') then
    raise exception 'Só BKO pode mandar CustCode.';
  end if;

  -- Dois envios do mesmo protocolo ao mesmo tempo: um espera o outro.
  perform pg_advisory_xact_lock(hashtext('protocolo:' || upper(v_protocolo)));

  select coalesce(p.name, 'outro BKO'), f.custcode into v_quem, v_code_antes
  from public.fatura_custcodes f
  left join public.profiles p on p.id = f.bko_id
  where upper(regexp_replace(coalesce(f.protocolo, ''), '\s', '', 'g')) = upper(v_protocolo)
    and f.status <> 'refazer'
  order by f.enviado_em
  limit 1;
  if found then
    raise exception 'Esse protocolo já foi enviado (por %, no CustCode %). Não pode mandar o mesmo protocolo duas vezes.', v_quem, v_code_antes;
  end if;

  insert into public.fatura_custcodes (bko_id, custcode, protocolo)
  values (auth.uid(), v_code, v_protocolo);
end;
$$;

grant execute on function public.enviar_custcode_fatura(text, text) to authenticated;

notify pgrst, 'reload schema';
