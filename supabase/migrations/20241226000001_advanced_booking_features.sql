-- ============================================================================
-- FUNCIONALIDADES AVANÇADAS DE AGENDAMENTO
-- ============================================================================
-- Esta migration adiciona funcionalidades avançadas de agendamento
-- ============================================================================

-- ----------------------------------------------------------------------------
-- RECURRING_APPOINTMENTS (AGENDAMENTOS RECORRENTES)
-- ----------------------------------------------------------------------------
create table if not exists public.recurring_appointments (
  id uuid primary key default uuid_generate_v4(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  parent_appointment_id uuid references public.appointments(id) on delete cascade,
  
  -- Configuração de recorrência
  frequencia text not null check (frequencia in ('daily', 'weekly', 'biweekly', 'monthly', 'custom')),
  intervalo integer default 1, -- A cada X dias/semanas/meses
  dia_semana integer[], -- Para weekly: [1,3,5] = segunda, quarta, sexta
  dia_mes integer, -- Para monthly: dia do mês (1-31)
  
  -- Período
  data_inicio date not null,
  data_fim date, -- null = sem fim
  ocorrencias integer, -- Número total de ocorrências (null = ilimitado)
  
  -- Dados do agendamento
  service_id uuid references public.services(id) on delete restrict,
  barber_id uuid references public.barbers(id) on delete restrict,
  client_id uuid references public.clients(id) on delete set null,
  cliente_nome text not null,
  cliente_email text,
  cliente_telefone text,
  hora_inicio time not null,
  duracao_minutos integer not null,
  notas text,
  
  -- Status
  ativo boolean default true,
  geradas integer default 0, -- Número de agendamentos gerados
  
  -- Metadados
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Índices
create index idx_recurring_appointments_tenant_id on public.recurring_appointments(tenant_id) where deleted_at is null;
create index idx_recurring_appointments_parent on public.recurring_appointments(parent_appointment_id) where deleted_at is null;
create index idx_recurring_appointments_ativo on public.recurring_appointments(tenant_id, ativo) where deleted_at is null and ativo = true;

-- Comentários
comment on table public.recurring_appointments is 'Agendamentos recorrentes';
comment on column public.recurring_appointments.frequencia is 'Frequência: daily, weekly, biweekly, monthly, custom';
comment on column public.recurring_appointments.dia_semana is 'Array de dias da semana (0=domingo, 6=sábado) para recorrência semanal';

-- ----------------------------------------------------------------------------
-- GROUP_APPOINTMENTS (AGENDAMENTOS EM GRUPO)
-- ----------------------------------------------------------------------------
create table if not exists public.group_appointments (
  id uuid primary key default uuid_generate_v4(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  
  -- Dados do grupo
  nome_grupo text not null,
  descricao text,
  data_hora_inicio timestamptz not null,
  data_hora_fim timestamptz not null,
  
  -- Serviço e barbeiros
  service_id uuid references public.services(id) on delete restrict,
  barber_ids uuid[], -- Array de barbeiros que participam
  
  -- Status
  status text not null default 'scheduled' check (status in ('scheduled', 'confirmed', 'in_progress', 'completed', 'canceled')),
  
  -- Metadados
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Tabela de participantes do grupo
create table if not exists public.group_appointment_participants (
  id uuid primary key default uuid_generate_v4(),
  group_appointment_id uuid not null references public.group_appointments(id) on delete cascade,
  appointment_id uuid references public.appointments(id) on delete set null,
  client_id uuid references public.clients(id) on delete set null,
  cliente_nome text not null,
  cliente_email text,
  cliente_telefone text,
  barber_id uuid references public.barbers(id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'completed', 'canceled')),
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique(group_appointment_id, appointment_id) where deleted_at is null
);

-- Índices
create index idx_group_appointments_tenant_id on public.group_appointments(tenant_id) where deleted_at is null;
create index idx_group_participants_group on public.group_appointment_participants(group_appointment_id) where deleted_at is null;
create index idx_group_participants_appointment on public.group_appointment_participants(appointment_id) where deleted_at is null;

-- Comentários
comment on table public.group_appointments is 'Agendamentos em grupo (múltiplos clientes/barbeiros simultâneos)';
comment on table public.group_appointment_participants is 'Participantes de agendamentos em grupo';

-- ----------------------------------------------------------------------------
-- TIME_BLOCKS (BLOQUEIOS DE HORÁRIO)
-- ----------------------------------------------------------------------------
create table if not exists public.time_blocks (
  id uuid primary key default uuid_generate_v4(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  barber_id uuid references public.barbers(id) on delete cascade, -- null = bloqueio geral
  
  -- Tipo de bloqueio
  tipo text not null check (tipo in ('ferias', 'manutencao', 'evento', 'outro')),
  motivo text not null,
  descricao text,
  
  -- Período
  data_inicio date not null,
  data_fim date not null,
  hora_inicio time,
  hora_fim time,
  repetir_semanalmente boolean default false,
  dias_semana integer[], -- Para repetição semanal
  
  -- Status
  ativo boolean default true,
  
  -- Metadados
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Índices
create index idx_time_blocks_tenant_id on public.time_blocks(tenant_id) where deleted_at is null;
create index idx_time_blocks_barber_id on public.time_blocks(tenant_id, barber_id) where deleted_at is null;
create index idx_time_blocks_periodo on public.time_blocks(tenant_id, data_inicio, data_fim) where deleted_at is null and ativo = true;

-- Comentários
comment on table public.time_blocks is 'Bloqueios de horário (férias, manutenção, eventos)';
comment on column public.time_blocks.tipo is 'Tipo: ferias, manutencao, evento, outro';
comment on column public.time_blocks.barber_id is 'null = bloqueio geral para toda a barbearia';

-- ----------------------------------------------------------------------------
-- APPOINTMENT_TRANSFERS (TRANSFERÊNCIAS DE MARCAÇÕES)
-- ----------------------------------------------------------------------------
create table if not exists public.appointment_transfers (
  id uuid primary key default uuid_generate_v4(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  
  -- Transferência
  barber_id_origem uuid not null references public.barbers(id) on delete restrict,
  barber_id_destino uuid not null references public.barbers(id) on delete restrict,
  data_hora_origem timestamptz not null,
  data_hora_destino timestamptz not null,
  
  -- Motivo
  motivo text,
  
  -- Status
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'rejected', 'cancelled')),
  confirmado_por uuid references public.users(id) on delete set null,
  confirmado_at timestamptz,
  
  -- Metadados
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Índices
create index idx_appointment_transfers_tenant_id on public.appointment_transfers(tenant_id) where deleted_at is null;
create index idx_appointment_transfers_appointment on public.appointment_transfers(appointment_id) where deleted_at is null;
create index idx_appointment_transfers_status on public.appointment_transfers(tenant_id, status) where deleted_at is null;

-- Comentários
comment on table public.appointment_transfers is 'Transferências de marcações entre barbeiros';

-- ----------------------------------------------------------------------------
-- INTEGRATIONS (INTEGRAÇÕES)
-- ----------------------------------------------------------------------------
create table if not exists public.integrations (
  id uuid primary key default uuid_generate_v4(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  
  -- Tipo de integração
  tipo text not null check (tipo in (
    'google_calendar', 'outlook_calendar', 'apple_calendar',
    'whatsapp_business', 'instagram', 'facebook', 'custom_api'
  )),
  nome text not null,
  
  -- Credenciais (criptografadas)
  credentials jsonb, -- Armazenar tokens, API keys, etc.
  
  -- Configurações
  config jsonb default '{}'::jsonb,
  ativo boolean default false,
  
  -- Sincronização
  ultima_sincronizacao timestamptz,
  proxima_sincronizacao timestamptz,
  sincronizar_automaticamente boolean default true,
  
  -- Metadados
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  
  unique(tenant_id, tipo) where deleted_at is null
);

-- Índices
create index idx_integrations_tenant_id on public.integrations(tenant_id) where deleted_at is null;
create index idx_integrations_tipo on public.integrations(tenant_id, tipo) where deleted_at is null;
create index idx_integrations_ativo on public.integrations(tenant_id, ativo) where deleted_at is null and ativo = true;

-- Comentários
comment on table public.integrations is 'Integrações externas (calendários, redes sociais, APIs)';
comment on column public.integrations.credentials is 'Credenciais criptografadas (tokens, API keys)';
comment on column public.integrations.config is 'Configurações específicas da integração';

-- ----------------------------------------------------------------------------
-- WEBHOOKS
-- ----------------------------------------------------------------------------
create table if not exists public.webhooks (
  id uuid primary key default uuid_generate_v4(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  
  -- Configuração
  nome text not null,
  url text not null,
  eventos text[] not null, -- ['appointment.created', 'appointment.updated', etc.]
  metodo text not null default 'POST' check (metodo in ('GET', 'POST', 'PUT')),
  headers jsonb default '{}'::jsonb,
  
  -- Segurança
  secret text, -- Secret para assinatura
  ativo boolean default true,
  
  -- Estatísticas
  total_requests integer default 0,
  sucesso_requests integer default 0,
  falha_requests integer default 0,
  ultima_requisicao timestamptz,
  ultima_resposta text,
  
  -- Metadados
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Índices
create index idx_webhooks_tenant_id on public.webhooks(tenant_id) where deleted_at is null;
create index idx_webhooks_ativo on public.webhooks(tenant_id, ativo) where deleted_at is null and ativo = true;

-- Comentários
comment on table public.webhooks is 'Webhooks para eventos da plataforma';
comment on column public.webhooks.eventos is 'Array de eventos: appointment.created, appointment.updated, appointment.cancelled, etc.';

-- ----------------------------------------------------------------------------
-- API_KEYS (CHAVES DE API)
-- ----------------------------------------------------------------------------
create table if not exists public.api_keys (
  id uuid primary key default uuid_generate_v4(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  
  -- Chave
  nome text not null,
  key_hash text not null unique, -- Hash da chave (nunca armazenar a chave em texto plano)
  prefix text not null, -- Prefixo da chave (ex: "sk_live_")
  
  -- Permissões
  permissoes text[] default '{}'::text[], -- ['read', 'write', 'admin']
  scopes text[] default '{}'::text[], -- ['appointments', 'clients', 'services', etc.]
  
  -- Limites
  rate_limit integer default 100, -- Requisições por hora
  expires_at timestamptz,
  
  -- Status
  ativo boolean default true,
  ultimo_uso timestamptz,
  
  -- Metadados
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Índices
create index idx_api_keys_tenant_id on public.api_keys(tenant_id) where deleted_at is null;
create index idx_api_keys_hash on public.api_keys(key_hash) where deleted_at is null and ativo = true;

-- Comentários
comment on table public.api_keys is 'Chaves de API para integrações externas';
comment on column public.api_keys.key_hash is 'Hash da chave (SHA-256) - nunca armazenar a chave original';

-- ============================================================================
-- FUNÇÕES DE VALIDAÇÃO DE PLANOS
-- ============================================================================

-- Função para verificar limite de barbeiros por plano
create or replace function public.check_plan_barber_limit(
  p_tenant_id uuid
)
returns boolean as $$
declare
  v_plano text;
  v_max_barbers integer;
  v_current_count integer;
begin
  -- Buscar plano do tenant
  select plano, max_barbers into v_plano, v_max_barbers
  from public.tenants
  where id = p_tenant_id
    and deleted_at is null;
  
  if v_plano is null then
    return false;
  end if;
  
  -- Contar barbeiros ativos
  select count(*) into v_current_count
  from public.barbers
  where tenant_id = p_tenant_id
    and ativo = true
    and deleted_at is null;
  
  -- Verificar limite
  if v_max_barbers is not null and v_current_count >= v_max_barbers then
    return false;
  end if;
  
  return true;
end;
$$ language plpgsql stable;

-- Função para verificar limite de marcações mensais
create or replace function public.check_plan_appointment_limit(
  p_tenant_id uuid,
  p_mes integer,
  p_ano integer
)
returns boolean as $$
declare
  v_plano text;
  v_max_appointments integer;
  v_current_count integer;
begin
  -- Buscar plano do tenant
  select plano into v_plano
  from public.tenants
  where id = p_tenant_id
    and deleted_at is null;
  
  if v_plano is null then
    return false;
  end if;
  
  -- Definir limite baseado no plano
  case v_plano
    when 'basic' then v_max_appointments := 300;
    when 'standard' then v_max_appointments := null; -- Ilimitado
    when 'premium' then v_max_appointments := null; -- Ilimitado
    else v_max_appointments := 0;
  end case;
  
  -- Se ilimitado, retornar true
  if v_max_appointments is null then
    return true;
  end if;
  
  -- Contar marcações do mês
  select count(*) into v_current_count
  from public.appointments
  where tenant_id = p_tenant_id
    and extract(month from data_hora_inicio) = p_mes
    and extract(year from data_hora_inicio) = p_ano
    and deleted_at is null;
  
  -- Verificar limite
  if v_current_count >= v_max_appointments then
    return false;
  end if;
  
  return true;
end;
$$ language plpgsql stable;

-- Função para verificar limite de localizações
create or replace function public.check_plan_location_limit(
  p_tenant_id uuid
)
returns boolean as $$
declare
  v_plano text;
  v_max_locations integer;
  v_current_count integer;
begin
  -- Buscar plano do tenant
  select plano into v_plano
  from public.tenants
  where id = p_tenant_id
    and deleted_at is null;
  
  if v_plano is null then
    return false;
  end if;
  
  -- Definir limite baseado no plano
  case v_plano
    when 'basic' then v_max_locations := 1;
    when 'standard' then v_max_locations := 3;
    when 'premium' then v_max_locations := null; -- Ilimitado
    else v_max_locations := 0;
  end case;
  
  -- Se ilimitado, retornar true
  if v_max_locations is null then
    return true;
  end if;
  
  -- Contar localizações
  select count(*) into v_current_count
  from public.locations
  where tenant_id = p_tenant_id
    and deleted_at is null;
  
  -- Verificar limite
  if v_current_count >= v_max_locations then
    return false;
  end if;
  
  return true;
end;
$$ language plpgsql stable;

-- Trigger para validar limite de barbeiros ao inserir/atualizar
create or replace function public.enforce_barber_limit()
returns trigger as $$
begin
  if tg_op = 'INSERT' then
    -- Verificar se pode adicionar mais barbeiros
    if not public.check_plan_barber_limit(new.tenant_id) then
      raise exception 'Limite de barbeiros excedido para o plano atual. Atualize o plano para adicionar mais barbeiros.';
    end if;
  elsif tg_op = 'UPDATE' then
    -- Se está ativando um barbeiro, verificar limite
    if old.ativo = false and new.ativo = true then
      if not public.check_plan_barber_limit(new.tenant_id) then
        raise exception 'Limite de barbeiros excedido para o plano atual. Atualize o plano para ativar mais barbeiros.';
      end if;
    end if;
  end if;
  
  return new;
end;
$$ language plpgsql;

drop trigger if exists enforce_barber_limit_trigger on public.barbers;
create trigger enforce_barber_limit_trigger
  before insert or update of ativo on public.barbers
  for each row
  execute function public.enforce_barber_limit();

-- Trigger para validar limite de marcações
create or replace function public.enforce_appointment_limit()
returns trigger as $$
declare
  v_mes integer;
  v_ano integer;
begin
  if tg_op = 'INSERT' then
    v_mes := extract(month from new.data_hora_inicio);
    v_ano := extract(year from new.data_hora_inicio);
    
    if not public.check_plan_appointment_limit(new.tenant_id, v_mes, v_ano) then
      raise exception 'Limite de marcações mensais excedido para o plano atual. Atualize o plano para criar mais marcações.';
    end if;
  end if;
  
  return new;
end;
$$ language plpgsql;

drop trigger if exists enforce_appointment_limit_trigger on public.appointments;
create trigger enforce_appointment_limit_trigger
  before insert on public.appointments
  for each row
  execute function public.enforce_appointment_limit();

-- Comentários
comment on function public.check_plan_barber_limit is 'Verifica se o tenant pode adicionar mais barbeiros baseado no plano';
comment on function public.check_plan_appointment_limit is 'Verifica se o tenant pode criar mais marcações baseado no plano';
comment on function public.check_plan_location_limit is 'Verifica se o tenant pode adicionar mais localizações baseado no plano';

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

alter table public.recurring_appointments enable row level security;
alter table public.group_appointments enable row level security;
alter table public.group_appointment_participants enable row level security;
alter table public.time_blocks enable row level security;
alter table public.appointment_transfers enable row level security;
alter table public.integrations enable row level security;
alter table public.webhooks enable row level security;
alter table public.api_keys enable row level security;

-- Recurring Appointments
create policy "Users can manage recurring appointments in their tenant"
on public.recurring_appointments for all
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel in ('owner', 'manager', 'receptionist', 'barber')
      and deleted_at is null
  )
);

-- Group Appointments
create policy "Users can manage group appointments in their tenant"
on public.group_appointments for all
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel in ('owner', 'manager', 'receptionist', 'barber')
      and deleted_at is null
  )
);

create policy "Users can manage group participants in their tenant"
on public.group_appointment_participants for all
to authenticated
using (
  group_appointment_id in (
    select id
    from public.group_appointments
    where tenant_id in (
      select tenant_id
      from public.tenant_users
      where user_id = (select auth.uid())
        and deleted_at is null
    )
  )
);

-- Time Blocks
create policy "Users can manage time blocks in their tenant"
on public.time_blocks for all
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

-- Appointment Transfers
create policy "Users can manage appointment transfers in their tenant"
on public.appointment_transfers for all
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel in ('owner', 'manager', 'receptionist', 'barber')
      and deleted_at is null
  )
);

-- Integrations
create policy "Users can manage integrations in their tenant"
on public.integrations for all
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

-- Webhooks
create policy "Users can manage webhooks in their tenant"
on public.webhooks for all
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

-- API Keys
create policy "Users can manage API keys in their tenant"
on public.api_keys for all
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

-- Platform admins podem ver tudo
create policy "Platform admins can view all advanced features"
on public.recurring_appointments for select
to authenticated
using (public.is_platform_admin());

create policy "Platform admins can view all integrations"
on public.integrations for select
to authenticated
using (public.is_platform_admin());

create policy "Platform admins can view all webhooks"
on public.webhooks for select
to authenticated
using (public.is_platform_admin());

