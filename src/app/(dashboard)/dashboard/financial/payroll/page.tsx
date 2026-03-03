"use client"

import { useEffect, useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/components/ui/toast"
import {
  Plus,
  Search,
  Edit,
  X,
  Users,
  Download,
  Loader2,
  CheckCircle2,
  Calendar,
  DollarSign,
  FileText,
  TrendingUp,
} from "lucide-react"
import { exportToCSV, exportToXLSX, preparePayrollExport } from "@/lib/financial/export"
import { getRegionalConfig, type Region } from "@/lib/financial/regional-config"

interface Payroll {
  id: string
  barber_id?: string
  user_id?: string
  mes: number
  ano: number
  salario_base: number
  horas_trabalhadas?: number
  valor_hora?: number
  comissoes: number
  bonus: number
  extras: number
  desconto_irs: number
  desconto_seguranca_social: number
  outros_descontos: number
  total_bruto: number
  total_descontos: number
  total_liquido: number
  status: string
  data_pagamento?: string
  barber?: { nome: string }
  user?: { nome: string }
}

interface Barber {
  id: string
  nome: string
  ativo: boolean
}

const meses = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
]

export default function PayrollPage() {
  const router = useRouter()
  const { addToast } = useToast()
  const [loading, setLoading] = useState(true)
  const [payroll, setPayroll] = useState<Payroll[]>([])
  const [barbers, setBarbers] = useState<Barber[]>([])
  const [filteredPayroll, setFilteredPayroll] = useState<Payroll[]>([])
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [monthFilter, setMonthFilter] = useState("all")
  const [yearFilter, setYearFilter] = useState(new Date().getFullYear().toString())
  const [showModal, setShowModal] = useState(false)
  const [selectedPayroll, setSelectedPayroll] = useState<Payroll | null>(null)
  const [regionalConfig, setRegionalConfig] = useState<Region>("europa")
  const [exporting, setExporting] = useState(false)

  const now = new Date()
  const currentMonth = now.getMonth() + 1
  const currentYear = now.getFullYear()

  const [formData, setFormData] = useState({
    barber_id: "",
    mes: currentMonth.toString(),
    ano: currentYear.toString(),
    salario_base: "",
    horas_trabalhadas: "",
    valor_hora: "",
    comissoes: "",
    bonus: "",
    extras: "",
    desconto_irs: "",
    desconto_seguranca_social: "",
    outros_descontos: "",
    notas: "",
  })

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

      // Buscar barbeiros
      const { data: barbersData } = await supabase
        .from("barbers")
        .select("id, nome, ativo")
        .eq("tenant_id", tenantUser.tenant_id)
        .is("deleted_at", null)

      setBarbers((barbersData || []) as Barber[])

      // Buscar folha de pagamento
      const { data: payrollData, error } = await supabase
        .from("payroll")
        .select(
          `
          *,
          barber:barbers(nome),
          user:users(nome)
        `
        )
        .eq("tenant_id", tenantUser.tenant_id)
        .is("deleted_at", null)
        .order("ano", { ascending: false })
        .order("mes", { ascending: false })

      if (error) throw error

      // Transformar dados
      const transformed = (payrollData || []).map((p: any) => ({
        ...p,
        barber: Array.isArray(p.barber) ? p.barber[0] : p.barber,
        user: Array.isArray(p.user) ? p.user[0] : p.user,
      })) as Payroll[]

      setPayroll(transformed)
    } catch (error) {
      console.error("Erro ao carregar folha de pagamento:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível carregar a folha de pagamento.",
      })
    } finally {
      setLoading(false)
    }
  }, [router, addToast])

  useEffect(() => {
    loadData()
  }, [loadData])

  // Filtros
  useEffect(() => {
    let filtered = [...payroll]

    if (searchTerm) {
      const term = searchTerm.toLowerCase()
      filtered = filtered.filter(
        (p) =>
          p.barber?.nome?.toLowerCase().includes(term) ||
          p.user?.nome?.toLowerCase().includes(term)
      )
    }

    if (statusFilter !== "all") {
      filtered = filtered.filter((p) => p.status === statusFilter)
    }

    if (monthFilter !== "all") {
      filtered = filtered.filter((p) => p.mes === parseInt(monthFilter))
    }

    if (yearFilter !== "all") {
      filtered = filtered.filter((p) => p.ano === parseInt(yearFilter))
    }

    setFilteredPayroll(filtered)
  }, [payroll, searchTerm, statusFilter, monthFilter, yearFilter])

  const calculateTotals = () => {
    const salarioBase = parseFloat(formData.salario_base || "0")
    const horas = parseFloat(formData.horas_trabalhadas || "0")
    const valorHora = parseFloat(formData.valor_hora || "0")
    const comissoes = parseFloat(formData.comissoes || "0")
    const bonus = parseFloat(formData.bonus || "0")
    const extras = parseFloat(formData.extras || "0")
    const descontoIrs = parseFloat(formData.desconto_irs || "0")
    const descontoSs = parseFloat(formData.desconto_seguranca_social || "0")
    const outrosDescontos = parseFloat(formData.outros_descontos || "0")

    const totalBruto = salarioBase + (horas * valorHora) + comissoes + bonus + extras
    const totalDescontos = descontoIrs + descontoSs + outrosDescontos
    const totalLiquido = totalBruto - totalDescontos

    return { totalBruto, totalDescontos, totalLiquido }
  }

  const handleSave = async () => {
    try {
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

      const { totalBruto, totalDescontos, totalLiquido } = calculateTotals()

      const payrollData = {
        tenant_id: tenantUser.tenant_id,
        barber_id: formData.barber_id || null,
        mes: parseInt(formData.mes),
        ano: parseInt(formData.ano),
        salario_base: parseFloat(formData.salario_base || "0"),
        horas_trabalhadas: formData.horas_trabalhadas ? parseFloat(formData.horas_trabalhadas) : null,
        valor_hora: formData.valor_hora ? parseFloat(formData.valor_hora) : null,
        comissoes: parseFloat(formData.comissoes || "0"),
        bonus: parseFloat(formData.bonus || "0"),
        extras: parseFloat(formData.extras || "0"),
        desconto_irs: parseFloat(formData.desconto_irs || "0"),
        desconto_seguranca_social: parseFloat(formData.desconto_seguranca_social || "0"),
        outros_descontos: parseFloat(formData.outros_descontos || "0"),
        total_bruto: totalBruto,
        total_descontos: totalDescontos,
        total_liquido: totalLiquido,
        status: "draft",
        notas: formData.notas || null,
        created_by: user.id,
      }

      if (selectedPayroll) {
        const { error } = await supabase
          .from("payroll")
          .update(payrollData)
          .eq("id", selectedPayroll.id)

        if (error) throw error
        addToast({
          type: "success",
          title: "Sucesso",
          message: "Folha de pagamento atualizada com sucesso.",
        })
      } else {
        const { error } = await supabase.from("payroll").insert(payrollData)

        if (error) throw error
        addToast({
          type: "success",
          title: "Sucesso",
          message: "Folha de pagamento criada com sucesso.",
        })
      }

      setShowModal(false)
      setSelectedPayroll(null)
      resetForm()
      loadData()
    } catch (error) {
      console.error("Erro ao salvar folha de pagamento:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível salvar a folha de pagamento.",
      })
    }
  }

  const handleApprove = async (id: string) => {
    try {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) return

      const { error } = await supabase
        .from("payroll")
        .update({
          status: "approved",
          approved_by: user.id,
          approved_at: new Date().toISOString(),
        })
        .eq("id", id)

      if (error) throw error

      addToast({
        type: "success",
        title: "Aprovado",
        message: "Folha de pagamento aprovada.",
      })
      loadData()
    } catch (error) {
      console.error("Erro ao aprovar:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível aprovar a folha de pagamento.",
      })
    }
  }

  const handleMarkAsPaid = async (id: string) => {
    try {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) return

      const { error } = await supabase
        .from("payroll")
        .update({
          status: "paid",
          data_pagamento: new Date().toISOString().split("T")[0],
        })
        .eq("id", id)

      if (error) throw error

      addToast({
        type: "success",
        title: "Marcado como pago",
        message: "Folha de pagamento marcada como paga.",
      })
      loadData()
    } catch (error) {
      console.error("Erro ao marcar como pago:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível marcar como pago.",
      })
    }
  }

  const resetForm = () => {
    setFormData({
      barber_id: "",
      mes: currentMonth.toString(),
      ano: currentYear.toString(),
      salario_base: "",
      horas_trabalhadas: "",
      valor_hora: "",
      comissoes: "",
      bonus: "",
      extras: "",
      desconto_irs: "",
      desconto_seguranca_social: "",
      outros_descontos: "",
      notas: "",
    })
  }

  const handleExport = async (format: "csv" | "xlsx") => {
    setExporting(true)
    try {
      const config = getRegionalConfig(regionalConfig)
      const exportData = preparePayrollExport(filteredPayroll, config)
      const filename = `folha_pagamento_${new Date().toISOString().split("T")[0]}`

      if (format === "csv") {
        exportToCSV(exportData, filename, config)
      } else {
        await exportToXLSX(exportData, filename, config)
      }

      addToast({
        type: "success",
        title: "Exportado!",
        message: `Folha de pagamento exportada para ${format.toUpperCase()}.`,
      })
    } catch (error) {
      console.error("Erro ao exportar:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível exportar a folha de pagamento.",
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

  const { totalBruto, totalDescontos, totalLiquido } = calculateTotals()
  const totalGeral = filteredPayroll.reduce((sum, p) => sum + p.total_liquido, 0)

  return (
    <div className="mx-auto max-w-7xl">
      {/* Header */}
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-zinc-50">Folha de Pagamento</h1>
          <p className="mt-2 text-sm text-zinc-400">
            {filteredPayroll.length} {filteredPayroll.length === 1 ? "registro" : "registros"} • Total: {totalGeral.toFixed(2)}€
          </p>
        </div>
        <div className="flex gap-3">
          <Button
            variant="outline"
            onClick={() => handleExport("csv")}
            disabled={exporting || filteredPayroll.length === 0}
            className="border-zinc-700 text-zinc-300"
          >
            <Download className="mr-2 h-4 w-4" />
            CSV
          </Button>
          <Button
            variant="outline"
            onClick={() => handleExport("xlsx")}
            disabled={exporting || filteredPayroll.length === 0}
            className="border-zinc-700 text-zinc-300"
          >
            <Download className="mr-2 h-4 w-4" />
            XLSX
          </Button>
          <Button
            onClick={() => {
              setSelectedPayroll(null)
              resetForm()
              setShowModal(true)
            }}
            className="rounded-full bg-amber-400 text-zinc-950"
          >
            <Plus className="mr-2 h-4 w-4" />
            Nova Folha
          </Button>
        </div>
      </div>

      {/* Estatísticas */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Total Bruto</p>
          <p className="mt-2 text-2xl font-bold text-zinc-50">
            {filteredPayroll.reduce((sum, p) => sum + p.total_bruto, 0).toFixed(2)}€
          </p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Total Descontos</p>
          <p className="mt-2 text-2xl font-bold text-red-400">
            {filteredPayroll.reduce((sum, p) => sum + p.total_descontos, 0).toFixed(2)}€
          </p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Total Líquido</p>
          <p className="mt-2 text-2xl font-bold text-emerald-400">
            {totalGeral.toFixed(2)}€
          </p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Funcionários</p>
          <p className="mt-2 text-2xl font-bold text-amber-400">
            {new Set(filteredPayroll.map((p) => p.barber_id || p.user_id)).size}
          </p>
        </div>
      </div>

      {/* Filtros */}
      <div className="mb-6 flex flex-wrap gap-4 rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <Input
            type="text"
            placeholder="Buscar funcionário..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 bg-zinc-800/50 border-zinc-700"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-zinc-700 bg-zinc-800/50 px-4 py-2 text-sm text-zinc-50"
        >
          <option value="all">Todos os status</option>
          <option value="draft">Rascunho</option>
          <option value="approved">Aprovado</option>
          <option value="paid">Pago</option>
        </select>
        <select
          value={monthFilter}
          onChange={(e) => setMonthFilter(e.target.value)}
          className="rounded-xl border border-zinc-700 bg-zinc-800/50 px-4 py-2 text-sm text-zinc-50"
        >
          <option value="all">Todos os meses</option>
          {meses.map((mes, idx) => (
            <option key={idx} value={(idx + 1).toString()}>
              {mes}
            </option>
          ))}
        </select>
        <select
          value={yearFilter}
          onChange={(e) => setYearFilter(e.target.value)}
          className="rounded-xl border border-zinc-700 bg-zinc-800/50 px-4 py-2 text-sm text-zinc-50"
        >
          <option value="all">Todos os anos</option>
          {Array.from({ length: 5 }, (_, i) => currentYear - i).map((year) => (
            <option key={year} value={year.toString()}>
              {year}
            </option>
          ))}
        </select>
      </div>

      {/* Lista */}
      <div className="space-y-4">
        {filteredPayroll.map((item) => (
          <div
            key={item.id}
            className="rounded-xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6"
          >
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="mb-4 flex items-center gap-3">
                  <Users className="h-5 w-5 text-amber-400" />
                  <div>
                    <h3 className="text-lg font-semibold text-zinc-50">
                      {item.barber?.nome || item.user?.nome || "Funcionário"}
                    </h3>
                    <p className="text-sm text-zinc-400">
                      {meses[item.mes - 1]} {item.ano}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-medium ${
                      item.status === "paid"
                        ? "bg-emerald-400/20 text-emerald-400"
                        : item.status === "approved"
                        ? "bg-blue-400/20 text-blue-400"
                        : "bg-yellow-400/20 text-yellow-400"
                    }`}
                  >
                    {item.status === "paid" ? "Pago" : item.status === "approved" ? "Aprovado" : "Rascunho"}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div>
                    <p className="text-xs text-zinc-400">Salário Base</p>
                    <p className="text-sm font-semibold text-zinc-50">{item.salario_base.toFixed(2)}€</p>
                  </div>
                  <div>
                    <p className="text-xs text-zinc-400">Comissões</p>
                    <p className="text-sm font-semibold text-zinc-50">{item.comissoes.toFixed(2)}€</p>
                  </div>
                  <div>
                    <p className="text-xs text-zinc-400">Total Bruto</p>
                    <p className="text-sm font-semibold text-emerald-400">{item.total_bruto.toFixed(2)}€</p>
                  </div>
                  <div>
                    <p className="text-xs text-zinc-400">Total Líquido</p>
                    <p className="text-lg font-bold text-amber-400">{item.total_liquido.toFixed(2)}€</p>
                  </div>
                </div>
              </div>
              <div className="ml-4 flex flex-col gap-2">
                {item.status === "draft" && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleApprove(item.id)}
                    className="border-blue-500 text-blue-400 hover:bg-blue-500/10"
                  >
                    <CheckCircle2 className="mr-2 h-4 w-4" />
                    Aprovar
                  </Button>
                )}
                {item.status === "approved" && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleMarkAsPaid(item.id)}
                    className="border-emerald-500 text-emerald-400 hover:bg-emerald-500/10"
                  >
                    <DollarSign className="mr-2 h-4 w-4" />
                    Marcar Pago
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelectedPayroll(item)
                    setFormData({
                      barber_id: item.barber_id || "",
                      mes: item.mes.toString(),
                      ano: item.ano.toString(),
                      salario_base: item.salario_base.toString(),
                      horas_trabalhadas: item.horas_trabalhadas?.toString() || "",
                      valor_hora: item.valor_hora?.toString() || "",
                      comissoes: item.comissoes.toString(),
                      bonus: item.bonus.toString(),
                      extras: item.extras.toString(),
                      desconto_irs: item.desconto_irs.toString(),
                      desconto_seguranca_social: item.desconto_seguranca_social.toString(),
                      outros_descontos: item.outros_descontos.toString(),
                      notas: "",
                    })
                    setShowModal(true)
                  }}
                  className="border-zinc-700 text-zinc-300"
                >
                  <Edit className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900/95 to-zinc-800/90 p-6">
            <h2 className="mb-6 text-2xl font-semibold text-zinc-50">
              {selectedPayroll ? "Editar Folha de Pagamento" : "Nova Folha de Pagamento"}
            </h2>
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">Barbeiro *</label>
                  <select
                    value={formData.barber_id}
                    onChange={(e) => setFormData({ ...formData, barber_id: e.target.value })}
                    className="w-full rounded-xl border border-zinc-700 bg-zinc-800/50 px-4 py-2 text-sm text-zinc-50"
                    required
                  >
                    <option value="">Selecione...</option>
                    {barbers.filter((b) => b.ativo).map((barber) => (
                      <option key={barber.id} value={barber.id}>
                        {barber.nome}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">Mês *</label>
                  <select
                    value={formData.mes}
                    onChange={(e) => setFormData({ ...formData, mes: e.target.value })}
                    className="w-full rounded-xl border border-zinc-700 bg-zinc-800/50 px-4 py-2 text-sm text-zinc-50"
                    required
                  >
                    {meses.map((mes, idx) => (
                      <option key={idx} value={(idx + 1).toString()}>
                        {mes}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">Ano *</label>
                  <Input
                    type="number"
                    value={formData.ano}
                    onChange={(e) => setFormData({ ...formData, ano: e.target.value })}
                    className="bg-zinc-800/50 border-zinc-700"
                    required
                    min="2020"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-zinc-800 bg-zinc-950/50 p-4">
                <h3 className="mb-4 text-lg font-semibold text-zinc-50">Ganhos</h3>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-zinc-300">Salário Base (€)</label>
                    <Input
                      type="number"
                      step="0.01"
                      value={formData.salario_base}
                      onChange={(e) => setFormData({ ...formData, salario_base: e.target.value })}
                      className="bg-zinc-800/50 border-zinc-700"
                    />
                  </div>
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-zinc-300">Horas Trabalhadas</label>
                    <Input
                      type="number"
                      step="0.01"
                      value={formData.horas_trabalhadas}
                      onChange={(e) => setFormData({ ...formData, horas_trabalhadas: e.target.value })}
                      className="bg-zinc-800/50 border-zinc-700"
                    />
                  </div>
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-zinc-300">Valor/Hora (€)</label>
                    <Input
                      type="number"
                      step="0.01"
                      value={formData.valor_hora}
                      onChange={(e) => setFormData({ ...formData, valor_hora: e.target.value })}
                      className="bg-zinc-800/50 border-zinc-700"
                    />
                  </div>
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-zinc-300">Comissões (€)</label>
                    <Input
                      type="number"
                      step="0.01"
                      value={formData.comissoes}
                      onChange={(e) => setFormData({ ...formData, comissoes: e.target.value })}
                      className="bg-zinc-800/50 border-zinc-700"
                    />
                  </div>
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-zinc-300">Bônus (€)</label>
                    <Input
                      type="number"
                      step="0.01"
                      value={formData.bonus}
                      onChange={(e) => setFormData({ ...formData, bonus: e.target.value })}
                      className="bg-zinc-800/50 border-zinc-700"
                    />
                  </div>
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-zinc-300">Extras (€)</label>
                    <Input
                      type="number"
                      step="0.01"
                      value={formData.extras}
                      onChange={(e) => setFormData({ ...formData, extras: e.target.value })}
                      className="bg-zinc-800/50 border-zinc-700"
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-zinc-800 bg-zinc-950/50 p-4">
                <h3 className="mb-4 text-lg font-semibold text-zinc-50">Descontos</h3>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-zinc-300">IRS (€)</label>
                    <Input
                      type="number"
                      step="0.01"
                      value={formData.desconto_irs}
                      onChange={(e) => setFormData({ ...formData, desconto_irs: e.target.value })}
                      className="bg-zinc-800/50 border-zinc-700"
                    />
                  </div>
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-zinc-300">Segurança Social (€)</label>
                    <Input
                      type="number"
                      step="0.01"
                      value={formData.desconto_seguranca_social}
                      onChange={(e) => setFormData({ ...formData, desconto_seguranca_social: e.target.value })}
                      className="bg-zinc-800/50 border-zinc-700"
                    />
                  </div>
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-zinc-300">Outros Descontos (€)</label>
                    <Input
                      type="number"
                      step="0.01"
                      value={formData.outros_descontos}
                      onChange={(e) => setFormData({ ...formData, outros_descontos: e.target.value })}
                      className="bg-zinc-800/50 border-zinc-700"
                    />
                  </div>
                </div>
              </div>

              {/* Resumo Calculado */}
              <div className="rounded-xl border border-amber-400/30 bg-amber-950/20 p-4">
                <h3 className="mb-4 text-lg font-semibold text-amber-400">Resumo</h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <p className="text-xs text-zinc-400">Total Bruto</p>
                    <p className="text-xl font-bold text-zinc-50">{totalBruto.toFixed(2)}€</p>
                  </div>
                  <div>
                    <p className="text-xs text-zinc-400">Total Descontos</p>
                    <p className="text-xl font-bold text-red-400">{totalDescontos.toFixed(2)}€</p>
                  </div>
                  <div>
                    <p className="text-xs text-zinc-400">Total Líquido</p>
                    <p className="text-2xl font-bold text-emerald-400">{totalLiquido.toFixed(2)}€</p>
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-zinc-300">Notas</label>
                <Textarea
                  value={formData.notas}
                  onChange={(e) => setFormData({ ...formData, notas: e.target.value })}
                  className="bg-zinc-800/50 border-zinc-700"
                  rows={3}
                />
              </div>
            </div>
            <div className="mt-6 flex gap-3">
              <Button
                variant="outline"
                onClick={() => {
                  setShowModal(false)
                  setSelectedPayroll(null)
                  resetForm()
                }}
                className="flex-1 border-zinc-700"
              >
                Cancelar
              </Button>
              <Button onClick={handleSave} className="flex-1 rounded-full bg-amber-400 text-zinc-950">
                Salvar
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

