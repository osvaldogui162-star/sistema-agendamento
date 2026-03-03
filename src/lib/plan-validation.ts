/**
 * Sistema rigoroso de validação de planos
 * Aplica restrições baseadas no plano do tenant
 */

import { createClient } from "@/lib/supabase/client"

export type Plan = "basic" | "standard" | "premium"

export interface PlanLimits {
  max_barbers: number | null // null = ilimitado
  max_locations: number | null
  max_appointments_per_month: number | null
  max_services: number | null
  features: {
    recurring_appointments: boolean
    group_appointments: boolean
    advanced_reports: boolean
    integrations: boolean
    api_access: boolean
    custom_branding: boolean
  }
}

export const planLimits: Record<Plan, PlanLimits> = {
  basic: {
    max_barbers: 3,
    max_locations: 1,
    max_appointments_per_month: 300,
    max_services: null, // Ilimitado
    features: {
      recurring_appointments: false,
      group_appointments: false,
      advanced_reports: false,
      integrations: false,
      api_access: false,
      custom_branding: false,
    },
  },
  standard: {
    max_barbers: 10,
    max_locations: 3,
    max_appointments_per_month: null, // Ilimitado
    max_services: null,
    features: {
      recurring_appointments: true,
      group_appointments: true,
      advanced_reports: true,
      integrations: true,
      api_access: false,
      custom_branding: false,
    },
  },
  premium: {
    max_barbers: null, // Ilimitado
    max_locations: null, // Ilimitado
    max_appointments_per_month: null, // Ilimitado
    max_services: null,
    features: {
      recurring_appointments: true,
      group_appointments: true,
      advanced_reports: true,
      integrations: true,
      api_access: true,
      custom_branding: true,
    },
  },
}

/**
 * Obtém os limites do plano
 */
export function getPlanLimits(plan: Plan): PlanLimits {
  return planLimits[plan]
}

/**
 * Verifica se pode adicionar mais barbeiros
 */
export async function canAddBarber(tenantId: string): Promise<{ allowed: boolean; message?: string }> {
  const supabase = createClient()

  // Buscar plano do tenant
  const { data: tenant } = await supabase
    .from("tenants")
    .select("plano, max_barbers")
    .eq("id", tenantId)
    .is("deleted_at", null)
    .maybeSingle()

  if (!tenant) {
    return { allowed: false, message: "Tenant não encontrado" }
  }

  const limits = getPlanLimits(tenant.plano as Plan)

  // Se ilimitado, permitir
  if (limits.max_barbers === null) {
    return { allowed: true }
  }

  // Contar barbeiros ativos
  const { count } = await supabase
    .from("barbers")
    .select("*", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .eq("ativo", true)
    .is("deleted_at", null)

  const currentCount = count || 0

  if (currentCount >= limits.max_barbers) {
    return {
      allowed: false,
      message: `Limite de ${limits.max_barbers} barbeiros atingido no plano ${tenant.plano}. Atualize para ${tenant.plano === "basic" ? "Standard" : "Premium"} para adicionar mais barbeiros.`,
    }
  }

  return { allowed: true }
}

/**
 * Verifica se pode adicionar mais localizações
 */
export async function canAddLocation(tenantId: string): Promise<{ allowed: boolean; message?: string }> {
  const supabase = createClient()

  const { data: tenant } = await supabase
    .from("tenants")
    .select("plano")
    .eq("id", tenantId)
    .is("deleted_at", null)
    .maybeSingle()

  if (!tenant) {
    return { allowed: false, message: "Tenant não encontrado" }
  }

  const limits = getPlanLimits(tenant.plano as Plan)

  if (limits.max_locations === null) {
    return { allowed: true }
  }

  const { count } = await supabase
    .from("locations")
    .select("*", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .is("deleted_at", null)

  const currentCount = count || 0

  if (currentCount >= limits.max_locations) {
    return {
      allowed: false,
      message: `Limite de ${limits.max_locations} localização(ões) atingido no plano ${tenant.plano}. Atualize para ${tenant.plano === "basic" ? "Standard" : "Premium"} para adicionar mais localizações.`,
    }
  }

  return { allowed: true }
}

/**
 * Verifica se pode criar mais marcações no mês
 */
export async function canCreateAppointment(
  tenantId: string,
  month: number,
  year: number
): Promise<{ allowed: boolean; message?: string; current?: number; limit?: number }> {
  const supabase = createClient()

  const { data: tenant } = await supabase
    .from("tenants")
    .select("plano")
    .eq("id", tenantId)
    .is("deleted_at", null)
    .maybeSingle()

  if (!tenant) {
    return { allowed: false, message: "Tenant não encontrado" }
  }

  const limits = getPlanLimits(tenant.plano as Plan)

  if (limits.max_appointments_per_month === null) {
    return { allowed: true }
  }

  // Contar marcações do mês
  const startDate = new Date(year, month - 1, 1)
  const endDate = new Date(year, month, 0, 23, 59, 59)

  const { count } = await supabase
    .from("appointments")
    .select("*", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .gte("data_hora_inicio", startDate.toISOString())
    .lte("data_hora_inicio", endDate.toISOString())
    .is("deleted_at", null)

  const currentCount = count || 0

  if (currentCount >= limits.max_appointments_per_month) {
    return {
      allowed: false,
      message: `Limite de ${limits.max_appointments_per_month} marcações mensais atingido no plano ${tenant.plano}. Atualize para Standard ou Premium para marcações ilimitadas.`,
      current: currentCount,
      limit: limits.max_appointments_per_month,
    }
  }

  return { allowed: true, current: currentCount, limit: limits.max_appointments_per_month }
}

/**
 * Verifica se uma funcionalidade está disponível no plano
 */
export function hasFeature(plan: Plan, feature: keyof PlanLimits["features"]): boolean {
  const limits = getPlanLimits(plan)
  return limits.features[feature]
}

/**
 * Obtém mensagem de upgrade para funcionalidade
 */
export function getUpgradeMessage(plan: Plan, feature: keyof PlanLimits["features"]): string {
  if (hasFeature(plan, feature)) {
    return ""
  }

  const planNames: Record<Plan, string> = {
    basic: "Básico",
    standard: "Standard",
    premium: "Premium",
  }

  const featureNames: Record<keyof PlanLimits["features"], string> = {
    recurring_appointments: "Agendamentos Recorrentes",
    group_appointments: "Agendamentos em Grupo",
    advanced_reports: "Relatórios Avançados",
    integrations: "Integrações",
    api_access: "Acesso à API",
    custom_branding: "Marca Personalizada",
  }

  const requiredPlan = plan === "basic" ? "Standard" : "Premium"

  return `${featureNames[feature]} está disponível apenas no plano ${requiredPlan}. Atualize o seu plano para usar esta funcionalidade.`
}

