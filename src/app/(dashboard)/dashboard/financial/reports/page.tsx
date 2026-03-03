"use client"

import { useEffect, useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useToast } from "@/components/ui/toast"
import {
  FileText,
  Download,
  Loader2,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Calendar,
  BarChart3,
  PieChart,
  ArrowRight,
} from "lucide-react"
import { exportToCSV, exportToXLSX, prepareFinancialReportExport } from "@/lib/financial/export"
import { getRegionalConfig, type Region } from "@/lib/financial/regional-config"
import { RealtimeLineChart } from "@/components/dashboard/realtime-line-chart"
import { RealtimeAreaChart } from "@/components/dashboard/realtime-area-chart"

interface FinancialReport {
  receitas: number
  despesas: number
  lucro_bruto: number
  lucro_liquido: number
  periodo: { inicio: string; fim: string }
  receitas_por_categoria?: Record<string, number>
  despesas_por_categoria?: Record<string, number>
}

export default function FinancialReportsPage() {
  const router = useRouter()
  const { addToast } = useToast()
  const [loading, setLoading] = useState(true)
  const [report, setReport] = useState<FinancialReport | null>(null)
  const [regionalConfig, setRegionalConfig] = useState<Region>("europa")
  const [exporting, setExporting] = useState(false)
  const [dateRange, setDateRange] = useState({
    inicio: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split("T")[0],
    fim: new Date().toISOString().split("T")[0],
  })

  const loadReport = useCallback(async () => {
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

      // Buscar configuração regional
      const { data: regional } = await supabase
        .from("regional_settings")
        .select("regiao")
        .eq("tenant_id", tenantUser.tenant_id)
        .maybeSingle()

      if (regional) {
        setRegionalConfig(regional.regiao as Region)
      }

      const tenantId = tenantUser.tenant_id

      // Buscar receitas
      const { data: receitasData } = await supabase.rpc("get_revenue_total", {
        p_tenant_id: tenantId,
        p_data_inicio: dateRange.inicio,
        p_data_fim: dateRange.fim,
      })

      // Buscar despesas
      const { data: despesasData } = await supabase.rpc("get_expenses_total", {
        p_tenant_id: tenantId,
        p_data_inicio: dateRange.inicio,
        p_data_fim: dateRange.fim,
      })

      // Buscar despesas por categoria
      const { data: despesasCategoria } = await supabase
        .from("expenses")
        .select("categoria, valor")
        .eq("tenant_id", tenantId)
        .gte("data_despesa", dateRange.inicio)
        .lte("data_despesa", dateRange.fim)
        .neq("status", "cancelled")
        .is("deleted_at", null)

      const despesasPorCategoria: Record<string, number> = {}
      despesasCategoria?.forEach((d) => {
        despesasPorCategoria[d.categoria] = (despesasPorCategoria[d.categoria] || 0) + Number(d.valor)
      })

      // Buscar receitas por serviço
      const { data: receitasServico } = await supabase
        .from("appointments")
        .select("service_id, service:services(nome, preco)")
        .eq("tenant_id", tenantId)
        .eq("estado", "completed")
        .gte("data_hora_inicio", `${dateRange.inicio}T00:00:00`)
        .lte("data_hora_inicio", `${dateRange.fim}T23:59:59`)
        .is("deleted_at", null)

      const receitasPorCategoria: Record<string, number> = {}
      receitasServico?.forEach((r: any) => {
        const service = Array.isArray(r.service) ? r.service[0] : r.service
        if (service) {
          receitasPorCategoria[service.nome] = (receitasPorCategoria[service.nome] || 0) + Number(service.preco)
        }
      })

      const receitas = Number(receitasData?.data || 0)
      const despesas = Number(despesasData?.data || 0)

      setReport({
        receitas,
        despesas,
        lucro_bruto: receitas,
        lucro_liquido: receitas - despesas,
        periodo: {
          inicio: dateRange.inicio,
          fim: dateRange.fim,
        },
        receitas_por_categoria: receitasPorCategoria,
        despesas_por_categoria: despesasPorCategoria,
      })
    } catch (error) {
      console.error("Erro ao carregar relatório:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível carregar o relatório financeiro.",
      })
    } finally {
      setLoading(false)
    }
  }, [router, addToast, dateRange])

  useEffect(() => {
    loadReport()
  }, [loadReport])

  const handleExport = async (format: "csv" | "xlsx") => {
    if (!report) return

    setExporting(true)
    try {
      const config = getRegionalConfig(regionalConfig)
      const exportData = prepareFinancialReportExport(report, config)
      const filename = `relatorio_financeiro_${dateRange.inicio}_${dateRange.fim}`

      if (format === "csv") {
        exportToCSV(exportData, filename, config)
      } else {
        await exportToXLSX(exportData, filename, config)
      }

      addToast({
        type: "success",
        title: "Exportado!",
        message: `Relatório exportado para ${format.toUpperCase()}.`,
      })
    } catch (error) {
      console.error("Erro ao exportar:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível exportar o relatório.",
      })
    } finally {
      setExporting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-amber-400" />
      </div>
    )
  }

  if (!report) {
    return null
  }

  // Preparar dados para gráficos
  const receitasChartData = Object.entries(report.receitas_por_categoria || {}).map(([name, value]) => ({
    date: name,
    value: Number(value),
  }))

  const despesasChartData = Object.entries(report.despesas_por_categoria || {}).map(([name, value]) => ({
    date: name,
    value: Number(value),
  }))

  return (
    <div className="mx-auto max-w-7xl">
      {/* Header */}
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-zinc-50">Relatórios Financeiros</h1>
          <p className="mt-2 text-sm text-zinc-400">
            Análise detalhada das finanças da barbearia
          </p>
        </div>
        <div className="flex gap-3">
          <Button
            variant="outline"
            onClick={() => handleExport("csv")}
            disabled={exporting}
            className="border-zinc-700 text-zinc-300"
          >
            <Download className="mr-2 h-4 w-4" />
            CSV
          </Button>
          <Button
            variant="outline"
            onClick={() => handleExport("xlsx")}
            disabled={exporting}
            className="border-zinc-700 text-zinc-300"
          >
            <Download className="mr-2 h-4 w-4" />
            XLSX
          </Button>
        </div>
      </div>

      {/* Filtro de Período */}
      <div className="mb-6 rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-amber-400" />
            <span className="text-sm font-semibold text-zinc-300">Período:</span>
          </div>
          <Input
            type="date"
            value={dateRange.inicio}
            onChange={(e) => setDateRange({ ...dateRange, inicio: e.target.value })}
            className="bg-zinc-800/50 border-zinc-700"
          />
          <span className="text-zinc-400">até</span>
          <Input
            type="date"
            value={dateRange.fim}
            onChange={(e) => setDateRange({ ...dateRange, fim: e.target.value })}
            className="bg-zinc-800/50 border-zinc-700"
          />
          <Button
            onClick={loadReport}
            className="rounded-full bg-amber-400 text-zinc-950"
          >
            Atualizar
          </Button>
        </div>
      </div>

      {/* Cards de Resumo */}
      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-emerald-400/20 bg-gradient-to-br from-emerald-950/30 to-zinc-800/70 p-6">
          <div className="mb-4 flex items-center justify-between">
            <TrendingUp className="h-8 w-8 text-emerald-400" />
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Receitas</span>
          </div>
          <p className="text-3xl font-bold text-emerald-400">{report.receitas.toFixed(2)}€</p>
        </div>
        <div className="rounded-xl border border-red-400/20 bg-gradient-to-br from-red-950/30 to-zinc-800/70 p-6">
          <div className="mb-4 flex items-center justify-between">
            <TrendingDown className="h-8 w-8 text-red-400" />
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Despesas</span>
          </div>
          <p className="text-3xl font-bold text-red-400">{report.despesas.toFixed(2)}€</p>
        </div>
        <div className="rounded-xl border border-amber-400/20 bg-gradient-to-br from-amber-950/30 to-zinc-800/70 p-6">
          <div className="mb-4 flex items-center justify-between">
            <DollarSign className="h-8 w-8 text-amber-400" />
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Lucro Bruto</span>
          </div>
          <p className="text-3xl font-bold text-amber-400">{report.lucro_bruto.toFixed(2)}€</p>
        </div>
        <div className={`rounded-xl border bg-gradient-to-br p-6 ${
          report.lucro_liquido >= 0
            ? "border-emerald-400/20 from-emerald-950/30 to-zinc-800/70"
            : "border-red-400/20 from-red-950/30 to-zinc-800/70"
        }`}>
          <div className="mb-4 flex items-center justify-between">
            <BarChart3 className={`h-8 w-8 ${report.lucro_liquido >= 0 ? "text-emerald-400" : "text-red-400"}`} />
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Lucro Líquido</span>
          </div>
          <p className={`text-3xl font-bold ${report.lucro_liquido >= 0 ? "text-emerald-400" : "text-red-400"}`}>
            {report.lucro_liquido.toFixed(2)}€
          </p>
        </div>
      </div>

      {/* Gráficos */}
      <div className="mb-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Receitas por Serviço */}
        {receitasChartData.length > 0 && (
          <div className="rounded-xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6">
            <h3 className="mb-4 text-lg font-semibold text-zinc-50 flex items-center gap-2">
              <PieChart className="h-5 w-5 text-emerald-400" />
              Receitas por Serviço
            </h3>
            <div className="space-y-3">
              {Object.entries(report.receitas_por_categoria || {})
                .sort(([, a], [, b]) => Number(b) - Number(a))
                .map(([servico, valor]) => {
                  const percent = (Number(valor) / report.receitas) * 100
                  return (
                    <div key={servico}>
                      <div className="mb-1 flex items-center justify-between text-sm">
                        <span className="text-zinc-300">{servico}</span>
                        <span className="font-semibold text-emerald-400">{Number(valor).toFixed(2)}€ ({percent.toFixed(1)}%)</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-zinc-800">
                        <div
                          className="h-full bg-gradient-to-r from-emerald-400 to-emerald-500 transition-all"
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
            </div>
          </div>
        )}

        {/* Despesas por Categoria */}
        {despesasChartData.length > 0 && (
          <div className="rounded-xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6">
            <h3 className="mb-4 text-lg font-semibold text-zinc-50 flex items-center gap-2">
              <PieChart className="h-5 w-5 text-red-400" />
              Despesas por Categoria
            </h3>
            <div className="space-y-3">
              {Object.entries(report.despesas_por_categoria || {})
                .sort(([, a], [, b]) => Number(b) - Number(a))
                .map(([categoria, valor]) => {
                  const percent = (Number(valor) / report.despesas) * 100
                  return (
                    <div key={categoria}>
                      <div className="mb-1 flex items-center justify-between text-sm">
                        <span className="text-zinc-300 capitalize">{categoria}</span>
                        <span className="font-semibold text-red-400">{Number(valor).toFixed(2)}€ ({percent.toFixed(1)}%)</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-zinc-800">
                        <div
                          className="h-full bg-gradient-to-r from-red-400 to-red-500 transition-all"
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
            </div>
          </div>
        )}
      </div>

      {/* Tabela Detalhada */}
      <div className="rounded-xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6">
        <h3 className="mb-6 text-xl font-semibold text-zinc-50">Resumo Financeiro</h3>
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
            <div>
              <p className="text-sm text-zinc-400">Receitas Totais</p>
              <p className="text-2xl font-bold text-emerald-400">{report.receitas.toFixed(2)}€</p>
            </div>
            <ArrowRight className="h-5 w-5 text-zinc-600" />
          </div>
          <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
            <div>
              <p className="text-sm text-zinc-400">Despesas Totais</p>
              <p className="text-2xl font-bold text-red-400">{report.despesas.toFixed(2)}€</p>
            </div>
            <ArrowRight className="h-5 w-5 text-zinc-600" />
          </div>
          <div className="flex items-center justify-between pt-4">
            <div>
              <p className="text-sm text-zinc-400">Lucro Líquido</p>
              <p className={`text-3xl font-bold ${report.lucro_liquido >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                {report.lucro_liquido.toFixed(2)}€
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-zinc-500">Margem de Lucro</p>
              <p className={`text-xl font-bold ${report.lucro_liquido >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                {report.receitas > 0
                  ? ((report.lucro_liquido / report.receitas) * 100).toFixed(1)
                  : "0.0"}
                %
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

