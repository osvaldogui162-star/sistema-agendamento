-- ============================================================================
-- NOTIFICAÇÕES E INTEGRAÇÕES
-- ============================================================================
-- Esta migration adiciona campos necessários para notificações e integrações
-- ============================================================================

-- Adicionar campo para armazenar ID do evento no Google Calendar
alter table public.appointments
add column if not exists google_calendar_event_id text;

-- Adicionar campo para rastrear se email de confirmação foi enviado
alter table public.appointments
add column if not exists email_confirmacao_enviado boolean default false;

-- Adicionar campo para rastrear se lembrete 2h foi enviado
alter table public.appointments
add column if not exists lembrete_2h_enviado boolean default false;

-- Criar índice para buscar agendamentos que precisam de lembretes
create index if not exists idx_appointments_lembrete_24h 
on public.appointments(tenant_id, data_hora_inicio, estado, lembrete_enviado)
where deleted_at is null 
  and estado = 'scheduled' 
  and lembrete_enviado = false;

-- Comentários
comment on column public.appointments.google_calendar_event_id is 'ID do evento no Google Calendar (se sincronizado)';
comment on column public.appointments.email_confirmacao_enviado is 'Indica se o email de confirmação foi enviado';
comment on column public.appointments.lembrete_2h_enviado is 'Indica se o lembrete 2h antes foi enviado';

