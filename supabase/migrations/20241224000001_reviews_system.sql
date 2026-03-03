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
