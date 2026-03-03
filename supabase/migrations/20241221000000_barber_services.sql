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

