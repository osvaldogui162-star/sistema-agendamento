export type StripePlanId = "basic" | "standard" | "premium"

export interface StripePlanConfig {
  name: string
  amount: number
}

// Configuração de planos usada no FRONTEND (não depende de env nem da SDK do Stripe)
// Valores devem estar alinhados com os preços configurados no Dashboard do Stripe
export const STRIPE_UI_PLANS: Record<StripePlanId, StripePlanConfig> = {
  basic: {
    name: "Plano Básico",
    amount: 29.99,
  },
  standard: {
    name: "Plano Standard",
    amount: 79.99,
  },
  premium: {
    name: "Plano Premium",
    amount: 149.99,
  },
}


