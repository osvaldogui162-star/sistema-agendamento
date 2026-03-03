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

