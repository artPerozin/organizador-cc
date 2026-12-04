-- 001 — Base: um registro por conta com o estado do app em JSON, protegido por RLS.
-- Reexecutável: pode rodar de novo sem erro (em projeto novo ou no que já tinha o schema.sql antigo).
-- Rode no SQL Editor do Supabase, na ordem 001 → 002 → 003 (ver docs/LOGIN.md).

create table if not exists public.estado_usuario (
  user_id uuid primary key references auth.users(id) on delete cascade,
  estado jsonb not null,
  atualizado_em timestamptz not null default now()
);

-- Só contas logadas usam a tabela; a chave pública (anon) não enxerga nada.
alter table public.estado_usuario enable row level security;
revoke all on public.estado_usuario from anon;
grant select, insert, update, delete on public.estado_usuario to authenticated;

-- Cada conta só lê e escreve a própria linha. `(select auth.uid())` é avaliado uma vez por consulta.
drop policy if exists "dono le" on public.estado_usuario;
drop policy if exists "dono insere" on public.estado_usuario;
drop policy if exists "dono atualiza" on public.estado_usuario;
drop policy if exists "dono apaga" on public.estado_usuario;
create policy "dono le" on public.estado_usuario for select to authenticated using ((select auth.uid()) = user_id);
create policy "dono insere" on public.estado_usuario for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "dono atualiza" on public.estado_usuario for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "dono apaga" on public.estado_usuario for delete to authenticated using ((select auth.uid()) = user_id);
