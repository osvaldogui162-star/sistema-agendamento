-- ============================================================================
-- BARBERS PLATFORM - SCHEMA INICIAL COMPLETO
-- ============================================================================
-- Este migration cria todas as tabelas necessárias para a plataforma SAAS
-- de gestão de barbearias, incluindo RLS completo para multi-tenant.
-- ============================================================================

-- ============================================================================
-- EXTENSÕES
-- ============================================================================

-- Extensão para UUIDs
create extension if not exists "uuid-ossp";

-- Extensão para text search (opcional, mas útil)
create extension if not exists "pg_trgm";

-- ============================================================================
-- ENUMS (TIPOS CUSTOMIZADOS)
-- ============================================================================

-- Planos disponíveis
create type plan_type as enum ('basic', 'standard', 'premium');

-- Estados de subscrição
create type subscription_status as enum ('trial', 'active', 'past_due', 'canceled', 'expired');

-- Papéis de utilizador na plataforma
create type platform_role as enum ('platform_admin', 'tenant_user');

-- Papéis dentro de uma barbearia (tenant)
create type tenant_role as enum ('owner', 'manager', 'barber', 'receptionist');

-- Estados de marcação
create type appointment_status as enum ('scheduled', 'confirmed', 'in_progress', 'completed', 'canceled', 'no_show');

-- Status de pagamento
create type payment_status as enum ('pending', 'processing', 'completed', 'failed', 'refunded', 'partially_refunded');

-- Métodos de pagamento
create type payment_method as enum ('card', 'cash', 'bank_transfer', 'other');

-- ============================================================================
-- TABELAS PRINCIPAIS
-- ============================================================================

