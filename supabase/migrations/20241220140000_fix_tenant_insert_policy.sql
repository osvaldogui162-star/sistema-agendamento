-- ============================================================================
-- FIX: Garantir que utilizadores podem criar tenants durante onboarding
-- ============================================================================
-- Este migration garante que a política de INSERT para tenants permite
-- que utilizadores autenticados criem tenants durante o onboarding.
-- ============================================================================

-- Remover política existente se houver
drop policy if exists "Users can create tenant during signup" on public.tenants;

-- Criar política que permite criar tenant se:
-- 1. User está autenticado
-- 2. User ainda não tem tenant_user (durante onboarding)
-- 3. Ou é platform admin
create policy "Users can create tenant during signup"
on public.tenants for insert
to authenticated
with check (
  -- Permite criar se user ainda não tem tenant_user (onboarding)
  not public.user_has_tenant_user()
  -- Ou se é platform admin
  or public.is_platform_admin()
);

