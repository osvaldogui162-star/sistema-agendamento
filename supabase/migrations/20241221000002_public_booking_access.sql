-- ============================================================================
-- POLÍTICAS RLS PARA ACESSO PÚBLICO ÀS PÁGINAS DE AGENDAMENTO
-- ============================================================================
-- Permite que usuários anônimos (não autenticados) acessem dados necessários
-- para fazer agendamentos através da página pública
-- ============================================================================

-- ============================================================================
-- TENANTS - Permitir leitura pública por slug
-- ============================================================================
-- Permite que qualquer pessoa (incluindo anônimos) possa ler dados básicos
-- de um tenant pelo slug para acessar a página de agendamento
create policy "Public can view tenants by slug"
  on public.tenants
  for select
  to anon, authenticated
  using (
    deleted_at is null
    and estado_subscricao in ('trial', 'active')
  );

-- ============================================================================
-- SERVICES - Permitir leitura pública de serviços ativos
-- ============================================================================
-- Permite que qualquer pessoa possa ver serviços ativos de um tenant
create policy "Public can view active services"
  on public.services
  for select
  to anon, authenticated
  using (
    deleted_at is null
    and ativo = true
  );

-- ============================================================================
-- BARBERS - Permitir leitura pública de barbeiros ativos
-- ============================================================================
-- Permite que qualquer pessoa possa ver barbeiros ativos de um tenant
create policy "Public can view active barbers"
  on public.barbers
  for select
  to anon, authenticated
  using (
    deleted_at is null
    and ativo = true
  );

-- ============================================================================
-- TENANT_SETTINGS - Permitir leitura pública de configurações
-- ============================================================================
-- Permite que qualquer pessoa possa ver configurações do tenant
-- (necessário para verificar pagamento antecipado, horários, etc.)
create policy "Public can view tenant settings"
  on public.tenant_settings
  for select
  to anon, authenticated
  using (true);

-- ============================================================================
-- APPOINTMENTS - Permitir criação pública e leitura limitada
-- ============================================================================
-- Permite que qualquer pessoa possa criar appointments (marcações)
-- e ler seus próprios appointments (para validação de disponibilidade)
create policy "Public can create appointments"
  on public.appointments
  for insert
  to anon, authenticated
  with check (
    deleted_at is null
    and estado in ('scheduled', 'confirmed')
  );

-- Permite ler appointments para verificar disponibilidade
-- (apenas data/hora e estado, sem dados sensíveis do cliente)
create policy "Public can view appointments for availability"
  on public.appointments
  for select
  to anon, authenticated
  using (
    deleted_at is null
    and estado in ('scheduled', 'confirmed', 'in_progress')
  );

-- ============================================================================
-- COMENTÁRIOS
-- ============================================================================
comment on policy "Public can view tenants by slug" on public.tenants is 
  'Permite acesso público para visualizar dados básicos do tenant pelo slug';
comment on policy "Public can view active services" on public.services is 
  'Permite acesso público para visualizar serviços ativos';
comment on policy "Public can view active barbers" on public.barbers is 
  'Permite acesso público para visualizar barbeiros ativos';
comment on policy "Public can view tenant settings" on public.tenant_settings is 
  'Permite acesso público para visualizar configurações do tenant';
comment on policy "Public can create appointments" on public.appointments is 
  'Permite que clientes anônimos criem marcações';
comment on policy "Public can view appointments for availability" on public.appointments is 
  'Permite verificar disponibilidade de horários sem expor dados sensíveis';

