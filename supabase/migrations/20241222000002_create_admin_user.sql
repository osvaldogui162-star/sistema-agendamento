-- ============================================================================
-- CRIAR UTILIZADOR ADMINISTRADOR DA PLATAFORMA
-- ============================================================================
-- Este migration cria o utilizador administrador com as credenciais fornecidas
-- ============================================================================

-- Nota: A criação de utilizadores no Supabase Auth deve ser feita através da API
-- ou do dashboard do Supabase. Esta migration apenas garante que o perfil
-- em public.users existe e tem o papel correto quando o utilizador for criado.

-- Função auxiliar para criar/utilizar utilizador admin
-- Esta função será chamada após criar o utilizador via API ou dashboard
create or replace function public.ensure_admin_user_exists(p_user_id uuid, p_email text, p_nome text)
returns void as $$
begin
  -- Inserir ou atualizar o perfil do utilizador
  insert into public.users (id, nome, email, role, email_verified)
  values (p_user_id, p_nome, p_email, 'platform_admin', true)
  on conflict (id) do update
  set 
    nome = excluded.nome,
    email = excluded.email,
    role = 'platform_admin',
    email_verified = true,
    updated_at = now();
end;
$$ language plpgsql security definer;

-- Comentário
comment on function public.ensure_admin_user_exists is 'Garante que um utilizador existe com papel de platform_admin';

-- ============================================================================
-- INSTRUÇÕES PARA CRIAR O UTILIZADOR ADMIN
-- ============================================================================
-- 
-- Para criar o utilizador admin, execute os seguintes passos:
--
-- 1. No Dashboard do Supabase (https://app.supabase.com):
--    - Vá para Authentication > Users
--    - Clique em "Add User" > "Create new user"
--    - Email: lauzen551@gmail.com
--    - Password: Beto@guildo12
--    - Auto Confirm User: Sim
--    - Copie o User ID gerado
--
-- 2. Execute o seguinte SQL no SQL Editor do Supabase:
--
--    select public.ensure_admin_user_exists(
--      'USER_ID_AQUI'::uuid,  -- Substitua pelo User ID copiado
--      'lauzen551@gmail.com',
--      'Administrador'
--    );
--
-- OU
--
-- Execute diretamente:
--
--    insert into public.users (id, nome, email, role, email_verified)
--    values (
--      'USER_ID_AQUI'::uuid,  -- Substitua pelo User ID copiado
--      'Administrador',
--      'lauzen551@gmail.com',
--      'platform_admin',
--      true
--    )
--    on conflict (id) do update
--    set 
--      nome = excluded.nome,
--      email = excluded.email,
--      role = 'platform_admin',
--      email_verified = true,
--      updated_at = now();
--
-- ============================================================================

