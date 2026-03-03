"use client"

import { useEffect, useState, useCallback } from "react"
import { useRouter, useSearchParams } from "next/navigation"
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
} from "lucide-react"
import { exportToCSV, exportToXLSX, prepareExpensesExport } from "@/lib/financial/export"
import { getRegionalConfig, type Region } from "@/lib/financial/regional-config"

interface Expense {
  id: string
  descricao: string
  categoria: string
  valor: number
  data_despesa: string
  data_vencimento?: string
  data_pagamento?: string
  status: string
  fornecedor?: string
  taxa_iva?: number
  valor_iva?: number
  notas?: string
}

const categorias = [
  "aluguel",
  "utilities",
  "equipamentos",
  "produtos",
  "marketing",
  "manutencao",
  "seguranca",
  "seguros",
  "impostos",
  "outros",
]

export default function ExpensesPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { addToast } = useToast()
  const [loading, setLoading] = useState(true)
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [filteredExpenses, setFilteredExpenses] = useState<Expense[]>([])
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState(searchParams.get("status") || "all")
  const [categoryFilter, setCategoryFilter] = useState("all")
  const [showModal, setShowModal] = useState(false)
  const [selectedExpense, setSelectedExpense] = useState<Expense | null>(null)
  const [regionalConfig, setRegionalConfig] = useState<Region>("europa")
  const [exporting, setExporting] = useState(false)

  const [formData, setFormData] = useState({
    descricao: "",
    categoria: "outros",
    valor: "",
    data_despesa: new Date().toISOString().split("T")[0],
    data_vencimento: "",
    fornecedor: "",
    taxa_iva: "",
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

      // Buscar despesas
      const { data: expensesData, error } = await supabase
        .from("expenses")
        .select("*")
        .eq("tenant_id", tenantUser.tenant_id)
        .is("deleted_at", null)
        .order("data_despesa", { ascending: false })

      if (error) throw error
      setExpenses((expensesData || []) as Expense[])
    } catch (error) {
      console.error("Erro ao carregar despesas:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível carregar as despesas.",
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
    let filtered = [...expenses]

    if (searchTerm) {
      const term = searchTerm.toLowerCase()
      filtered = filtered.filter(
        (e) =>
          e.descricao.toLowerCase().includes(term) ||
          e.fornecedor?.toLowerCase().includes(term) ||
          e.categoria.toLowerCase().includes(term)
      )
    }

    if (statusFilter !== "all") {
      filtered = filtered.filter((e) => e.status === statusFilter)
    }

    if (categoryFilter !== "all") {
      filtered = filtered.filter((e) => e.categoria === categoryFilter)
    }

    setFilteredExpenses(filtered)
  }, [expenses, searchTerm, statusFilter, categoryFilter])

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

      const valor = parseFloat(formData.valor)
      const taxaIva = parseFloat(formData.taxa_iva || "0")
      const valorSemIva = taxaIva > 0 ? valor / (1 + taxaIva / 100) : valor
      const valorIva = valor - valorSemIva

      const expenseData = {
        tenant_id: tenantUser.tenant_id,
        descricao: formData.descricao,
        categoria: formData.categoria,
        valor,
        valor_sem_iva: valorSemIva,
        taxa_iva: taxaIva,
        valor_iva: valorIva,
        data_despesa: formData.data_despesa,
        data_vencimento: formData.data_vencimento || null,
        fornecedor: formData.fornecedor || null,
        notas: formData.notas || null,
        status: "pending",
        created_by: user.id,
      }

      if (selectedExpense) {
        const { error } = await supabase
          .from("expenses")
          .update(expenseData)
          .eq("id", selectedExpense.id)

        if (error) throw error
        addToast({
          type: "success",
          title: "Sucesso",
          message: "Despesa atualizada com sucesso.",
        })
      } else {
        const { error } = await supabase.from("expenses").insert(expenseData)

        if (error) throw error
        addToast({
          type: "success",
          title: "Sucesso",
          message: "Despesa criada com sucesso.",
        })
      }

      setShowModal(false)
      setSelectedExpense(null)
      setFormData({
        descricao: "",
        categoria: "outros",
        valor: "",
        data_despesa: new Date().toISOString().split("T")[0],
        data_vencimento: "",
        fornecedor: "",
        taxa_iva: "",
        notas: "",
      })
      loadData()
    } catch (error) {
      console.error("Erro ao salvar despesa:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível salvar a despesa.",
      })
    }
  }

  const handleExport = async (format: "csv" | "xlsx") => {
    setExporting(true)
    try {
      const config = getRegionalConfig(regionalConfig)
      const exportData = prepareExpensesExport(filteredExpenses, config)
      const filename = `despesas_${new Date().toISOString().split("T")[0]}`

      if (format === "csv") {
        exportToCSV(exportData, filename, config)
      } else {
        await exportToXLSX(exportData, filename, config)
      }

      addToast({
        type: "success",
        title: "Exportado!",
        message: `Despesas exportadas para ${format.toUpperCase()}.`,
      })
    } catch (error) {
      console.error("Erro ao exportar:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível exportar as despesas.",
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

  const total = filteredExpenses.reduce((sum, e) => sum + e.valor, 0)

  return (
    <div className="mx-auto max-w-7xl">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-zinc-50">Despesas</h1>
          <p className="mt-2 text-sm text-zinc-400">
            {filteredExpenses.length} {filteredExpenses.length === 1 ? "despesa" : "despesas"} • Total: {total.toFixed(2)}€
          </p>
        </div>
        <div className="flex gap-3">
          <Button
            variant="outline"
            onClick={() => handleExport("csv")}
            disabled={exporting || filteredExpenses.length === 0}
            className="border-zinc-700 text-zinc-300"
          >
            <Download className="mr-2 h-4 w-4" />
            CSV
          </Button>
          <Button
            variant="outline"
            onClick={() => handleExport("xlsx")}
            disabled={exporting || filteredExpenses.length === 0}
            className="border-zinc-700 text-zinc-300"
          >
            <Download className="mr-2 h-4 w-4" />
            XLSX
          </Button>
          <Button
            onClick={() => {
              setSelectedExpense(null)
              setShowModal(true)
            }}
            className="rounded-full bg-amber-400 text-zinc-950"
          >
            <Plus className="mr-2 h-4 w-4" />
            Nova Despesa
          </Button>
        </div>
      </div>

      {/* Filtros */}
      <div className="mb-6 flex flex-wrap gap-4 rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <Input
            type="text"
            placeholder="Buscar despesas..."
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
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-xl border border-zinc-700 bg-zinc-800/50 px-4 py-2 text-sm text-zinc-50"
        >
          <option value="all">Todas as categorias</option>
          {categorias.map((cat) => (
            <option key={cat} value={cat}>
              {cat.charAt(0).toUpperCase() + cat.slice(1)}
            </option>
          ))}
        </select>
      </div>

      {/* Lista */}
      <div className="space-y-4">
        {filteredExpenses.map((expense) => (
          <div
            key={expense.id}
            className="rounded-xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6"
          >
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="mb-2 flex items-center gap-3">
                  <Receipt className="h-5 w-5 text-amber-400" />
                  <h3 className="text-lg font-semibold text-zinc-50">{expense.descricao}</h3>
                  <span className="rounded-full bg-zinc-800 px-2 py-1 text-xs text-zinc-400">
                    {expense.categoria}
                  </span>
                  <span
                    className={`rounded-full px-2 py-1 text-xs ${
                      expense.status === "paid"
                        ? "bg-emerald-400/20 text-emerald-400"
                        : expense.status === "overdue"
                        ? "bg-red-400/20 text-red-400"
                        : "bg-yellow-400/20 text-yellow-400"
                    }`}
                  >
                    {expense.status}
                  </span>
                </div>
                <div className="space-y-1 text-sm text-zinc-400">
                  <p>
                    <span className="font-semibold text-zinc-300">Valor:</span> {expense.valor.toFixed(2)}€
                    {expense.taxa_iva && expense.taxa_iva > 0 && (
                      <span className="ml-2">
                        (IVA {expense.taxa_iva}%: {expense.valor_iva?.toFixed(2) || "0.00"}€)
                      </span>
                    )}
                  </p>
                  <p>
                    <span className="font-semibold text-zinc-300">Data:</span>{" "}
                    {new Date(expense.data_despesa).toLocaleDateString("pt-PT")}
                  </p>
                  {expense.fornecedor && (
                    <p>
                      <span className="font-semibold text-zinc-300">Fornecedor:</span> {expense.fornecedor}
                    </p>
                  )}
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelectedExpense(expense)
                  setFormData({
                    descricao: expense.descricao,
                    categoria: expense.categoria,
                    valor: expense.valor.toString(),
                    data_despesa: expense.data_despesa,
                    data_vencimento: expense.data_vencimento || "",
                    fornecedor: expense.fornecedor || "",
                    taxa_iva: expense.taxa_iva?.toString() || "",
                    notas: expense.notas || "",
                  })
                  setShowModal(true)
                }}
                className="border-zinc-700 text-zinc-300"
              >
                <Edit className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/80 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900/95 to-zinc-800/90 p-6">
            <h2 className="mb-6 text-2xl font-semibold text-zinc-50">
              {selectedExpense ? "Editar Despesa" : "Nova Despesa"}
            </h2>
            <div className="space-y-4">
              <div>
                <label className="mb-2 block text-sm font-semibold text-zinc-300">Descrição *</label>
                <Input
                  value={formData.descricao}
                  onChange={(e) => setFormData({ ...formData, descricao: e.target.value })}
                  className="bg-zinc-800/50 border-zinc-700"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">Categoria *</label>
                  <select
                    value={formData.categoria}
                    onChange={(e) => setFormData({ ...formData, categoria: e.target.value })}
                    className="w-full rounded-xl border border-zinc-700 bg-zinc-800/50 px-4 py-2 text-sm text-zinc-50"
                  >
                    {categorias.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat.charAt(0).toUpperCase() + cat.slice(1)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">Valor (€) *</label>
                  <Input
                    type="number"
                    step="0.01"
                    value={formData.valor}
                    onChange={(e) => setFormData({ ...formData, valor: e.target.value })}
                    className="bg-zinc-800/50 border-zinc-700"
                    required
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">Data da Despesa *</label>
                  <Input
                    type="date"
                    value={formData.data_despesa}
                    onChange={(e) => setFormData({ ...formData, data_despesa: e.target.value })}
                    className="bg-zinc-800/50 border-zinc-700"
                    required
                  />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">Taxa IVA (%)</label>
                  <Input
                    type="number"
                    step="0.01"
                    value={formData.taxa_iva}
                    onChange={(e) => setFormData({ ...formData, taxa_iva: e.target.value })}
                    className="bg-zinc-800/50 border-zinc-700"
                    placeholder="0"
                  />
                </div>
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-zinc-300">Fornecedor</label>
                <Input
                  value={formData.fornecedor}
                  onChange={(e) => setFormData({ ...formData, fornecedor: e.target.value })}
                  className="bg-zinc-800/50 border-zinc-700"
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
                  setSelectedExpense(null)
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

