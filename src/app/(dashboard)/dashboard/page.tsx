"use client"

import { useEffect, useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { StatsCard } from "@/components/dashboard/stats-card"
import { MiniChart } from "@/components/dashboard/mini-chart"
import { RealtimeLineChart } from "@/components/dashboard/realtime-line-chart"
import { RealtimeAreaChart } from "@/components/dashboard/realtime-area-chart"
import {
  Calendar,
  Users,
  DollarSign,
  CheckCircle2,
  Copy,
  ExternalLink,
  MessageSquare,
} from "lucide-react"
import { useToast } from "@/components/ui/toast"
import { Button } from "@/components/ui/button"

interface Tenant {
  id: string
  nome: string
  slug: string
  plano: string
  estado_subscricao: string
  max_barbers: number
  trial_ends_at?: string
}

interface Appointment {
  id: string
  estado: string
  data_hora_inicio?: string
  service_id?: string
  barber_id?: string
  cliente_nome?: string
}

interface Barber {
  id: string
  nome: string
  ativo: boolean
}

interface Service {
  id: string
  nome: string
  preco: number
  ativo: boolean
}

interface DashboardData {
  tenant: Tenant
  appointments: Appointment[]
  barbers: Barber[]
  services: Service[]
  todayAppointments: Appointment[]
  upcomingAppointments: Appointment[]
  pendingReviewsCount: number
}

export default function DashboardPage() {
  const router = useRouter()
  const { addToast } = useToast()
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState<DashboardData | null>(null)

  const loadDashboardData = useCallback(async () => {
    try {
      const supabase = createClient()
      
      // Verificar autenticação
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        router.push("/login")
        return
      }

      // Verificar se é platform_admin primeiro
      const { data: userData } = await supabase
        .from("users")
        .select("role")
        .eq("id", user.id)
        .is("deleted_at", null)
        .maybeSingle()

      // Se for platform_admin, redirecionar para /admin
      if (userData?.role === "platform_admin") {
        router.push("/admin")
        return
      }

      // Buscar tenant_user
      const { data: tenantUser } = await supabase
        .from("tenant_users")
        .select("tenant_id, papel")
        .eq("user_id", user.id)
        .is("deleted_at", null)
        .maybeSingle()

      if (!tenantUser || !tenantUser.tenant_id) {
        router.push("/onboarding")
        return
      }

      const tenantId = tenantUser.tenant_id

      // Buscar tenant
      const { data: tenant } = await supabase
        .from("tenants")
        .select("*")
        .eq("id", tenantId)
        .single()

      if (!tenant) {
        router.push("/onboarding")
        return
      }

      // Buscar dados em paralelo
      const [
        { data: appointments },
        { data: barbers },
        { data: services },
        { data: todayAppointments },
        { data: upcomingAppointments },
        { data: pendingReviews },
      ] = await Promise.all([
        supabase
          .from("appointments")
          .select("id, estado, data_hora_inicio, service_id, barber_id")
          .eq("tenant_id", tenantId)
          .is("deleted_at", null)
          .order("data_hora_inicio", { ascending: false })
          .limit(100),
        supabase
          .from("barbers")
          .select("id, nome, ativo")
          .eq("tenant_id", tenantId)
          .is("deleted_at", null),
        supabase
          .from("services")
          .select("id, nome, preco, ativo")
          .eq("tenant_id", tenantId)
          .is("deleted_at", null),
        supabase
          .from("appointments")
          .select("id, estado, data_hora_inicio")
          .eq("tenant_id", tenantId)
          .gte("data_hora_inicio", new Date().toISOString().split("T")[0])
          .lt(
            "data_hora_inicio",
            new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split("T")[0]
          )
          .is("deleted_at", null),
        supabase
          .from("appointments")
          .select("id, estado, data_hora_inicio, cliente_nome, barber_id, service_id")
          .eq("tenant_id", tenantId)
          .gte("data_hora_inicio", new Date().toISOString())
          .is("deleted_at", null)
          .in("estado", ["scheduled", "confirmed"])
          .order("data_hora_inicio", { ascending: true })
          .limit(5),
        supabase
          .from("reviews")
          .select("id")
          .eq("tenant_id", tenantId)
          .eq("status", "pending")
          .is("deleted_at", null),
      ])

      setData({
        tenant: { ...tenant, slug: tenant.slug },
        appointments: appointments || [],
        barbers: barbers || [],
        services: services || [],
        todayAppointments: todayAppointments || [],
        upcomingAppointments: upcomingAppointments || [],
        pendingReviewsCount: (pendingReviews || []).length,
      })
    } catch (error) {
      console.error("Erro ao carregar dashboard:", error)
      addToast({
        type: "error",
        title: "Erro ao carregar",
        message: "Não foi possível carregar os dados do dashboard.",
      })
    } finally {
      setLoading(false)
    }
  }, [router, addToast])

  useEffect(() => {
    loadDashboardData()
  }, [loadDashboardData])

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="mb-4 inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-amber-400 border-r-transparent" />
          <p className="text-sm text-zinc-400">A carregar dashboard...</p>
        </div>
      </div>
    )
  }

  if (!data) {
    return null
  }

  const {
    tenant,
    appointments,
    barbers,
    services,
    todayAppointments,
    pendingReviewsCount = 0,
  } = data

  // Calcular estatísticas
  const totalAppointments = appointments.length
  const completedAppointments = appointments.filter((a) => a.estado === "completed").length
  const canceledAppointments = appointments.filter((a) => a.estado === "canceled").length
  const todayCount = todayAppointments.length
  const activeBarbers = barbers.filter((b) => b.ativo).length
  const totalBarbers = barbers.length
  const activeServices = services.filter((s) => s.ativo).length

  // Calcular receita estimada
  const completedWithServices = appointments.filter(
    (a) => a.estado === "completed" && a.service_id
  )
  const serviceIds = completedWithServices.map((a) => a.service_id).filter(Boolean) as string[]
  const completedServicesData = services.filter((s) => serviceIds.includes(s.id))

  const estimatedRevenue = completedServicesData.reduce((sum, service) => {
    const count = completedWithServices.filter((a) => a.service_id === service.id).length
    return sum + Number(service.preco) * count
  }, 0)

  // Dados para gráfico de marcações (últimos 30 dias)
  const last30Days = Array.from({ length: 30 }, (_, i) => {
    const date = new Date()
    date.setDate(date.getDate() - (29 - i))
    return date.toISOString().split("T")[0]
  })

  const appointmentsByDay = last30Days.map((day) => {
    const count = appointments.filter((a) => a.data_hora_inicio?.startsWith(day)).length
    return { date: day, value: count }
  })

  // Dados para gráfico de receita (últimos 30 dias)
  const revenueByDay = last30Days.map((day) => {
    const dayAppointments = appointments.filter(
      (a) => a.data_hora_inicio?.startsWith(day) && a.estado === "completed" && a.service_id
    )
    const dayRevenue = dayAppointments.reduce((sum, apt) => {
      const service = services.find((s) => s.id === apt.service_id)
      return sum + (service ? Number(service.preco) : 0)
    }, 0)
    return { date: day, value: dayRevenue }
  })

  // Dados para mini chart nos cards (últimos 7 dias)
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date()
    date.setDate(date.getDate() - (6 - i))
    return date.toISOString().split("T")[0]
  })

  const appointmentsByDay7 = last7Days.map((day) => {
    const count = appointments.filter((a) => a.data_hora_inicio?.startsWith(day)).length
    return count
  })

  // Construir URL pública
  const publicUrl = typeof window !== "undefined" 
    ? `${window.location.origin}/${tenant.slug}`
    : `/${tenant.slug}`

  return (
    <div className="space-y-8">
      {/* Notificação de Avaliações Pendentes */}
      {pendingReviewsCount > 0 && (
        <div className="rounded-2xl border border-amber-400/30 bg-gradient-to-r from-amber-950/40 via-amber-900/30 to-zinc-900/90 p-6 backdrop-blur-md shadow-lg">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-400/20 border border-amber-400/30">
                <MessageSquare className="h-6 w-6 text-amber-400" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-zinc-50">
                  {pendingReviewsCount} {pendingReviewsCount === 1 ? "Avaliação Pendente" : "Avaliações Pendentes"}
                </h3>
                <p className="text-sm text-zinc-400">
                  Tens avaliações aguardando moderação
                </p>
              </div>
            </div>
            <Button
              onClick={() => router.push("/dashboard/reviews?status=pending")}
              className="rounded-full bg-amber-400 text-zinc-950 text-xs font-semibold uppercase tracking-[0.2em] shadow-[0_8px_24px_rgba(250,204,21,0.4)] hover:bg-amber-300"
            >
              Ver Avaliações
            </Button>
          </div>
        </div>
      )}

      {/* Card com Link Público */}
      <div className="rounded-2xl border border-amber-400/20 bg-gradient-to-br from-amber-950/30 via-zinc-900/90 to-zinc-800/70 p-6 backdrop-blur-md shadow-[0_18px_40px_rgba(250,204,21,0.15)]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex-1">
            <h3 className="mb-2 text-lg font-semibold text-zinc-50 flex items-center gap-2">
              <Calendar className="h-5 w-5 text-amber-400" />
              Link Público de Agendamento
            </h3>
            <p className="text-sm text-zinc-400 mb-3">
              Partilha este link com os teus clientes para que possam agendar marcações online.
            </p>
            <div className="flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-950/50 p-3">
              <code className="flex-1 text-sm text-amber-300 break-all">{publicUrl}</code>
              <Button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(publicUrl)
                    addToast({
                      type: "success",
                      title: "Link copiado!",
                      message: "Link copiado para a área de transferência.",
                    })
                  } catch (err) {
                    console.error("Erro ao copiar:", err)
                    addToast({
                      type: "error",
                      title: "Erro",
                      message: "Não foi possível copiar o link.",
                    })
                  }
                }}
                variant="outline"
                className="shrink-0 border-amber-400/30 text-amber-300 hover:bg-amber-400/10"
              >
                <Copy className="h-4 w-4 mr-2" />
                Copiar
              </Button>
            </div>
          </div>
          <Button
            onClick={() => window.open(publicUrl, "_blank")}
            className="shrink-0 rounded-full bg-amber-400 text-zinc-950 text-xs font-semibold uppercase tracking-[0.2em] shadow-[0_18px_40px_rgba(250,204,21,0.4)] hover:bg-amber-300"
          >
            <ExternalLink className="h-4 w-4 mr-2" />
            Ver Página
          </Button>
        </div>
      </div>

      {/* Header com imagem de fundo */}
      <div className="group relative overflow-hidden rounded-3xl border border-zinc-800">
        {/* Imagem de fundo */}
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat"
          style={{
            backgroundImage:
              "url(https://images.unsplash.com/photo-1585747860715-2ba37e788b70?w=1600&h=600&fit=crop&q=80)",
          }}
        />
        {/* Overlay escuro com gradiente - mais transparente para imagem mais visível */}
        <div className="absolute inset-0 bg-gradient-to-br from-zinc-950/75 via-zinc-900/70 to-amber-950/65" />
        {/* Gradiente adicional para profundidade */}
        <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-transparent to-transparent" />
        
        {/* Conteúdo */}
        <div className="relative z-10 p-8 lg:p-12">
          <h1 className="text-4xl font-semibold text-zinc-50 lg:text-5xl">
            Bem-vindo, {tenant.nome}
          </h1>
          <p className="mt-2 text-base text-zinc-300 lg:text-lg">
            {new Date().toLocaleDateString("pt-PT", {
              weekday: "long",
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </p>
        </div>
      </div>

      {/* Stats Cards sobre imagem de fundo */}
      <div className="relative -mt-16 z-10">
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        <StatsCard
          title="Marcações Hoje"
          value={todayCount}
          icon={<Calendar className="h-5 w-5" />}
          trend={{ value: 12, isPositive: true }}
          subtitle={`${completedAppointments} concluídas este mês`}
        >
          <MiniChart data={appointmentsByDay7} color="#fbbf24" />
        </StatsCard>

        <StatsCard
          title="Total Marcações"
          value={totalAppointments}
          icon={<CheckCircle2 className="h-5 w-5" />}
          subtitle={`${completedAppointments} concluídas`}
        />

        <StatsCard
          title="Barbeiros Ativos"
          value={`${activeBarbers}/${totalBarbers}`}
          icon={<Users className="h-5 w-5" />}
          subtitle={`${activeServices} serviços disponíveis`}
        />

        <StatsCard
          title="Receita Estimada"
          value={`${estimatedRevenue.toFixed(2)}€`}
          icon={<DollarSign className="h-5 w-5" />}
          trend={{ value: 8, isPositive: true }}
          subtitle="Este mês"
        >
          <MiniChart data={revenueByDay.map(d => d.value / 10)} color="#fbbf24" />
        </StatsCard>
        </div>
      </div>

      {/* Gráficos em Tempo Real */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Gráfico de Marcações - Linha */}
        <div className="rounded-2xl border border-zinc-800/50 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6 backdrop-blur-md transition-all duration-300 hover:border-amber-400/50 hover:shadow-[0_12px_40px_rgba(250,204,21,0.25)]">
          <RealtimeLineChart
            data={appointmentsByDay}
            title="Marcações (30 dias)"
            color="#fbbf24"
            height={320}
          />
        </div>

        {/* Gráfico de Receita - Área */}
        <div className="rounded-2xl border border-zinc-800/50 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6 backdrop-blur-md transition-all duration-300 hover:border-amber-400/50 hover:shadow-[0_12px_40px_rgba(250,204,21,0.25)]">
          <RealtimeAreaChart
            data={revenueByDay}
            title="Receita Diária (30 dias)"
            color="#fbbf24"
            height={320}
            currency="€"
          />
        </div>
      </div>

      {/* Resumo de Estado */}
      <div className="grid gap-6 md:grid-cols-3">
        <div className="rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900/80 to-zinc-800/60 p-6 backdrop-blur-sm">
          <div className="mb-2 flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
            <h3 className="text-sm font-semibold uppercase tracking-[0.15em] text-zinc-400">
              Plano Atual
            </h3>
          </div>
          <p className="text-2xl font-bold text-amber-400 capitalize">{tenant.plano}</p>
          <p className="mt-2 text-xs text-zinc-500">
            {tenant.max_barbers === 999999
              ? "Barbeiros ilimitados"
              : `Até ${tenant.max_barbers} barbeiros`}
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900/80 to-zinc-800/60 p-6 backdrop-blur-sm">
          <div className="mb-2 flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            <h3 className="text-sm font-semibold uppercase tracking-[0.15em] text-zinc-400">
              Estado
            </h3>
          </div>
          <p className="text-2xl font-bold text-emerald-400 capitalize">
            {tenant.estado_subscricao}
          </p>
          <p className="mt-2 text-xs text-zinc-500">
            {tenant.estado_subscricao === "trial" && tenant.trial_ends_at
              ? `Trial até ${new Date(tenant.trial_ends_at).toLocaleDateString("pt-PT")}`
              : "Ativo"}
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900/80 to-zinc-800/60 p-6 backdrop-blur-sm">
          <div className="mb-2 flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-blue-400 animate-pulse" />
            <h3 className="text-sm font-semibold uppercase tracking-[0.15em] text-zinc-400">
              Taxa de Sucesso
            </h3>
          </div>
          <p className="text-2xl font-bold text-blue-400">
            {totalAppointments > 0
              ? Math.round((completedAppointments / totalAppointments) * 100)
              : 0}
            %
          </p>
          <p className="mt-2 text-xs text-zinc-500">{canceledAppointments} canceladas</p>
        </div>
      </div>
    </div>
  )
}
