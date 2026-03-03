-- ============================================================================
-- INTEGRAÇÃO STRIPE - CAMPOS ADICIONAIS
-- ============================================================================
-- Adiciona campos necessários para integração completa com Stripe
-- ============================================================================

-- Adicionar gateway_customer_id à tabela tenants (se não existir)
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'tenants' AND column_name = 'gateway_customer_id'
  ) THEN
    ALTER TABLE public.tenants ADD COLUMN gateway_customer_id text;
    CREATE INDEX idx_tenants_gateway_customer_id ON public.tenants(gateway_customer_id) WHERE gateway_customer_id IS NOT NULL;
  END IF;
END $$;

-- Adicionar campos de depósito à tabela payments
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'payments' AND column_name = 'tipo'
  ) THEN
    ALTER TABLE public.payments ADD COLUMN tipo text DEFAULT 'full' CHECK (tipo IN ('full', 'deposit', 'partial'));
    ALTER TABLE public.payments ADD COLUMN valor_restante numeric(10, 2) DEFAULT 0;
  END IF;
END $$;

-- Adicionar campo de split payment
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'payments' AND column_name = 'split_payment'
  ) THEN
    ALTER TABLE public.payments ADD COLUMN split_payment boolean DEFAULT false;
    ALTER TABLE public.payments ADD COLUMN split_details jsonb;
  END IF;
END $$;

-- Criar tabela para avisos de cortes de funcionalidades
CREATE TABLE IF NOT EXISTS public.subscription_warnings (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  
  -- Tipo de aviso
  tipo text NOT NULL CHECK (tipo IN ('payment_failed', 'subscription_expiring', 'trial_ending', 'limit_reached')),
  
  -- Mensagem
  mensagem text NOT NULL,
  
  -- Datas
  data_aviso timestamptz NOT NULL DEFAULT now(),
  data_limite timestamptz, -- Quando as funcionalidades serão cortadas
  
  -- Status
  lida boolean DEFAULT false,
  lida_at timestamptz,
  
  -- Metadados
  dados jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

-- Índices
CREATE INDEX IF NOT EXISTS idx_subscription_warnings_tenant_id ON public.subscription_warnings(tenant_id, lida, data_aviso DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_subscription_warnings_tipo ON public.subscription_warnings(tenant_id, tipo) WHERE deleted_at IS NULL;

-- Comentários
COMMENT ON TABLE public.subscription_warnings IS 'Avisos de cortes de funcionalidades e problemas de subscrição';
COMMENT ON COLUMN public.payments.tipo IS 'Tipo de pagamento: full (total), deposit (depósito), partial (parcial)';
COMMENT ON COLUMN public.payments.split_payment IS 'Indica se é um pagamento dividido entre múltiplos métodos';
COMMENT ON COLUMN public.payments.split_details IS 'Detalhes do split payment (métodos, valores, etc)';

-- Função para criar aviso de corte
CREATE OR REPLACE FUNCTION public.create_subscription_warning(
  p_tenant_id uuid,
  p_tipo text,
  p_mensagem text,
  p_data_limite timestamptz DEFAULT NULL,
  p_dados jsonb DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_warning_id uuid;
BEGIN
  INSERT INTO public.subscription_warnings (
    tenant_id,
    tipo,
    mensagem,
    data_limite,
    dados
  ) VALUES (
    p_tenant_id,
    p_tipo,
    p_mensagem,
    p_data_limite,
    p_dados
  )
  RETURNING id INTO v_warning_id;

  -- Criar notificações para owners/managers
  INSERT INTO public.notifications (
    tenant_id,
    user_id,
    tipo,
    titulo,
    mensagem,
    dados
  )
  SELECT 
    p_tenant_id,
    tu.user_id,
    'warning',
    'Aviso de Subscrição',
    p_mensagem,
    jsonb_build_object('warning_id', v_warning_id, 'tipo', p_tipo)
  FROM public.tenant_users tu
  WHERE tu.tenant_id = p_tenant_id
    AND tu.papel IN ('owner', 'manager')
    AND tu.deleted_at IS NULL;

  RETURN v_warning_id;
END;
$$;

-- RLS para subscription_warnings
ALTER TABLE public.subscription_warnings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view warnings in their tenant"
ON public.subscription_warnings FOR SELECT
TO authenticated
USING (
  tenant_id IN (
    SELECT tenant_id
    FROM public.tenant_users
    WHERE user_id = (SELECT auth.uid())
      AND deleted_at IS NULL
  )
);

CREATE POLICY "System can create warnings"
ON public.subscription_warnings FOR INSERT
TO authenticated
WITH CHECK (
  tenant_id IN (
    SELECT tenant_id
    FROM public.tenant_users
    WHERE user_id = (SELECT auth.uid())
      AND deleted_at IS NULL
  )
);

CREATE POLICY "Users can update warnings in their tenant"
ON public.subscription_warnings FOR UPDATE
TO authenticated
USING (
  tenant_id IN (
    SELECT tenant_id
    FROM public.tenant_users
    WHERE user_id = (SELECT auth.uid())
      AND deleted_at IS NULL
  )
);

