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

