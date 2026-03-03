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

