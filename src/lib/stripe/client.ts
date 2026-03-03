import { loadStripe, Stripe } from "@stripe/stripe-js"

let stripePromise: Promise<Stripe | null>

export const getStripe = () => {
  if (!stripePromise) {
    const stripeKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
    if (!stripeKey) {
      console.warn("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY não configurada")
      return Promise.resolve(null)
    }
    stripePromise = loadStripe(stripeKey)
  }
  return stripePromise
}

