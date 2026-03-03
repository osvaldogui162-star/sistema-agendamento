-- ============================================================================
-- TABELA DE CONFIGURAÇÕES DO TENANT
-- ============================================================================
-- Armazena todas as configurações específicas de cada barbearia
-- ============================================================================

create table if not exists public.tenant_settings (
  id uuid primary key default uuid_generate_v4(),
  tenant_id uuid not null references public.tenants(id) on delete cascade unique,
  
  -- Pagamento
  pagamento_antecipado boolean default false,
  
  -- Serviços
  duracao_padrao_minutos integer default 30,
  
  -- Limites
  limite_agendamentos_por_cliente integer default 2,
  
  -- Mensagens
  mensagem_agendamento_sucesso text,
  
  -- Horários de atendimento do estabelecimento (JSON)
  horarios_atendimento jsonb default '{
    "monday": {"enabled": true, "start": "09:00", "end": "18:00"},
    "tuesday": {"enabled": true, "start": "09:00", "end": "18:00"},
    "wednesday": {"enabled": true, "start": "09:00", "end": "18:00"},
    "thursday": {"enabled": true, "start": "09:00", "end": "18:00"},
    "friday": {"enabled": true, "start": "09:00", "end": "18:00"},
    "saturday": {"enabled": true, "start": "09:00", "end": "18:00"},
    "sunday": {"enabled": false, "start": "09:00", "end": "18:00"}
  }'::jsonb,
  
  -- Metadados
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Índice para performance
create index idx_tenant_settings_tenant_id on public.tenant_settings(tenant_id);

-- Habilitar RLS
alter table public.tenant_settings enable row level security;

-- Política: utilizadores podem ver configurações do seu tenant
create policy "Utilizadores podem ver configurações do seu tenant"
  on public.tenant_settings
  for select
  using (
    exists (
      select 1
      from public.tenant_users tu
      where tu.tenant_id = tenant_settings.tenant_id
        and tu.user_id = (select auth.uid())
        and tu.deleted_at is null
    )
  );

-- Política: utilizadores podem atualizar configurações do seu tenant (apenas owners/managers)
create policy "Owners e managers podem atualizar configurações"
  on public.tenant_settings
  for all
  using (
    exists (
      select 1
      from public.tenant_users tu
      where tu.tenant_id = tenant_settings.tenant_id
        and tu.user_id = (select auth.uid())
        and tu.papel in ('owner', 'manager')
        and tu.deleted_at is null
    )
  )
  with check (
    exists (
      select 1
      from public.tenant_users tu
      where tu.tenant_id = tenant_settings.tenant_id
        and tu.user_id = (select auth.uid())
        and tu.papel in ('owner', 'manager')
        and tu.deleted_at is null
    )
  );

-- Comentários
comment on table public.tenant_settings is 'Configurações específicas de cada barbearia';
comment on column public.tenant_settings.pagamento_antecipado is 'Se true, clientes devem pagar antes de agendar';
comment on column public.tenant_settings.duracao_padrao_minutos is 'Duração padrão dos serviços em minutos';
comment on column public.tenant_settings.limite_agendamentos_por_cliente is 'Máximo de agendamentos por cliente por dia';
comment on column public.tenant_settings.mensagem_agendamento_sucesso is 'Mensagem personalizada exibida após agendamento bem-sucedido';
comment on column public.tenant_settings.horarios_atendimento is 'Horários de funcionamento do estabelecimento em formato JSON';

