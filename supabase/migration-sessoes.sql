-- Registro de sessões/acessos exibido no Perfil.
-- Uma linha por sessão de login (user_id = sub do Google).
-- Execute no SQL Editor do Supabase (projeto fowgreliqxqcnufgxroi).
-- Idempotente: pode rodar de novo.

create table if not exists public.sessoes_acesso (
  user_id text not null,
  sessao_id text not null,
  aplicativo text not null default 'navegador' check (aplicativo in ('navegador', 'pwa')),
  navegador text,
  sistema text,
  tipo_aparelho text,
  rotulo text,
  user_agent text,
  ip text,
  cidade text,
  regiao text,
  pais text,
  created_at timestamptz not null default now(),
  ultimo_acesso_em timestamptz not null default now(),
  primary key (user_id, sessao_id)
);

create index if not exists sessoes_acesso_user_id_idx
  on public.sessoes_acesso (user_id, ultimo_acesso_em desc);

-- RLS ligado e sem políticas públicas: só o servidor (service role) acessa.
-- As rotas /api/data filtram pelo ID da conta Google da sessão.
alter table public.sessoes_acesso enable row level security;
