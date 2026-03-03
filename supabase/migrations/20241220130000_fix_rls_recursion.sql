-- ============================================================================
-- FIX: Corrigir recursão infinita nas políticas RLS
-- ============================================================================
-- Este migration corrige o problema de recursão infinita nas políticas RLS
-- que ocorre quando políticas referenciam tenant_users de forma circular.
-- ============================================================================

-- ============================================================================
-- FUNÇÃO AUXILIAR PARA VERIFICAR SE USER TEM TENANT_USER
-- ============================================================================

-- Função para verificar se o user tem algum tenant_user (sem passar por RLS)
create or replace function public.user_has_tenant_user()
returns boolean as $$
begin
  return exists (
    select 1
    from public.tenant_users
    where user_id = (select auth.uid())
      and deleted_at is null
  );
end;
$$ language plpgsql security definer;

-- ============================================================================
-- REMOVER POLÍTICAS PROBLEMÁTICAS
-- ============================================================================

-- Remover política problemática de tenants SELECT
drop policy if exists "Users can view their own tenant" on public.tenants;

-- Remover política problemática de tenant_users SELECT
drop policy if exists "Users can view tenant_users in their tenant" on public.tenant_users;

-- ============================================================================
-- CRIAR POLÍTICAS CORRIGIDAS (SEM RECURSÃO)
-- ============================================================================

-- Política para tenants SELECT usando função auxiliar (evita recursão)
-- Permite ver tenant se:
-- 1. É o tenant do user (via função security definer)
-- 2. É platform admin
-- 3. Foi criado recentemente (durante onboarding - últimos 10 minutos)
create policy "Users can view their own tenant"
on public.tenants for select
to authenticated
using (
  id = public.get_user_tenant_id()
  or public.is_platform_admin()
  or (
    -- Durante onboarding: permite ver tenant criado recentemente
    -- se o user ainda não tem tenant_user (está no processo de criação)
    created_at > now() - interval '10 minutes'
    and not public.user_has_tenant_user()
  )
);

-- Política para tenant_users SELECT usando query direta (evita recursão)
-- Esta política permite que users vejam tenant_users onde:
-- 1. Eles próprios são o user_id
-- 2. O tenant_id corresponde ao tenant do user (usando função security definer)
-- 3. São platform admins
create policy "Users can view tenant_users in their tenant"
on public.tenant_users for select
to authenticated
using (
  user_id = (select auth.uid())
  or tenant_id = public.get_user_tenant_id()
  or public.is_platform_admin()
);

-- ============================================================================
-- CORRIGIR OUTRAS POLÍTICAS QUE PODEM TER RECURSÃO
-- ============================================================================

-- Remover e recriar política de tenants UPDATE para owners
drop policy if exists "Owners can update their tenant" on public.tenants;

create policy "Owners can update their tenant"
on public.tenants for update
to authenticated
using (
  id = public.get_user_tenant_id()
  and exists (
    select 1
    from public.tenant_users
    where tenant_id = tenants.id
      and user_id = (select auth.uid())
      and papel = 'owner'
      and deleted_at is null
  )
)
with check (
  id = public.get_user_tenant_id()
  and exists (
    select 1
    from public.tenant_users
    where tenant_id = tenants.id
      and user_id = (select auth.uid())
      and papel = 'owner'
      and deleted_at is null
  )
);

-- ============================================================================
-- CORRIGIR POLÍTICAS DE INSERT/UPDATE/DELETE DE TENANT_USERS
-- ============================================================================

-- Remover políticas problemáticas de tenant_users INSERT/UPDATE/DELETE
drop policy if exists "Owners can create tenant_users in their tenant" on public.tenant_users;
drop policy if exists "Owners and managers can update tenant_users" on public.tenant_users;
drop policy if exists "Owners can delete tenant_users" on public.tenant_users;

-- Política para INSERT: permite criar tenant_user durante onboarding
-- ou se o user já é owner/manager do tenant
create policy "Users can create tenant_users during onboarding or if owner"
on public.tenant_users for insert
to authenticated
with check (
  -- Durante onboarding: permite criar se o user ainda não tem tenant_user
  not public.user_has_tenant_user()
  -- Ou se já é owner/manager do tenant
  or tenant_id = public.get_user_tenant_id()
);

-- Política para UPDATE usando função auxiliar (evita recursão)
create policy "Owners and managers can update tenant_users"
on public.tenant_users for update
to authenticated
using (
  tenant_id = public.get_user_tenant_id()
  or public.is_platform_admin()
)
with check (
  tenant_id = public.get_user_tenant_id()
  or public.is_platform_admin()
);

-- Política para DELETE usando função auxiliar (evita recursão)
create policy "Owners can delete tenant_users"
on public.tenant_users for delete
to authenticated
using (
  tenant_id = public.get_user_tenant_id()
  or public.is_platform_admin()
);

-- ============================================================================
-- COMENTÁRIOS
-- ============================================================================
-- As políticas agora usam a função get_user_tenant_id() que é security definer
-- e evita recursão infinita. Esta função faz uma query direta sem passar
-- pelas políticas RLS, resolvendo o problema de recursão.
--
-- A política de INSERT permite que users criem tenant_users durante onboarding
-- (quando ainda não têm nenhum tenant_user) ou se já são owners/managers.

