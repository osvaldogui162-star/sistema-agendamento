"use client"

import { useEffect, useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Select } from "@/components/ui/select"
import { useToast } from "@/components/ui/toast"
import {
  Scissors,
  Plus,
  Search,
  Edit,
  X,
  CheckCircle2,
  XCircle,
  DollarSign,
  Clock,
  Tag,
  Filter,
} from "lucide-react"

interface Service {
  id: string
  nome: string
  descricao?: string
  preco: number
  duracao_minutos: number
  categoria?: string
  ativo: boolean
  ordem: number
  created_at: string
}

export default function ServicesPage() {
  const router = useRouter()
  const { addToast } = useToast()
  const [loading, setLoading] = useState(true)
  const [services, setServices] = useState<Service[]>([])
  const [filteredServices, setFilteredServices] = useState<Service[]>([])
  const [categories, setCategories] = useState<string[]>([])
  
  // Filtros
  const [searchQuery, setSearchQuery] = useState("")
  const [categoryFilter, setCategoryFilter] = useState<string>("all")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  
  // Modal states
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [selectedService, setSelectedService] = useState<Service | null>(null)
  
  // Form states
  const [formData, setFormData] = useState({
    nome: "",
    descricao: "",
    preco: "",
    duracao_minutos: "",
    categoria: "",
    ativo: true,
    ordem: 0,
  })
  
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [tenantId, setTenantId] = useState<string | null>(null)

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

      const id = tenantUser.tenant_id
      setTenantId(id)

      // Carregar serviços
      const { data: servicesData } = await supabase
        .from("services")
        .select("*")
        .eq("tenant_id", id)
        .is("deleted_at", null)
        .order("ordem", { ascending: true })
        .order("nome", { ascending: true })

      setServices(servicesData || [])

      // Extrair categorias únicas
      const uniqueCategories = Array.from(
        new Set((servicesData || []).map((s) => s.categoria).filter(Boolean))
      ) as string[]
      setCategories(uniqueCategories.sort())
    } catch (error) {
      console.error("Erro ao carregar dados:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível carregar os serviços.",
      })
    } finally {
      setLoading(false)
    }
  }, [router, addToast])

  useEffect(() => {
    loadData()
  }, [loadData])

  // Filtrar serviços
  useEffect(() => {
    let filtered = [...services]

    // Filtro de pesquisa
    if (searchQuery) {
      const query = searchQuery.toLowerCase()
      filtered = filtered.filter(
        (service) =>
          service.nome.toLowerCase().includes(query) ||
          service.descricao?.toLowerCase().includes(query) ||
          service.categoria?.toLowerCase().includes(query)
      )
    }

    // Filtro de categoria
    if (categoryFilter !== "all") {
      if (categoryFilter === "uncategorized") {
        filtered = filtered.filter((service) => !service.categoria || service.categoria === "")
      } else {
        filtered = filtered.filter((service) => service.categoria === categoryFilter)
      }
    }

    // Filtro de status
    if (statusFilter !== "all") {
      filtered = filtered.filter((service) =>
        statusFilter === "active" ? service.ativo : !service.ativo
      )
    }

    setFilteredServices(filtered)
  }, [services, searchQuery, categoryFilter, statusFilter])

  // Validar formulário
  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {}

    if (!formData.nome.trim()) {
      newErrors.nome = "O nome é obrigatório"
    }

    if (!formData.preco || formData.preco === "") {
      newErrors.preco = "O preço é obrigatório"
    } else {
      const price = parseFloat(formData.preco.toString())
      if (isNaN(price) || price < 0) {
        newErrors.preco = "O preço deve ser um número válido maior ou igual a zero"
      }
      if (price > 10000) {
        newErrors.preco = "O preço não pode ser superior a 10.000€"
      }
    }

    if (!formData.duracao_minutos || formData.duracao_minutos === "") {
      newErrors.duracao_minutos = "A duração é obrigatória"
    } else {
      const duration = parseInt(formData.duracao_minutos.toString())
      if (isNaN(duration) || duration < 5) {
        newErrors.duracao_minutos = "A duração deve ser no mínimo 5 minutos"
      }
      if (duration > 480) {
        newErrors.duracao_minutos = "A duração não pode ser superior a 8 horas (480 minutos)"
      }
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  // Abrir modal de criar
  const handleCreate = () => {
    setFormData({
      nome: "",
      descricao: "",
      preco: "",
      duracao_minutos: "30",
      categoria: "",
      ativo: true,
      ordem: services.length,
    })
    setErrors({})
    setSelectedService(null)
    setShowCreateModal(true)
  }

  // Abrir modal de editar
  const handleEdit = (service: Service) => {
    setSelectedService(service)
    setFormData({
      nome: service.nome,
      descricao: service.descricao || "",
      preco: service.preco.toString(),
      duracao_minutos: service.duracao_minutos.toString(),
      categoria: service.categoria || "",
      ativo: service.ativo,
      ordem: service.ordem,
    })
    setErrors({})
    setShowEditModal(true)
  }

  // Salvar serviço
  const handleSave = async (isEdit: boolean) => {
    if (!validateForm()) {
      addToast({
        type: "error",
        title: "Erro de Validação",
        message: "Por favor, corrija os erros no formulário.",
      })
      return
    }

    try {
      const supabase = createClient()

      const serviceData = {
        tenant_id: tenantId,
        nome: formData.nome.trim(),
        descricao: formData.descricao.trim() || null,
        preco: parseFloat(formData.preco.toString()),
        duracao_minutos: parseInt(formData.duracao_minutos.toString()),
        categoria: formData.categoria.trim() || null,
        ativo: formData.ativo,
        ordem: formData.ordem,
      }

      if (isEdit && selectedService) {
        const { error } = await supabase
          .from("services")
          .update(serviceData)
          .eq("id", selectedService.id)

        if (error) throw error

        addToast({
          type: "success",
          title: "Sucesso",
          message: "Serviço atualizado com sucesso.",
        })
        setShowEditModal(false)
      } else {
        const { error } = await supabase
          .from("services")
          .insert([serviceData])

        if (error) throw error

        addToast({
          type: "success",
          title: "Sucesso",
          message: "Serviço criado com sucesso.",
        })
        setShowCreateModal(false)
      }

      await loadData()
    } catch (error) {
      console.error("Erro ao salvar serviço:", error)
      const errorMessage = error instanceof Error ? error.message : "Não foi possível salvar o serviço."
      addToast({
        type: "error",
        title: "Erro",
        message: errorMessage,
      })
    }
  }

  // Ativar/Desativar serviço
  const toggleServiceStatus = async (service: Service) => {
    try {
      const supabase = createClient()
      const { error } = await supabase
        .from("services")
        .update({ ativo: !service.ativo })
        .eq("id", service.id)

      if (error) throw error

      addToast({
        type: "success",
        title: "Sucesso",
        message: `Serviço ${!service.ativo ? "ativado" : "desativado"} com sucesso.`,
      })

      await loadData()
    } catch (error) {
      console.error("Erro ao alterar status:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível alterar o status do serviço.",
      })
    }
  }

  // Agrupar serviços por categoria
  const groupedServices = filteredServices.reduce((acc, service) => {
    const category = service.categoria || "Sem Categoria"
    if (!acc[category]) {
      acc[category] = []
    }
    acc[category].push(service)
    return acc
  }, {} as Record<string, Service[]>)

  const sortedCategories = Object.keys(groupedServices).sort((a, b) => {
    if (a === "Sem Categoria") return 1
    if (b === "Sem Categoria") return -1
    return a.localeCompare(b)
  })

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="mb-4 inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-amber-400 border-r-transparent" />
          <p className="text-sm text-zinc-400">A carregar serviços...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 animate__animated animate__fadeIn">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold text-zinc-50">Gestão de Serviços</h1>
          <p className="mt-1 text-sm text-zinc-400">
            {filteredServices.length} serviço{filteredServices.length !== 1 ? "s" : ""} encontrado{filteredServices.length !== 1 ? "s" : ""}
          </p>
        </div>
        <Button
          onClick={handleCreate}
          className="rounded-full bg-amber-400 text-zinc-950 text-xs font-semibold uppercase tracking-[0.2em] shadow-[0_18px_40px_rgba(250,204,21,0.4)] hover:bg-amber-300 transition-all duration-300"
        >
          <Plus className="h-4 w-4" />
          Novo Serviço
        </Button>
      </div>

      {/* Filtros */}
      <div className="grid gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4 backdrop-blur-sm sm:grid-cols-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <Input
            placeholder="Pesquisar serviços..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
          <option value="all">Todas as Categorias</option>
          <option value="uncategorized">Sem Categoria</option>
          {categories.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </Select>
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">Todos os Estados</option>
          <option value="active">Ativos</option>
          <option value="inactive">Inativos</option>
        </Select>
      </div>

      {/* Lista de Serviços Agrupados por Categoria */}
      {filteredServices.length === 0 ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-12 text-center backdrop-blur-sm">
          <Scissors className="mx-auto h-12 w-12 text-zinc-600" />
          <p className="mt-4 text-lg font-semibold text-zinc-400">Nenhum serviço encontrado</p>
          <p className="mt-2 text-sm text-zinc-500">
            {searchQuery || categoryFilter !== "all" || statusFilter !== "all"
              ? "Tente ajustar os filtros"
              : "Adicione o primeiro serviço"}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {sortedCategories.map((category) => (
            <div key={category} className="space-y-3">
              {/* Cabeçalho da Categoria */}
              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-gradient-to-r from-transparent via-zinc-800 to-transparent" />
                <div className="flex items-center gap-2">
                  <Tag className="h-4 w-4 text-amber-400" />
                  <h2 className="text-lg font-semibold text-zinc-300">{category}</h2>
                  <span className="rounded-full bg-zinc-800 px-2.5 py-0.5 text-xs font-medium text-zinc-400">
                    {groupedServices[category].length}
                  </span>
                </div>
                <div className="h-px flex-1 bg-gradient-to-r from-transparent via-zinc-800 to-transparent" />
              </div>

              {/* Serviços da Categoria */}
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {groupedServices[category].map((service) => (
                  <div
                    key={service.id}
                    className="group relative overflow-hidden rounded-2xl border border-zinc-800/50 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6 backdrop-blur-md transition-all duration-300 hover:border-amber-400/50 hover:shadow-[0_12px_40px_rgba(250,204,21,0.25)] hover:-translate-y-1"
                  >
                    {/* Header com Nome e Status */}
                    <div className="mb-4 flex items-start justify-between">
                      <div className="flex-1">
                        <h3 className="text-lg font-semibold text-zinc-50 transition-colors duration-300 group-hover:text-amber-300">
                          {service.nome}
                        </h3>
                        {service.descricao && (
                          <p className="mt-1 line-clamp-2 text-sm text-zinc-400">
                            {service.descricao}
                          </p>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => handleEdit(service)}
                          className="text-zinc-400 hover:text-amber-400"
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => toggleServiceStatus(service)}
                          className={`${
                            service.ativo
                              ? "text-emerald-400 hover:text-emerald-300"
                              : "text-zinc-500 hover:text-emerald-400"
                          }`}
                        >
                          {service.ativo ? (
                            <CheckCircle2 className="h-4 w-4" />
                          ) : (
                            <XCircle className="h-4 w-4" />
                          )}
                        </Button>
                      </div>
                    </div>

                    {/* Informações do Serviço */}
                    <div className="space-y-3 border-t border-zinc-800 pt-4">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="rounded-lg border border-zinc-800/50 bg-zinc-950/30 p-3 backdrop-blur-sm">
                          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                            <DollarSign className="h-3.5 w-3.5" />
                            Preço
                          </div>
                          <p className="mt-1.5 text-xl font-bold text-amber-400">
                            {service.preco.toFixed(2)}€
                          </p>
                        </div>
                        <div className="rounded-lg border border-zinc-800/50 bg-zinc-950/30 p-3 backdrop-blur-sm">
                          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                            <Clock className="h-3.5 w-3.5" />
                            Duração
                          </div>
                          <p className="mt-1.5 text-xl font-bold text-zinc-50">
                            {service.duracao_minutos}min
                          </p>
                        </div>
                      </div>

                      {/* Status Badge */}
                      <div className="flex items-center justify-between">
                        <span
                          className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                            service.ativo
                              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                              : "border-zinc-500/30 bg-zinc-500/10 text-zinc-500"
                          }`}
                        >
                          {service.ativo ? "Ativo" : "Inativo"}
                        </span>
                        {service.ordem !== undefined && (
                          <span className="text-xs text-zinc-500">Ordem: {service.ordem}</span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Criar/Editar */}
      {(showCreateModal || showEditModal) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/80 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-2xl rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl animate__animated animate__fadeInUp my-8">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-2xl font-semibold text-zinc-50">
                {showEditModal ? "Editar Serviço" : "Novo Serviço"}
              </h2>
              <button
                onClick={() => {
                  setShowCreateModal(false)
                  setShowEditModal(false)
                  setErrors({})
                }}
                className="rounded-lg p-2 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-2">
              {/* Nome */}
              <div>
                <label className="mb-2 block text-sm font-semibold text-zinc-300">
                  Nome do Serviço <span className="text-red-400">*</span>
                </label>
                <Input
                  value={formData.nome}
                  onChange={(e) => {
                    setFormData({ ...formData, nome: e.target.value })
                    if (errors.nome) setErrors({ ...errors, nome: "" })
                  }}
                  placeholder="Ex: Corte de Cabelo"
                  className={errors.nome ? "border-red-500/50" : ""}
                />
                {errors.nome && (
                  <p className="mt-1 text-xs text-red-400">{errors.nome}</p>
                )}
              </div>

              {/* Descrição */}
              <div>
                <label className="mb-2 block text-sm font-semibold text-zinc-300">
                  Descrição
                </label>
                <Textarea
                  value={formData.descricao}
                  onChange={(e) => setFormData({ ...formData, descricao: e.target.value })}
                  placeholder="Descrição detalhada do serviço..."
                  rows={3}
                />
              </div>

              {/* Preço e Duração */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">
                    Preço (€) <span className="text-red-400">*</span>
                  </label>
                  <div className="relative">
                    <DollarSign className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      max="10000"
                      value={formData.preco}
                      onChange={(e) => {
                        const value = e.target.value
                        if (value === "" || (!isNaN(parseFloat(value)) && parseFloat(value) >= 0)) {
                          setFormData({ ...formData, preco: value })
                          if (errors.preco) setErrors({ ...errors, preco: "" })
                        }
                      }}
                      placeholder="0.00"
                      className={`pl-10 ${errors.preco ? "border-red-500/50" : ""}`}
                    />
                  </div>
                  {errors.preco && (
                    <p className="mt-1 text-xs text-red-400">{errors.preco}</p>
                  )}
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">
                    Duração (minutos) <span className="text-red-400">*</span>
                  </label>
                  <div className="relative">
                    <Clock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                    <Input
                      type="number"
                      min="5"
                      max="480"
                      step="5"
                      value={formData.duracao_minutos}
                      onChange={(e) => {
                        const value = e.target.value
                        if (value === "" || (!isNaN(parseInt(value)) && parseInt(value) >= 0)) {
                          setFormData({ ...formData, duracao_minutos: value })
                          if (errors.duracao_minutos) setErrors({ ...errors, duracao_minutos: "" })
                        }
                      }}
                      placeholder="30"
                      className={`pl-10 ${errors.duracao_minutos ? "border-red-500/50" : ""}`}
                    />
                  </div>
                  {errors.duracao_minutos && (
                    <p className="mt-1 text-xs text-red-400">{errors.duracao_minutos}</p>
                  )}
                </div>
              </div>

              {/* Categoria */}
              <div>
                <label className="mb-2 block text-sm font-semibold text-zinc-300">
                  Categoria
                </label>
                <div className="flex gap-2">
                  <Select
                    value={formData.categoria}
                    onChange={(e) => setFormData({ ...formData, categoria: e.target.value })}
                    className="flex-1"
                  >
                    <option value="">Sem Categoria</option>
                    {categories.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </Select>
                  <Input
                    type="text"
                    value={formData.categoria}
                    onChange={(e) => setFormData({ ...formData, categoria: e.target.value })}
                    placeholder="Ou criar nova categoria..."
                    className="flex-1"
                  />
                </div>
                <p className="mt-1 text-xs text-zinc-500">
                  Selecione uma categoria existente ou digite para criar uma nova
                </p>
              </div>

              {/* Ordem e Status */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">
                    Ordem de Exibição
                  </label>
                  <Input
                    type="number"
                    min="0"
                    value={formData.ordem}
                    onChange={(e) =>
                      setFormData({ ...formData, ordem: parseInt(e.target.value) || 0 })
                    }
                    placeholder="0"
                  />
                  <p className="mt-1 text-xs text-zinc-500">
                    Número menor aparece primeiro na lista
                  </p>
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">
                    Estado
                  </label>
                  <div className="flex items-center gap-3 rounded-lg border border-zinc-800 bg-zinc-950/30 p-3">
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={formData.ativo}
                        onChange={(e) => setFormData({ ...formData, ativo: e.target.checked })}
                        className="h-4 w-4 rounded border-zinc-700 bg-zinc-800 text-amber-400 focus:ring-amber-400/50"
                      />
                      <span className="text-sm text-zinc-300">
                        {formData.ativo ? "Serviço Ativo" : "Serviço Inativo"}
                      </span>
                    </label>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <Button
                variant="outline"
                onClick={() => {
                  setShowCreateModal(false)
                  setShowEditModal(false)
                  setErrors({})
                }}
              >
                Cancelar
              </Button>
              <Button
                onClick={() => handleSave(showEditModal)}
                className="bg-amber-400 text-zinc-950 hover:bg-amber-300"
              >
                {showEditModal ? "Atualizar" : "Criar"} Serviço
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

