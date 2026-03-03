"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { useToast } from "@/components/ui/toast"
import { Activity, TrendingUp, Loader2 } from "lucide-react"

export default function AdminMetricsPage() {
  const { addToast } = useToast()
  const [loading, setLoading] = useState(true)
  const [metrics, setMetrics] = useState<any>(null)

  useEffect(() => {
    loadMetrics()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const loadMetrics = async () => {
    try {
      const supabase = createClient()

      // Buscar métricas agregadas
      const [
        { count: totalTenants },
        { count: activeTenants },
        { count: totalUsers },
        { count: totalAppointments },
        { data: appointmentsByMonth },
        { data: revenueByMonth },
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
          .from("appointments")
          .select("data_hora_inicio")
          .is("deleted_at", null),
        supabase
          .from("invoices")
          .select("valor_total, data_emissao")
          .eq("status", "completed")
          .is("deleted_at", null),
      ])

      // Processar métricas
      setMetrics({
        totalTenants: totalTenants || 0,
        activeTenants: activeTenants || 0,
        totalUsers: totalUsers || 0,
        totalAppointments: totalAppointments || 0,
        appointmentsByMonth: processAppointmentsByMonth(appointmentsByMonth || []),
        revenueByMonth: processRevenueByMonth(revenueByMonth || []),
      })
    } catch (error) {
      console.error("Erro ao carregar métricas:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível carregar as métricas.",
      })
    } finally {
      setLoading(false)
    }
  }

  const processAppointmentsByMonth = (appointments: any[]) => {
    const months: { [key: string]: number } = {}
    appointments.forEach((apt) => {
      const date = new Date(apt.data_hora_inicio)
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`
      months[monthKey] = (months[monthKey] || 0) + 1
    })
    return months
  }

  const processRevenueByMonth = (invoices: any[]) => {
    const months: { [key: string]: number } = {}
    invoices.forEach((inv) => {
      const date = new Date(inv.data_emissao)
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`
      months[monthKey] = (months[monthKey] || 0) + Number(inv.valor_total || 0)
    })
    return months
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-amber-400" />
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-zinc-50">Métricas da Plataforma</h1>
        <p className="mt-2 text-zinc-400">Análise detalhada do desempenho</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-amber-400/10 p-3">
              <Activity className="h-6 w-6 text-amber-400" />
            </div>
            <div>
              <h3 className="font-semibold text-zinc-50">Marcações por Mês</h3>
              <p className="text-sm text-zinc-400">Últimos 6 meses</p>
            </div>
          </div>
          <div className="mt-4 space-y-2">
            {Object.entries(metrics?.appointmentsByMonth || {})
              .slice(-6)
              .map(([month, count]) => (
                <div key={month} className="flex items-center justify-between text-sm">
                  <span className="text-zinc-400">{month}</span>
                  <span className="font-semibold text-zinc-50">{count as number}</span>
                </div>
              ))}
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-emerald-400/10 p-3">
              <TrendingUp className="h-6 w-6 text-emerald-400" />
            </div>
            <div>
              <h3 className="font-semibold text-zinc-50">Receita por Mês</h3>
              <p className="text-sm text-zinc-400">Últimos 6 meses</p>
            </div>
          </div>
          <div className="mt-4 space-y-2">
            {Object.entries(metrics?.revenueByMonth || {})
              .slice(-6)
              .map(([month, revenue]) => (
                <div key={month} className="flex items-center justify-between text-sm">
                  <span className="text-zinc-400">{month}</span>
                  <span className="font-semibold text-zinc-50">
                    {(revenue as number).toLocaleString("pt-PT", {
                      style: "currency",
                      currency: "EUR",
                    })}
                  </span>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  )
}

