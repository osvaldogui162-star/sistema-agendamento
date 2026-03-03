"use client"

import { useEffect, useState, useCallback } from "react"
import { createClient } from "@/lib/supabase/client"
import { useToast } from "@/components/ui/toast"
import { CreditCard, Search, Loader2, CheckCircle2, XCircle, AlertCircle } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import { cn } from "@/lib/utils"

interface Subscription {
  id: string
  tenant_id: string
  gateway_subscription_id: string
  plano: "basic" | "standard" | "premium"
  preco_mensal: number
  status: "trial" | "active" | "past_due" | "canceled" | "expired"
  current_period_start: string
  current_period_end: string
  tenant?: {
    nome: string
    slug: string
  }
}

export default function AdminSubscriptionsPage() {
  const { addToast } = useToast()
  const [loading, setLoading] = useState(true)
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([])
  const [filteredSubscriptions, setFilteredSubscriptions] = useState<Subscription[]>([])
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("all")

  const loadSubscriptions = useCallback(async () => {
    try {
      setLoading(true)
      const supabase = createClient()

      const { data, error } = await supabase
        .from("subscriptions")
        .select(`
          *,
          tenant:tenants!inner(nome, slug)
        `)
        .is("deleted_at", null)
        .order("created_at", { ascending: false })

      if (error) throw error

      const formatted = (data || []).map((sub: any) => ({
        ...sub,
        tenant: sub.tenant,
      }))

      setSubscriptions(formatted)
      setFilteredSubscriptions(formatted)
    } catch (error) {
      console.error("Erro ao carregar subscrições:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível carregar as subscrições.",
      })
    } finally {
      setLoading(false)
    }
  }, [addToast])

  useEffect(() => {
    loadSubscriptions()
  }, [loadSubscriptions])

  useEffect(() => {
    let filtered = [...subscriptions]

    if (searchQuery) {
      filtered = filtered.filter(
        (s) =>
          s.tenant?.nome.toLowerCase().includes(searchQuery.toLowerCase()) ||
          s.gateway_subscription_id.toLowerCase().includes(searchQuery.toLowerCase())
      )
    }

    if (statusFilter !== "all") {
      filtered = filtered.filter((s) => s.status === statusFilter)
    }

    setFilteredSubscriptions(filtered)
  }, [subscriptions, searchQuery, statusFilter])

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "active":
        return <CheckCircle2 className="h-5 w-5 text-green-400" />
      case "trial":
        return <AlertCircle className="h-5 w-5 text-orange-400" />
      case "canceled":
      case "expired":
        return <XCircle className="h-5 w-5 text-red-400" />
      default:
        return <AlertCircle className="h-5 w-5 text-yellow-400" />
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-amber-400" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-zinc-50">Gestão de Subscrições</h1>
        <p className="mt-2 text-zinc-400">Gerir todas as subscrições da plataforma</p>
      </div>

      {/* Filtros */}
      <div className="grid gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4 sm:grid-cols-2">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <Input
            placeholder="Pesquisar..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">Todos os Estados</option>
          <option value="trial">Trial</option>
          <option value="active">Ativo</option>
          <option value="past_due">Atrasado</option>
          <option value="canceled">Cancelado</option>
          <option value="expired">Expirado</option>
        </Select>
      </div>

      {/* Lista */}
      <div className="grid gap-4">
        {filteredSubscriptions.length === 0 ? (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-12 text-center">
            <CreditCard className="mx-auto h-12 w-12 text-zinc-600" />
            <p className="mt-4 text-zinc-400">Nenhuma subscrição encontrada</p>
          </div>
        ) : (
          filteredSubscriptions.map((sub) => (
            <div
              key={sub.id}
              className="rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6 backdrop-blur-md"
            >
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400/20 to-cyan-500/10 border border-cyan-400/30">
                      {getStatusIcon(sub.status)}
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-zinc-50">
                        {sub.tenant?.nome || "N/A"}
                      </h3>
                      <p className="text-sm text-zinc-400">
                        {sub.preco_mensal.toLocaleString("pt-PT", {
                          style: "currency",
                          currency: "EUR",
                        })}
                        /mês • {sub.plano}
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 text-sm text-zinc-400">
                    <p>
                      Período: {new Date(sub.current_period_start).toLocaleDateString("pt-PT")} -{" "}
                      {new Date(sub.current_period_end).toLocaleDateString("pt-PT")}
                    </p>
                    <p className="mt-1">ID: {sub.gateway_subscription_id}</p>
                  </div>
                </div>
                <div>
                  <span
                    className={cn(
                      "rounded-full px-3 py-1 text-xs font-medium",
                      sub.status === "active"
                        ? "bg-green-400/10 text-green-400"
                        : sub.status === "trial"
                          ? "bg-orange-400/10 text-orange-400"
                          : "bg-red-400/10 text-red-400"
                    )}
                  >
                    {sub.status}
                  </span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