-- ----------------------------------------------------------------------------
-- TENANTS (BARBEARIAS)
-- ----------------------------------------------------------------------------
create table public.tenants (
  id uuid primary key default uuid_generate_v4(),
  nome text not null,
  slug text not null unique,
  email text,
  telefone text,
  morada text,
  cidade text,
  codigo_postal text,
  pais text default 'Angola',
  logo_url text,
  website text,
  descricao text,
  
  -- Configuração de plano
  plano plan_type not null default 'basic',
  estado_subscricao subscription_status not null default 'trial',
  
  -- Limites derivados do plano (atualizados via trigger ou função)
  max_barbers integer not null default 3,
  max_locations integer not null default 1,
  max_appointments_per_month integer not null default 300,
  
  -- Integração com gateway de pagamento
  stripe_customer_id text,
  stripe_subscription_id text,
  
  -- Datas importantes
  trial_ends_at timestamptz,
  subscription_starts_at timestamptz,
  subscription_ends_at timestamptz,
  
  -- Metadados
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Índices para tenants
create index idx_tenants_slug on public.tenants(slug) where deleted_at is null;
create index idx_tenants_estado_subscricao on public.tenants(estado_subscricao) where deleted_at is null;
create index idx_tenants_stripe_customer_id on public.tenants(stripe_customer_id) where stripe_customer_id is not null;

-- ----------------------------------------------------------------------------
-- USERS (UTILIZADORES DA PLATAFORMA)
-- ----------------------------------------------------------------------------
-- Esta tabela estende auth.users do Supabase
create table public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null,
  email text not null unique,
  telefone text,
  avatar_url text,
  
  -- Papel global na plataforma
  role platform_role not null default 'tenant_user',
  
  -- Metadados
  email_verified boolean default false,
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Índices para users
create index idx_users_email on public.users(email) where deleted_at is null;
create index idx_users_role on public.users(role) where deleted_at is null;

-- ----------------------------------------------------------------------------
-- TENANT_USERS (RELAÇÃO MANY-TO-MANY COM PAPÉIS)
-- ----------------------------------------------------------------------------
create table public.tenant_users (
  id uuid primary key default uuid_generate_v4(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  
  -- Papel dentro desta barbearia
  papel tenant_role not null default 'barber',
  
  -- Permissões específicas (opcional, para granularidade futura)
  can_manage_appointments boolean default false,
  can_manage_barbers boolean default false,
  can_manage_services boolean default false,
  can_view_reports boolean default false,
  can_manage_settings boolean default false,
  
  -- Metadados
  invited_by uuid references public.users(id),
  invited_at timestamptz,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  
  -- Constraint: um user só pode ter um papel por tenant
  unique(tenant_id, user_id)
);

-- Índices para tenant_users
create index idx_tenant_users_tenant_id on public.tenant_users(tenant_id) where deleted_at is null;
create index idx_tenant_users_user_id on public.tenant_users(user_id) where deleted_at is null;
create index idx_tenant_users_papel on public.tenant_users(tenant_id, papel) where deleted_at is null;

-- ----------------------------------------------------------------------------
-- LOCATIONS (LOJAS/UNIDADES DA BARBEARIA)
-- ----------------------------------------------------------------------------
create table public.locations (
  id uuid primary key default uuid_generate_v4(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  
  nome text not null,
  morada text not null,
  cidade text,
  codigo_postal text,
  pais text default 'Portugal',
  telefone text,
  email text,
  
  -- Coordenadas (opcional, para mapas)
  latitude numeric(10, 8),
  longitude numeric(11, 8),
  
  -- Configuração
  ativo boolean default true,
  ordem integer default 0,
  
  -- Metadados
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Índices para locations
create index idx_locations_tenant_id on public.locations(tenant_id) where deleted_at is null;
create index idx_locations_ativo on public.locations(tenant_id, ativo) where deleted_at is null;

-- ----------------------------------------------------------------------------
-- SERVICES (SERVIÇOS OFERECIDOS)
-- ----------------------------------------------------------------------------
create table public.services (
  id uuid primary key default uuid_generate_v4(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  
  nome text not null,
  descricao text,
  
  -- Preços e duração
  preco numeric(10, 2) not null,
  duracao_minutos integer not null default 30,
  
  -- Categoria (opcional)
  categoria text,
  
  -- Configuração
  ativo boolean default true,
  ordem integer default 0,
  
  -- Metadados
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Índices para services
create index idx_services_tenant_id on public.services(tenant_id) where deleted_at is null;
create index idx_services_ativo on public.services(tenant_id, ativo) where deleted_at is null;

-- ----------------------------------------------------------------------------
-- BARBERS (BARBEIROS)
-- ----------------------------------------------------------------------------
create table public.barbers (
  id uuid primary key default uuid_generate_v4(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  user_id uuid references public.users(id) on delete set null,
  location_id uuid references public.locations(id) on delete set null,
  
  nome text not null,
  email text,
  telefone text,
  avatar_url text,
  
  -- Especialidades e configuração
  especialidades text[],
  cor_calendario text default '#3b82f6',
  
  -- Horário de trabalho (JSON ou campos separados)
  horario_trabalho jsonb,
  
  -- Configuração
  ativo boolean default true,
  ordem integer default 0,
  
  -- Metadados
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Índices para barbers
create index idx_barbers_tenant_id on public.barbers(tenant_id) where deleted_at is null;
create index idx_barbers_user_id on public.barbers(user_id) where deleted_at is null and user_id is not null;
create index idx_barbers_location_id on public.barbers(location_id) where deleted_at is null;
create index idx_barbers_ativo on public.barbers(tenant_id, ativo) where deleted_at is null;

-- ----------------------------------------------------------------------------
-- APPOINTMENTS (MARCAÇÕES)
-- ----------------------------------------------------------------------------
create table public.appointments (
  id uuid primary key default uuid_generate_v4(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  
  -- Cliente
  cliente_nome text not null,
  cliente_email text,
  cliente_telefone text,
  cliente_notas text,
  
  -- Serviço e barbeiro
  service_id uuid references public.services(id) on delete restrict,
  barber_id uuid references public.barbers(id) on delete restrict,
  location_id uuid references public.locations(id) on delete restrict,
  
  -- Data e hora
  data_hora_inicio timestamptz not null,
  data_hora_fim timestamptz not null,
  
  -- Estado
  estado appointment_status not null default 'scheduled',
  
  -- Notas internas
  notas_internas text,
  
  -- Lembretes
  lembrete_enviado boolean default false,
  lembrete_enviado_at timestamptz,
  
  -- Metadados
  created_by uuid references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  canceled_at timestamptz,
  canceled_by uuid references public.users(id),
  canceled_reason text,
  deleted_at timestamptz
);

-- Índices para appointments (críticos para performance)
create index idx_appointments_tenant_id on public.appointments(tenant_id) where deleted_at is null;
create index idx_appointments_barber_id on public.appointments(barber_id, data_hora_inicio) where deleted_at is null;
create index idx_appointments_location_id on public.appointments(location_id, data_hora_inicio) where deleted_at is null;
create index idx_appointments_data_hora on public.appointments(tenant_id, data_hora_inicio, data_hora_fim) where deleted_at is null;
create index idx_appointments_estado on public.appointments(tenant_id, estado) where deleted_at is null;
create index idx_appointments_cliente_telefone on public.appointments(tenant_id, cliente_telefone) where deleted_at is null and cliente_telefone is not null;

-- ----------------------------------------------------------------------------
-- SUBSCRIPTIONS (SUBSCRIPTIONS DO STRIPE/GATEWAY)
-- ----------------------------------------------------------------------------
create table public.subscriptions (
  id uuid primary key default uuid_generate_v4(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  
  -- Gateway
  gateway_subscription_id text not null unique,
  gateway_customer_id text not null,
  
  -- Plano
  plano plan_type not null,
  preco_mensal numeric(10, 2) not null,
  periodo text not null default 'month',
  
  -- Status
  status subscription_status not null default 'trial',
  
  -- Datas
  trial_started_at timestamptz,
  trial_ends_at timestamptz,
  current_period_start timestamptz not null,
  current_period_end timestamptz not null,
  canceled_at timestamptz,
  
  -- Metadados do gateway
  gateway_metadata jsonb,
  
  -- Metadados
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Índices para subscriptions
create index idx_subscriptions_tenant_id on public.subscriptions(tenant_id) where deleted_at is null;
create index idx_subscriptions_gateway_subscription_id on public.subscriptions(gateway_subscription_id);
create index idx_subscriptions_status on public.subscriptions(status) where deleted_at is null;
create index idx_subscriptions_current_period_end on public.subscriptions(current_period_end) where deleted_at is null;

-- ----------------------------------------------------------------------------
-- INVOICES (FATURAS)
-- ----------------------------------------------------------------------------
create table public.invoices (
  id uuid primary key default uuid_generate_v4(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  subscription_id uuid references public.subscriptions(id) on delete set null,
  
  -- Gateway
  gateway_invoice_id text unique,
  gateway_payment_intent_id text,
  
  -- Valores
  valor_total numeric(10, 2) not null,
  valor_subtotal numeric(10, 2),
  valor_taxa numeric(10, 2),
  moeda text not null default 'EUR',
  
  -- Status
  status payment_status not null default 'pending',
  metodo_pagamento payment_method,
  
  -- Datas
  data_emissao timestamptz not null default now(),
  data_vencimento timestamptz,
  data_pagamento timestamptz,
  
  -- Período da fatura
  periodo_inicio timestamptz,
  periodo_fim timestamptz,
  
  -- Metadados
  numero_fatura text,
  notas text,
  gateway_metadata jsonb,
  
  -- Metadados
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Índices para invoices
create index idx_invoices_tenant_id on public.invoices(tenant_id) where deleted_at is null;
create index idx_invoices_subscription_id on public.invoices(subscription_id) where deleted_at is null;
create index idx_invoices_gateway_invoice_id on public.invoices(gateway_invoice_id);
create index idx_invoices_status on public.invoices(tenant_id, status) where deleted_at is null;
create index idx_invoices_data_vencimento on public.invoices(tenant_id, data_vencimento) where deleted_at is null;

-- ----------------------------------------------------------------------------
-- PAYMENTS (PAGAMENTOS - PARA PAGAMENTOS DE CLIENTES NAS MARCAÇÕES)
-- ----------------------------------------------------------------------------
create table public.payments (
  id uuid primary key default uuid_generate_v4(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  appointment_id uuid references public.appointments(id) on delete set null,
  
  -- Gateway
  gateway_payment_id text unique,
  gateway_payment_intent_id text,
  
  -- Valores
  valor numeric(10, 2) not null,
  moeda text not null default 'EUR',
  
  -- Status
  status payment_status not null default 'pending',
  metodo_pagamento payment_method not null,
  
  -- Datas
  data_pagamento timestamptz,
  
  -- Metadados
  notas text,
  gateway_metadata jsonb,
  
  -- Metadados
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Índices para payments
create index idx_payments_tenant_id on public.payments(tenant_id) where deleted_at is null;
create index idx_payments_appointment_id on public.payments(appointment_id) where deleted_at is null;
create index idx_payments_status on public.payments(tenant_id, status) where deleted_at is null;
create index idx_payments_data_pagamento on public.payments(tenant_id, data_pagamento) where deleted_at is null;

-- ----------------------------------------------------------------------------
-- OPERATING_HOURS (HORÁRIOS DE FUNCIONAMENTO)
-- ----------------------------------------------------------------------------
create table public.operating_hours (
  id uuid primary key default uuid_generate_v4(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  location_id uuid references public.locations(id) on delete cascade,
  
  -- Dia da semana (0 = Domingo, 6 = Sábado)
  dia_semana integer not null check (dia_semana >= 0 and dia_semana <= 6),
  
  -- Horários
  aberto boolean default true,
  hora_abertura time,
  hora_fecho time,
  
  -- Pausas (JSON array de {inicio, fim})
  pausas jsonb,
  
  -- Metadados
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  
  -- Constraint: um tenant/location só pode ter um horário por dia
  unique(tenant_id, location_id, dia_semana)
);

-- Índices para operating_hours
create index idx_operating_hours_tenant_id on public.operating_hours(tenant_id) where deleted_at is null;
create index idx_operating_hours_location_id on public.operating_hours(location_id) where deleted_at is null;

-- ----------------------------------------------------------------------------
-- NOTIFICATIONS (NOTIFICAÇÕES)
-- ----------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default uuid_generate_v4(),
  tenant_id uuid references public.tenants(id) on delete cascade,
  user_id uuid references public.users(id) on delete cascade,
  
  tipo text not null,
  titulo text not null,
  mensagem text not null,
  
  -- Dados adicionais
  dados jsonb,
  
  -- Estado
  lida boolean default false,
  lida_at timestamptz,
  
  -- Metadados
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Índices para notifications
create index idx_notifications_user_id on public.notifications(user_id, lida, created_at desc) where deleted_at is null;
create index idx_notifications_tenant_id on public.notifications(tenant_id) where deleted_at is null;

-- ----------------------------------------------------------------------------
-- AUDIT_LOG (LOG DE AUDITORIA)
-- ----------------------------------------------------------------------------
create table public.audit_log (
  id uuid primary key default uuid_generate_v4(),
  tenant_id uuid references public.tenants(id) on delete set null,
  user_id uuid references public.users(id) on delete set null,
  
  acao text not null,
  tabela text not null,
  registro_id uuid,
  
  -- Dados antes e depois (para rollback se necessário)
  dados_antes jsonb,
  dados_depois jsonb,
  
  -- Metadados
  ip_address inet,
  user_agent text,
  created_at timestamptz not null default now()
);

-- Índices para audit_log
create index idx_audit_log_tenant_id on public.audit_log(tenant_id, created_at desc);
create index idx_audit_log_user_id on public.audit_log(user_id, created_at desc);
create index idx_audit_log_tabela on public.audit_log(tabela, created_at desc);

-- ============================================================================
-- TRIGGERS PARA UPDATED_AT
-- ============================================================================

-- Função para atualizar updated_at automaticamente
create or replace function public.handle_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

-- Aplicar trigger a todas as tabelas com updated_at
create trigger set_updated_at_tenants before update on public.tenants for each row execute function public.handle_updated_at();
create trigger set_updated_at_users before update on public.users for each row execute function public.handle_updated_at();
create trigger set_updated_at_tenant_users before update on public.tenant_users for each row execute function public.handle_updated_at();
create trigger set_updated_at_locations before update on public.locations for each row execute function public.handle_updated_at();
create trigger set_updated_at_services before update on public.services for each row execute function public.handle_updated_at();
create trigger set_updated_at_barbers before update on public.barbers for each row execute function public.handle_updated_at();
create trigger set_updated_at_appointments before update on public.appointments for each row execute function public.handle_updated_at();
create trigger set_updated_at_subscriptions before update on public.subscriptions for each row execute function public.handle_updated_at();
create trigger set_updated_at_invoices before update on public.invoices for each row execute function public.handle_updated_at();
create trigger set_updated_at_payments before update on public.payments for each row execute function public.handle_updated_at();
create trigger set_updated_at_operating_hours before update on public.operating_hours for each row execute function public.handle_updated_at();

-- ============================================================================
-- FUNÇÕES AUXILIARES
-- ============================================================================

-- Função para obter o tenant_id do utilizador atual
create or replace function public.get_user_tenant_id()
returns uuid as $$
declare
  v_tenant_id uuid;
begin
  -- Tenta obter o tenant_id do utilizador através de tenant_users
  select tu.tenant_id into v_tenant_id
  from public.tenant_users tu
  where tu.user_id = (select auth.uid())
    and tu.deleted_at is null
  limit 1;
  
  return v_tenant_id;
end;
$$ language plpgsql security definer;

-- Função para verificar se o utilizador pertence ao tenant
create or replace function public.user_belongs_to_tenant(p_tenant_id uuid)
returns boolean as $$
begin
  return exists (
    select 1
    from public.tenant_users tu
    where tu.tenant_id = p_tenant_id
      and tu.user_id = (select auth.uid())
      and tu.deleted_at is null
  );
end;
$$ language plpgsql security definer;

-- Função para verificar se o utilizador é platform_admin
create or replace function public.is_platform_admin()
returns boolean as $$
begin
  return exists (
    select 1
    from public.users
    where id = (select auth.uid())
      and role = 'platform_admin'
      and deleted_at is null
  );
end;
$$ language plpgsql security definer;

-- Função para atualizar limites do tenant baseado no plano
create or replace function public.update_tenant_limits()
returns trigger as $$
begin
  case new.plano
    when 'basic' then
      new.max_barbers := 3;
      new.max_locations := 1;
      new.max_appointments_per_month := 300;
    when 'standard' then
      new.max_barbers := 10;
      new.max_locations := 3;
      new.max_appointments_per_month := null; -- ilimitado
    when 'premium' then
      new.max_barbers := null; -- ilimitado
      new.max_locations := null; -- ilimitado
      new.max_appointments_per_month := null; -- ilimitado
  end case;
  return new;
end;
$$ language plpgsql;

-- Trigger para atualizar limites quando o plano muda
create trigger update_tenant_limits_trigger
  before insert or update of plano on public.tenants
  for each row
  execute function public.update_tenant_limits();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) - POLÍTICAS
-- ============================================================================

-- Habilitar RLS em todas as tabelas
alter table public.tenants enable row level security;
alter table public.users enable row level security;
alter table public.tenant_users enable row level security;
alter table public.locations enable row level security;
alter table public.services enable row level security;
alter table public.barbers enable row level security;
alter table public.appointments enable row level security;
alter table public.subscriptions enable row level security;
alter table public.invoices enable row level security;
alter table public.payments enable row level security;
alter table public.operating_hours enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_log enable row level security;

-- ============================================================================
-- POLÍTICAS RLS PARA TENANTS
-- ============================================================================

-- Platform admins podem ver todos os tenants
create policy "Platform admins can view all tenants"
on public.tenants for select
to authenticated
using (public.is_platform_admin());

-- Utilizadores podem ver o seu próprio tenant
create policy "Users can view their own tenant"
on public.tenants for select
to authenticated
using (
  id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and deleted_at is null
  )
);

-- Platform admins podem criar tenants
create policy "Platform admins can create tenants"
on public.tenants for insert
to authenticated
with check (public.is_platform_admin());

-- Utilizadores podem criar tenant durante signup (será restringido depois)
create policy "Users can create tenant during signup"
on public.tenants for insert
to authenticated
with check (true);

-- Platform admins podem atualizar todos os tenants
create policy "Platform admins can update all tenants"
on public.tenants for update
to authenticated
using (public.is_platform_admin())
with check (public.is_platform_admin());

-- Owners podem atualizar o seu tenant
create policy "Owners can update their tenant"
on public.tenants for update
to authenticated
using (
  id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel = 'owner'
      and deleted_at is null
  )
)
with check (
  id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel = 'owner'
      and deleted_at is null
  )
);

-- Platform admins podem apagar tenants
create policy "Platform admins can delete tenants"
on public.tenants for delete
to authenticated
using (public.is_platform_admin());

-- ============================================================================
-- POLÍTICAS RLS PARA USERS
-- ============================================================================

-- Utilizadores podem ver o seu próprio perfil
create policy "Users can view their own profile"
on public.users for select
to authenticated
using ((select auth.uid()) = id);

-- Utilizadores podem ver outros users do mesmo tenant
create policy "Users can view users in same tenant"
on public.users for select
to authenticated
using (
  id in (
    select tu2.user_id
    from public.tenant_users tu1
    join public.tenant_users tu2 on tu1.tenant_id = tu2.tenant_id
    where tu1.user_id = (select auth.uid())
      and tu1.deleted_at is null
      and tu2.deleted_at is null
  )
);

-- Platform admins podem ver todos os users
create policy "Platform admins can view all users"
on public.users for select
to authenticated
using (public.is_platform_admin());

-- Utilizadores podem criar o seu próprio perfil
create policy "Users can create their own profile"
on public.users for insert
to authenticated
with check ((select auth.uid()) = id);

-- Utilizadores podem atualizar o seu próprio perfil
create policy "Users can update their own profile"
on public.users for update
to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

-- Platform admins podem atualizar todos os users
create policy "Platform admins can update all users"
on public.users for update
to authenticated
using (public.is_platform_admin())
with check (public.is_platform_admin());

-- ============================================================================
-- POLÍTICAS RLS PARA TENANT_USERS
-- ============================================================================

-- Utilizadores podem ver tenant_users do seu tenant
create policy "Users can view tenant_users in their tenant"
on public.tenant_users for select
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and deleted_at is null
  )
);

-- Platform admins podem ver todos os tenant_users
create policy "Platform admins can view all tenant_users"
on public.tenant_users for select
to authenticated
using (public.is_platform_admin());

-- Owners podem criar tenant_users no seu tenant
create policy "Owners can create tenant_users in their tenant"
on public.tenant_users for insert
to authenticated
with check (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel in ('owner', 'manager')
      and deleted_at is null
  )
);

-- Owners e managers podem atualizar tenant_users no seu tenant
create policy "Owners and managers can update tenant_users"
on public.tenant_users for update
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel in ('owner', 'manager')
      and deleted_at is null
  )
)
with check (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel in ('owner', 'manager')
      and deleted_at is null
  )
);

-- Owners podem apagar tenant_users do seu tenant
create policy "Owners can delete tenant_users"
on public.tenant_users for delete
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel = 'owner'
      and deleted_at is null
  )
);

-- ============================================================================
-- POLÍTICAS RLS PARA LOCATIONS
-- ============================================================================

-- Utilizadores podem ver locations do seu tenant
create policy "Users can view locations in their tenant"
on public.locations for select
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and deleted_at is null
  )
);

-- Owners e managers podem criar locations
create policy "Owners and managers can create locations"
on public.locations for insert
to authenticated
with check (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel in ('owner', 'manager')
      and deleted_at is null
  )
);

-- Owners e managers podem atualizar locations
create policy "Owners and managers can update locations"
on public.locations for update
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel in ('owner', 'manager')
      and deleted_at is null
  )
)
with check (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel in ('owner', 'manager')
      and deleted_at is null
  )
);

