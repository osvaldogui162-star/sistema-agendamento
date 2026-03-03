-- ============================================================================
-- GESTÃO DE CLIENTES - TABELA CLIENTS
-- ============================================================================
-- Esta migration cria a tabela de clientes e funcionalidades relacionadas
-- ============================================================================

-- ----------------------------------------------------------------------------
-- CLIENTS (CLIENTES)
-- ----------------------------------------------------------------------------
create table if not exists public.clients (
  id uuid primary key default uuid_generate_v4(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  
  -- Dados básicos
  nome text not null,
  email text,
  telefone text not null,
  data_nascimento date,
  genero text check (genero in ('masculino', 'feminino', 'outro', null)),
  
  -- Endereço
  morada text,
  cidade text,
  codigo_postal text,
  pais text,
  
  -- Preferências e notas
  preferencias jsonb default '{}'::jsonb, -- {servico_preferido, barbeiro_preferido, horario_preferido}
  alergias text,
  notas text, -- Notas gerais sobre o cliente
  notas_internas text, -- Notas apenas para staff
  
  -- Status e segmentação
  status text not null default 'ativo' check (status in ('ativo', 'inativo', 'bloqueado')),
  vip boolean default false,
  frequente boolean default false,
  tags text[], -- Tags para segmentação: ['novo', 'frequente', 'vip', 'cancelou_3x', etc.]
  
  -- Métricas
  total_marcacoes integer default 0,
  total_gasto numeric(10, 2) default 0,
  ultima_marcacao timestamptz,
  primeira_marcacao timestamptz,
  
  -- Comunicação
  permite_email boolean default true,
  permite_sms boolean default true,
  permite_whatsapp boolean default false,
  
  -- Metadados
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  
  -- Constraints
  unique(tenant_id, telefone) -- Um telefone por tenant
);

-- Índices para clients
create index idx_clients_tenant_id on public.clients(tenant_id) where deleted_at is null;
create index idx_clients_telefone on public.clients(tenant_id, telefone) where deleted_at is null;
create index idx_clients_email on public.clients(tenant_id, email) where deleted_at is null and email is not null;
create index idx_clients_nome on public.clients(tenant_id, nome) where deleted_at is null;
create index idx_clients_status on public.clients(tenant_id, status) where deleted_at is null;
create index idx_clients_vip on public.clients(tenant_id, vip) where deleted_at is null and vip = true;
create index idx_clients_frequente on public.clients(tenant_id, frequente) where deleted_at is null and frequente = true;
create index idx_clients_tags on public.clients using gin(tags) where deleted_at is null;
create index idx_clients_ultima_marcacao on public.clients(tenant_id, ultima_marcacao desc) where deleted_at is null;

-- Comentários
comment on table public.clients is 'Base de clientes das barbearias';
comment on column public.clients.preferencias is 'JSON com preferências do cliente (servico_preferido, barbeiro_preferido, horario_preferido)';
comment on column public.clients.tags is 'Tags para segmentação e filtros avançados';
comment on column public.clients.total_marcacoes is 'Total de marcações realizadas (atualizado via trigger)';
comment on column public.clients.total_gasto is 'Total gasto pelo cliente (atualizado via trigger)';

-- ----------------------------------------------------------------------------
-- WAITLIST (LISTA DE ESPERA)
-- ----------------------------------------------------------------------------
create table if not exists public.waitlist (
  id uuid primary key default uuid_generate_v4(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  
  -- Dados do cliente (se não existir ainda)
  cliente_nome text,
  cliente_telefone text,
  cliente_email text,
  
  -- Serviço e barbeiro desejados
  service_id uuid references public.services(id) on delete set null,
  barber_id uuid references public.barbers(id) on delete set null,
  
  -- Preferências de data/hora
  data_preferencia date,
  hora_preferencia_min time,
  hora_preferencia_max time,
  flexivel boolean default true, -- Se aceita outras datas/horas
  
  -- Status
  status text not null default 'pendente' check (status in ('pendente', 'notificado', 'convertido', 'cancelado', 'expirado')),
  prioridade integer default 0, -- 0 = normal, 1 = alta, 2 = urgente
  
  -- Notificações
  notificado_at timestamptz,
  notificado_via text, -- 'email', 'sms', 'whatsapp'
  
  -- Conversão
  converted_to_appointment_id uuid references public.appointments(id) on delete set null,
  converted_at timestamptz,
  
  -- Notas
  notas text,
  
  -- Metadados
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz, -- Data de expiração da solicitação
  deleted_at timestamptz
);

-- Índices para waitlist
create index idx_waitlist_tenant_id on public.waitlist(tenant_id) where deleted_at is null;
create index idx_waitlist_client_id on public.waitlist(client_id) where deleted_at is null;
create index idx_waitlist_status on public.waitlist(tenant_id, status) where deleted_at is null;
create index idx_waitlist_data_preferencia on public.waitlist(tenant_id, data_preferencia) where deleted_at is null and status = 'pendente';
create index idx_waitlist_service_id on public.waitlist(tenant_id, service_id) where deleted_at is null;
create index idx_waitlist_barber_id on public.waitlist(tenant_id, barber_id) where deleted_at is null;

-- Comentários
comment on table public.waitlist is 'Lista de espera para agendamentos quando não há disponibilidade';
comment on column public.waitlist.flexivel is 'Se o cliente aceita outras datas/horas além das preferidas';

-- ============================================================================
-- FUNÇÕES AUXILIARES
-- ============================================================================

-- Função para atualizar métricas do cliente
create or replace function public.update_client_metrics()
returns trigger as $$
begin
  if tg_op = 'INSERT' then
    -- Incrementar total de marcações
    update public.clients
    set 
      total_marcacoes = total_marcacoes + 1,
      ultima_marcacao = new.data_hora_inicio,
      primeira_marcacao = coalesce(primeira_marcacao, new.data_hora_inicio),
      updated_at = now()
    where id = new.client_id
      and tenant_id = new.tenant_id;
    
    -- Atualizar total gasto (se houver pagamento)
    if new.estado = 'completed' then
      update public.clients
      set 
        total_gasto = total_gasto + (
          select coalesce(sum(p.valor), 0)
          from public.payments p
          where p.appointment_id = new.id
            and p.status = 'completed'
        ),
        updated_at = now()
      where id = new.client_id;
    end if;
    
    return new;
  elsif tg_op = 'UPDATE' then
    -- Se mudou para completed, atualizar total gasto
    if old.estado != 'completed' and new.estado = 'completed' then
      update public.clients
      set 
        total_gasto = total_gasto + (
          select coalesce(sum(p.valor), 0)
          from public.payments p
          where p.appointment_id = new.id
            and p.status = 'completed'
        ),
        updated_at = now()
      where id = new.client_id;
    end if;
    
    return new;
  end if;
  
  return null;
end;
$$ language plpgsql;

-- Trigger será criado na próxima migration após adicionar client_id em appointments
-- (Movido para 20241223000002_update_appointments_client_reference.sql)

-- Função para marcar cliente como frequente
create or replace function public.mark_frequent_clients()
returns void as $$
begin
  -- Marcar como frequente se tiver 5+ marcações nos últimos 90 dias
  update public.clients
  set 
    frequente = true,
    updated_at = now()
  where tenant_id in (
    select distinct tenant_id from public.clients where frequente = false
  )
  and id in (
    select client_id
    from public.appointments
    where client_id is not null
      and data_hora_inicio >= now() - interval '90 days'
      and estado in ('completed', 'confirmed', 'scheduled')
      and deleted_at is null
    group by client_id
    having count(*) >= 5
  )
  and frequente = false;
  
  -- Desmarcar como frequente se não tiver marcações recentes
  update public.clients
  set 
    frequente = false,
    updated_at = now()
  where frequente = true
  and id not in (
    select client_id
    from public.appointments
    where client_id is not null
      and data_hora_inicio >= now() - interval '90 days'
      and estado in ('completed', 'confirmed', 'scheduled')
      and deleted_at is null
    group by client_id
    having count(*) >= 5
  );
end;
$$ language plpgsql;

-- Função para marcar cliente como VIP
create or replace function public.mark_vip_clients()
returns void as $$
begin
  -- Marcar como VIP se tiver gasto 500+ ou 20+ marcações
  update public.clients
  set 
    vip = true,
    tags = array_append(coalesce(tags, '{}'), 'vip'),
    updated_at = now()
  where (total_gasto >= 500 or total_marcacoes >= 20)
    and vip = false;
  
  -- Desmarcar como VIP se não atender mais aos critérios
  update public.clients
  set 
    vip = false,
    tags = array_remove(coalesce(tags, '{}'), 'vip'),
    updated_at = now()
  where vip = true
    and total_gasto < 500
    and total_marcacoes < 20;
end;
$$ language plpgsql;

-- ============================================================================
-- RLS POLICIES PARA CLIENTS
-- ============================================================================

alter table public.clients enable row level security;
alter table public.waitlist enable row level security;

-- Clients: Utilizadores podem ver clientes do seu tenant
create policy "Users can view clients in their tenant"
on public.clients for select
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and deleted_at is null
  )
);

