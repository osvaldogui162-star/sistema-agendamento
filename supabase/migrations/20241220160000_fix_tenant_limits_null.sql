-- ============================================================================
-- FIX: Corrigir função update_tenant_limits para não usar NULL
-- ============================================================================
-- Este migration corrige o problema onde a função tenta definir NULL em
-- campos que têm constraint NOT NULL. Usa valores muito altos para representar
-- "ilimitado" em vez de NULL.
-- ============================================================================

-- Atualizar função para usar valores altos em vez de NULL
create or replace function public.update_tenant_limits()
returns trigger as $$
begin
  case new.plano
    when 'basic' then
      new.max_barbers := 3;
      new.max_locations := 1;
      new.max_appointments_per_month := 300;
    when 'standard' then
      new.max_barbers := 10;
      new.max_locations := 3;
      -- Usa valor muito alto para representar "ilimitado" (999999)
      new.max_appointments_per_month := 999999;
    when 'premium' then
      -- Usa valor muito alto para representar "ilimitado" (999999)
      new.max_barbers := 999999;
      new.max_locations := 999999;
      new.max_appointments_per_month := 999999;
  end case;
  return new;
end;
$$ language plpgsql;

-- Nota: Valores 999999 são usados para representar "ilimitado" já que
-- as colunas têm constraint NOT NULL. Na aplicação, valores >= 999999
-- devem ser tratados como ilimitados.