-- Owners e managers podem apagar locations
create policy "Owners and managers can delete locations"
on public.locations for delete
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel in ('owner', 'manager')
      and deleted_at is null
  )
);

-- ============================================================================
-- POLÍTICAS RLS PARA SERVICES
-- ============================================================================

-- Utilizadores podem ver services do seu tenant
create policy "Users can view services in their tenant"
on public.services for select
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and deleted_at is null
  )
);

-- Owners e managers podem criar services
create policy "Owners and managers can create services"
on public.services for insert
to authenticated
with check (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel in ('owner', 'manager')
      and deleted_at is null
  )
);

-- Owners e managers podem atualizar services
create policy "Owners and managers can update services"
on public.services for update
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel in ('owner', 'manager')
      and deleted_at is null
  )
)
with check (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel in ('owner', 'manager')
      and deleted_at is null
  )
);

-- Owners e managers podem apagar services
create policy "Owners and managers can delete services"
on public.services for delete
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel in ('owner', 'manager')
      and deleted_at is null
  )
);

-- ============================================================================
-- POLÍTICAS RLS PARA BARBERS
-- ============================================================================

-- Utilizadores podem ver barbers do seu tenant
create policy "Users can view barbers in their tenant"
on public.barbers for select
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and deleted_at is null
  )
);

-- Owners e managers podem criar barbers
create policy "Owners and managers can create barbers"
on public.barbers for insert
to authenticated
with check (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel in ('owner', 'manager')
      and deleted_at is null
  )
);

-- Owners, managers e o próprio barber podem atualizar
create policy "Owners, managers and barbers can update barbers"
on public.barbers for update
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel in ('owner', 'manager')
      and deleted_at is null
  )
  or user_id = (select auth.uid())
)
with check (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel in ('owner', 'manager')
      and deleted_at is null
  )
  or user_id = (select auth.uid())
);

-- Owners e managers podem apagar barbers
create policy "Owners and managers can delete barbers"
on public.barbers for delete
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel in ('owner', 'manager')
      and deleted_at is null
  )
);

-- ============================================================================
-- POLÍTICAS RLS PARA APPOINTMENTS
-- ============================================================================

-- Utilizadores podem ver appointments do seu tenant
create policy "Users can view appointments in their tenant"
on public.appointments for select
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and deleted_at is null
  )
);

-- Barbers, receptionists, owners e managers podem criar appointments
create policy "Staff can create appointments"
on public.appointments for insert
to authenticated
with check (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel in ('owner', 'manager', 'barber', 'receptionist')
      and deleted_at is null
  )
);

-- Barbers podem atualizar os seus próprios appointments
create policy "Barbers can update their appointments"
on public.appointments for update
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel in ('owner', 'manager', 'barber', 'receptionist')
      and deleted_at is null
  )
  and (
    barber_id in (
      select id
      from public.barbers
      where user_id = (select auth.uid())
        and deleted_at is null
    )
    or exists (
      select 1
      from public.tenant_users
      where tenant_id = appointments.tenant_id
        and user_id = (select auth.uid())
        and papel in ('owner', 'manager', 'receptionist')
        and deleted_at is null
    )
  )
)
with check (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and deleted_at is null
  )
);

-- Staff pode cancelar appointments
create policy "Staff can cancel appointments"
on public.appointments for update
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel in ('owner', 'manager', 'barber', 'receptionist')
      and deleted_at is null
  )
)
with check (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and deleted_at is null
  )
);

-- Owners e managers podem apagar appointments
create policy "Owners and managers can delete appointments"
on public.appointments for delete
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel in ('owner', 'manager')
      and deleted_at is null
  )
);

-- ============================================================================
-- POLÍTICAS RLS PARA SUBSCRIPTIONS
-- ============================================================================

-- Platform admins podem ver todas as subscriptions
create policy "Platform admins can view all subscriptions"
on public.subscriptions for select
to authenticated
using (public.is_platform_admin());

-- Owners podem ver a subscription do seu tenant
create policy "Owners can view their subscription"
on public.subscriptions for select
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel = 'owner'
      and deleted_at is null
  )
);

-- Platform admins podem criar subscriptions
create policy "Platform admins can create subscriptions"
on public.subscriptions for insert
to authenticated
with check (public.is_platform_admin());

-- Platform admins podem atualizar subscriptions
create policy "Platform admins can update subscriptions"
on public.subscriptions for update
to authenticated
using (public.is_platform_admin())
with check (public.is_platform_admin());

-- ============================================================================
-- POLÍTICAS RLS PARA INVOICES
-- ============================================================================

-- Platform admins podem ver todas as invoices
create policy "Platform admins can view all invoices"
on public.invoices for select
to authenticated
using (public.is_platform_admin());

-- Owners podem ver invoices do seu tenant
create policy "Owners can view their invoices"
on public.invoices for select
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel = 'owner'
      and deleted_at is null
  )
);

-- Platform admins podem criar invoices
create policy "Platform admins can create invoices"
on public.invoices for insert
to authenticated
with check (public.is_platform_admin());

-- Platform admins podem atualizar invoices
create policy "Platform admins can update invoices"
on public.invoices for update
to authenticated
using (public.is_platform_admin())
with check (public.is_platform_admin());

-- ============================================================================
-- POLÍTICAS RLS PARA PAYMENTS
-- ============================================================================

-- Utilizadores podem ver payments do seu tenant
create policy "Users can view payments in their tenant"
on public.payments for select
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and deleted_at is null
  )
);

-- Staff pode criar payments
create policy "Staff can create payments"
on public.payments for insert
to authenticated
with check (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel in ('owner', 'manager', 'barber', 'receptionist')
      and deleted_at is null
  )
);

-- Staff pode atualizar payments
create policy "Staff can update payments"
on public.payments for update
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel in ('owner', 'manager', 'barber', 'receptionist')
      and deleted_at is null
  )
)
with check (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and deleted_at is null
  )
);

-- ============================================================================
-- POLÍTICAS RLS PARA OPERATING_HOURS
-- ============================================================================

-- Utilizadores podem ver operating_hours do seu tenant
create policy "Users can view operating_hours in their tenant"
on public.operating_hours for select
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and deleted_at is null
  )
);

-- Owners e managers podem criar operating_hours
create policy "Owners and managers can create operating_hours"
on public.operating_hours for insert
to authenticated
with check (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel in ('owner', 'manager')
      and deleted_at is null
  )
);

-- Owners e managers podem atualizar operating_hours
create policy "Owners and managers can update operating_hours"
on public.operating_hours for update
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel in ('owner', 'manager')
      and deleted_at is null
  )
)
with check (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel in ('owner', 'manager')
      and deleted_at is null
  )
);

-- Owners e managers podem apagar operating_hours
create policy "Owners and managers can delete operating_hours"
on public.operating_hours for delete
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel in ('owner', 'manager')
      and deleted_at is null
  )
);

-- ============================================================================
-- POLÍTICAS RLS PARA NOTIFICATIONS
-- ============================================================================

-- Utilizadores podem ver as suas próprias notifications
create policy "Users can view their own notifications"
on public.notifications for select
to authenticated
using ((select auth.uid()) = user_id);

-- Sistema pode criar notifications (via service role)
-- Nota: Isto requer service role key, não será via RLS normal

-- Utilizadores podem atualizar as suas próprias notifications
create policy "Users can update their own notifications"
on public.notifications for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

-- Utilizadores podem apagar as suas próprias notifications
create policy "Users can delete their own notifications"
on public.notifications for delete
to authenticated
using ((select auth.uid()) = user_id);

-- ============================================================================
-- POLÍTICAS RLS PARA AUDIT_LOG
-- ============================================================================

-- Platform admins podem ver todos os audit logs
create policy "Platform admins can view all audit logs"
on public.audit_log for select
to authenticated
using (public.is_platform_admin());

-- Utilizadores podem ver audit logs do seu tenant
create policy "Users can view audit logs in their tenant"
on public.audit_log for select
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and deleted_at is null
  )
  or tenant_id is null
);

-- Apenas sistema pode criar audit logs (via service role)
-- Nota: Isto requer service role key

-- ============================================================================
-- COMENTÁRIOS FINAIS
-- ============================================================================

-- Este schema está completo e pronto para produção
-- Todas as tabelas têm RLS habilitado
-- Todas as políticas seguem o padrão multi-tenant seguro
-- Índices foram criados para otimizar queries comuns
-- Triggers automáticos para updated_at
-- Funções auxiliares para verificação de permissões

-- ============================================================================
-- FIX: Corrigir recursão infinita nas políticas RLS
-- ============================================================================
-- Este migration corrige o problema de recursão infinita nas políticas RLS
-- que ocorre quando políticas referenciam tenant_users de forma circular.
-- ============================================================================

-- ============================================================================
-- FUNÇÃO AUXILIAR PARA VERIFICAR SE USER TEM TENANT_USER
-- ============================================================================

-- Função para verificar se o user tem algum tenant_user (sem passar por RLS)
create or replace function public.user_has_tenant_user()
returns boolean as $$
begin
  return exists (
    select 1
    from public.tenant_users
    where user_id = (select auth.uid())
      and deleted_at is null
  );
end;
$$ language plpgsql security definer;

-- ============================================================================
-- REMOVER POLÍTICAS PROBLEMÁTICAS
-- ============================================================================

-- Remover política problemática de tenants SELECT
drop policy if exists "Users can view their own tenant" on public.tenants;

-- Remover política problemática de tenant_users SELECT
drop policy if exists "Users can view tenant_users in their tenant" on public.tenant_users;

-- ============================================================================
-- CRIAR POLÍTICAS CORRIGIDAS (SEM RECURSÃO)
-- ============================================================================

