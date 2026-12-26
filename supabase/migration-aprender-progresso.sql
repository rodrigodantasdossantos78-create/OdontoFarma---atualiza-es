-- Progresso do Aprender sincronizado na conta (XP e etapas concluídas).
-- Uma linha por usuário (user_id = sub do Google); progresso em JSONB no
-- mesmo formato do aparelho (ver src/lib/trilha.ts).
-- Execute no SQL Editor do Supabase. Idempotente: pode rodar de novo.
-- Enquanto não rodar, o app continua funcionando com o progresso só no
-- aparelho (fallback local) e passa a sincronizar sozinho depois.

create table if not exists public.aprender_progresso (
  user_id text primary key,
  progresso jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- RLS ligado e sem políticas públicas: só o servidor (service role) acessa.
-- As rotas /api/data filtram pelo ID da conta Google da sessão.
alter table public.aprender_progresso enable row level security;
