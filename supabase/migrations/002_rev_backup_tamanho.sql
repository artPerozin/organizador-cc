-- 002 — Revisão para concorrência otimista, cópia de segurança e limite de tamanho. Só acrescenta; reexecutável.
-- O app grava `rev = rev lida + 1` com `where rev = rev lida`: se outro aparelho gravou antes, nada é sobrescrito
-- e o app trata como conflito. Sem esta coluna o app novo abre em "somente leitura" e pede esta migração.

alter table public.estado_usuario add column if not exists rev bigint not null default 0;
alter table public.estado_usuario add column if not exists backup jsonb; -- preenchido pelo trigger da 003

-- Até ~1 MB de JSON por conta (o uso previsto fica abaixo de 300 KB). `not valid`: não reavalia linhas antigas.
alter table public.estado_usuario drop constraint if exists estado_tamanho;
alter table public.estado_usuario add constraint estado_tamanho check (octet_length(estado::text) < 1000000) not valid;