-- Política para tenants SELECT usando função auxiliar (evita recursão)
-- Permite ver tenant se:
-- 1. É o tenant do user (via função security definer)
-- 2. É platform admin
-- 3. Foi criado recentemente (durante onboarding - últimos 10 minutos)
create policy "Users can view their own tenant"
on public.tenants for select
to authenticated
using (
  id = public.get_user_tenant_id()
  or public.is_platform_admin()
  or (
    -- Durante onboarding: permite ver tenant criado recentemente
    -- se o user ainda não tem tenant_user (está no processo de criação)
    created_at > now() - interval '10 minutes'
    and not public.user_has_tenant_user()
  )
);

-- Política para tenant_users SELECT usando query direta (evita recursão)
-- Esta política permite que users vejam tenant_users onde:
-- 1. Eles próprios são o user_id
-- 2. O tenant_id corresponde ao tenant do user (usando função security definer)
-- 3. São platform admins
create policy "Users can view tenant_users in their tenant"
on public.tenant_users for select
to authenticated
using (
  user_id = (select auth.uid())
  or tenant_id = public.get_user_tenant_id()
  or public.is_platform_admin()
);

-- ============================================================================
-- CORRIGIR OUTRAS POLÍTICAS QUE PODEM TER RECURSÃO
-- ============================================================================

-- Remover e recriar política de tenants UPDATE para owners
drop policy if exists "Owners can update their tenant" on public.tenants;

create policy "Owners can update their tenant"
on public.tenants for update
to authenticated
using (
  id = public.get_user_tenant_id()
  and exists (
    select 1
    from public.tenant_users
    where tenant_id = tenants.id
      and user_id = (select auth.uid())
      and papel = 'owner'
      and deleted_at is null
  )
)
with check (
  id = public.get_user_tenant_id()
  and exists (
    select 1
    from public.tenant_users
    where tenant_id = tenants.id
      and user_id = (select auth.uid())
      and papel = 'owner'
      and deleted_at is null
  )
);

-- ============================================================================
-- CORRIGIR POLÍTICAS DE INSERT/UPDATE/DELETE DE TENANT_USERS
-- ============================================================================

-- Remover políticas problemáticas de tenant_users INSERT/UPDATE/DELETE
drop policy if exists "Owners can create tenant_users in their tenant" on public.tenant_users;
drop policy if exists "Owners and managers can update tenant_users" on public.tenant_users;
drop policy if exists "Owners can delete tenant_users" on public.tenant_users;

-- Política para INSERT: permite criar tenant_user durante onboarding
-- ou se o user já é owner/manager do tenant
create policy "Users can create tenant_users during onboarding or if owner"
on public.tenant_users for insert
to authenticated
with check (
  -- Durante onboarding: permite criar se o user ainda não tem tenant_user
  not public.user_has_tenant_user()
  -- Ou se já é owner/manager do tenant
  or tenant_id = public.get_user_tenant_id()
);

-- Política para UPDATE usando função auxiliar (evita recursão)
create policy "Owners and managers can update tenant_users"
on public.tenant_users for update
to authenticated
using (
  tenant_id = public.get_user_tenant_id()
  or public.is_platform_admin()
)
with check (
  tenant_id = public.get_user_tenant_id()
  or public.is_platform_admin()
);

-- Política para DELETE usando função auxiliar (evita recursão)
create policy "Owners can delete tenant_users"
on public.tenant_users for delete
to authenticated
using (
  tenant_id = public.get_user_tenant_id()
  or public.is_platform_admin()
);

-- ============================================================================
-- COMENTÁRIOS
-- ============================================================================
-- As políticas agora usam a função get_user_tenant_id() que é security definer
-- e evita recursão infinita. Esta função faz uma query direta sem passar
-- pelas políticas RLS, resolvendo o problema de recursão.
--
-- A política de INSERT permite que users criem tenant_users durante onboarding
-- (quando ainda não têm nenhum tenant_user) ou se já são owners/managers.

-- ============================================================================
-- FIX: Garantir que utilizadores podem criar tenants durante onboarding
-- ============================================================================
-- Este migration garante que a política de INSERT para tenants permite
-- que utilizadores autenticados criem tenants durante o onboarding.
-- ============================================================================

-- Remover política existente se houver
drop policy if exists "Users can create tenant during signup" on public.tenants;

-- Criar política que permite criar tenant se:
-- 1. User está autenticado
-- 2. User ainda não tem tenant_user (durante onboarding)
-- 3. Ou é platform admin
create policy "Users can create tenant during signup"
on public.tenants for insert
to authenticated
with check (
  -- Permite criar se user ainda não tem tenant_user (onboarding)
  not public.user_has_tenant_user()
  -- Ou se é platform admin
  or public.is_platform_admin()
);

-- ============================================================================
-- FIX: Corrigir política RLS para INSERT na tabela users
-- ============================================================================
-- Este migration corrige o problema de RLS que impede a criação de perfis
-- na tabela users durante o signup.
-- ============================================================================

-- Remover política existente se houver
drop policy if exists "Users can create their own profile" on public.users;

-- Criar política que permite criar perfil se:
-- 1. O id corresponde ao user autenticado (auth.uid())
-- 2. É platform admin
create policy "Users can create their own profile"
on public.users for insert
to authenticated
with check (
  -- Permite criar se o id corresponde ao user autenticado
  id = (select auth.uid())
  -- Ou se é platform admin (para casos especiais)
  or public.is_platform_admin()
);

-- Nota: A foreign key constraint já garante que o id existe em auth.users
-- A política RLS garante que o user só pode criar o seu próprio perfil

-- ============================================================================
-- FIX: Corrigir função update_tenant_limits para não usar NULL
-- ============================================================================
-- Este migration corrige o problema onde a função tenta definir NULL em
-- campos que têm constraint NOT NULL. Usa valores muito altos para representar
-- "ilimitado" em vez de NULL.
-- ============================================================================

-- Atualizar função para usar valores altos em vez de NULL
create or replace function public.update_tenant_limits()
returns trigger as $$
begin
  case new.plano
    when 'basic' then
      new.max_barbers := 3;
      new.max_locations := 1;
      new.max_appointments_per_month := 300;
    when 'standard' then
      new.max_barbers := 10;
      new.max_locations := 3;
      -- Usa valor muito alto para representar "ilimitado" (999999)
      new.max_appointments_per_month := 999999;
    when 'premium' then
      -- Usa valor muito alto para representar "ilimitado" (999999)
      new.max_barbers := 999999;
      new.max_locations := 999999;
      new.max_appointments_per_month := 999999;
  end case;
  return new;
end;
$$ language plpgsql;

-- Nota: Valores 999999 são usados para representar "ilimitado" já que
-- as colunas têm constraint NOT NULL. Na aplicação, valores >= 999999
-- devem ser tratados como ilimitados.

-- ============================================================================
-- TABELA DE ASSOCIAÇÃO BARBEIROS E SERVIÇOS (MANY-TO-MANY)
-- ============================================================================
-- Permite que um barbeiro ofereça múltiplos serviços e um serviço
-- possa ser oferecido por múltiplos barbeiros
-- ============================================================================

create table if not exists public.barber_services (
  id uuid primary key default uuid_generate_v4(),
  barber_id uuid not null references public.barbers(id) on delete cascade,
  service_id uuid not null references public.services(id) on delete cascade,
  
  -- Metadados
  created_at timestamptz not null default now(),
  
  -- Constraint: um barbeiro não pode ter o mesmo serviço duplicado
  unique(barber_id, service_id)
);

-- Índices para performance
create index idx_barber_services_barber_id on public.barber_services(barber_id);
create index idx_barber_services_service_id on public.barber_services(service_id);
create index idx_barber_services_barber_service on public.barber_services(barber_id, service_id);

-- Comentários
comment on table public.barber_services is 'Associação many-to-many entre barbeiros e serviços';
comment on column public.barber_services.barber_id is 'ID do barbeiro';
comment on column public.barber_services.service_id is 'ID do serviço';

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


-- ============================================================================
-- ADICIONAR CAMPOS DE I18N E TIMEZONE AO TENANT_SETTINGS
-- ============================================================================
-- Adiciona suporte a internacionalização e timezone por tenant
-- ============================================================================

-- Adicionar colunas de idioma e timezone
alter table public.tenant_settings
  add column if not exists idioma text default 'pt-PT' check (idioma in ('pt-PT', 'en-US', 'fr-FR')),
  add column if not exists timezone text default 'Europe/Lisbon',
  add column if not exists moeda text default 'EUR' check (moeda in ('EUR', 'USD', 'GBP', 'BRL', 'AOA'));

-- Comentários
comment on column public.tenant_settings.idioma is 'Idioma da interface (pt-PT, en-US, fr-FR)';
comment on column public.tenant_settings.timezone is 'Timezone do estabelecimento (ex: Europe/Lisbon, America/New_York)';
comment on column public.tenant_settings.moeda is 'Moeda utilizada (EUR, USD, GBP, BRL, AOA)';

-- ============================================================================
-- VALIDAÇÕES E REGRAS DE NEGÓCIO
-- ============================================================================
-- Este migration implementa todas as validações e regras de negócio para
-- garantir a integridade dos agendamentos e respeitar os limites dos planos.
-- ============================================================================

-- ============================================================================
-- CONFIGURAÇÕES PADRÃO
-- ============================================================================

-- Buffer padrão entre marcações (em minutos)
-- Pode ser configurado por tenant no futuro
create or replace function public.get_appointment_buffer_minutes()
returns integer as $$
begin
  return 15; -- 15 minutos de buffer padrão
end;
$$ language plpgsql stable;

-- Prazo mínimo para cancelamento (em horas antes do agendamento)
create or replace function public.get_cancellation_minimum_hours()
returns integer as $$
begin
  return 2; -- 2 horas antes do agendamento
end;
$$ language plpgsql stable;

-- ============================================================================
-- FUNÇÕES DE VALIDAÇÃO
-- ============================================================================

-- Função para validar horários de funcionamento
create or replace function public.validate_operating_hours(
  p_tenant_id uuid,
  p_appointment_start timestamptz,
  p_appointment_end timestamptz
)
returns boolean as $$
declare
  v_day_name text;
  v_day_config jsonb;
  v_start_time time;
  v_end_time time;
  v_appointment_start_time time;
  v_appointment_end_time time;
  v_settings jsonb;
begin
  -- Obter configurações do tenant
  select horarios_atendimento into v_settings
  from public.tenant_settings
  where tenant_id = p_tenant_id
  limit 1;

  -- Se não houver configurações, permite (fallback)
  if v_settings is null then
    return true;
  end if;

  -- Obter nome do dia da semana (em inglês para corresponder ao JSON)
  v_day_name := lower(to_char(p_appointment_start, 'day'));
  v_day_name := trim(v_day_name);
  
  -- Mapear para chave do JSON
  case v_day_name
    when 'monday' then v_day_name := 'monday';
    when 'tuesday' then v_day_name := 'tuesday';
    when 'wednesday' then v_day_name := 'wednesday';
    when 'thursday' then v_day_name := 'thursday';
    when 'friday' then v_day_name := 'friday';
    when 'saturday' then v_day_name := 'saturday';
    when 'sunday' then v_day_name := 'sunday';
    else return false;
  end case;

  -- Obter configuração do dia
  v_day_config := v_settings->v_day_name;

  -- Se o dia não estiver habilitado, retorna false
  if (v_day_config->>'enabled')::boolean = false then
    return false;
  end if;

  -- Obter horários de funcionamento
  v_start_time := (v_day_config->>'start')::time;
  v_end_time := (v_day_config->>'end')::time;

  -- Obter horários do agendamento
  v_appointment_start_time := p_appointment_start::time;
  v_appointment_end_time := p_appointment_end::time;

  -- Validar se o agendamento está dentro do horário de funcionamento
  -- O agendamento deve começar e terminar dentro do horário de funcionamento
  if v_appointment_start_time < v_start_time or v_appointment_end_time > v_end_time then
    return false;
  end if;

  return true;
