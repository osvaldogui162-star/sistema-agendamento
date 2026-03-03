"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { useToast } from "@/components/ui/toast"
import { CreditCard, Loader2, AlertCircle, Calendar, DollarSign } from "lucide-react"
import { STRIPE_UI_PLANS } from "@/lib/stripe/plans"

interface Subscription {
  id: string
  plano: "basic" | "standard" | "premium"
  preco_mensal: number
  status: string
  current_period_end: string
  gateway_subscription_id: string
}

interface Invoice {
  id: string
  numero: string
  valor: number
  status: string
  data_vencimento: string
  data_pagamento: string | null
}

export default function BillingPage() {
  const router = useRouter()
  const { addToast } = useToast()
  const [loading, setLoading] = useState(true)
  const [subscription, setSubscription] = useState<Subscription | null>(null)
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [processing, setProcessing] = useState(false)

  const loadData = async () => {
    try {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        router.push("/login")
        return
      }

      const { data: tenantUser } = await supabase
        .from("tenant_users")
        .select("tenant_id")
        .eq("user_id", user.id)
        .is("deleted_at", null)
        .maybeSingle()

      if (!tenantUser) {
        router.push("/onboarding")
        return
      }

      const tenantId = tenantUser.tenant_id

      // Buscar subscrição
      const { data: subData } = await supabase
        .from("subscriptions")
        .select("*")
        .eq("tenant_id", tenantId)
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle()

      if (subData) {
        setSubscription(subData as Subscription)
      }

      // Buscar faturas
      const { data: invoicesData } = await supabase
        .from("invoices")
        .select("*")
        .eq("tenant_id", tenantId)
        .order("created_at", { ascending: false })
        .limit(10)

      if (invoicesData) {
        setInvoices(invoicesData as Invoice[])
      }
    } catch (error) {
      console.error("Erro ao carregar dados:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível carregar os dados de faturação",
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleUpgrade = async (plan: "basic" | "standard" | "premium") => {
    try {
      setProcessing(true)
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) return

      const { data: tenantUser } = await supabase
        .from("tenant_users")
        .select("tenant_id")
        .eq("user_id", user.id)
        .is("deleted_at", null)
        .maybeSingle()

      if (!tenantUser) return

      const tenantId = tenantUser.tenant_id

      // Buscar tenant
      const { data: tenant } = await supabase.from("tenants").select("email, nome").eq("id", tenantId).single()

      if (!tenant) return

      // Criar checkout session
      const response = await fetch("/api/stripe/create-subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantId,
          plan,
          customerEmail: tenant.email,
          customerName: tenant.nome,
          successUrl: `${window.location.origin}/dashboard/settings/billing?success=true`,
          cancelUrl: `${window.location.origin}/dashboard/settings/billing?canceled=true`,
        }),
      })

      const data = await response.json()

      if (data.error) {
        throw new Error(data.error)
      }

      // Redirecionar para checkout
      if (data.url) {
        window.location.href = data.url
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Não foi possível iniciar o upgrade"
      addToast({
        type: "error",
        title: "Erro",
        message,
      })
      setProcessing(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-amber-400" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-zinc-50">Faturação e Subscrições</h1>
        <p className="mt-2 text-zinc-400">Gerir o teu plano e visualizar faturas</p>
      </div>

      {/* Current Subscription */}
      {subscription ? (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-semibold text-zinc-50">Subscrição Atual</h2>
              <p className="text-sm text-zinc-400">
                Plano {subscription.plano.charAt(0).toUpperCase() + subscription.plano.slice(1)}
              </p>
            </div>
            <div
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                subscription.status === "active"
                  ? "bg-emerald-500/20 text-emerald-400"
                  : subscription.status === "past_due"
                    ? "bg-red-500/20 text-red-400"
                    : "bg-zinc-500/20 text-zinc-400"
              }`}
            >
              {subscription.status === "active" ? "Ativa" : subscription.status === "past_due" ? "Em Atraso" : "Inativa"}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3 mt-4">
            <div className="rounded-lg border border-zinc-800 bg-zinc-950/50 p-4">
              <div className="flex items-center gap-2 mb-2">
                <DollarSign className="h-4 w-4 text-amber-400" />
                <span className="text-sm text-zinc-400">Preço Mensal</span>
              </div>
              <p className="text-xl font-bold text-zinc-50">{subscription.preco_mensal.toFixed(2)}€</p>
            </div>

            <div className="rounded-lg border border-zinc-800 bg-zinc-950/50 p-4">
              <div className="flex items-center gap-2 mb-2">
                <Calendar className="h-4 w-4 text-amber-400" />
                <span className="text-sm text-zinc-400">Próximo Pagamento</span>
              </div>
              <p className="text-xl font-bold text-zinc-50">
                {new Date(subscription.current_period_end).toLocaleDateString("pt-PT")}
              </p>
            </div>

            <div className="rounded-lg border border-zinc-800 bg-zinc-950/50 p-4">
              <div className="flex items-center gap-2 mb-2">
                <CreditCard className="h-4 w-4 text-amber-400" />
                <span className="text-sm text-zinc-400">Método de Pagamento</span>
              </div>
              <p className="text-xl font-bold text-zinc-50">Cartão</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-amber-400/30 bg-amber-950/20 p-6">
          <div className="flex items-center gap-2 mb-4">
            <AlertCircle className="h-5 w-5 text-amber-400" />
            <h2 className="text-lg font-semibold text-amber-400">Sem Subscrição Ativa</h2>
          </div>
          <p className="text-sm text-zinc-400 mb-4">
            Escolhe um plano para começar a usar todas as funcionalidades da plataforma.
          </p>
          <div className="grid gap-4 md:grid-cols-3">
            {(["basic", "standard", "premium"] as const).map((plan) => (
              <div key={plan} className="rounded-lg border border-zinc-800 bg-zinc-950/50 p-4">
                <h3 className="font-semibold text-zinc-50 mb-2">
                  {plan.charAt(0).toUpperCase() + plan.slice(1)}
                </h3>
                <p className="text-2xl font-bold text-amber-400 mb-4">
                  {STRIPE_UI_PLANS[plan].amount.toFixed(2)}€
                  <span className="text-sm text-zinc-400">/mês</span>
                </p>
                <Button
                  onClick={() => handleUpgrade(plan)}
                  disabled={processing}
                  className="w-full rounded-full bg-amber-400 text-zinc-950 text-xs font-semibold uppercase tracking-[0.1em] hover:bg-amber-300"
                >
                  {processing ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      A processar...
                    </>
                  ) : (
                    "Subscrever"
                  )}
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Invoices */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-6">
        <h2 className="text-lg font-semibold text-zinc-50 mb-4">Faturas Recentes</h2>
        {invoices.length === 0 ? (
          <p className="text-sm text-zinc-400">Nenhuma fatura encontrada</p>
        ) : (
          <div className="space-y-3">
            {invoices.map((invoice) => (
              <div
                key={invoice.id}
                className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950/50 p-4"
              >
                <div>
                  <p className="font-semibold text-zinc-50">Fatura #{invoice.numero}</p>
                  <p className="text-sm text-zinc-400">
                    {new Date(invoice.data_vencimento).toLocaleDateString("pt-PT")}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-zinc-50">{invoice.valor.toFixed(2)}€</p>
                  <div
                    className={`mt-1 inline-block rounded-full px-2 py-1 text-xs font-semibold ${
                      invoice.status === "paid"
                        ? "bg-emerald-500/20 text-emerald-400"
                        : invoice.status === "past_due"
                          ? "bg-red-500/20 text-red-400"
                          : "bg-zinc-500/20 text-zinc-400"
                    }`}
                  >
                    {invoice.status === "paid" ? "Paga" : invoice.status === "past_due" ? "Em Atraso" : "Pendente"}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

