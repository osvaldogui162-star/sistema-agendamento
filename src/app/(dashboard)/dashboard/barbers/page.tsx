"use client"

import { useEffect, useState, useCallback, useRef } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import { useToast } from "@/components/ui/toast"
import { canAddBarber } from "@/lib/plan-validation"
import Image from "next/image"
import {
  User,
  Plus,
  Search,
  Edit,
  X,
  Phone,
  Mail,
  Scissors,
  CheckCircle2,
  XCircle,
  Upload,
  Trash2,
  AlertCircle,
} from "lucide-react"

interface Barber {
  id: string
  nome: string
  email?: string
  telefone?: string
  avatar_url?: string
  especialidades?: string[]
  cor_calendario: string
  horario_trabalho?: WorkSchedule
  ativo: boolean
  ordem: number
  created_at: string
  services?: Array<{ id: string; nome: string }>
}

interface Service {
  id: string
  nome: string
  preco: number
  duracao_minutos: number
  ativo: boolean
}

interface WorkSchedule {
  [key: string]: {
    enabled: boolean
    start: string
    end: string
  }
}

const DAYS_OF_WEEK = [
  { key: "monday", label: "Segunda-feira" },
  { key: "tuesday", label: "Terça-feira" },
  { key: "wednesday", label: "Quarta-feira" },
  { key: "thursday", label: "Quinta-feira" },
  { key: "friday", label: "Sexta-feira" },
  { key: "saturday", label: "Sábado" },
  { key: "sunday", label: "Domingo" },
]

const DEFAULT_COLORS = [
  "#3b82f6", // blue
  "#10b981", // emerald
  "#f59e0b", // amber
  "#ef4444", // red
  "#8b5cf6", // purple
  "#ec4899", // pink
  "#06b6d4", // cyan
  "#f97316", // orange
]