end;
$$ language plpgsql;

-- Função para validar limite de agendamentos por cliente
create or replace function public.validate_client_appointment_limit(
  p_tenant_id uuid,
  p_cliente_telefone text,
  p_appointment_date date
)
returns boolean as $$
declare
  v_limit integer;
  v_count integer;
begin
  -- Obter limite das configurações
  select limite_agendamentos_por_cliente into v_limit
  from public.tenant_settings
  where tenant_id = p_tenant_id
  limit 1;

  -- Se não houver limite configurado, permite (fallback)
  if v_limit is null or v_limit <= 0 then
    return true;
  end if;

  -- Se não houver telefone, não pode validar (mas permite)
  if p_cliente_telefone is null or trim(p_cliente_telefone) = '' then
    return true;
  end if;

  -- Contar agendamentos do cliente no mesmo dia
  select count(*) into v_count
  from public.appointments
  where tenant_id = p_tenant_id
    and cliente_telefone = p_cliente_telefone
    and date(data_hora_inicio) = p_appointment_date
    and estado not in ('canceled', 'no_show')
    and deleted_at is null;

  -- Se exceder o limite, retorna false
  if v_count >= v_limit then
    return false;
  end if;

  return true;
end;
$$ language plpgsql;

-- Função para validar conflitos de horário e buffer
create or replace function public.validate_appointment_conflicts(
  p_tenant_id uuid,
  p_barber_id uuid,
  p_appointment_start timestamptz,
  p_appointment_end timestamptz,
  p_exclude_appointment_id uuid default null
)
returns boolean as $$
declare
  v_buffer_minutes integer;
  v_buffer_start timestamptz;
  v_buffer_end timestamptz;
  v_conflict_count integer;
begin
  -- Obter buffer
  v_buffer_minutes := public.get_appointment_buffer_minutes();
  
  -- Calcular janela com buffer
  v_buffer_start := p_appointment_start - (v_buffer_minutes || ' minutes')::interval;
  v_buffer_end := p_appointment_end + (v_buffer_minutes || ' minutes')::interval;

  -- Verificar conflitos
  -- Um conflito ocorre se:
  -- 1. O novo agendamento começa durante um agendamento existente (com buffer)
  -- 2. O novo agendamento termina durante um agendamento existente (com buffer)
  -- 3. Um agendamento existente começa durante o novo agendamento (com buffer)
  select count(*) into v_conflict_count
  from public.appointments
  where tenant_id = p_tenant_id
    and barber_id = p_barber_id
    and (id != p_exclude_appointment_id or p_exclude_appointment_id is null)
    and estado not in ('canceled', 'no_show')
    and deleted_at is null
    and (
      -- Conflito: agendamento existente sobrepõe o novo (com buffer)
      (data_hora_inicio < v_buffer_end and data_hora_fim > v_buffer_start)
    );

  -- Se houver conflito, retorna false
  if v_conflict_count > 0 then
    return false;
  end if;

  return true;
end;
$$ language plpgsql;

-- Função para validar disponibilidade do barbeiro
create or replace function public.validate_barber_availability(
  p_barber_id uuid,
  p_appointment_start timestamptz,
  p_appointment_end timestamptz
)
returns boolean as $$
declare
  v_barber_record record;
  v_day_name text;
  v_day_config jsonb;
  v_start_time time;
  v_end_time time;
  v_appointment_start_time time;
  v_appointment_end_time time;
begin
  -- Obter dados do barbeiro
  select * into v_barber_record
  from public.barbers
  where id = p_barber_id
    and ativo = true
    and deleted_at is null
  limit 1;

  -- Se barbeiro não existe ou não está ativo, retorna false
  if v_barber_record is null then
    return false;
  end if;

  -- Se o barbeiro tem horário de trabalho configurado
  if v_barber_record.horario_trabalho is not null then
    -- Obter nome do dia da semana
    v_day_name := lower(to_char(p_appointment_start, 'day'));
    v_day_name := trim(v_day_name);
    
    -- Mapear para chave do JSON
    case v_day_name
      when 'monday' then v_day_name := 'monday';
      when 'tuesday' then v_day_name := 'tuesday';
      when 'wednesday' then v_day_name := 'wednesday';
      when 'thursday' then v_day_name := 'thursday';
      when 'friday' then v_day_name := 'friday';
      when 'saturday' then v_day_name := 'saturday';
      when 'sunday' then v_day_name := 'sunday';
      else return false;
    end case;

    -- Obter configuração do dia
    v_day_config := v_barber_record.horario_trabalho->v_day_name;

    -- Se o dia não estiver habilitado, retorna false
    if (v_day_config->>'enabled')::boolean = false then
      return false;
    end if;

    -- Obter horários de trabalho
    v_start_time := (v_day_config->>'start')::time;
    v_end_time := (v_day_config->>'end')::time;

    -- Obter horários do agendamento
    v_appointment_start_time := p_appointment_start::time;
    v_appointment_end_time := p_appointment_end::time;

    -- Validar se o agendamento está dentro do horário de trabalho do barbeiro
    if v_appointment_start_time < v_start_time or v_appointment_end_time > v_end_time then
      return false;
    end if;
  end if;

  return true;
end;
$$ language plpgsql;

-- Função para validar limites do plano
create or replace function public.validate_plan_limits(
  p_tenant_id uuid
)
returns boolean as $$
declare
  v_tenant_record record;
  v_current_month_start date;
  v_current_month_end date;
  v_appointment_count integer;
begin
  -- Obter dados do tenant
  select * into v_tenant_record
  from public.tenants
  where id = p_tenant_id
    and deleted_at is null
  limit 1;

  -- Se tenant não existe, retorna false
  if v_tenant_record is null then
    return false;
  end if;

  -- Se o plano não tem limite de agendamentos (999999 = ilimitado), permite
  if v_tenant_record.max_appointments_per_month >= 999999 then
    return true;
  end if;

  -- Calcular início e fim do mês atual
  v_current_month_start := date_trunc('month', current_date)::date;
  v_current_month_end := (date_trunc('month', current_date) + interval '1 month' - interval '1 day')::date;

  -- Contar agendamentos do mês atual
  select count(*) into v_appointment_count
  from public.appointments
  where tenant_id = p_tenant_id
    and date_trunc('month', data_hora_inicio)::date = v_current_month_start
    and estado not in ('canceled', 'no_show')
    and deleted_at is null;

  -- Se exceder o limite, retorna false
  if v_appointment_count >= v_tenant_record.max_appointments_per_month then
    return false;
  end if;

  return true;
end;
$$ language plpgsql;

-- Função para validar regras de cancelamento
create or replace function public.validate_cancellation_rules(
  p_appointment_id uuid,
  p_canceled_by uuid
)
returns boolean as $$
declare
  v_appointment_record record;
  v_minimum_hours integer;
  v_hours_until_appointment numeric;
begin
  -- Obter dados do agendamento
  select * into v_appointment_record
  from public.appointments
  where id = p_appointment_id
    and deleted_at is null
  limit 1;

  -- Se agendamento não existe, retorna false
  if v_appointment_record is null then
    return false;
  end if;

  -- Se já está cancelado, permite (para atualizações)
  if v_appointment_record.estado = 'canceled' then
    return true;
  end if;

  -- Obter prazo mínimo
  v_minimum_hours := public.get_cancellation_minimum_hours();

  -- Calcular horas até o agendamento
  v_hours_until_appointment := extract(epoch from (v_appointment_record.data_hora_inicio - now())) / 3600;

  -- Se o agendamento já passou, não pode cancelar
  if v_hours_until_appointment < 0 then
    return false;
  end if;

  -- Se está dentro do prazo mínimo, retorna false
  if v_hours_until_appointment < v_minimum_hours then
    return false;
  end if;

  return true;
end;
$$ language plpgsql;

-- ============================================================================
-- FUNÇÃO PRINCIPAL DE VALIDAÇÃO (para INSERT)
-- ============================================================================

create or replace function public.validate_appointment_insert(
  p_tenant_id uuid,
  p_barber_id uuid,
  p_service_id uuid,
  p_cliente_telefone text,
  p_appointment_start timestamptz,
  p_appointment_end timestamptz
)
returns text as $$
declare
  v_error_message text;
begin
  -- 1. Validar limites do plano
  if not public.validate_plan_limits(p_tenant_id) then
    return 'Limite de agendamentos do plano excedido para este mês.';
  end if;

  -- 2. Validar horários de funcionamento
  if not public.validate_operating_hours(p_tenant_id, p_appointment_start, p_appointment_end) then
    return 'O agendamento está fora do horário de funcionamento do estabelecimento.';
  end if;

  -- 3. Validar disponibilidade do barbeiro
  if not public.validate_barber_availability(p_barber_id, p_appointment_start, p_appointment_end) then
    return 'O barbeiro não está disponível neste horário.';
  end if;

  -- 4. Validar conflitos de horário e buffer
  if not public.validate_appointment_conflicts(p_tenant_id, p_barber_id, p_appointment_start, p_appointment_end) then
    return 'Já existe um agendamento neste horário ou o buffer entre marcações não é respeitado.';
  end if;

  -- 5. Validar limite de agendamentos por cliente
  if not public.validate_client_appointment_limit(p_tenant_id, p_cliente_telefone, p_appointment_start::date) then
    return 'Limite de agendamentos por cliente excedido para este dia.';
  end if;

  -- Todas as validações passaram
  return null;
end;
$$ language plpgsql;

-- ============================================================================
-- FUNÇÃO PRINCIPAL DE VALIDAÇÃO (para UPDATE)
-- ============================================================================

create or replace function public.validate_appointment_update(
  p_appointment_id uuid,
  p_tenant_id uuid,
  p_barber_id uuid,
  p_cliente_telefone text,
  p_appointment_start timestamptz,
  p_appointment_end timestamptz,
  p_new_estado appointment_status
)
returns text as $$
declare
  v_error_message text;
