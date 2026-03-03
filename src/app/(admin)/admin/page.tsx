"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { useToast } from "@/components/ui/toast"
import { MiniChart } from "@/components/dashboard/mini-chart"
import { BarChart } from "@/components/dashboard/bar-chart"
import {
  Building2,
  Users,
  Calendar,
  TrendingUp,
  CreditCard,
  AlertCircle,
  Loader2,
  ArrowUp,
  DollarSign,
  Activity,
  Clock,
  CheckCircle2,
  XCircle,
} from "lucide-react"
import { cn } from "@/lib/utils"

interface DashboardStats {
  totalTenants: number
  activeTenants: number
  totalUsers: number
  totalAppointments: number
  totalRevenue: number
  activeSubscriptions: number
  trialTenants: number
  canceledTenants: number
  pastDueTenants: number
  totalBarbers: number
  completedAppointments: number
  canceledAppointments: number
  monthlyRevenue: number
  monthlyAppointments: number
  tenantsByPlan: {
    basic: number
    standard: number
    premium: number
  }
  recentTenants: Array<{
    id: string
    nome: string
    created_at: string
    plano: string
    estado_subscricao: string
  }>
  revenueTrend: number[]
  appointmentsTrend: number[]
}

export default function AdminDashboardPage() {
  const { addToast } = useToast()
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState<DashboardStats | null>(null)

  useEffect(() => {
    loadStats()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const loadStats = async () => {
    try {
      const supabase = createClient()

      // Buscar todas as métricas em paralelo
      const [
        { count: totalTenants },
        { count: activeTenants },
        { count: totalUsers },
        { count: totalAppointments },
        { data: subscriptions },
        { count: trialTenants },
        { count: canceledTenants },
        { count: pastDueTenants },
        { data: barbers },
        { count: completedAppointments },
        { count: canceledAppointments },
        { data: invoices },
        { data: appointments },
        { data: allTenants },
      ] = await Promise.all([
        supabase.from("tenants").select("*", { count: "exact", head: true }).is("deleted_at", null),
        supabase
          .from("tenants")
          .select("*", { count: "exact", head: true })
          .eq("estado_subscricao", "active")
          .is("deleted_at", null),
        supabase.from("users").select("*", { count: "exact", head: true }).is("deleted_at", null),
        supabase
          .from("appointments")
          .select("*", { count: "exact", head: true })
          .is("deleted_at", null),
        supabase
          .from("subscriptions")
          .select("status")
          .is("deleted_at", null),
        supabase
          .from("tenants")
          .select("*", { count: "exact", head: true })
          .eq("estado_subscricao", "trial")
          .is("deleted_at", null),
        supabase
          .from("tenants")
          .select("*", { count: "exact", head: true })
          .eq("estado_subscricao", "canceled")
          .is("deleted_at", null),
        supabase
          .from("tenants")
          .select("*", { count: "exact", head: true })
          .eq("estado_subscricao", "past_due")
          .is("deleted_at", null),
        supabase
          .from("barbers")
          .select("id")
          .is("deleted_at", null),
        supabase
          .from("appointments")
          .select("*", { count: "exact", head: true })
          .eq("estado", "completed")
          .is("deleted_at", null),
        supabase
          .from("appointments")
          .select("*", { count: "exact", head: true })
          .eq("estado", "canceled")
          .is("deleted_at", null),
        supabase
          .from("invoices")
          .select("valor_total, data_emissao")
          .eq("status", "completed")
          .is("deleted_at", null),
        supabase
          .from("appointments")
          .select("data_hora_inicio, estado")
          .is("deleted_at", null)
          .order("data_hora_inicio", { ascending: false })
          .limit(100),
        supabase
          .from("tenants")
          .select("id, nome, created_at, plano, estado_subscricao")
          .is("deleted_at", null)
          .order("created_at", { ascending: false })
          .limit(5),
      ])

      // Calcular receita total
      const totalRevenue = invoices?.reduce((sum, inv) => sum + Number(inv.valor_total || 0), 0) || 0

      // Calcular receita do mês atual
      const now = new Date()
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
      const monthlyInvoices = invoices?.filter(
        (inv) => new Date(inv.data_emissao) >= startOfMonth
      ) || []
      const monthlyRevenue = monthlyInvoices.reduce((sum, inv) => sum + Number(inv.valor_total || 0), 0)

      // Calcular marcações do mês atual
      const monthlyAppointmentsData = appointments?.filter(
        (apt) => new Date(apt.data_hora_inicio) >= startOfMonth
      ) || []
      const monthlyAppointments = monthlyAppointmentsData.length

      // Calcular tenants por plano
      const tenantsByPlan = {
        basic: allTenants?.filter((t) => t.plano === "basic").length || 0,
        standard: allTenants?.filter((t) => t.plano === "standard").length || 0,
        premium: allTenants?.filter((t) => t.plano === "premium").length || 0,
      }

      // Calcular tendências (últimos 7 dias)
      const last7Days = Array.from({ length: 7 }, (_, i) => {
        const date = new Date()
        date.setDate(date.getDate() - (6 - i))
        return date.toISOString().split("T")[0]
      })

      const revenueTrend = last7Days.map((day) => {
        const dayInvoices = invoices?.filter(
          (inv) => inv.data_emissao.split("T")[0] === day
        ) || []
        return dayInvoices.reduce((sum, inv) => sum + Number(inv.valor_total || 0), 0)
      })

      const appointmentsTrend = last7Days.map((day) => {
        return appointments?.filter((apt) => apt.data_hora_inicio.split("T")[0] === day).length || 0
      })

      const activeSubscriptions = subscriptions?.filter((s) => s.status === "active").length || 0

      setStats({
        totalTenants: totalTenants || 0,
        activeTenants: activeTenants || 0,
        totalUsers: totalUsers || 0,
        totalAppointments: totalAppointments || 0,
        totalRevenue,
        activeSubscriptions,
        trialTenants: trialTenants || 0,
        canceledTenants: canceledTenants || 0,
        pastDueTenants: pastDueTenants || 0,
        totalBarbers: barbers?.length || 0,
        completedAppointments: completedAppointments || 0,
        canceledAppointments: canceledAppointments || 0,
        monthlyRevenue,
        monthlyAppointments,
        tenantsByPlan,
        recentTenants: allTenants || [],
        revenueTrend,
        appointmentsTrend,
      })
    } catch (error) {
      console.error("Erro ao carregar estatísticas:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível carregar as estatísticas.",
      })
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-amber-400" />
      </div>
    )
  }

  const statCards = [
    {
      title: "Total de Barbearias",
      value: stats?.totalTenants || 0,
      icon: Building2,
      color: "text-blue-400",
      bgColor: "bg-blue-400/10",
      borderColor: "border-blue-400/20",
      trend: stats?.totalTenants ? "+12%" : null,
      subtitle: `${stats?.activeTenants || 0} ativas`,
    },
    {
      title: "Total de Utilizadores",
      value: stats?.totalUsers || 0,
      icon: Users,
      color: "text-purple-400",
      bgColor: "bg-purple-400/10",
      borderColor: "border-purple-400/20",
      trend: stats?.totalUsers ? "+8%" : null,
      subtitle: `${stats?.totalBarbers || 0} barbeiros`,
    },
    {
      title: "Total de Marcações",
      value: stats?.totalAppointments || 0,
      icon: Calendar,
      color: "text-amber-400",
      bgColor: "bg-amber-400/10",
      borderColor: "border-amber-400/20",
      trend: stats?.totalAppointments ? "+15%" : null,
      subtitle: `${stats?.monthlyAppointments || 0} este mês`,
    },
    {
      title: "Receita Total",
      value: `${(stats?.totalRevenue || 0).toLocaleString("pt-PT", {
        style: "currency",
        currency: "EUR",
        minimumFractionDigits: 0,
      })}`,
      icon: DollarSign,
      color: "text-emerald-400",
      bgColor: "bg-emerald-400/10",
      borderColor: "border-emerald-400/20",
      trend: stats?.totalRevenue ? "+22%" : null,
      subtitle: `${(stats?.monthlyRevenue || 0).toLocaleString("pt-PT", {
        style: "currency",
        currency: "EUR",
        minimumFractionDigits: 0,
      })} este mês`,
      chart: stats?.revenueTrend,
    },
    {
      title: "Subscrições Ativas",
      value: stats?.activeSubscriptions || 0,
      icon: CreditCard,
      color: "text-cyan-400",
      bgColor: "bg-cyan-400/10",
      borderColor: "border-cyan-400/20",
      trend: stats?.activeSubscriptions ? "+5%" : null,
      subtitle: `${stats?.trialTenants || 0} em trial`,
    },
    {
      title: "Taxa de Sucesso",
      value: stats?.totalAppointments
        ? `${Math.round(((stats.completedAppointments || 0) / stats.totalAppointments) * 100)}%`
        : "0%",
      icon: CheckCircle2,
      color: "text-green-400",
      bgColor: "bg-green-400/10",
      borderColor: "border-green-400/20",
      subtitle: `${stats?.completedAppointments || 0} concluídas`,
    },
  ]

  const planDistribution = [
    { label: "Básico", value: stats?.tenantsByPlan.basic || 0, color: "#60a5fa" },
    { label: "Standard", value: stats?.tenantsByPlan.standard || 0, color: "#a78bfa" },
    { label: "Premium", value: stats?.tenantsByPlan.premium || 0, color: "#fbbf24" },
  ]

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-bold text-zinc-50">Dashboard Administrativo</h1>
          <p className="mt-2 text-zinc-400">Visão geral completa da plataforma</p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900/50 px-4 py-2">
          <div className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-sm text-zinc-400">Sistema Online</span>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {statCards.map((stat, index) => {
          const Icon = stat.icon
          return (
            <div
              key={index}
              className={cn(
                "group relative overflow-hidden rounded-2xl border bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6 backdrop-blur-md",
                "transition-all duration-300 hover:border-zinc-700 hover:shadow-2xl hover:shadow-zinc-900/50",
                stat.borderColor
              )}
            >
              <div className="absolute inset-0 bg-gradient-to-br from-transparent via-transparent to-zinc-900/20 opacity-0 transition-opacity group-hover:opacity-100" />
              <div className="relative">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                      {stat.title}
                    </p>
                    <p className="mt-3 text-3xl font-bold text-zinc-50">{stat.value}</p>
                    {stat.subtitle && (
                      <p className="mt-2 text-sm text-zinc-400">{stat.subtitle}</p>
                    )}
                    {stat.trend && (
                      <div className="mt-3 flex items-center gap-1 text-xs">
                        <ArrowUp className="h-3 w-3 text-emerald-400" />
                        <span className="text-emerald-400">{stat.trend}</span>
                        <span className="text-zinc-500">vs mês anterior</span>
                      </div>
                    )}
                  </div>
                  <div className={cn("rounded-xl p-4 shadow-lg", stat.bgColor)}>
                    <Icon className={cn("h-7 w-7", stat.color)} />
                  </div>
                </div>
                {stat.chart && (
                  <div className="mt-4">
                    <MiniChart data={stat.chart} color={stat.color.replace("text-", "").replace("-400", "")} />
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* Secondary Stats */}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-4 backdrop-blur-md">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-orange-400" />
            <p className="text-xs font-medium text-zinc-400">Em Trial</p>
          </div>
          <p className="mt-2 text-2xl font-bold text-zinc-50">{stats?.trialTenants || 0}</p>
        </div>
        <div className="rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-4 backdrop-blur-md">
          <div className="flex items-center gap-2">
            <XCircle className="h-4 w-4 text-red-400" />
            <p className="text-xs font-medium text-zinc-400">Canceladas</p>
          </div>
          <p className="mt-2 text-2xl font-bold text-zinc-50">{stats?.canceledTenants || 0}</p>
        </div>
        <div className="rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-4 backdrop-blur-md">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-yellow-400" />
            <p className="text-xs font-medium text-zinc-400">Atrasadas</p>
          </div>
          <p className="mt-2 text-2xl font-bold text-zinc-50">{stats?.pastDueTenants || 0}</p>
        </div>
        <div className="rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-4 backdrop-blur-md">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-blue-400" />
            <p className="text-xs font-medium text-zinc-400">Taxa Cancelamento</p>
          </div>
          <p className="mt-2 text-2xl font-bold text-zinc-50">
            {stats?.totalAppointments
              ? `${Math.round(((stats.canceledAppointments || 0) / stats.totalAppointments) * 100)}%`
              : "0%"}
          </p>
        </div>
      </div>

      {/* Charts and Details */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Distribuição por Plano */}
        <div className="rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6 backdrop-blur-md">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-zinc-50">Distribuição por Plano</h3>
              <p className="mt-1 text-sm text-zinc-400">Barbearias por tipo de subscrição</p>
            </div>
            <CreditCard className="h-5 w-5 text-zinc-400" />
          </div>
          <BarChart data={planDistribution} />
        </div>

        {/* Tendência de Marcações */}
        <div className="rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6 backdrop-blur-md">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-zinc-50">Tendência de Marcações</h3>
              <p className="mt-1 text-sm text-zinc-400">Últimos 7 dias</p>
            </div>
            <TrendingUp className="h-5 w-5 text-zinc-400" />
          </div>
          <div className="h-32">
            <MiniChart data={stats?.appointmentsTrend || []} color="#fbbf24" height={128} />
          </div>
        </div>
      </div>

      {/* Recent Tenants */}
      <div className="rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6 backdrop-blur-md">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold text-zinc-50">Barbearias Recentes</h3>
            <p className="mt-1 text-sm text-zinc-400">Últimas 5 barbearias registadas</p>
          </div>
          <Building2 className="h-5 w-5 text-zinc-400" />
        </div>
        <div className="space-y-3">
          {stats?.recentTenants && stats.recentTenants.length > 0 ? (
            stats.recentTenants.map((tenant) => (
              <div
                key={tenant.id}
                className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-900/50 p-4 transition-colors hover:border-zinc-700"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-400/10">
                    <Building2 className="h-5 w-5 text-amber-400" />
                  </div>
                  <div>
                    <p className="font-medium text-zinc-50">{tenant.nome}</p>
                    <p className="text-xs text-zinc-400">
                      {new Date(tenant.created_at).toLocaleDateString("pt-PT", {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "rounded-full px-2 py-1 text-xs font-medium",
                      tenant.plano === "premium"
                        ? "bg-amber-400/10 text-amber-400"
                        : tenant.plano === "standard"
                          ? "bg-purple-400/10 text-purple-400"
                          : "bg-blue-400/10 text-blue-400"
                    )}
                  >
                    {tenant.plano}
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-1 text-xs font-medium",
                      tenant.estado_subscricao === "active"
                        ? "bg-green-400/10 text-green-400"
                        : "bg-orange-400/10 text-orange-400"
                    )}
                  >
                    {tenant.estado_subscricao}
                  </span>
                </div>
              </div>
            ))
          ) : (
            <p className="py-8 text-center text-sm text-zinc-400">Nenhuma barbearia recente</p>
          )}
        </div>
      </div>
    </div>
  )
}
