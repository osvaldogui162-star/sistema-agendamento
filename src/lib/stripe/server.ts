import Stripe from "stripe"
import { STRIPE_UI_PLANS, type StripePlanId } from "@/lib/stripe/plans"

let stripeClient: Stripe | null = null

// Obtém instância do Stripe apenas em código server-side
export const getStripe = () => {
  if (!stripeClient) {
    const secretKey = process.env.STRIPE_SECRET_KEY
    if (!secretKey) {
      throw new Error("STRIPE_SECRET_KEY não configurada")
    }

    stripeClient = new Stripe(secretKey, {
      apiVersion: "2024-12-18.acacia",
      typescript: true,
    })
  }

  return stripeClient
}

// Configurações de planos usadas no backend (inclui Price IDs do Stripe)
export const STRIPE_PLANS: Record<StripePlanId, { name: string; amount: number; priceId: string }> = {
  basic: {
    name: STRIPE_UI_PLANS.basic.name,
    amount: STRIPE_UI_PLANS.basic.amount,
    priceId: process.env.STRIPE_PRICE_ID_BASIC || "",
  },
  standard: {
    name: STRIPE_UI_PLANS.standard.name,
    amount: STRIPE_UI_PLANS.standard.amount,
    priceId: process.env.STRIPE_PRICE_ID_STANDARD || "",
  },
  premium: {
    name: STRIPE_UI_PLANS.premium.name,
    amount: STRIPE_UI_PLANS.premium.amount,
    priceId: process.env.STRIPE_PRICE_ID_PREMIUM || "",
  },
}

// Webhook secret para validação
export const getWebhookSecret = () => {
  return process.env.STRIPE_WEBHOOK_SECRET || ""
}