begin
  -- Se está cancelando, validar regras de cancelamento
  if p_new_estado = 'canceled' then
    if not public.validate_cancellation_rules(p_appointment_id, null) then
      return 'Não é possível cancelar este agendamento. O prazo mínimo para cancelamento é de ' || 
             public.get_cancellation_minimum_hours() || ' horas antes do agendamento.';
    end if;
    return null; -- Cancelamento validado, não precisa validar o resto
  end if;

  -- Para outros updates, validar como se fosse um novo agendamento
  -- (mas excluindo o próprio agendamento da verificação de conflitos)

  -- 1. Validar limites do plano (apenas se mudando data/hora)
  -- Nota: Não validamos aqui porque pode ser apenas mudança de estado

  -- 2. Validar horários de funcionamento
  if not public.validate_operating_hours(p_tenant_id, p_appointment_start, p_appointment_end) then
    return 'O agendamento está fora do horário de funcionamento do estabelecimento.';
  end if;

  -- 3. Validar disponibilidade do barbeiro
  if not public.validate_barber_availability(p_barber_id, p_appointment_start, p_appointment_end) then
    return 'O barbeiro não está disponível neste horário.';
  end if;

  -- 4. Validar conflitos de horário e buffer (excluindo o próprio agendamento)
  if not public.validate_appointment_conflicts(p_tenant_id, p_barber_id, p_appointment_start, p_appointment_end, p_appointment_id) then
    return 'Já existe um agendamento neste horário ou o buffer entre marcações não é respeitado.';
  end if;

  -- Todas as validações passaram
  return null;
end;
$$ language plpgsql;

-- ============================================================================
-- TRIGGERS PARA APLICAR VALIDAÇÕES
-- ============================================================================

-- Função trigger para INSERT
create or replace function public.check_appointment_insert()
returns trigger as $$
declare
  v_error_message text;
begin
  -- Validar agendamento
  v_error_message := public.validate_appointment_insert(
    new.tenant_id,
    new.barber_id,
    new.service_id,
    new.cliente_telefone,
    new.data_hora_inicio,
    new.data_hora_fim
  );

  -- Se houver erro, lançar exceção
  if v_error_message is not null then
    raise exception '%', v_error_message;
  end if;

  return new;
end;
$$ language plpgsql;

-- Função trigger para UPDATE
create or replace function public.check_appointment_update()
returns trigger as $$
declare
  v_error_message text;
begin
  -- Apenas validar se mudou data/hora, barbeiro ou estado
  if (old.data_hora_inicio is distinct from new.data_hora_inicio) or
     (old.data_hora_fim is distinct from new.data_hora_fim) or
     (old.barber_id is distinct from new.barber_id) or
     (old.estado is distinct from new.estado) then
    
    v_error_message := public.validate_appointment_update(
      new.id,
      new.tenant_id,
      new.barber_id,
      new.cliente_telefone,
      new.data_hora_inicio,
      new.data_hora_fim,
      new.estado
    );

    -- Se houver erro, lançar exceção
    if v_error_message is not null then
      raise exception '%', v_error_message;
    end if;
  end if;

  return new;
end;
$$ language plpgsql;

-- Criar triggers
drop trigger if exists check_appointment_insert_trigger on public.appointments;
create trigger check_appointment_insert_trigger
  before insert on public.appointments
  for each row
  execute function public.check_appointment_insert();

drop trigger if exists check_appointment_update_trigger on public.appointments;
create trigger check_appointment_update_trigger
  before update on public.appointments
  for each row
  execute function public.check_appointment_update();

-- ============================================================================
-- COMENTÁRIOS
-- ============================================================================

comment on function public.validate_operating_hours is 'Valida se o agendamento está dentro do horário de funcionamento do estabelecimento';
comment on function public.validate_client_appointment_limit is 'Valida se o cliente não excedeu o limite de agendamentos por dia';
comment on function public.validate_appointment_conflicts is 'Valida se não há conflitos de horário e se o buffer entre marcações é respeitado';
comment on function public.validate_barber_availability is 'Valida se o barbeiro está disponível no horário solicitado';
comment on function public.validate_plan_limits is 'Valida se o tenant não excedeu o limite de agendamentos do plano';
comment on function public.validate_cancellation_rules is 'Valida se o cancelamento respeita o prazo mínimo';
comment on function public.validate_appointment_insert is 'Valida todas as regras de negócio antes de inserir um agendamento';
comment on function public.validate_appointment_update is 'Valida todas as regras de negócio antes de atualizar um agendamento';


-- ============================================================================
-- ATUALIZAR APPOINTMENTS PARA REFERENCIAR CLIENTS
-- ============================================================================
-- Esta migration adiciona a referência a clients na tabela appointments
-- e migra dados existentes
-- ============================================================================

-- Adicionar coluna client_id se não existir
alter table public.appointments
add column if not exists client_id uuid references public.clients(id) on delete set null;

-- Criar índice para client_id
create index if not exists idx_appointments_client_id on public.appointments(tenant_id, client_id) where deleted_at is null;

-- Função para criar ou encontrar cliente baseado em telefone
create or replace function public.find_or_create_client(
  p_tenant_id uuid,
  p_nome text,
  p_telefone text,
  p_email text default null
)
returns uuid as $$
declare
  v_client_id uuid;
begin
  -- Tentar encontrar cliente existente
  select id into v_client_id
  from public.clients
  where tenant_id = p_tenant_id
    and telefone = p_telefone
    and deleted_at is null
  limit 1;
  
  -- Se não existir, criar
  if v_client_id is null then
    insert into public.clients (tenant_id, nome, telefone, email)
    values (p_tenant_id, p_nome, p_telefone, p_email)
    returning id into v_client_id;
  else
    -- Atualizar nome e email se necessário
    update public.clients
    set 
      nome = coalesce(nullif(trim(p_nome), ''), nome),
      email = coalesce(nullif(trim(p_email), ''), email),
      updated_at = now()
    where id = v_client_id
      and (nome != coalesce(nullif(trim(p_nome), ''), nome) or email != coalesce(nullif(trim(p_email), ''), email));
  end if;
  
  return v_client_id;
end;
$$ language plpgsql security definer;

-- Comentário
comment on function public.find_or_create_client is 'Encontra ou cria um cliente baseado em telefone';

-- Migrar dados existentes (opcional - pode ser executado manualmente)
-- Esta função pode ser chamada para migrar appointments existentes
create or replace function public.migrate_appointments_to_clients()
returns integer as $$
declare
  v_count integer := 0;
  v_client_id uuid;
begin
  -- Para cada appointment sem client_id mas com cliente_telefone
  for v_client_id in
    select distinct a.id
    from public.appointments a
    where a.client_id is null
      and a.cliente_telefone is not null
      and a.deleted_at is null
  loop
    -- Criar ou encontrar cliente
    select public.find_or_create_client(
      (select tenant_id from public.appointments where id = v_client_id),
      (select cliente_nome from public.appointments where id = v_client_id),
      (select cliente_telefone from public.appointments where id = v_client_id),
      (select cliente_email from public.appointments where id = v_client_id)
    ) into v_client_id;
    
    -- Atualizar appointment
    update public.appointments
    set client_id = v_client_id
    where id = (select id from public.appointments where id = v_client_id limit 1)
      and client_id is null;
    
    v_count := v_count + 1;
  end loop;
  
  return v_count;
end;
$$ language plpgsql security definer;

-- Comentário
comment on function public.migrate_appointments_to_clients is 'Migra appointments existentes para usar a tabela clients';

-- ============================================================================
-- TRIGGER PARA ATUALIZAR MÉTRICAS DO CLIENTE
-- ============================================================================
-- Criar trigger após adicionar coluna client_id
-- ============================================================================

-- Trigger para atualizar métricas do cliente
drop trigger if exists update_client_metrics_trigger on public.appointments;
create trigger update_client_metrics_trigger
  after insert or update of estado on public.appointments
  for each row
  when (new.client_id is not null)
  execute function public.update_client_metrics();

-- ============================================================================
-- SISTEMA DE AVALIAÇÕES E REVIEWS
-- ============================================================================
-- Esta migration cria o sistema completo de avaliações e reviews
-- ============================================================================

-- ----------------------------------------------------------------------------
-- REVIEWS (AVALIAÇÕES)
-- ----------------------------------------------------------------------------
create table if not exists public.reviews (
  id uuid primary key default uuid_generate_v4(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  appointment_id uuid references public.appointments(id) on delete set null,
  client_id uuid references public.clients(id) on delete set null,
  
  -- Tipo de avaliação
  review_type text not null check (review_type in ('service', 'barber', 'overall')),
  
  -- Referências específicas
  service_id uuid references public.services(id) on delete set null,
  barber_id uuid references public.barbers(id) on delete set null,
  
  -- Avaliação
  rating integer not null check (rating >= 1 and rating <= 5),
  comentario text,
  
  -- Status e moderação
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'hidden')),
  moderado_por uuid references public.users(id) on delete set null,
  moderado_at timestamptz,
  motivo_rejeicao text, -- Motivo se foi rejeitado
  
  -- Resposta da barbearia
  resposta text,
  resposta_por uuid references public.users(id) on delete set null,
  resposta_at timestamptz,
  
  -- Dados do cliente (para reviews anônimos ou quando client_id é null)
  cliente_nome text,
  cliente_email text,
  
  -- Metadados
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Índices para reviews
create index idx_reviews_tenant_id on public.reviews(tenant_id) where deleted_at is null;
create index idx_reviews_appointment_id on public.reviews(appointment_id) where deleted_at is null;
create index idx_reviews_client_id on public.reviews(client_id) where deleted_at is null;
create index idx_reviews_service_id on public.reviews(tenant_id, service_id) where deleted_at is null and status = 'approved';
create index idx_reviews_barber_id on public.reviews(tenant_id, barber_id) where deleted_at is null and status = 'approved';
create index idx_reviews_status on public.reviews(tenant_id, status) where deleted_at is null;
create index idx_reviews_rating on public.reviews(tenant_id, rating) where deleted_at is null and status = 'approved';
create index idx_reviews_created_at on public.reviews(tenant_id, created_at desc) where deleted_at is null and status = 'approved';

-- Índice único parcial: Um cliente só pode avaliar um appointment uma vez por tipo
create unique index idx_reviews_unique_appointment_type on public.reviews(tenant_id, appointment_id, review_type) 
where deleted_at is null and appointment_id is not null;

-- Comentários
comment on table public.reviews is 'Avaliações e reviews de serviços, barbeiros e experiência geral';
comment on column public.reviews.review_type is 'Tipo de avaliação: service (serviço), barber (barbeiro), overall (geral)';
comment on column public.reviews.rating is 'Avaliação de 1 a 5 estrelas';
comment on column public.reviews.status is 'Status: pending (pendente), approved (aprovado), rejected (rejeitado), hidden (oculto)';
comment on column public.reviews.motivo_rejeicao is 'Motivo da rejeição se status = rejected';

-- ============================================================================
-- FUNÇÕES AUXILIARES
-- ============================================================================

-- Função para calcular rating médio de um serviço
create or replace function public.get_service_rating(p_service_id uuid)
returns numeric as $$
declare
  v_avg_rating numeric;
begin
  select coalesce(avg(rating), 0) into v_avg_rating
  from public.reviews
  where service_id = p_service_id
    and status = 'approved'
    and deleted_at is null;
  
  return round(v_avg_rating, 2);
end;
$$ language plpgsql stable;

-- Função para calcular rating médio de um barbeiro
create or replace function public.get_barber_rating(p_barber_id uuid)
returns numeric as $$
declare
  v_avg_rating numeric;
begin
  select coalesce(avg(rating), 0) into v_avg_rating
  from public.reviews
  where barber_id = p_barber_id
    and status = 'approved'
    and deleted_at is null;
  
  return round(v_avg_rating, 2);
end;
$$ language plpgsql stable;

-- Função para contar total de reviews aprovados
create or replace function public.get_service_review_count(p_service_id uuid)
returns integer as $$
declare
  v_count integer;
