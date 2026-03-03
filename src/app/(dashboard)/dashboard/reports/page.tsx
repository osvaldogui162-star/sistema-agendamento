"use client"

import { useEffect, useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import { useToast } from "@/components/ui/toast"
import { RealtimeLineChart } from "@/components/dashboard/realtime-line-chart"
import { RealtimeAreaChart } from "@/components/dashboard/realtime-area-chart"
import {
  DollarSign,
  Calendar,
  Users,
  Scissors,
  XCircle,
  FileText,
  CheckCircle2,
  Download,
} from "lucide-react"

interface Appointment {
  id: string
  estado: string
  data_hora_inicio: string
  data_hora_fim: string
  service_id?: string
  barber_id?: string
  cliente_nome?: string
  canceled_reason?: string
  canceled_at?: string
  service?: { nome: string; preco: number }
  barber?: { nome: string }
}

interface Barber {
  id: string
  nome: string
}

interface Service {
  id: string
  nome: string
  preco: number
}

interface Tenant {
  id: string
  nome: string
  logo_url?: string
}

interface PeriodData {
  date: string
  value: number
}

interface BarberPerformance {
  barber_id: string
  barber_nome: string
  total_appointments: number
  completed_appointments: number
  revenue: number
  avg_rating?: number
}

interface ServiceStats {
  service_id: string
  service_nome: string
  count: number
  revenue: number
}

export default function ReportsPage() {
  const router = useRouter()
  const { addToast } = useToast()
  const [loading, setLoading] = useState(true)
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [barbers, setBarbers] = useState<Barber[]>([])
  const [services, setServices] = useState<Service[]>([])
  const [tenant, setTenant] = useState<Tenant | null>(null)
  
  // Filtros de período
  const [period, setPeriod] = useState<string>("month")
  const [comparePeriod, setComparePeriod] = useState<boolean>(false)
  const [startDate, setStartDate] = useState<string>("")
  const [endDate, setEndDate] = useState<string>("")
  
  // Dados calculados
  const [revenueData, setRevenueData] = useState<PeriodData[]>([])
  const [appointmentsData, setAppointmentsData] = useState<PeriodData[]>([])
  const [barberPerformance, setBarberPerformance] = useState<BarberPerformance[]>([])
  const [serviceStats, setServiceStats] = useState<ServiceStats[]>([])
  const [cancelationRate, setCancelationRate] = useState<number>(0)
  const [totalRevenue, setTotalRevenue] = useState<number>(0)
  const [totalAppointments, setTotalAppointments] = useState<number>(0)
  const [completedAppointments, setCompletedAppointments] = useState<number>(0)

  // Calcular datas baseado no período selecionado
  const calculateDates = useCallback((periodType: string) => {
    const end = new Date()
    const start = new Date()
    
    switch (periodType) {
      case "week":
        start.setDate(end.getDate() - 7)
        break
      case "month":
        start.setMonth(end.getMonth() - 1)
        break
      case "quarter":
        start.setMonth(end.getMonth() - 3)
        break
      case "year":
        start.setFullYear(end.getFullYear() - 1)
        break
      case "custom":
        return { start: startDate, end: endDate }
      default:
        start.setMonth(end.getMonth() - 1)
    }
    
    return {
      start: start.toISOString().split("T")[0],
      end: end.toISOString().split("T")[0],
    }
  }, [startDate, endDate])

  const loadData = useCallback(async () => {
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

      if (!tenantUser?.tenant_id) {
        router.push("/onboarding")
        return
      }

      const tenantId = tenantUser.tenant_id

      // Carregar tenant
      const { data: tenantData } = await supabase
        .from("tenants")
        .select("id, nome, logo_url")
        .eq("id", tenantId)
        .single()

      setTenant(tenantData)

      // Calcular período
      const { start, end } = calculateDates(period)

      // Carregar dados em paralelo
      const [
        { data: appointmentsData },
        { data: barbersData },
        { data: servicesData },
      ] = await Promise.all([
        supabase
          .from("appointments")
          .select(`
            *,
            service:services(nome, preco),
            barber:barbers(nome)
          `)
          .eq("tenant_id", tenantId)
          .is("deleted_at", null)
          .gte("data_hora_inicio", start)
          .lte("data_hora_inicio", end + "T23:59:59"),
        supabase
          .from("barbers")
          .select("id, nome")
          .eq("tenant_id", tenantId)
          .is("deleted_at", null),
        supabase
          .from("services")
          .select("id, nome, preco")
          .eq("tenant_id", tenantId)
          .is("deleted_at", null),
      ])

      const processedAppointments = (appointmentsData || []) as Appointment[]
      const processedBarbers = barbersData || []
      const processedServices = servicesData || []

      setAppointments(processedAppointments)
      setBarbers(processedBarbers)
      setServices(processedServices)

      // Processar dados
      processData(processedAppointments, processedServices, processedBarbers, start, end)
    } catch (error) {
      console.error("Erro ao carregar dados:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível carregar os relatórios.",
      })
    } finally {
      setLoading(false)
    }
  }, [router, addToast, period, calculateDates])

  const processData = (
    appointments: Appointment[],
    servicesList: Service[],
    barbersList: Barber[],
    start: string,
    end: string
  ) => {
    // Calcular receita e marcações por dia
    const revenueByDay: Record<string, number> = {}
    const appointmentsByDay: Record<string, number> = {}
    
    const completed = appointments.filter((a) => a.estado === "completed" && a.service_id)
    const canceled = appointments.filter((a) => a.estado === "canceled")
    
    completed.forEach((apt) => {
      const date = apt.data_hora_inicio.split("T")[0]
      const service = servicesList.find((s) => s.id === apt.service_id)
      const price = service ? Number(service.preco) : 0
      
      revenueByDay[date] = (revenueByDay[date] || 0) + price
      appointmentsByDay[date] = (appointmentsByDay[date] || 0) + 1
    })

    // Criar arrays de dados para gráficos
    const startDate = new Date(start)
    const endDate = new Date(end)
    const days: PeriodData[] = []
    const revenueDays: PeriodData[] = []
    
    for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
      const dateStr = d.toISOString().split("T")[0]
      days.push({
        date: dateStr,
        value: appointmentsByDay[dateStr] || 0,
      })
      revenueDays.push({
        date: dateStr,
        value: revenueByDay[dateStr] || 0,
      })
    }

    setAppointmentsData(days)
    setRevenueData(revenueDays)

    // Calcular estatísticas gerais
    const totalRev = completed.reduce((sum, apt) => {
      const service = servicesList.find((s) => s.id === apt.service_id)
      return sum + (service ? Number(service.preco) : 0)
    }, 0)
    
      setTotalRevenue(totalRev)
      setTotalAppointments(appointments.length)
      setCompletedAppointments(completed.length)
      setCancelationRate(
        appointments.length > 0 ? (canceled.length / appointments.length) * 100 : 0
      )

    // Desempenho por barbeiro
    const barberPerf: Record<string, BarberPerformance> = {}
    
    appointments.forEach((apt) => {
      if (!apt.barber_id) return
      
      const barber = barbersList.find((b) => b.id === apt.barber_id)
      if (!barber) return
      
      if (!barberPerf[apt.barber_id]) {
        barberPerf[apt.barber_id] = {
          barber_id: apt.barber_id,
          barber_nome: barber.nome,
          total_appointments: 0,
          completed_appointments: 0,
          revenue: 0,
        }
      }
      
      barberPerf[apt.barber_id].total_appointments++
      
      if (apt.estado === "completed" && apt.service_id) {
        barberPerf[apt.barber_id].completed_appointments++
        const service = servicesList.find((s) => s.id === apt.service_id)
        if (service) {
          barberPerf[apt.barber_id].revenue += Number(service.preco)
        }
      }
    })

    setBarberPerformance(
      Object.values(barberPerf).sort((a, b) => b.revenue - a.revenue)
    )

    // Serviços mais vendidos
    const serviceCounts: Record<string, ServiceStats> = {}
    
    completed.forEach((apt) => {
      if (!apt.service_id) return
      
      const service = servicesList.find((s) => s.id === apt.service_id)
      if (!service) return
      
      if (!serviceCounts[apt.service_id]) {
        serviceCounts[apt.service_id] = {
          service_id: apt.service_id,
          service_nome: service.nome,
          count: 0,
          revenue: 0,
        }
      }
      
      serviceCounts[apt.service_id].count++
      serviceCounts[apt.service_id].revenue += Number(service.preco)
    })

    setServiceStats(
      Object.values(serviceCounts).sort((a, b) => b.count - a.count)
    )
  }

  useEffect(() => {
    if (appointments.length > 0 && services.length > 0 && barbers.length > 0) {
      const { start, end } = calculateDates(period)
      processData(appointments, services, barbers, start, end)
    }
  }, [period, appointments, services, barbers, calculateDates])

  useEffect(() => {
    loadData()
  }, [loadData])

  // Exportar para PDF
  const exportToPDF = async () => {
    try {
      // Dynamic import para jsPDF
      // @ts-expect-error - Dynamic import, biblioteca pode não estar instalada
      const jsPDFModule = await import("jspdf")
      const jsPDF = jsPDFModule.jsPDF || jsPDFModule.default
      const doc = new jsPDF()
      
      let yPos = 20
      
      // Logo e cabeçalho
      if (tenant?.logo_url) {
        try {
          // Tentar carregar e adicionar logo
          const img = new Image()
          img.crossOrigin = "anonymous"
          img.src = tenant.logo_url
          
          await new Promise<void>((resolve) => {
            img.onload = () => {
              try {
                doc.addImage(img, "PNG", 85, yPos, 40, 20)
                yPos += 25
              } catch {
                // Se falhar, continuar sem logo
                yPos += 5
              }
              resolve()
            }
            img.onerror = () => {
              yPos += 5
              resolve()
            }
            // Timeout após 3 segundos
            setTimeout(() => {
              yPos += 5
              resolve()
            }, 3000)
          })
        } catch {
          // Continuar sem logo se houver erro
        }
      }
      
      doc.setFontSize(20)
      doc.text("Relatório de Análise", 105, yPos, { align: "center" })
      yPos += 10
      
      if (tenant) {
        doc.setFontSize(14)
        doc.text(tenant.nome, 105, yPos, { align: "center" })
        yPos += 10
      }
      
      doc.setFontSize(10)
      doc.text(
        `Período: ${new Date(calculateDates(period).start).toLocaleDateString("pt-PT")} - ${new Date(calculateDates(period).end).toLocaleDateString("pt-PT")}`,
        105,
        yPos,
        { align: "center" }
      )
      yPos += 15
      
      // Estatísticas gerais
      doc.setFontSize(14)
      doc.text("Estatísticas Gerais", 20, yPos)
      yPos += 10
      
      doc.setFontSize(10)
      doc.text(`Receita Total: ${totalRevenue.toFixed(2)}€`, 20, yPos)
      yPos += 7
      doc.text(`Total de Marcações: ${totalAppointments}`, 20, yPos)
      yPos += 7
      doc.text(`Marcações Concluídas: ${completedAppointments}`, 20, yPos)
      yPos += 7
      doc.text(`Taxa de Cancelamento: ${cancelationRate.toFixed(2)}%`, 20, yPos)
      yPos += 15
      
      // Desempenho por barbeiro
      if (barberPerformance.length > 0) {
        if (yPos > 250) {
          doc.addPage()
          yPos = 20
        }
        
        doc.setFontSize(14)
        doc.text("Desempenho por Barbeiro", 20, yPos)
        yPos += 10
        
        doc.setFontSize(10)
        barberPerformance.slice(0, 10).forEach((perf) => {
          if (yPos > 270) {
            doc.addPage()
            yPos = 20
          }
          doc.text(
            `${perf.barber_nome}: ${perf.revenue.toFixed(2)}€ (${perf.completed_appointments} marcações)`,
            20,
            yPos
          )
          yPos += 7
        })
        yPos += 10
      }
      
      // Serviços mais vendidos
      if (serviceStats.length > 0) {
        if (yPos > 250) {
          doc.addPage()
          yPos = 20
        }
        
        doc.setFontSize(14)
        doc.text("Serviços Mais Vendidos", 20, yPos)
        yPos += 10
        
        doc.setFontSize(10)
        serviceStats.slice(0, 10).forEach((stat) => {
          if (yPos > 270) {
            doc.addPage()
            yPos = 20
          }
          doc.text(
            `${stat.service_nome}: ${stat.count} vendas (${stat.revenue.toFixed(2)}€)`,
            20,
            yPos
          )
          yPos += 7
        })
      }
      
      doc.save(`relatorio-${tenant?.nome || "barbearia"}-${new Date().toISOString().split("T")[0]}.pdf`)
      
      addToast({
        type: "success",
        title: "Sucesso",
        message: "Relatório exportado para PDF com sucesso.",
      })
    } catch (error) {
      console.error("Erro ao exportar PDF:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível exportar o relatório para PDF.",
      })
    }
  }

  // Exportar para Excel
  const exportToExcel = async () => {
    try {
      // Dynamic import para xlsx
      // @ts-expect-error - Dynamic import, biblioteca pode não estar instalada
      const XLSX = await import("xlsx")
      
      // Criar workbook
      const wb = XLSX.utils.book_new()
      
      // Estatísticas gerais
      const statsData = [
        ["Métrica", "Valor"],
        ["Receita Total", `${totalRevenue.toFixed(2)}€`],
        ["Total de Marcações", totalAppointments],
        ["Marcações Concluídas", completedAppointments],
        ["Taxa de Cancelamento", `${cancelationRate.toFixed(2)}%`],
      ]
      const statsWS = XLSX.utils.aoa_to_sheet(statsData)
      XLSX.utils.book_append_sheet(wb, statsWS, "Estatísticas")
      
      // Desempenho por barbeiro
      const barberData = [
        ["Barbeiro", "Receita", "Marcações Totais", "Marcações Concluídas"],
        ...barberPerformance.map((perf) => [
          perf.barber_nome,
          perf.revenue.toFixed(2),
          perf.total_appointments,
          perf.completed_appointments,
        ]),
      ]
      const barberWS = XLSX.utils.aoa_to_sheet(barberData)
      XLSX.utils.book_append_sheet(wb, barberWS, "Barbeiros")
      
      // Serviços mais vendidos
      const serviceData = [
        ["Serviço", "Quantidade", "Receita"],
        ...serviceStats.map((stat) => [
          stat.service_nome,
          stat.count,
          stat.revenue.toFixed(2),
        ]),
      ]
      const serviceWS = XLSX.utils.aoa_to_sheet(serviceData)
      XLSX.utils.book_append_sheet(wb, serviceWS, "Serviços")
      
      // Receita por dia
      const revenueDataSheet = [
        ["Data", "Receita"],
        ...revenueData.map((d) => [
          new Date(d.date).toLocaleDateString("pt-PT"),
          d.value.toFixed(2),
        ]),
      ]
      const revenueWS = XLSX.utils.aoa_to_sheet(revenueDataSheet)
      XLSX.utils.book_append_sheet(wb, revenueWS, "Receita Diária")
      
      // Marcações por dia
      const appointmentsDataSheet = [
        ["Data", "Marcações"],
        ...appointmentsData.map((d) => [
          new Date(d.date).toLocaleDateString("pt-PT"),
          d.value,
        ]),
      ]
      const appointmentsWS = XLSX.utils.aoa_to_sheet(appointmentsDataSheet)
      XLSX.utils.book_append_sheet(wb, appointmentsWS, "Marcações Diárias")
      
      // Salvar arquivo
      const fileName = `relatorio-${tenant?.nome?.toLowerCase().replace(/\s+/g, "-") || "barbearia"}-${new Date().toISOString().split("T")[0]}.xlsx`
      XLSX.writeFile(wb, fileName)
      
      addToast({
        type: "success",
        title: "Sucesso",
        message: "Relatório exportado para Excel com sucesso.",
      })
    } catch (error) {
      console.error("Erro ao exportar Excel:", error)
      const errorMessage = error instanceof Error ? error.message : "Não foi possível exportar o relatório para Excel."
      
      if (errorMessage.includes("Cannot find module") || errorMessage.includes("xlsx")) {
        addToast({
          type: "error",
          title: "Biblioteca não encontrada",
          message: "Por favor, instale xlsx: pnpm add xlsx",
        })
      } else {
        addToast({
          type: "error",
          title: "Erro",
          message: errorMessage,
        })
      }
    }
  }


  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="mb-4 inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-amber-400 border-r-transparent" />
          <p className="text-sm text-zinc-400">A carregar relatórios...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 animate__animated animate__fadeIn">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold text-zinc-50">Relatórios e Analytics</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Análise detalhada do desempenho da barbearia
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={exportToPDF}
            className="border-zinc-700 hover:border-amber-400 hover:text-amber-300"
          >
            <FileText className="h-4 w-4" />
            Exportar PDF
          </Button>
          <Button
            variant="outline"
            onClick={exportToExcel}
            className="border-zinc-700 hover:border-amber-400 hover:text-amber-300"
          >
            <Download className="h-4 w-4" />
            Exportar Excel
          </Button>
        </div>
      </div>

      {/* Filtros de Período */}
      <div className="grid gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4 backdrop-blur-sm sm:grid-cols-4">
        <Select value={period} onChange={(e) => setPeriod(e.target.value)}>
          <option value="week">Última Semana</option>
          <option value="month">Último Mês</option>
          <option value="quarter">Último Trimestre</option>
          <option value="year">Último Ano</option>
          <option value="custom">Personalizado</option>
        </Select>
        {period === "custom" && (
          <>
            <Input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              placeholder="Data Início"
            />
            <Input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              placeholder="Data Fim"
            />
          </>
        )}
        <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950/30 px-3 py-2">
          <input
            type="checkbox"
            checked={comparePeriod}
            onChange={(e) => setComparePeriod(e.target.checked)}
            className="h-4 w-4 rounded border-zinc-700 bg-zinc-800 text-amber-400 focus:ring-amber-400/50"
          />
          <span className="text-sm text-zinc-300">Comparar Período</span>
        </label>
      </div>

      {/* Cards de Estatísticas */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-zinc-800/50 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6 backdrop-blur-md">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400">
              <DollarSign className="h-6 w-6" />
            </div>
            <span className="text-xs font-semibold text-zinc-500">Receita Total</span>
          </div>
          <p className="text-2xl font-bold text-zinc-50">{totalRevenue.toFixed(2)}€</p>
        </div>

        <div className="rounded-2xl border border-zinc-800/50 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6 backdrop-blur-md">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-500/10 text-blue-400">
              <Calendar className="h-6 w-6" />
            </div>
            <span className="text-xs font-semibold text-zinc-500">Total Marcações</span>
          </div>
          <p className="text-2xl font-bold text-zinc-50">{totalAppointments}</p>
        </div>

        <div className="rounded-2xl border border-zinc-800/50 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6 backdrop-blur-md">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/10 text-amber-400">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <span className="text-xs font-semibold text-zinc-500">Concluídas</span>
          </div>
          <p className="text-2xl font-bold text-zinc-50">{completedAppointments}</p>
        </div>

        <div className="rounded-2xl border border-zinc-800/50 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6 backdrop-blur-md">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-500/10 text-red-400">
              <XCircle className="h-6 w-6" />
            </div>
            <span className="text-xs font-semibold text-zinc-500">Taxa Cancelamento</span>
          </div>
          <p className="text-2xl font-bold text-zinc-50">{cancelationRate.toFixed(1)}%</p>
        </div>
      </div>

      {/* Gráficos */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Gráfico de Receita */}
        <div className="rounded-2xl border border-zinc-800/50 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6 backdrop-blur-md">
          <RealtimeAreaChart
            data={revenueData}
            title="Receita Diária"
            color="#fbbf24"
            height={300}
            currency="€"
          />
        </div>

        {/* Gráfico de Marcações */}
        <div className="rounded-2xl border border-zinc-800/50 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6 backdrop-blur-md">
          <RealtimeLineChart
            data={appointmentsData}
            title="Marcações Diárias"
            color="#3b82f6"
            height={300}
          />
        </div>
      </div>

      {/* Relatórios Detalhados */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Desempenho por Barbeiro */}
        <div className="rounded-2xl border border-zinc-800/50 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6 backdrop-blur-md">
          <div className="mb-6 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-zinc-50">Desempenho por Barbeiro</h2>
            <Users className="h-5 w-5 text-zinc-500" />
          </div>
          <div className="space-y-3">
            {barberPerformance.length > 0 ? (
              barberPerformance.map((perf) => (
                <div
                  key={perf.barber_id}
                  className="rounded-lg border border-zinc-800/50 bg-zinc-950/30 p-4 backdrop-blur-sm"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="font-semibold text-zinc-50">{perf.barber_nome}</h3>
                    <span className="text-lg font-bold text-amber-400">
                      {perf.revenue.toFixed(2)}€
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm text-zinc-400">
                    <span>{perf.completed_appointments} concluídas</span>
                    <span>{perf.total_appointments} total</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-400 to-amber-500 transition-all duration-500"
                      style={{
                        width: `${perf.total_appointments > 0 ? (perf.completed_appointments / perf.total_appointments) * 100 : 0}%`,
                      }}
                    />
                  </div>
                </div>
              ))
            ) : (
              <p className="py-8 text-center text-sm text-zinc-500">
                Sem dados de desempenho disponíveis
              </p>
            )}
          </div>
        </div>

        {/* Serviços Mais Vendidos */}
        <div className="rounded-2xl border border-zinc-800/50 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6 backdrop-blur-md">
          <div className="mb-6 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-zinc-50">Serviços Mais Vendidos</h2>
            <Scissors className="h-5 w-5 text-zinc-500" />
          </div>
          <div className="space-y-3">
            {serviceStats.length > 0 ? (
              serviceStats.map((stat, idx) => (
                <div
                  key={stat.service_id}
                  className="rounded-lg border border-zinc-800/50 bg-zinc-950/30 p-4 backdrop-blur-sm"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-400/10 text-xs font-bold text-amber-400">
                        {idx + 1}
                      </div>
                      <h3 className="font-semibold text-zinc-50">{stat.service_nome}</h3>
                    </div>
                    <span className="text-lg font-bold text-emerald-400">
                      {stat.revenue.toFixed(2)}€
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm text-zinc-400">
                    <span>{stat.count} vendas</span>
                    <span>Média: {(stat.revenue / stat.count).toFixed(2)}€</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-emerald-500 transition-all duration-500"
                      style={{
                        width: `${serviceStats.length > 0 ? (stat.count / serviceStats[0].count) * 100 : 0}%`,
                      }}
                    />
                  </div>
                </div>
              ))
            ) : (
              <p className="py-8 text-center text-sm text-zinc-500">
                Sem dados de serviços disponíveis
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

