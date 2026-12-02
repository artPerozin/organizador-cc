-- Organizador CC: um registro por conta, com o estado do app em JSON.
-- Cole no SQL Editor do Supabase e execute uma vez.
create table if not exists public.estado_usuario (
  user_id uuid primary key references auth.users(id) on delete cascade,
  estado jsonb not null,
  atualizado_em timestamptz not null default now()
);

-- Projetos novos não dão acesso automático às tabelas: só contas logadas (authenticated) podem usá-la; anon não.
grant select, insert, update, delete on public.estado_usuario to authenticated;

-- RLS é o que protege os dados: sem estas políticas a chave pública (anon) não enxerga nada.
alter table public.estado_usuario enable row level security;

create policy "dono le"        on public.estado_usuario for select using (auth.uid() = user_id);
create policy "dono insere"    on public.estado_usuario for insert with check (auth.uid() = user_id);
create policy "dono atualiza"  on public.estado_usuario for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "dono apaga"     on public.estado_usuario for delete using (auth.uid() = user_id);
