"use client"

import { useEffect, useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { useToast } from "@/components/ui/toast"
import { Button } from "@/components/ui/button"
import {
  DollarSign,
  TrendingUp,
  TrendingDown,
  FileText,
  Users,
  Receipt,
  Loader2,
  ArrowRight,
} from "lucide-react"
import Link from "next/link"

interface FinancialSummary {
  receitas_mes: number
  despesas_mes: number
  lucro_mes: number
  receitas_ano: number
  despesas_ano: number
  lucro_ano: number
  despesas_pendentes: number
  impostos_pendentes: number
  folha_pagamento_mes: number
}

export default function FinancialPage() {
  const router = useRouter()
  const { addToast } = useToast()
  const [loading, setLoading] = useState(true)
  const [summary, setSummary] = useState<FinancialSummary | null>(null)

  const loadSummary = useCallback(async () => {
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

      // Período atual
      const now = new Date()
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
      const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0)
      const startOfYear = new Date(now.getFullYear(), 0, 1)
      const endOfYear = new Date(now.getFullYear(), 11, 31)

      // Buscar dados em paralelo
      const [
        { data: receitasMes },
        { data: receitasAno },
        { data: despesasMes },
        { data: despesasAno },
        { data: despesasPendentes },
        { data: impostosPendentes },
        { data: folhaMes },
      ] = await Promise.all([
        // Receitas do mês
        supabase.rpc("get_revenue_total", {
          p_tenant_id: tenantId,
          p_data_inicio: startOfMonth.toISOString().split("T")[0],
          p_data_fim: endOfMonth.toISOString().split("T")[0],
        }),
        // Receitas do ano
        supabase.rpc("get_revenue_total", {
          p_tenant_id: tenantId,
          p_data_inicio: startOfYear.toISOString().split("T")[0],
          p_data_fim: endOfYear.toISOString().split("T")[0],
        }),
        // Despesas do mês
        supabase.rpc("get_expenses_total", {
          p_tenant_id: tenantId,
          p_data_inicio: startOfMonth.toISOString().split("T")[0],
          p_data_fim: endOfMonth.toISOString().split("T")[0],
        }),
        // Despesas do ano
        supabase.rpc("get_expenses_total", {
          p_tenant_id: tenantId,
          p_data_inicio: startOfYear.toISOString().split("T")[0],
          p_data_fim: endOfYear.toISOString().split("T")[0],
        }),
        // Despesas pendentes
        supabase
          .from("expenses")
          .select("valor")
          .eq("tenant_id", tenantId)
          .eq("status", "pending")
          .is("deleted_at", null),
        // Impostos pendentes
        supabase
          .from("taxes")
          .select("valor_imposto")
          .eq("tenant_id", tenantId)
          .eq("status", "pending")
          .is("deleted_at", null),
        // Folha de pagamento do mês
        supabase
          .from("payroll")
          .select("total_liquido")
          .eq("tenant_id", tenantId)
          .eq("mes", now.getMonth() + 1)
          .eq("ano", now.getFullYear())
          .eq("status", "paid")
          .is("deleted_at", null),
      ])

      const receitasMesVal = Number(receitasMes?.data || 0)
      const receitasAnoVal = Number(receitasAno?.data || 0)
      const despesasMesVal = Number(despesasMes?.data || 0)
      const despesasAnoVal = Number(despesasAno?.data || 0)
      const despesasPendentesVal =
        (despesasPendentes?.data || []).reduce((sum, e) => sum + Number(e.valor), 0) || 0
      const impostosPendentesVal =
        (impostosPendentes?.data || []).reduce((sum, t) => sum + Number(t.valor_imposto), 0) || 0
      const folhaMesVal =
        (folhaMes?.data || []).reduce((sum, p) => sum + Number(p.total_liquido), 0) || 0

      setSummary({
        receitas_mes: receitasMesVal,
        despesas_mes: despesasMesVal,
        lucro_mes: receitasMesVal - despesasMesVal,
        receitas_ano: receitasAnoVal,
        despesas_ano: despesasAnoVal,
        lucro_ano: receitasAnoVal - despesasAnoVal,
        despesas_pendentes: despesasPendentesVal,
        impostos_pendentes: impostosPendentesVal,
        folha_pagamento_mes: folhaMesVal,
      })
    } catch (error) {
      console.error("Erro ao carregar resumo financeiro:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível carregar o resumo financeiro.",
      })
    } finally {
      setLoading(false)
    }
  }, [router, addToast])

  useEffect(() => {
    loadSummary()
  }, [loadSummary])

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <Loader2 className="mb-4 h-8 w-8 animate-spin text-amber-400 mx-auto" />
          <p className="text-zinc-400">A carregar dados financeiros...</p>
        </div>
      </div>
    )
  }

  if (!summary) {
    return null
  }

  const cards = [
    {
      title: "Receitas do Mês",
      value: summary.receitas_mes,
      icon: TrendingUp,
      color: "emerald",
      href: "/dashboard/financial/reports",
    },
    {
      title: "Despesas do Mês",
      value: summary.despesas_mes,
      icon: TrendingDown,
      color: "red",
      href: "/dashboard/financial/expenses",
    },
    {
      title: "Lucro do Mês",
      value: summary.lucro_mes,
      icon: DollarSign,
      color: summary.lucro_mes >= 0 ? "emerald" : "red",
      href: "/dashboard/financial/reports",
    },
    {
      title: "Folha de Pagamento",
      value: summary.folha_pagamento_mes,
      icon: Users,
      color: "amber",
      href: "/dashboard/financial/payroll",
    },
  ]

  const alerts = [
    {
      title: "Despesas Pendentes",
      value: summary.despesas_pendentes,
      href: "/dashboard/financial/expenses?status=pending",
      color: "yellow",
    },
    {
      title: "Impostos Pendentes",
      value: summary.impostos_pendentes,
      href: "/dashboard/financial/taxes?status=pending",
      color: "red",
    },
  ].filter((alert) => alert.value > 0)

  return (
    <div className="mx-auto max-w-7xl">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-zinc-50">Gestão Financeira</h1>
        <p className="mt-2 text-sm text-zinc-400">
          Visão geral das finanças da tua barbearia
        </p>
      </div>

      {/* Alertas */}
      {alerts.length > 0 && (
        <div className="mb-6 space-y-3">
          {alerts.map((alert) => (
            <Link
              key={alert.title}
              href={alert.href}
              className="block rounded-xl border border-amber-400/30 bg-gradient-to-r from-amber-950/40 to-zinc-900/90 p-4 transition-all hover:border-amber-400/50"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-amber-400">{alert.title}</p>
                  <p className="mt-1 text-2xl font-bold text-zinc-50">
                    {alert.value.toFixed(2)}€
                  </p>
                </div>
                <ArrowRight className="h-5 w-5 text-amber-400" />
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Cards de Resumo */}
      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon
          return (
            <Link
              key={card.title}
              href={card.href}
              className="group rounded-xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6 transition-all hover:border-amber-400/30 hover:shadow-lg"
            >
              <div className="mb-4 flex items-center justify-between">
                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-xl bg-${card.color}-400/20 border border-${card.color}-400/30`}
                >
                  <Icon className={`h-6 w-6 text-${card.color}-400`} />
                </div>
                <ArrowRight className="h-5 w-5 text-zinc-500 transition-transform group-hover:translate-x-1 group-hover:text-amber-400" />
              </div>
              <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-zinc-400">
                {card.title}
              </p>
              <p className={`text-2xl font-bold text-${card.color}-400`}>
                {card.value.toFixed(2)}€
              </p>
            </Link>
          )
        })}
      </div>

      {/* Resumo Anual */}
      <div className="rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6">
        <h2 className="mb-6 text-xl font-semibold text-zinc-50">Resumo Anual</h2>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
          <div>
            <p className="text-sm text-zinc-400">Receitas</p>
            <p className="mt-1 text-2xl font-bold text-emerald-400">
              {summary.receitas_ano.toFixed(2)}€
            </p>
          </div>
          <div>
            <p className="text-sm text-zinc-400">Despesas</p>
            <p className="mt-1 text-2xl font-bold text-red-400">
              {summary.despesas_ano.toFixed(2)}€
            </p>
          </div>
          <div>
            <p className="text-sm text-zinc-400">Lucro Líquido</p>
            <p
              className={`mt-1 text-2xl font-bold ${
                summary.lucro_ano >= 0 ? "text-emerald-400" : "text-red-400"
              }`}
            >
              {summary.lucro_ano.toFixed(2)}€
            </p>
          </div>
        </div>
      </div>

      {/* Links Rápidos */}
      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          href="/dashboard/financial/expenses"
          className="flex items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 transition-all hover:border-amber-400/30"
        >
          <Receipt className="h-5 w-5 text-amber-400" />
          <span className="font-medium text-zinc-50">Despesas</span>
        </Link>
        <Link
          href="/dashboard/financial/payroll"
          className="flex items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 transition-all hover:border-amber-400/30"
        >
          <Users className="h-5 w-5 text-amber-400" />
          <span className="font-medium text-zinc-50">Folha de Pagamento</span>
        </Link>
        <Link
          href="/dashboard/financial/taxes"
          className="flex items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 transition-all hover:border-amber-400/30"
        >
          <FileText className="h-5 w-5 text-amber-400" />
          <span className="font-medium text-zinc-50">Impostos</span>
        </Link>
        <Link
          href="/dashboard/financial/reports"
          className="flex items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 transition-all hover:border-amber-400/30"
        >
          <FileText className="h-5 w-5 text-amber-400" />
          <span className="font-medium text-zinc-50">Relatórios</span>
        </Link>
      </div>
    </div>
  )
}

