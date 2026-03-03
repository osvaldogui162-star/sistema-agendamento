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
  Receipt,
  Download,
  Loader2,
  AlertCircle,
} from "lucide-react"
import { exportToCSV, exportToXLSX, prepareTaxesExport } from "@/lib/financial/export"
import { getRegionalConfig, type Region } from "@/lib/financial/regional-config"

interface Tax {
  id: string
  tipo: string
  nome: string
  base_calculo: number
  taxa_percentual: number
  valor_imposto: number
  mes: number
  ano: number
  data_vencimento: string
  data_pagamento?: string
  status: string
  numero_documento?: string
  notas?: string
}

const tiposImposto = [
  { value: "iva", label: "IVA" },
  { value: "vat", label: "VAT" },
  { value: "sales_tax", label: "Sales Tax" },
  { value: "irs", label: "IRS" },
  { value: "corporate_tax", label: "Imposto sobre Empresas" },
  { value: "social_security", label: "Segurança Social" },
  { value: "municipal_tax", label: "Taxa Municipal" },
  { value: "other", label: "Outro" },
]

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

export default function TaxesPage() {
  const router = useRouter()
  const { addToast } = useToast()
  const [loading, setLoading] = useState(true)
  const [taxes, setTaxes] = useState<Tax[]>([])
  const [filteredTaxes, setFilteredTaxes] = useState<Tax[]>([])
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [typeFilter, setTypeFilter] = useState("all")
  const [monthFilter, setMonthFilter] = useState("all")
  const [yearFilter, setYearFilter] = useState(new Date().getFullYear().toString())
  const [showModal, setShowModal] = useState(false)
  const [selectedTax, setSelectedTax] = useState<Tax | null>(null)
  const [regionalConfig, setRegionalConfig] = useState<Region>("europa")
  const [exporting, setExporting] = useState(false)

  const now = new Date()
  const currentMonth = now.getMonth() + 1
  const currentYear = now.getFullYear()

  const [formData, setFormData] = useState({
    tipo: "iva",
    nome: "",
    base_calculo: "",
    taxa_percentual: "",
    mes: currentMonth.toString(),
    ano: currentYear.toString(),
    data_vencimento: "",
    numero_documento: "",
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

      // Buscar impostos
      const { data: taxesData, error } = await supabase
        .from("taxes")
        .select("*")
        .eq("tenant_id", tenantUser.tenant_id)
        .is("deleted_at", null)
        .order("ano", { ascending: false })
        .order("mes", { ascending: false })
        .order("data_vencimento", { ascending: true })

      if (error) throw error
      setTaxes((taxesData || []) as Tax[])
    } catch (error) {
      console.error("Erro ao carregar impostos:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível carregar os impostos.",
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
    let filtered = [...taxes]

    if (searchTerm) {
      const term = searchTerm.toLowerCase()
      filtered = filtered.filter(
        (t) =>
          t.nome.toLowerCase().includes(term) ||
          t.tipo.toLowerCase().includes(term) ||
          t.numero_documento?.toLowerCase().includes(term)
      )
    }

    if (statusFilter !== "all") {
      filtered = filtered.filter((t) => t.status === statusFilter)
    }

    if (typeFilter !== "all") {
      filtered = filtered.filter((t) => t.tipo === typeFilter)
    }

    if (monthFilter !== "all") {
      filtered = filtered.filter((t) => t.mes === parseInt(monthFilter))
    }

    if (yearFilter !== "all") {
      filtered = filtered.filter((t) => t.ano === parseInt(yearFilter))
    }

    setFilteredTaxes(filtered)
  }, [taxes, searchTerm, statusFilter, typeFilter, monthFilter, yearFilter])

  const calculateTax = () => {
    const base = parseFloat(formData.base_calculo || "0")
    const taxa = parseFloat(formData.taxa_percentual || "0")
    return (base * taxa) / 100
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

      const valorImposto = calculateTax()

      const taxData = {
        tenant_id: tenantUser.tenant_id,
        tipo: formData.tipo,
        nome: formData.nome,
        base_calculo: parseFloat(formData.base_calculo || "0"),
        taxa_percentual: parseFloat(formData.taxa_percentual || "0"),
        valor_imposto: valorImposto,
        mes: parseInt(formData.mes),
        ano: parseInt(formData.ano),
        data_vencimento: formData.data_vencimento,
        numero_documento: formData.numero_documento || null,
        status: "pending",
        notas: formData.notas || null,
        created_by: user.id,
      }

      if (selectedTax) {
        const { error } = await supabase
          .from("taxes")
          .update(taxData)
          .eq("id", selectedTax.id)

        if (error) throw error
        addToast({
          type: "success",
          title: "Sucesso",
          message: "Imposto atualizado com sucesso.",
        })
      } else {
        const { error } = await supabase.from("taxes").insert(taxData)

        if (error) throw error
        addToast({
          type: "success",
          title: "Sucesso",
          message: "Imposto criado com sucesso.",
        })
      }

      setShowModal(false)
      setSelectedTax(null)
      resetForm()
      loadData()
    } catch (error) {
      console.error("Erro ao salvar imposto:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível salvar o imposto.",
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
        .from("taxes")
        .update({
          status: "paid",
          data_pagamento: new Date().toISOString().split("T")[0],
        })
        .eq("id", id)

      if (error) throw error

      addToast({
        type: "success",
        title: "Marcado como pago",
        message: "Imposto marcado como pago.",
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
      tipo: "iva",
      nome: "",
      base_calculo: "",
      taxa_percentual: "",
      mes: currentMonth.toString(),
      ano: currentYear.toString(),
      data_vencimento: "",
      numero_documento: "",
      notas: "",
    })
  }

  const handleExport = async (format: "csv" | "xlsx") => {
    setExporting(true)
    try {
      const config = getRegionalConfig(regionalConfig)
      const exportData = prepareTaxesExport(filteredTaxes, config)
      const filename = `impostos_${new Date().toISOString().split("T")[0]}`

      if (format === "csv") {
        exportToCSV(exportData, filename, config)
      } else {
        await exportToXLSX(exportData, filename, config)
      }

      addToast({
        type: "success",
        title: "Exportado!",
        message: `Impostos exportados para ${format.toUpperCase()}.`,
      })
    } catch (error) {
      console.error("Erro ao exportar:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível exportar os impostos.",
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

  const totalPendente = filteredTaxes
    .filter((t) => t.status === "pending")
    .reduce((sum, t) => sum + t.valor_imposto, 0)
  const totalPago = filteredTaxes
    .filter((t) => t.status === "paid")
    .reduce((sum, t) => sum + t.valor_imposto, 0)
  const totalGeral = filteredTaxes.reduce((sum, t) => sum + t.valor_imposto, 0)

  // Verificar vencimentos próximos
  const hoje = new Date()
  const proximos7Dias = new Date(hoje.getTime() + 7 * 24 * 60 * 60 * 1000)
  const vencimentosProximos = filteredTaxes.filter((t) => {
    if (t.status !== "pending") return false
    const vencimento = new Date(t.data_vencimento)
    return vencimento >= hoje && vencimento <= proximos7Dias
  })

  return (
    <div className="mx-auto max-w-7xl">
      {/* Header */}
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-zinc-50">Impostos e Taxas</h1>
          <p className="mt-2 text-sm text-zinc-400">
            {filteredTaxes.length} {filteredTaxes.length === 1 ? "imposto" : "impostos"} • Total: {totalGeral.toFixed(2)}€
          </p>
        </div>
        <div className="flex gap-3">
          <Button
            variant="outline"
            onClick={() => handleExport("csv")}
            disabled={exporting || filteredTaxes.length === 0}
            className="border-zinc-700 text-zinc-300"
          >
            <Download className="mr-2 h-4 w-4" />
            CSV
          </Button>
          <Button
            variant="outline"
            onClick={() => handleExport("xlsx")}
            disabled={exporting || filteredTaxes.length === 0}
            className="border-zinc-700 text-zinc-300"
          >
            <Download className="mr-2 h-4 w-4" />
            XLSX
          </Button>
          <Button
            onClick={() => {
              setSelectedTax(null)
              resetForm()
              setShowModal(true)
            }}
            className="rounded-full bg-amber-400 text-zinc-950"
          >
            <Plus className="mr-2 h-4 w-4" />
            Novo Imposto
          </Button>
        </div>
      </div>

      {/* Alertas de Vencimento */}
      {vencimentosProximos.length > 0 && (
        <div className="mb-6 rounded-xl border border-yellow-400/30 bg-gradient-to-r from-yellow-950/40 to-zinc-900/90 p-4">
          <div className="flex items-center gap-3">
            <AlertCircle className="h-5 w-5 text-yellow-400" />
            <div className="flex-1">
              <p className="font-semibold text-yellow-400">
                {vencimentosProximos.length} {vencimentosProximos.length === 1 ? "imposto vence" : "impostos vencem"} nos próximos 7 dias
              </p>
              <p className="text-sm text-zinc-400">
                Total: {vencimentosProximos.reduce((sum, t) => sum + t.valor_imposto, 0).toFixed(2)}€
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Estatísticas */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Total Pendente</p>
          <p className="mt-2 text-2xl font-bold text-yellow-400">{totalPendente.toFixed(2)}€</p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Total Pago</p>
          <p className="mt-2 text-2xl font-bold text-emerald-400">{totalPago.toFixed(2)}€</p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Total Geral</p>
          <p className="mt-2 text-2xl font-bold text-zinc-50">{totalGeral.toFixed(2)}€</p>
        </div>
      </div>

      {/* Filtros */}
      <div className="mb-6 flex flex-wrap gap-4 rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <Input
            type="text"
            placeholder="Buscar impostos..."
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
          <option value="pending">Pendente</option>
          <option value="paid">Pago</option>
          <option value="overdue">Vencido</option>
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-xl border border-zinc-700 bg-zinc-800/50 px-4 py-2 text-sm text-zinc-50"
        >
          <option value="all">Todos os tipos</option>
          {tiposImposto.map((tipo) => (
            <option key={tipo.value} value={tipo.value}>
              {tipo.label}
            </option>
          ))}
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
        {filteredTaxes.map((tax) => {
          const vencimento = new Date(tax.data_vencimento)
          const isVencido = vencimento < hoje && tax.status === "pending"
          const isProximo = vencimento >= hoje && vencimento <= proximos7Dias && tax.status === "pending"

          return (
            <div
              key={tax.id}
              className={`rounded-xl border bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6 ${
                isVencido
                  ? "border-red-400/30 bg-red-950/20"
                  : isProximo
                  ? "border-yellow-400/30 bg-yellow-950/20"
                  : "border-zinc-800"
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="mb-4 flex items-center gap-3">
                    <Receipt className="h-5 w-5 text-amber-400" />
                    <div>
                      <h3 className="text-lg font-semibold text-zinc-50">{tax.nome}</h3>
                      <p className="text-sm text-zinc-400">
                        {tiposImposto.find((t) => t.value === tax.tipo)?.label || tax.tipo} • {meses[tax.mes - 1]} {tax.ano}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-medium ${
                        tax.status === "paid"
                          ? "bg-emerald-400/20 text-emerald-400"
                          : isVencido
                          ? "bg-red-400/20 text-red-400"
                          : "bg-yellow-400/20 text-yellow-400"
                      }`}
                    >
                      {tax.status === "paid" ? "Pago" : isVencido ? "Vencido" : "Pendente"}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                    <div>
                      <p className="text-xs text-zinc-400">Base de Cálculo</p>
                      <p className="text-sm font-semibold text-zinc-50">{tax.base_calculo.toFixed(2)}€</p>
                    </div>
                    <div>
                      <p className="text-xs text-zinc-400">Taxa</p>
                      <p className="text-sm font-semibold text-zinc-50">{tax.taxa_percentual}%</p>
                    </div>
                    <div>
                      <p className="text-xs text-zinc-400">Valor do Imposto</p>
                      <p className="text-lg font-bold text-amber-400">{tax.valor_imposto.toFixed(2)}€</p>
                    </div>
                    <div>
                      <p className="text-xs text-zinc-400">Vencimento</p>
                      <p className={`text-sm font-semibold ${isVencido ? "text-red-400" : isProximo ? "text-yellow-400" : "text-zinc-50"}`}>
                        {new Date(tax.data_vencimento).toLocaleDateString("pt-PT")}
                      </p>
                    </div>
                  </div>

                  {tax.numero_documento && (
                    <p className="mt-2 text-xs text-zinc-500">
                      Documento: {tax.numero_documento}
                    </p>
                  )}
                </div>
                <div className="ml-4 flex flex-col gap-2">
                  {tax.status === "pending" && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleMarkAsPaid(tax.id)}
                      className="border-emerald-500 text-emerald-400 hover:bg-emerald-500/10"
                    >
                      Marcar Pago
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSelectedTax(tax)
                      setFormData({
                        tipo: tax.tipo,
                        nome: tax.nome,
                        base_calculo: tax.base_calculo.toString(),
                        taxa_percentual: tax.taxa_percentual.toString(),
                        mes: tax.mes.toString(),
                        ano: tax.ano.toString(),
                        data_vencimento: tax.data_vencimento,
                        numero_documento: tax.numero_documento || "",
                        notas: tax.notas || "",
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
          )
        })}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900/95 to-zinc-800/90 p-6">
            <h2 className="mb-6 text-2xl font-semibold text-zinc-50">
              {selectedTax ? "Editar Imposto" : "Novo Imposto"}
            </h2>
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">Tipo de Imposto *</label>
                  <select
                    value={formData.tipo}
                    onChange={(e) => setFormData({ ...formData, tipo: e.target.value })}
                    className="w-full rounded-xl border border-zinc-700 bg-zinc-800/50 px-4 py-2 text-sm text-zinc-50"
                    required
                  >
                    {tiposImposto.map((tipo) => (
                      <option key={tipo.value} value={tipo.value}>
                        {tipo.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">Nome *</label>
                  <Input
                    value={formData.nome}
                    onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                    className="bg-zinc-800/50 border-zinc-700"
                    placeholder="Ex: IVA Trimestral"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">Base de Cálculo (€) *</label>
                  <Input
                    type="number"
                    step="0.01"
                    value={formData.base_calculo}
                    onChange={(e) => setFormData({ ...formData, base_calculo: e.target.value })}
                    className="bg-zinc-800/50 border-zinc-700"
                    required
                  />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">Taxa (%) *</label>
                  <Input
                    type="number"
                    step="0.01"
                    value={formData.taxa_percentual}
                    onChange={(e) => setFormData({ ...formData, taxa_percentual: e.target.value })}
                    className="bg-zinc-800/50 border-zinc-700"
                    required
                  />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">Valor do Imposto</label>
                  <div className="rounded-xl border border-amber-400/30 bg-amber-950/20 px-4 py-2">
                    <p className="text-lg font-bold text-amber-400">{calculateTax().toFixed(2)}€</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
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
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">Data Vencimento *</label>
                  <Input
                    type="date"
                    value={formData.data_vencimento}
                    onChange={(e) => setFormData({ ...formData, data_vencimento: e.target.value })}
                    className="bg-zinc-800/50 border-zinc-700"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-zinc-300">Número do Documento</label>
                <Input
                  value={formData.numero_documento}
                  onChange={(e) => setFormData({ ...formData, numero_documento: e.target.value })}
                  className="bg-zinc-800/50 border-zinc-700"
                  placeholder="Ex: 123456789"
                />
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
                  setSelectedTax(null)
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

