-- ============================================================================
-- FIX: Corrigir política RLS para INSERT na tabela users
-- ============================================================================
-- Este migration corrige o problema de RLS que impede a criação de perfis
-- na tabela users durante o signup.
-- ============================================================================

-- Remover política existente se houver
drop policy if exists "Users can create their own profile" on public.users;

-- Criar política que permite criar perfil se:
-- 1. O id corresponde ao user autenticado (auth.uid())
-- 2. É platform admin
create policy "Users can create their own profile"
on public.users for insert
to authenticated
with check (
  -- Permite criar se o id corresponde ao user autenticado
  id = (select auth.uid())
  -- Ou se é platform admin (para casos especiais)
  or public.is_platform_admin()
);

-- Nota: A foreign key constraint já garante que o id existe em auth.users
-- A política RLS garante que o user só pode criar o seu próprio perfil

