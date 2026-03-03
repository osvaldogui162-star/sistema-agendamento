"use client"

import { useState } from "react"
// @ts-expect-error - Tipos do Stripe são resolvidos a partir dos pacotes em runtime
import { loadStripe } from "@stripe/stripe-js"
// @ts-expect-error - Tipos do Stripe são resolvidos a partir dos pacotes em runtime
import { Elements, PaymentElement, useStripe, useElements } from "@stripe/react-stripe-js"
import { Button } from "@/components/ui/button"
import { useToast } from "@/components/ui/toast"
import { Loader2, CreditCard } from "lucide-react"

const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || "")

interface CheckoutButtonProps {
  clientSecret: string
  amount: number
  currency?: string
  onSuccess?: () => void
  onError?: (error: string) => void
}

function CheckoutForm({ clientSecret, amount, currency = "EUR", onSuccess, onError }: CheckoutButtonProps) {
  const stripe = useStripe()
  const elements = useElements()
  const { addToast } = useToast()
  const [loading, setLoading] = useState(false)

  const handlePayClick = async () => {
    if (!stripe || !elements) {
      return
    }

    setLoading(true)

    try {
      const { error, paymentIntent } = await stripe.confirmPayment({
        elements,
        clientSecret,
        redirect: "if_required",
      })

      if (error) {
        addToast({
          type: "error",
          title: "Erro no pagamento",
          message: error.message || "Ocorreu um erro ao processar o pagamento",
        })
        onError?.(error.message || "Erro no pagamento")
      } else if (paymentIntent && paymentIntent.status === "succeeded") {
        addToast({
          type: "success",
          title: "Pagamento confirmado",
          message: "O seu pagamento foi processado com sucesso",
        })
        onSuccess?.()
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Ocorreu um erro inesperado"
      addToast({
        type: "error",
        title: "Erro",
        message,
      })
      onError?.(message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
        <PaymentElement />
      </div>

      <div className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
        <span className="text-sm font-semibold text-zinc-300">Total a pagar</span>
        <span className="text-lg font-bold text-amber-400">
          {new Intl.NumberFormat("pt-PT", {
            style: "currency",
            currency: currency,
          }).format(amount)}
        </span>
      </div>

      <Button
        type="button"
        onClick={handlePayClick}
        disabled={!stripe || loading}
        className="w-full rounded-full bg-amber-400 text-zinc-950 text-sm font-semibold uppercase tracking-[0.1em] shadow-[0_18px_40px_rgba(250,204,21,0.4)] hover:bg-amber-300 disabled:opacity-50"
      >
        {loading ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            A processar...
          </>
        ) : (
          <>
            <CreditCard className="mr-2 h-4 w-4" />
            Pagar agora
          </>
        )}
      </Button>
    </div>
  )
}

export function CheckoutButton({ clientSecret, amount, currency, onSuccess, onError }: CheckoutButtonProps) {
  if (!process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY) {
    return (
      <div className="rounded-xl border border-red-800 bg-red-900/20 p-4 text-center text-sm text-red-400">
        Stripe não configurado. Configure NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
      </div>
    )
  }

  return (
    <Elements
      stripe={stripePromise}
      options={{
        clientSecret,
        appearance: {
          theme: "night",
          variables: {
            colorPrimary: "#fbbf24",
            colorBackground: "#18181b",
            colorText: "#f4f4f5",
            colorDanger: "#ef4444",
            fontFamily: "system-ui, sans-serif",
            spacingUnit: "4px",
            borderRadius: "12px",
          },
        },
      }}
    >
      <CheckoutForm clientSecret={clientSecret} amount={amount} currency={currency} onSuccess={onSuccess} onError={onError} />
    </Elements>
  )
}

