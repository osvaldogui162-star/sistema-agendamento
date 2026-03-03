import { createClient } from "@/lib/supabase/client"
import { redirect } from "next/navigation"

export async function requireAuth() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect("/login")
  }
  return user
}

export async function getTenantForUser(userId: string) {
  const supabase = await createClient()
  
  // Buscar apenas tenant_id e papel primeiro (evita problemas com campos NULL)
  const { data, error } = await supabase
    .from("tenant_users")
    .select("tenant_id, papel")
    .eq("user_id", userId)
    .is("deleted_at", null)
    .maybeSingle()

  // Se não encontrar ou houver erro, retorna null
  if (error) {
    // Se for erro de "not found", não é problema - user simplesmente não tem tenant ainda
    if (error.code === "PGRST116") {
      return null
    }
    // Não logar em produção para evitar poluir console
    if (process.env.NODE_ENV === "development") {
      console.error("Erro ao buscar tenant_user:", error)
    }
    return null
  }

  if (!data || !data.tenant_id) {
    return null
  }

  // Buscar dados do tenant separadamente para evitar problemas com campos NULL
  const { data: tenant, error: tenantError } = await supabase
    .from("tenants")
    .select("*")
    .eq("id", data.tenant_id)
    .is("deleted_at", null)
    .maybeSingle()

  if (tenantError || !tenant) {
    return null
  }

  return {
    tenant_id: data.tenant_id,
    papel: data.papel,
    tenant,
  }
}

export async function getUserProfile(userId: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("users")
    .select("*")
    .eq("id", userId)
    .is("deleted_at", null)
    .maybeSingle()

  if (error || !data) {
    return null
  }

  return data
}

// Verificar se o utilizador é platform_admin
export async function isPlatformAdmin(userId: string): Promise<boolean> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("users")
    .select("role")
    .eq("id", userId)
    .is("deleted_at", null)
    .maybeSingle()

  if (error || !data) {
    return false
  }

  return data.role === "platform_admin"
}

// Requer que o utilizador seja platform_admin
export async function requirePlatformAdmin() {
  const user = await requireAuth()
  const isAdmin = await isPlatformAdmin(user.id)
  
  if (!isAdmin) {
    redirect("/dashboard")
  }
  
  return user
}