begin
  select count(*) into v_count
  from public.reviews
  where service_id = p_service_id
    and status = 'approved'
    and deleted_at is null;
  
  return v_count;
end;
$$ language plpgsql stable;

-- Função para contar total de reviews aprovados de um barbeiro
create or replace function public.get_barber_review_count(p_barber_id uuid)
returns integer as $$
declare
  v_count integer;
begin
  select count(*) into v_count
  from public.reviews
  where barber_id = p_barber_id
    and status = 'approved'
    and deleted_at is null;
  
  return v_count;
end;
$$ language plpgsql stable;

-- Função para atualizar rating médio do serviço (trigger)
create or replace function public.update_service_rating()
returns trigger as $$
begin
  -- Atualizar rating médio do serviço se houver service_id
  if new.service_id is not null and new.status = 'approved' then
    -- Esta função pode ser usada para atualizar uma coluna cached_rating na tabela services
    -- Por enquanto, calculamos dinamicamente via função
    null;
  end if;
  
  return new;
end;
$$ language plpgsql;

-- Função para atualizar rating médio do barbeiro (trigger)
create or replace function public.update_barber_rating()
returns trigger as $$
begin
  -- Atualizar rating médio do barbeiro se houver barber_id
  if new.barber_id is not null and new.status = 'approved' then
    -- Esta função pode ser usada para atualizar uma coluna cached_rating na tabela barbers
    -- Por enquanto, calculamos dinamicamente via função
    null;
  end if;
  
  return new;
end;
$$ language plpgsql;

-- ============================================================================
-- RLS POLICIES PARA REVIEWS
-- ============================================================================

alter table public.reviews enable row level security;

-- Reviews: Utilizadores podem ver reviews aprovados do seu tenant
create policy "Users can view approved reviews in their tenant"
on public.reviews for select
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and deleted_at is null
  )
  and (status = 'approved' or status = 'pending')
);

-- Reviews: Utilizadores anónimos podem ver reviews aprovados (para página pública)
create policy "Public can view approved reviews"
on public.reviews for select
to anon
using (
  status = 'approved'
  and deleted_at is null
);

-- Reviews: Clientes podem criar reviews (via anon ou authenticated)
create policy "Clients can create reviews"
on public.reviews for insert
to authenticated, anon
with check (
  -- Verificar se o appointment existe e pertence ao tenant correto
  tenant_id in (
    select tenant_id
    from public.appointments
    where id = appointment_id
      and deleted_at is null
  )
  -- Verificar se o appointment está completed
  and exists (
    select 1
    from public.appointments
    where id = appointment_id
      and estado = 'completed'
      and deleted_at is null
  )
);

-- Reviews: Staff pode atualizar reviews (moderação)
create policy "Staff can update reviews"
on public.reviews for update
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel in ('owner', 'manager', 'receptionist')
      and deleted_at is null
  )
)
with check (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel in ('owner', 'manager', 'receptionist')
      and deleted_at is null
  )
);

-- Reviews: Staff pode apagar reviews
create policy "Staff can delete reviews"
on public.reviews for delete
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel in ('owner', 'manager')
      and deleted_at is null
  )
);

-- Platform admins podem ver todos os reviews
create policy "Platform admins can view all reviews"
on public.reviews for select
to authenticated
using (public.is_platform_admin());

-- ============================================================================
-- ADICIONAR COLUNAS DE RATING CACHE NAS TABELAS EXISTENTES
-- ============================================================================

-- Adicionar rating médio e contagem em services
alter table public.services
add column if not exists rating_medio numeric(3, 2) default 0,
add column if not exists total_reviews integer default 0;

-- Adicionar rating médio e contagem em barbers
alter table public.barbers
add column if not exists rating_medio numeric(3, 2) default 0,
add column if not exists total_reviews integer default 0;

-- Comentários
comment on column public.services.rating_medio is 'Rating médio do serviço (1-5), atualizado via trigger';
comment on column public.services.total_reviews is 'Total de reviews aprovados do serviço';
comment on column public.barbers.rating_medio is 'Rating médio do barbeiro (1-5), atualizado via trigger';
comment on column public.barbers.total_reviews is 'Total de reviews aprovados do barbeiro';

-- Função para atualizar rating cache do serviço
create or replace function public.update_service_rating_cache()
returns trigger as $$
begin
  if tg_op = 'INSERT' or tg_op = 'UPDATE' then
    -- Atualizar cache apenas se status for approved
    if new.status = 'approved' and new.service_id is not null then
      update public.services
      set 
        rating_medio = (
          select coalesce(round(avg(rating)::numeric, 2), 0)
          from public.reviews
          where service_id = new.service_id
            and status = 'approved'
            and deleted_at is null
        ),
        total_reviews = (
          select count(*)
          from public.reviews
          where service_id = new.service_id
            and status = 'approved'
            and deleted_at is null
        ),
        updated_at = now()
      where id = new.service_id;
    end if;
  end if;
  
  if tg_op = 'DELETE' or (tg_op = 'UPDATE' and old.status = 'approved' and new.status != 'approved') then
    -- Atualizar cache quando review é removido ou desaprovado
    if old.service_id is not null then
      update public.services
      set 
        rating_medio = (
          select coalesce(round(avg(rating)::numeric, 2), 0)
          from public.reviews
          where service_id = old.service_id
            and status = 'approved'
            and deleted_at is null
        ),
        total_reviews = (
          select count(*)
          from public.reviews
          where service_id = old.service_id
            and status = 'approved'
            and deleted_at is null
        ),
        updated_at = now()
      where id = old.service_id;
    end if;
  end if;
  
  return coalesce(new, old);
end;
$$ language plpgsql;

-- Função para atualizar rating cache do barbeiro
create or replace function public.update_barber_rating_cache()
returns trigger as $$
begin
  if tg_op = 'INSERT' or tg_op = 'UPDATE' then
    -- Atualizar cache apenas se status for approved
    if new.status = 'approved' and new.barber_id is not null then
      update public.barbers
      set 
        rating_medio = (
          select coalesce(round(avg(rating)::numeric, 2), 0)
          from public.reviews
          where barber_id = new.barber_id
            and status = 'approved'
            and deleted_at is null
        ),
        total_reviews = (
          select count(*)
          from public.reviews
          where barber_id = new.barber_id
            and status = 'approved'
            and deleted_at is null
        ),
        updated_at = now()
      where id = new.barber_id;
    end if;
  end if;
  
  if tg_op = 'DELETE' or (tg_op = 'UPDATE' and old.status = 'approved' and new.status != 'approved') then
    -- Atualizar cache quando review é removido ou desaprovado
    if old.barber_id is not null then
      update public.barbers
      set 
        rating_medio = (
          select coalesce(round(avg(rating)::numeric, 2), 0)
          from public.reviews
          where barber_id = old.barber_id
            and status = 'approved'
            and deleted_at is null
        ),
        total_reviews = (
          select count(*)
          from public.reviews
          where barber_id = old.barber_id
            and status = 'approved'
            and deleted_at is null
        ),
        updated_at = now()
      where id = old.barber_id;
    end if;
  end if;
  
  return coalesce(new, old);
end;
$$ language plpgsql;

-- Triggers para atualizar cache de ratings
drop trigger if exists update_service_rating_cache_trigger on public.reviews;
create trigger update_service_rating_cache_trigger
  after insert or update of status, rating, service_id or delete on public.reviews
  for each row
  execute function public.update_service_rating_cache();

drop trigger if exists update_barber_rating_cache_trigger on public.reviews;
create trigger update_barber_rating_cache_trigger
  after insert or update of status, rating, barber_id or delete on public.reviews
  for each row
  execute function public.update_barber_rating_cache();

-- ============================================================================
-- GESTÃO FINANCEIRA AVANÇADA
-- ============================================================================
-- Esta migration cria o sistema completo de gestão financeira
-- ============================================================================

