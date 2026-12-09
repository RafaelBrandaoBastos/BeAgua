-- BeAgua: usuários no Supabase.
-- Como usar: Supabase > SQL Editor > New query > cole este arquivo inteiro > Run.
-- Pode rodar de novo sem problema (usa "if not exists" / "on conflict").
--
-- O login e a senha ficam no Supabase Auth (auth.users, senha com hash). Esta tabela guarda o resto do usuário.
-- Só o BACKEND (chave service_role) lê e escreve aqui: o navegador nunca fala direto com a tabela.

create extension if not exists citext;

create table if not exists public.usuarios (
  id                     uuid primary key references auth.users (id) on delete cascade,
  usuario                citext not null unique check (usuario ~ '^[A-Za-z0-9_.]{3,30}$'),  -- nome de usuário, sem diferenciar maiúsculas
  email                  text not null,
  avatar_url             text,                  -- foto de perfil (opcional), guardada no Storage
  chave_ia_cifrada       text,                  -- chave de IA do usuário, CIFRADA (AES-256-GCM) pelo backend; nunca em texto puro
  chave_ia_final         text,                  -- só os 4 últimos caracteres, para mostrar "••••abcd"
  chave_ia_atualizada_em timestamptz,
  criado_em              timestamptz not null default now()
);

-- Segurança em nível de linha: ligada e SEM políticas = ninguém com a chave "anon" ou de usuário logado lê ou escreve.
-- A chave service_role (só no backend) ignora o RLS.
alter table public.usuarios enable row level security;
revoke all on public.usuarios from anon, authenticated;

-- Fotos de perfil: pasta pública para leitura (a URL da foto é pública, mas só o backend grava), até 500 KB, só imagens.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatares', 'avatares', true, 512000, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- o backend acessa a tabela com a chave service_role
grant usage on schema public to service_role;
grant all on table public.usuarios to service_role;
