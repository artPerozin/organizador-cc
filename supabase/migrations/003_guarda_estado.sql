-- 003 — Proteção no servidor (vale também para abas e versões antigas do app que você não controla). Reexecutável.
-- Requer a 002. Depois desta, um cliente que não envie `rev` (o app antigo, com upsert cego) não consegue mais gravar.

create or replace function public.guarda_estado() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- Concorrência otimista: toda atualização precisa partir da revisão atual.
  if new.rev is distinct from old.rev + 1 then
    raise exception 'conflito: rev % sobre %', new.rev, old.rev using errcode = '40001';
  end if;
  -- Nunca voltar o documento para uma versão de formato mais antiga (um app antigo apagaria campos novos).
  if coalesce((new.estado->>'v')::int, 0) < coalesce((old.estado->>'v')::int, 0) then
    raise exception 'versao_antiga' using errcode = '22023';
  end if;
  -- Ao mudar de versão de formato, guarda o documento anterior inteiro.
  if (new.estado->>'v') is distinct from (old.estado->>'v') then
    new.backup := old.estado;
  end if;
  new.atualizado_em := now(); -- relógio do servidor
  return new;
end $$;

drop trigger if exists guarda_estado on public.estado_usuario;
create trigger guarda_estado before update on public.estado_usuario
  for each row execute function public.guarda_estado();

-- "Apagar meus dados" (LGPD): apaga a conta de quem chama e, em cascata, a linha de dados. Nunca a de outra pessoa:
-- não recebe parâmetro, usa só auth.uid() do token. Se o Supabase não permitir apagar em auth.users,
-- a chamada falha inteira (nada é apagado) e o app cai para apagar só a linha de dados pela policy.
create or replace function public.apagar_minha_conta() returns void
language plpgsql security definer set search_path = '' as $$
declare
  eu uuid := auth.uid();
begin
  if eu is null then
    raise exception 'sem sessão' using errcode = '42501';
  end if;
  delete from public.estado_usuario where user_id = eu;
  delete from auth.users where id = eu;
end $$;

revoke all on function public.apagar_minha_conta() from public, anon;
grant execute on function public.apagar_minha_conta() to authenticated;