-- Clients: Staff pode criar clientes
create policy "Staff can create clients"
on public.clients for insert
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

-- Clients: Staff pode atualizar clientes
create policy "Staff can update clients"
on public.clients for update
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
      and papel in ('owner', 'manager', 'barber', 'receptionist')
      and deleted_at is null
  )
);

-- Clients: Owners e managers podem apagar clientes
create policy "Owners and managers can delete clients"
on public.clients for delete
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

-- Platform admins podem ver todos os clientes
create policy "Platform admins can view all clients"
on public.clients for select
to authenticated
using (public.is_platform_admin());

-- Waitlist: Utilizadores podem ver waitlist do seu tenant
create policy "Users can view waitlist in their tenant"
on public.waitlist for select
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and deleted_at is null
  )
);

-- Waitlist: Staff pode criar entradas na waitlist
create policy "Staff can create waitlist entries"
on public.waitlist for insert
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

-- Waitlist: Staff pode atualizar waitlist
create policy "Staff can update waitlist"
on public.waitlist for update
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel in ('owner', 'manager', 'barber', 'receptionist')
      and deleted_at is null
  )
);

-- Waitlist: Staff pode apagar entradas da waitlist
create policy "Staff can delete waitlist entries"
on public.waitlist for delete
to authenticated
using (
  tenant_id in (
    select tenant_id
    from public.tenant_users
    where user_id = (select auth.uid())
      and papel in ('owner', 'manager', 'barber', 'receptionist')
      and deleted_at is null
  )
);