export default function BarbersPage() {
  const router = useRouter()
  const { addToast } = useToast()
  const [loading, setLoading] = useState(true)
  const [barbers, setBarbers] = useState<Barber[]>([])
  const [services, setServices] = useState<Service[]>([])
  const [filteredBarbers, setFilteredBarbers] = useState<Barber[]>([])
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  
  // Modal states
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [selectedBarber, setSelectedBarber] = useState<Barber | null>(null)
  
  // Form states
  const [formData, setFormData] = useState({
    nome: "",
    email: "",
    telefone: "",
    especialidades: [] as string[],
    cor_calendario: "#3b82f6",
    horario_trabalho: {} as WorkSchedule,
    selectedServices: [] as string[],
  })
  
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [newSpecialty, setNewSpecialty] = useState("")
  const [tenantId, setTenantId] = useState<string | null>(null)
  const [planInfo, setPlanInfo] = useState<{ plano: string; current: number; max: number | null } | null>(null)

  // Inicializar horário padrão
  const initializeWorkSchedule = (): WorkSchedule => {
    const schedule: WorkSchedule = {}
    DAYS_OF_WEEK.forEach((day) => {
      schedule[day.key] = {
        enabled: day.key !== "sunday",
        start: "09:00",
        end: "18:00",
      }
    })
    return schedule
  }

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

      // Buscar informações do plano
      const { data: tenant } = await supabase
        .from("tenants")
        .select("plano, max_barbers")
        .eq("id", id)
        .is("deleted_at", null)
        .maybeSingle()

      // Contar barbeiros ativos
      const { count } = await supabase
        .from("barbers")
        .select("*", { count: "exact", head: true })
        .eq("tenant_id", id)
        .eq("ativo", true)
        .is("deleted_at", null)

      if (tenant) {
        setPlanInfo({
          plano: tenant.plano || "basic",
          current: count || 0,
          max: tenant.max_barbers,
        })
      }

      // Carregar barbeiros com serviços associados
      const { data: barbersData } = await supabase
        .from("barbers")
        .select(`
          *,
          barber_services:barber_services(
            service:services(id, nome)
          )
        `)
        .eq("tenant_id", id)
        .is("deleted_at", null)
        .order("ordem", { ascending: true })
        .order("nome", { ascending: true })

      // Carregar serviços
      const { data: servicesData } = await supabase
        .from("services")
        .select("id, nome, preco, duracao_minutos, ativo")
        .eq("tenant_id", id)
        .is("deleted_at", null)
        .eq("ativo", true)

      // Processar dados dos barbeiros
      type BarberWithServices = Barber & { 
        barber_services?: Array<{ service: { id: string; nome: string } }>
        horario_trabalho?: WorkSchedule | null
      }
      
      const processedBarbers = (barbersData || []).map((barber: BarberWithServices) => ({
        ...barber,
        services: barber.barber_services?.map((bs) => bs.service).filter(Boolean) || [],
        horario_trabalho: barber.horario_trabalho || initializeWorkSchedule(),
      }))

      setBarbers(processedBarbers)
      setServices(servicesData || [])
    } catch (error) {
      console.error("Erro ao carregar dados:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível carregar os barbeiros.",
      })
    } finally {
      setLoading(false)
    }
  }, [router, addToast])

  useEffect(() => {
    loadData()
  }, [loadData])

  // Filtrar barbeiros
  useEffect(() => {
    let filtered = [...barbers]

    // Filtro de pesquisa
    if (searchQuery) {
      const query = searchQuery.toLowerCase()
      filtered = filtered.filter(
        (barber) =>
          barber.nome.toLowerCase().includes(query) ||
          barber.email?.toLowerCase().includes(query) ||
          barber.telefone?.includes(query) ||
          barber.especialidades?.some((e) => e.toLowerCase().includes(query))
      )
    }

    // Filtro de status
    if (statusFilter !== "all") {
      filtered = filtered.filter((barber) =>
        statusFilter === "active" ? barber.ativo : !barber.ativo
      )
    }

    setFilteredBarbers(filtered)
  }, [barbers, searchQuery, statusFilter])

  // Upload de avatar
  const handleAvatarUpload = async (file: File) => {
    if (!tenantId) return

    setUploadingAvatar(true)
    try {
      const supabase = createClient()
      const fileExt = file.name.split(".").pop()
      const fileName = `${tenantId}/${Date.now()}.${fileExt}`
      const filePath = `barbers/${fileName}`

      // Upload para Supabase Storage
      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(filePath, file, {
          cacheControl: "3600",
          upsert: false,
        })

      if (uploadError) {
        // Se o bucket não existir, criar e tentar novamente
        if (uploadError.message.includes("Bucket not found")) {
          addToast({
            type: "warning",
            title: "Aviso",
            message: "Bucket de avatares não configurado. Usando URL temporária.",
          })
          // Criar URL temporária com base64
          const reader = new FileReader()
          reader.onloadend = () => {
            setAvatarPreview(reader.result as string)
          }
          reader.readAsDataURL(file)
          setUploadingAvatar(false)
          return
        }
        throw uploadError
      }

      // Obter URL pública
      const {
        data: { publicUrl },
      } = supabase.storage.from("avatars").getPublicUrl(filePath)

      setFormData({ ...formData, cor_calendario: formData.cor_calendario })
      setAvatarPreview(publicUrl)
    } catch (error) {
      console.error("Erro ao fazer upload:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível fazer upload do avatar. Usando preview local.",
      })
      // Fallback para preview local
      const reader = new FileReader()
      reader.onloadend = () => {
        setAvatarPreview(reader.result as string)
      }
      reader.readAsDataURL(file)
    } finally {
      setUploadingAvatar(false)
    }
  }

  // Abrir modal de criar
  const handleCreate = () => {
    setFormData({
      nome: "",
      email: "",
      telefone: "",
      especialidades: [],
      cor_calendario: "#3b82f6",
      horario_trabalho: initializeWorkSchedule(),
      selectedServices: [],
    })
    setAvatarFile(null)
    setAvatarPreview(null)
    setNewSpecialty("")
    setShowCreateModal(true)
  }

  // Abrir modal de editar
  const handleEdit = (barber: Barber) => {
    setSelectedBarber(barber)
    setFormData({
      nome: barber.nome,
      email: barber.email || "",
      telefone: barber.telefone || "",
      especialidades: barber.especialidades || [],
      cor_calendario: barber.cor_calendario || "#3b82f6",
      horario_trabalho: barber.horario_trabalho || initializeWorkSchedule(),
      selectedServices: barber.services?.map((s) => s.id) || [],
    })
    setAvatarPreview(barber.avatar_url || null)
    setAvatarFile(null)
    setNewSpecialty("")
    setShowEditModal(true)
  }

  // Adicionar especialidade
  const addSpecialty = () => {
    if (newSpecialty.trim() && !formData.especialidades.includes(newSpecialty.trim())) {
      setFormData({
        ...formData,
        especialidades: [...formData.especialidades, newSpecialty.trim()],
      })
      setNewSpecialty("")
    }
  }

  // Remover especialidade
  const removeSpecialty = (specialty: string) => {
    setFormData({
      ...formData,
      especialidades: formData.especialidades.filter((s) => s !== specialty),
    })
  }

  // Salvar barbeiro
  const handleSave = async (isEdit: boolean) => {
    if (!formData.nome.trim()) {
      addToast({
        type: "error",
        title: "Erro",
        message: "O nome é obrigatório.",
      })
      return
    }

    try {
      const supabase = createClient()

      let avatarUrl = avatarPreview

      // Se há um novo arquivo, fazer upload
      if (avatarFile && tenantId) {
        setUploadingAvatar(true)
        try {
          const fileExt = avatarFile.name.split(".").pop()
          const fileName = `${tenantId}/${Date.now()}.${fileExt}`
          const filePath = `barbers/${fileName}`

          const { error: uploadError } = await supabase.storage
            .from("avatars")
            .upload(filePath, avatarFile, {
              cacheControl: "3600",
              upsert: false,
            })

          if (!uploadError) {
            const {
              data: { publicUrl },
            } = supabase.storage.from("avatars").getPublicUrl(filePath)
            avatarUrl = publicUrl
          }
        } catch (error) {
          console.error("Erro no upload:", error)
        } finally {
          setUploadingAvatar(false)
        }
      }

      const barberData = {
        tenant_id: tenantId,
        nome: formData.nome.trim(),
        email: formData.email.trim() || null,
        telefone: formData.telefone.trim() || null,
        avatar_url: avatarUrl || null,
        especialidades: formData.especialidades.length > 0 ? formData.especialidades : null,
        cor_calendario: formData.cor_calendario,
        horario_trabalho: formData.horario_trabalho,
      }

      if (isEdit && selectedBarber) {
        // Atualizar barbeiro
        const { error: updateError } = await supabase
          .from("barbers")
          .update(barberData)
          .eq("id", selectedBarber.id)

        if (updateError) throw updateError

        // Atualizar serviços associados
        await updateBarberServices(selectedBarber.id, formData.selectedServices)

        addToast({
          type: "success",
          title: "Sucesso",
          message: "Barbeiro atualizado com sucesso.",
        })
        setShowEditModal(false)
      } else {
        // Validar limite de barbeiros do plano
        if (!tenantId) {
          throw new Error("Tenant ID não encontrado")
        }

        const validation = await canAddBarber(tenantId)
        if (!validation.allowed) {
          addToast({
            type: "error",
            title: "Limite do Plano",
            message: validation.message || "Não é possível adicionar mais barbeiros no plano atual.",
          })
          return
        }

        // Criar barbeiro
        const { data: newBarber, error: insertError } = await supabase
          .from("barbers")
          .insert([barberData])
          .select()
          .single()

        if (insertError) {
          // Verificar se é erro de limite do trigger
          if (insertError.message.includes("Limite de barbeiros")) {
            addToast({
              type: "error",
              title: "Limite do Plano",
              message: insertError.message,
            })
            return
          }
          throw insertError
        }

        // Associar serviços
        if (newBarber && formData.selectedServices.length > 0) {
          await updateBarberServices(newBarber.id, formData.selectedServices)
        }

        addToast({
          type: "success",
          title: "Sucesso",
          message: "Barbeiro criado com sucesso.",
        })
        setShowCreateModal(false)
      }

      await loadData()
    } catch (error) {
      console.error("Erro ao salvar barbeiro:", error)
      const errorMessage = error instanceof Error ? error.message : "Não foi possível salvar o barbeiro."
      addToast({
        type: "error",
        title: "Erro",
        message: errorMessage,
      })
    }
  }

  // Atualizar serviços do barbeiro
  const updateBarberServices = async (barberId: string, serviceIds: string[]) => {
    const supabase = createClient()

    // Remover todas as associações existentes
    await supabase.from("barber_services").delete().eq("barber_id", barberId)

    // Criar novas associações
    if (serviceIds.length > 0) {
      const associations = serviceIds.map((serviceId) => ({
        barber_id: barberId,
        service_id: serviceId,
      }))

      await supabase.from("barber_services").insert(associations)
    }
  }

  // Ativar/Desativar barbeiro
  const toggleBarberStatus = async (barber: Barber) => {
    try {
      const supabase = createClient()
      const { error } = await supabase
        .from("barbers")
        .update({ ativo: !barber.ativo })
        .eq("id", barber.id)

      if (error) throw error

      addToast({
        type: "success",
        title: "Sucesso",
        message: `Barbeiro ${!barber.ativo ? "ativado" : "desativado"} com sucesso.`,
      })

      await loadData()
    } catch (error) {
      console.error("Erro ao alterar status:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível alterar o status do barbeiro.",
      })
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="mb-4 inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-amber-400 border-r-transparent" />
          <p className="text-sm text-zinc-400">A carregar barbeiros...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 animate__animated animate__fadeIn">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold text-zinc-50">Gestão de Barbeiros</h1>
          <p className="mt-1 text-sm text-zinc-400">
            {filteredBarbers.length} barbeiro{filteredBarbers.length !== 1 ? "s" : ""} encontrado{filteredBarbers.length !== 1 ? "s" : ""}
          </p>
        </div>
        <Button
          onClick={handleCreate}
          className="rounded-full bg-amber-400 text-zinc-950 text-xs font-semibold uppercase tracking-[0.2em] shadow-[0_18px_40px_rgba(250,204,21,0.4)] hover:bg-amber-300 transition-all duration-300"
        >
          <Plus className="h-4 w-4" />
          Novo Barbeiro
        </Button>
      </div>

      {/* Aviso de Limite do Plano */}
      {planInfo && planInfo.max !== null && planInfo.current >= planInfo.max && (
        <div className="rounded-xl border border-yellow-400/30 bg-gradient-to-r from-yellow-950/40 to-zinc-900/90 p-4">
          <div className="flex items-center gap-3">
            <AlertCircle className="h-5 w-5 text-yellow-400" />
            <div className="flex-1">
              <p className="font-semibold text-yellow-400">
                Limite de barbeiros atingido ({planInfo.current}/{planInfo.max})
              </p>
              <p className="text-sm text-zinc-400">
                Plano atual: <span className="font-semibold capitalize">{planInfo.plano}</span>. 
                {planInfo.plano === "basic" && " Atualize para Standard ou Premium para adicionar mais barbeiros."}
                {planInfo.plano === "standard" && " Atualize para Premium para barbeiros ilimitados."}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Info do Plano */}
      {planInfo && planInfo.max !== null && planInfo.current < planInfo.max && (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-zinc-300">
                Barbeiros: {planInfo.current} / {planInfo.max}
              </p>
              <p className="text-xs text-zinc-500">
                Plano: <span className="capitalize">{planInfo.plano}</span>
              </p>
            </div>
            <div className="h-2 w-32 overflow-hidden rounded-full bg-zinc-800">
              <div
                className="h-full bg-gradient-to-r from-amber-400 to-amber-500 transition-all"
                style={{ width: `${(planInfo.current / planInfo.max) * 100}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Filtros */}
      <div className="grid gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4 backdrop-blur-sm sm:grid-cols-2">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <Input
            placeholder="Pesquisar barbeiros..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">Todos os Estados</option>
          <option value="active">Ativos</option>
          <option value="inactive">Inativos</option>
        </Select>
      </div>

      {/* Lista de Barbeiros */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {filteredBarbers.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-zinc-800 bg-zinc-900/50 p-12 text-center backdrop-blur-sm">
            <User className="mx-auto h-12 w-12 text-zinc-600" />
            <p className="mt-4 text-lg font-semibold text-zinc-400">Nenhum barbeiro encontrado</p>
            <p className="mt-2 text-sm text-zinc-500">
              {searchQuery || statusFilter !== "all"
                ? "Tente ajustar os filtros"
                : "Adicione o primeiro barbeiro"}
            </p>
          </div>
        ) : (
          filteredBarbers.map((barber) => (
            <div
              key={barber.id}
              className="group relative overflow-hidden rounded-3xl border border-zinc-800/50 bg-gradient-to-br from-zinc-900/95 to-zinc-800/80 p-0 backdrop-blur-md transition-all duration-500 hover:border-amber-400/60 hover:shadow-[0_20px_60px_rgba(250,204,21,0.35)] hover:-translate-y-2 hover:scale-[1.02]"
            >
              {/* Background gradient com cor do calendário */}
              <div
                className="absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-100"
                style={{
                  background: `linear-gradient(135deg, ${barber.cor_calendario}15 0%, transparent 50%)`,
                }}
              />

              {/* Header com Avatar em Destaque */}
              <div className="relative bg-gradient-to-br from-zinc-950/80 to-zinc-900/60 px-6 pt-8 pb-6">
                {/* Avatar Grande e Centralizado */}
                <div className="flex flex-col items-center">
                  <div className="relative mb-4">
                    {/* Anel decorativo com cor do calendário */}
                    <div
                      className="absolute -inset-2 rounded-full opacity-20 blur-xl transition-all duration-500 group-hover:opacity-40 group-hover:scale-110"
                      style={{ backgroundColor: barber.cor_calendario }}
                    />
                    {/* Borda animada */}
                    <div
                      className="absolute -inset-1 rounded-full animate-pulse opacity-60"
                      style={{
                        background: `linear-gradient(135deg, ${barber.cor_calendario}80, ${barber.cor_calendario}40)`,
                      }}
                    />
                    {/* Avatar */}
                    <div className="relative h-32 w-32 overflow-hidden rounded-full border-4 border-zinc-800 shadow-2xl transition-all duration-500 group-hover:scale-110 group-hover:border-amber-400/50 group-hover:shadow-[0_0_30px_rgba(250,204,21,0.5)]">
                      {barber.avatar_url ? (
                        <Image
                          src={barber.avatar_url}
                          alt={barber.nome}
                          fill
                          className="object-cover transition-transform duration-500 group-hover:scale-110"
                        />
                      ) : (
                        <div
                          className="flex h-full w-full items-center justify-center text-5xl font-bold text-zinc-200 transition-all duration-500 group-hover:scale-110"
                          style={{
                            background: `linear-gradient(135deg, ${barber.cor_calendario}40, ${barber.cor_calendario}20)`,
                          }}
                        >
                          {barber.nome.charAt(0).toUpperCase()}
                        </div>
                      )}
                      {/* Overlay sutil no hover */}
                      <div className="absolute inset-0 bg-gradient-to-t from-zinc-950/40 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
                    </div>
                  </div>

                  {/* Nome e Status */}
                  <div className="text-center">
                    <h3 className="text-xl font-bold text-zinc-50 transition-colors duration-300 group-hover:text-amber-300">
                      {barber.nome}
                    </h3>
                    <div className="mt-2 flex items-center justify-center gap-2">
                      <div
                        className="h-2.5 w-2.5 rounded-full shadow-lg transition-all duration-300 group-hover:scale-125 group-hover:shadow-[0_0_10px_currentColor]"
                        style={{ 
                          backgroundColor: barber.cor_calendario,
                          boxShadow: `0 0 8px ${barber.cor_calendario}60`
                        }}
                      />
                      <span
                        className={`text-xs font-semibold transition-colors duration-300 ${
                          barber.ativo 
                            ? "text-emerald-400 group-hover:text-emerald-300" 
                            : "text-zinc-500"
                        }`}
                      >
                        {barber.ativo ? "Ativo" : "Inativo"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Botões de ação no canto superior direito */}
                <div className="absolute right-4 top-4 flex gap-2 opacity-0 transition-all duration-300 group-hover:opacity-100">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => handleEdit(barber)}
                    className="rounded-full bg-zinc-800/80 text-zinc-400 backdrop-blur-sm hover:bg-amber-400/20 hover:text-amber-400 hover:shadow-[0_0_15px_rgba(250,204,21,0.3)] transition-all duration-300"
                  >
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => toggleBarberStatus(barber)}
                    className={`rounded-full bg-zinc-800/80 backdrop-blur-sm transition-all duration-300 hover:shadow-[0_0_15px_currentColor] ${
                      barber.ativo
                        ? "text-emerald-400 hover:bg-emerald-400/20"
                        : "text-zinc-500 hover:bg-emerald-400/20 hover:text-emerald-400"
                    }`}
                  >
                    {barber.ativo ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : (
                      <XCircle className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>

              {/* Conteúdo */}
              <div className="px-6 pb-6 space-y-4">
                {/* Informações de Contacto */}
                {(barber.email || barber.telefone) && (
                  <div className="space-y-2.5 rounded-xl border border-zinc-800/50 bg-zinc-950/30 p-4 backdrop-blur-sm">
                    {barber.email && (
                      <div className="flex items-center gap-3 text-sm transition-colors duration-300 group-hover:text-zinc-300">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-800/50 text-zinc-500 transition-all duration-300 group-hover:bg-amber-400/10 group-hover:text-amber-400">
                          <Mail className="h-4 w-4" />
                        </div>
                        <span className="truncate text-zinc-400">{barber.email}</span>
                      </div>
                    )}
                    {barber.telefone && (
                      <div className="flex items-center gap-3 text-sm transition-colors duration-300 group-hover:text-zinc-300">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-800/50 text-zinc-500 transition-all duration-300 group-hover:bg-amber-400/10 group-hover:text-amber-400">
                          <Phone className="h-4 w-4" />
                        </div>
                        <span className="text-zinc-400">{barber.telefone}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Especialidades */}
                {barber.especialidades && barber.especialidades.length > 0 && (
                  <div>
                    <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                      Especialidades
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {barber.especialidades.map((specialty, idx) => (
                        <span
                          key={idx}
                          className="rounded-full bg-gradient-to-r from-zinc-800/60 to-zinc-800/40 px-3 py-1.5 text-xs font-medium text-zinc-300 backdrop-blur-sm transition-all duration-300 group-hover:from-amber-400/20 group-hover:to-amber-500/10 group-hover:text-amber-300 group-hover:shadow-[0_0_10px_rgba(250,204,21,0.2)]"
                        >
                          {specialty}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Serviços Associados */}
                {barber.services && barber.services.length > 0 && (
                  <div>
                    <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                      Serviços Oferecidos
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {barber.services.slice(0, 3).map((service) => (
                        <span
                          key={service.id}
                          className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-400/20 to-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-400 backdrop-blur-sm transition-all duration-300 group-hover:from-amber-400/30 group-hover:to-amber-500/20 group-hover:shadow-[0_0_15px_rgba(250,204,21,0.3)] group-hover:scale-105"
                        >
                          <Scissors className="h-3.5 w-3.5" />
                          {service.nome}
                        </span>
                      ))}
                      {barber.services.length > 3 && (
                        <span className="flex items-center rounded-full bg-zinc-800/50 px-3 py-1.5 text-xs font-medium text-zinc-400 backdrop-blur-sm transition-all duration-300 group-hover:bg-zinc-700/50 group-hover:text-zinc-300">
                          +{barber.services.length - 3} mais
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Modal Criar/Editar */}
      {(showCreateModal || showEditModal) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/80 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-4xl rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl animate__animated animate__fadeInUp my-8">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-2xl font-semibold text-zinc-50">
                {showEditModal ? "Editar Barbeiro" : "Novo Barbeiro"}
              </h2>
              <button
                onClick={() => {
                  setShowCreateModal(false)
                  setShowEditModal(false)
                }}
                className="rounded-lg p-2 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-6 max-h-[70vh] overflow-y-auto pr-2">
              {/* Avatar */}
              <div>
                <label className="mb-4 block text-sm font-semibold text-zinc-300">Avatar</label>
                <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
                  <div className="relative">
                    {/* Anel decorativo */}
                    <div
                      className="absolute -inset-3 rounded-full opacity-30 blur-xl"
                      style={{ backgroundColor: formData.cor_calendario }}
                    />
                    {/* Borda animada */}
                    <div
                      className="absolute -inset-1 rounded-full"
                      style={{
                        background: `linear-gradient(135deg, ${formData.cor_calendario}80, ${formData.cor_calendario}40)`,
                        animation: "pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite",
                      }}
                    />
                    {/* Avatar Preview */}
                    <div className="relative h-32 w-32 overflow-hidden rounded-full border-4 border-zinc-700 shadow-2xl transition-all duration-300 hover:scale-105 hover:border-amber-400/50 hover:shadow-[0_0_30px_rgba(250,204,21,0.5)]">
                      {avatarPreview ? (
                        <Image
                          src={avatarPreview}
                          alt="Preview"
                          fill
                          className="object-cover transition-transform duration-300 hover:scale-110"
                        />
                      ) : (
                        <div
                          className="flex h-full w-full items-center justify-center text-5xl font-bold text-zinc-200"
                          style={{
                            background: `linear-gradient(135deg, ${formData.cor_calendario}40, ${formData.cor_calendario}20)`,
                          }}
                        >
                          {formData.nome ? formData.nome.charAt(0).toUpperCase() : <User className="h-16 w-16" />}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex-1">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (file) {
                          setAvatarFile(file)
                          handleAvatarUpload(file)
                        }
                      }}
                      className="hidden"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploadingAvatar}
                      className="border-zinc-700 hover:border-amber-400 hover:text-amber-300"
                    >
                      <Upload className="h-4 w-4" />
                      {uploadingAvatar ? "A carregar..." : "Carregar Avatar"}
                    </Button>
                    {avatarPreview && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setAvatarPreview(null)
                          setAvatarFile(null)
                        }}
                        className="mt-2 text-red-400 hover:text-red-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remover
                      </Button>
                    )}
                  </div>
                </div>
              </div>

              {/* Informações Básicas */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">
                    Nome <span className="text-red-400">*</span>
                  </label>
                  <Input
                    value={formData.nome}
                    onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                    placeholder="Nome completo"
                  />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">
                    Cor do Calendário
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={formData.cor_calendario}
                      onChange={(e) =>
                        setFormData({ ...formData, cor_calendario: e.target.value })
                      }
                      className="h-10 w-20 cursor-pointer rounded-lg border border-zinc-700 bg-zinc-800"
                    />
                    <div className="flex flex-wrap gap-2">
                      {DEFAULT_COLORS.map((color) => (
                        <button
                          key={color}
                          type="button"
                          onClick={() => setFormData({ ...formData, cor_calendario: color })}
                          className={`h-8 w-8 rounded-full border-2 transition-all ${
                            formData.cor_calendario === color
                              ? "border-amber-400 scale-110"
                              : "border-zinc-700 hover:border-zinc-600"
                          }`}
                          style={{ backgroundColor: color }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">Email</label>
                  <Input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="email@exemplo.com"
                  />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">Telefone</label>
                  <Input
                    type="tel"
                    value={formData.telefone}
                    onChange={(e) => setFormData({ ...formData, telefone: e.target.value })}
                    placeholder="+351 912 345 678"
                  />
                </div>
              </div>

              {/* Especialidades */}
              <div>
                <label className="mb-2 block text-sm font-semibold text-zinc-300">
                  Especialidades
                </label>
                <div className="flex flex-wrap gap-2 mb-2">
                  {formData.especialidades.map((specialty, idx) => (
                    <span
                      key={idx}
                      className="flex items-center gap-2 rounded-full bg-zinc-800 px-3 py-1 text-sm text-zinc-300"
                    >
                      {specialty}
                      <button
                        type="button"
                        onClick={() => removeSpecialty(specialty)}
                        className="text-zinc-500 hover:text-red-400"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Input
                    value={newSpecialty}
                    onChange={(e) => setNewSpecialty(e.target.value)}
                    onKeyPress={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault()
                        addSpecialty()
                      }
                    }}
                    placeholder="Adicionar especialidade..."
                    className="flex-1"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={addSpecialty}
                    className="border-zinc-700 hover:border-amber-400 hover:text-amber-300"
                  >
                    Adicionar
                  </Button>
                </div>
              </div>

              {/* Serviços Associados */}
              <div>
                <label className="mb-2 block text-sm font-semibold text-zinc-300">
                  Serviços Oferecidos (Opcional)
                </label>
                <p className="mb-3 text-xs text-zinc-500">
                  Selecione os serviços que este barbeiro pode realizar. Deixe vazio para permitir todos os serviços.
                </p>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 max-h-48 overflow-y-auto rounded-lg border border-zinc-800 bg-zinc-950/50 p-3">
                  {services.map((service) => (
                    <label
                      key={service.id}
                      className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/50 p-2 cursor-pointer transition-colors hover:border-amber-400/50 hover:bg-zinc-800/50"
                    >
                      <input
                        type="checkbox"
                        checked={formData.selectedServices.includes(service.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setFormData({
                              ...formData,
                              selectedServices: [...formData.selectedServices, service.id],
                            })
                          } else {
                            setFormData({
                              ...formData,
                              selectedServices: formData.selectedServices.filter(
                                (id) => id !== service.id
                              ),
                            })
                          }
                        }}
                        className="h-4 w-4 rounded border-zinc-700 bg-zinc-800 text-amber-400 focus:ring-amber-400/50"
                      />
                      <span className="text-sm text-zinc-300">{service.nome}</span>
                    </label>
                  ))}
                </div>
                {services.length === 0 && (
                  <p className="text-sm text-zinc-500 italic">
                    Nenhum serviço disponível. Crie serviços primeiro.
                  </p>
                )}
              </div>

              {/* Horário de Trabalho */}
              <div>
                <label className="mb-2 block text-sm font-semibold text-zinc-300">
                  Horário de Trabalho
                </label>
                <div className="space-y-3 rounded-lg border border-zinc-800 bg-zinc-950/50 p-4">
                  {DAYS_OF_WEEK.map((day) => {
                    const schedule = formData.horario_trabalho[day.key] || {
                      enabled: false,
                      start: "09:00",
                      end: "18:00",
                    }
                    return (
                      <div
                        key={day.key}
                        className="flex items-center gap-4 rounded-lg border border-zinc-800 bg-zinc-900/50 p-3"
                      >
                        <label className="flex min-w-[140px] items-center gap-2">
                          <input
                            type="checkbox"
                            checked={schedule.enabled}
                            onChange={(e) => {
                              setFormData({
                                ...formData,
                                horario_trabalho: {
                                  ...formData.horario_trabalho,
                                  [day.key]: {
                                    ...schedule,
                                    enabled: e.target.checked,
                                  },
                                },
                              })
                            }}
                            className="h-4 w-4 rounded border-zinc-700 bg-zinc-800 text-amber-400 focus:ring-amber-400/50"
                          />
                          <span className="text-sm font-medium text-zinc-300">{day.label}</span>
                        </label>
                        {schedule.enabled && (
                          <div className="flex flex-1 items-center gap-2">
                            <Input
                              type="time"
                              value={schedule.start}
                              onChange={(e) => {
                                setFormData({
                                  ...formData,
                                  horario_trabalho: {
                                    ...formData.horario_trabalho,
                                    [day.key]: {
                                      ...schedule,
                                      start: e.target.value,
                                    },
                                  },
                                })
                              }}
                              className="flex-1"
                            />
                            <span className="text-zinc-500">até</span>
                            <Input
                              type="time"
                              value={schedule.end}
                              onChange={(e) => {
                                setFormData({
                                  ...formData,
                                  horario_trabalho: {
                                    ...formData.horario_trabalho,
                                    [day.key]: {
                                      ...schedule,
                                      end: e.target.value,
                                    },
                                  },
                                })
                              }}
                              className="flex-1"
                            />
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <Button
                variant="outline"
                onClick={() => {
                  setShowCreateModal(false)
                  setShowEditModal(false)
                }}
              >
                Cancelar
              </Button>
              <Button
                onClick={() => handleSave(showEditModal)}
                disabled={uploadingAvatar}
                className="bg-amber-400 text-zinc-950 hover:bg-amber-300"
              >
                {showEditModal ? "Atualizar" : "Criar"} Barbeiro
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