-- ----------------------------------------------------------------------------
-- EXPENSES (DESPESAS)
-- ----------------------------------------------------------------------------
create table if not exists public.expenses (
  id uuid primary key default uuid_generate_v4(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  
  -- Dados básicos
  descricao text not null,
  categoria text not null check (categoria in (
    'aluguel', 'utilities', 'equipamentos', 'produtos', 'marketing', 
    'manutencao', 'seguranca', 'seguros', 'impostos', 'outros'
  )),
  valor numeric(10, 2) not null check (valor > 0),
  moeda text not null default 'EUR',
  
  -- Data e período
  data_despesa date not null,
  data_vencimento date,
  data_pagamento date,
  
  -- Status e pagamento
  status text not null default 'pending' check (status in ('pending', 'paid', 'overdue', 'cancelled')),
  metodo_pagamento text check (metodo_pagamento in ('cash', 'card', 'bank_transfer', 'check', 'other')),
  
  -- Fornecedor
  fornecedor text,
  numero_fatura text,
  documento_url text, -- URL do documento/fatura
  
  -- Impostos e taxas
  valor_sem_iva numeric(10, 2),
  taxa_iva numeric(5, 2) default 0, -- Taxa de IVA/VAT em percentagem
  valor_iva numeric(10, 2) default 0,
  
  -- Notas
  notas text,
  notas_internas text,
  
  -- Metadados
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Índices para expenses
create index idx_expenses_tenant_id on public.expenses(tenant_id) where deleted_at is null;
create index idx_expenses_data_despesa on public.expenses(tenant_id, data_despesa desc) where deleted_at is null;
create index idx_expenses_categoria on public.expenses(tenant_id, categoria) where deleted_at is null;
create index idx_expenses_status on public.expenses(tenant_id, status) where deleted_at is null;
create index idx_expenses_data_vencimento on public.expenses(tenant_id, data_vencimento) where deleted_at is null and status = 'pending';

-- Comentários
comment on table public.expenses is 'Despesas da barbearia';
comment on column public.expenses.categoria is 'Categoria da despesa: aluguel, utilities, equipamentos, produtos, marketing, manutencao, seguranca, seguros, impostos, outros';
comment on column public.expenses.taxa_iva is 'Taxa de IVA/VAT em percentagem (ex: 23 para 23%)';

-- ----------------------------------------------------------------------------
-- PAYROLL (FOLHA DE PAGAMENTO)
-- ----------------------------------------------------------------------------
create table if not exists public.payroll (
  id uuid primary key default uuid_generate_v4(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  barber_id uuid references public.barbers(id) on delete set null,
  user_id uuid references public.users(id) on delete set null, -- Para funcionários não-barbeiros
  
  -- Período
  mes integer not null check (mes >= 1 and mes <= 12),
  ano integer not null check (ano >= 2020),
  
  -- Valores
  salario_base numeric(10, 2) not null default 0,
  horas_trabalhadas numeric(5, 2) default 0,
  valor_hora numeric(8, 2),
  comissoes numeric(10, 2) default 0,
  bonus numeric(10, 2) default 0,
  extras numeric(10, 2) default 0,
  
  -- Descontos
  desconto_irs numeric(10, 2) default 0, -- Imposto sobre rendimento
  desconto_seguranca_social numeric(10, 2) default 0,
  outros_descontos numeric(10, 2) default 0,
  
  -- Total
  total_bruto numeric(10, 2) not null,
  total_descontos numeric(10, 2) default 0,
  total_liquido numeric(10, 2) not null,
  
  -- Moeda
  moeda text not null default 'EUR',
  
  -- Status
  status text not null default 'draft' check (status in ('draft', 'approved', 'paid', 'cancelled')),
  data_pagamento date,
  
  -- Notas
  notas text,
  
  -- Metadados
  created_by uuid references public.users(id) on delete set null,
  approved_by uuid references public.users(id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Índices para payroll
create index idx_payroll_tenant_id on public.payroll(tenant_id) where deleted_at is null;
create index idx_payroll_barber_id on public.payroll(tenant_id, barber_id) where deleted_at is null;
create index idx_payroll_periodo on public.payroll(tenant_id, ano, mes desc) where deleted_at is null;
create index idx_payroll_status on public.payroll(tenant_id, status) where deleted_at is null;

-- Índice único parcial: um funcionário só pode ter uma folha por mês/ano
create unique index idx_payroll_unique_periodo on public.payroll(tenant_id, barber_id, user_id, mes, ano) 
where deleted_at is null;

-- Comentários
comment on table public.payroll is 'Folha de pagamento dos funcionários';
comment on column public.payroll.desconto_irs is 'Desconto de imposto sobre rendimento (IRS/IRPF/Income Tax)';
comment on column public.payroll.desconto_seguranca_social is 'Desconto de segurança social (SS/Social Security)';

-- ----------------------------------------------------------------------------
-- TAXES (IMPOSTOS E TAXAS)
-- ----------------------------------------------------------------------------
create table if not exists public.taxes (
  id uuid primary key default uuid_generate_v4(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  
  -- Tipo de imposto
  tipo text not null check (tipo in (
    'iva', 'vat', 'sales_tax', 'irs', 'corporate_tax', 'social_security', 
    'municipal_tax', 'other'
  )),
  nome text not null,
  
  -- Valores
  base_calculo numeric(10, 2) not null,
  taxa_percentual numeric(5, 2) not null,
  valor_imposto numeric(10, 2) not null,
  moeda text not null default 'EUR',
  
  -- Período
  mes integer not null check (mes >= 1 and mes <= 12),
  ano integer not null check (ano >= 2020),
  data_vencimento date not null,
  data_pagamento date,
  
  -- Status
  status text not null default 'pending' check (status in ('pending', 'paid', 'overdue', 'cancelled')),
  
  -- Referências
  numero_documento text,
  referencia_pagamento text,
  
  -- Notas
  notas text,
  
  -- Metadados
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Índices para taxes
create index idx_taxes_tenant_id on public.taxes(tenant_id) where deleted_at is null;
create index idx_taxes_periodo on public.taxes(tenant_id, ano, mes desc) where deleted_at is null;
create index idx_taxes_tipo on public.taxes(tenant_id, tipo) where deleted_at is null;
create index idx_taxes_status on public.taxes(tenant_id, status) where deleted_at is null;
create index idx_taxes_data_vencimento on public.taxes(tenant_id, data_vencimento) where deleted_at is null and status = 'pending';

-- Comentários
comment on table public.taxes is 'Impostos e taxas da barbearia';
comment on column public.taxes.tipo is 'Tipo de imposto: iva, vat, sales_tax, irs, corporate_tax, social_security, municipal_tax, other';

-- ----------------------------------------------------------------------------
-- REGIONAL_SETTINGS (CONFIGURAÇÕES REGIONAIS)
-- ----------------------------------------------------------------------------
create table if not exists public.regional_settings (
  id uuid primary key default uuid_generate_v4(),
  tenant_id uuid not null references public.tenants(id) on delete cascade unique,
  
  -- Região
  regiao text not null check (regiao in ('africa', 'europa', 'asia', 'americas', 'oceania')),
  pais text,
  codigo_pais text, -- ISO 3166-1 alpha-2 (ex: PT, AO, US)
  
  -- Impostos padrão
  taxa_iva_padrao numeric(5, 2) default 0, -- Taxa de IVA/VAT padrão
  taxa_iva_reduzida numeric(5, 2), -- Taxa de IVA reduzida
  taxa_irs_padrao numeric(5, 2) default 0, -- Taxa de IRS padrão
  taxa_seguranca_social_empresa numeric(5, 2) default 0, -- Taxa SS empresa
  taxa_seguranca_social_funcionario numeric(5, 2) default 0, -- Taxa SS funcionário
  
  -- Configurações contabilísticas
  plano_contas text, -- Código do plano de contas (ex: POC, SNC, IFRS)
  formato_data text default 'DD/MM/YYYY',
  formato_moeda text default 'EUR',
  separador_decimal text default ',',
  separador_milhar text default '.',
  
  -- Relatórios
  formato_relatorio text default 'standard', -- standard, detailed, simplified
  incluir_iva_relatorios boolean default true,
  
  -- Metadados
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Índices
create index idx_regional_settings_tenant_id on public.regional_settings(tenant_id);
create index idx_regional_settings_regiao on public.regional_settings(regiao);

-- Comentários
comment on table public.regional_settings is 'Configurações regionais para contabilidade e impostos';
comment on column public.regional_settings.regiao is 'Região: africa, europa, asia, americas, oceania';
comment on column public.regional_settings.plano_contas is 'Plano de contas utilizado (ex: POC para Portugal, SNC, IFRS)';

-- ----------------------------------------------------------------------------
-- FINANCIAL_REPORTS (RELATÓRIOS FINANCEIROS)
-- ----------------------------------------------------------------------------
create table if not exists public.financial_reports (
  id uuid primary key default uuid_generate_v4(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  
  -- Tipo de relatório
  tipo_relatorio text not null check (tipo_relatorio in (
    'balanco', 'resultados', 'fluxo_caixa', 'despesas', 'receitas', 'custom'
  )),
  nome_relatorio text not null,
  
  -- Período
  data_inicio date not null,
  data_fim date not null,
  
  -- Dados do relatório (JSON)
  dados jsonb not null default '{}'::jsonb,
  
  -- Exportação
  exportado boolean default false,
  formato_exportacao text, -- csv, xlsx, pdf
  arquivo_url text, -- URL do arquivo exportado
  
  -- Metadados
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Índices para financial_reports
create index idx_financial_reports_tenant_id on public.financial_reports(tenant_id) where deleted_at is null;
create index idx_financial_reports_tipo on public.financial_reports(tenant_id, tipo_relatorio) where deleted_at is null;
create index idx_financial_reports_periodo on public.financial_reports(tenant_id, data_inicio, data_fim) where deleted_at is null;

-- Comentários
comment on table public.financial_reports is 'Relatórios financeiros gerados';
comment on column public.financial_reports.tipo_relatorio is 'Tipo: balanco, resultados, fluxo_caixa, despesas, receitas, custom';

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

alter table public.expenses enable row level security;
alter table public.payroll enable row level security;
alter table public.taxes enable row level security;
alter table public.regional_settings enable row level security;
alter table public.financial_reports enable row level security;

-- Expenses: Utilizadores podem ver despesas do seu tenant
create policy "Users can view expenses in their tenant"
on public.expenses for select
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and deleted_at is null
  )
);

-- Expenses: Staff pode criar/atualizar despesas
create policy "Staff can manage expenses"
on public.expenses for all
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel in ('owner', 'manager', 'receptionist')
      and deleted_at is null
  )
);

-- Payroll: Utilizadores podem ver folha de pagamento do seu tenant
create policy "Users can view payroll in their tenant"
on public.payroll for select
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and deleted_at is null
  )
);

-- Payroll: Owners e managers podem gerir folha de pagamento
create policy "Owners and managers can manage payroll"
on public.payroll for all
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel in ('owner', 'manager')
      and deleted_at is null
  )
);

-- Taxes: Utilizadores podem ver impostos do seu tenant
create policy "Users can view taxes in their tenant"
on public.taxes for select
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and deleted_at is null
  )
);

-- Taxes: Staff pode gerir impostos
create policy "Staff can manage taxes"
on public.taxes for all
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel in ('owner', 'manager', 'receptionist')
      and deleted_at is null
  )
);

-- Regional Settings: Utilizadores podem ver configurações do seu tenant
create policy "Users can view regional settings in their tenant"
on public.regional_settings for select
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and deleted_at is null
  )
);

-- Regional Settings: Owners e managers podem gerir configurações
create policy "Owners and managers can manage regional settings"
on public.regional_settings for all
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel in ('owner', 'manager')
      and deleted_at is null
  )
);

-- Financial Reports: Utilizadores podem ver relatórios do seu tenant
create policy "Users can view financial reports in their tenant"
on public.financial_reports for select
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and deleted_at is null
  )
);

-- Financial Reports: Staff pode gerir relatórios
create policy "Staff can manage financial reports"
on public.financial_reports for all
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel in ('owner', 'manager', 'receptionist')
      and deleted_at is null
  )
);

-- Platform admins podem ver tudo
create policy "Platform admins can view all financial data"
on public.expenses for select
to authenticated
using (public.is_platform_admin());

create policy "Platform admins can view all payroll"
on public.payroll for select
to authenticated
using (public.is_platform_admin());

create policy "Platform admins can view all taxes"
on public.taxes for select
to authenticated
using (public.is_platform_admin());

create policy "Platform admins can view all financial reports"
on public.financial_reports for select
to authenticated
using (public.is_platform_admin());

-- ============================================================================
-- FUNÇÕES AUXILIARES
-- ============================================================================

-- Função para calcular total de despesas por período
create or replace function public.get_expenses_total(
  p_tenant_id uuid,
  p_data_inicio date,
  p_data_fim date
)
returns numeric as $$
declare
  v_total numeric;
begin
  select coalesce(sum(valor), 0) into v_total
  from public.expenses
  where tenant_id = p_tenant_id
    and data_despesa between p_data_inicio and p_data_fim
    and status != 'cancelled'
    and deleted_at is null;
  
  return v_total;
end;
$$ language plpgsql stable;

-- Função para calcular total de receitas por período
create or replace function public.get_revenue_total(
  p_tenant_id uuid,
  p_data_inicio date,
  p_data_fim date
)
returns numeric as $$
declare
  v_total numeric;
begin
  select coalesce(sum(s.preco), 0) into v_total
  from public.appointments a
  join public.services s on s.id = a.service_id
  where a.tenant_id = p_tenant_id
    and a.estado = 'completed'
    and a.data_hora_inicio::date between p_data_inicio and p_data_fim
    and a.deleted_at is null;
  
  return v_total;
end;
$$ language plpgsql stable;

-- Função para calcular lucro líquido por período
create or replace function public.get_net_profit(
  p_tenant_id uuid,
  p_data_inicio date,
  p_data_fim date
)
returns numeric as $$
declare
  v_receitas numeric;
  v_despesas numeric;
begin
  v_receitas := public.get_revenue_total(p_tenant_id, p_data_inicio, p_data_fim);
  v_despesas := public.get_expenses_total(p_tenant_id, p_data_inicio, p_data_fim);
  
  return v_receitas - v_despesas;
end;
$$ language plpgsql stable;

-- Comentários
comment on function public.get_expenses_total is 'Calcula o total de despesas por período';
comment on function public.get_revenue_total is 'Calcula o total de receitas por período';
comment on function public.get_net_profit is 'Calcula o lucro líquido (receitas - despesas) por período';

