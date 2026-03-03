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
  Calendar,
  Plus,
  Search,
  Edit,
  X,
  Clock,
  User,
  Scissors,
  AlertCircle,
  Phone,
  Mail,
  Star,
  CreditCard,
  CheckCircle2,
  XCircle,
} from "lucide-react"

interface Payment {
  id: string
  status: "pending" | "processing" | "completed" | "failed" | "refunded" | "partially_refunded"
  valor: number
  metodo_pagamento: "card" | "cash" | "bank_transfer" | "other"
  data_pagamento?: string
}

interface Appointment {
  id: string
  cliente_nome: string
  cliente_email?: string
  cliente_telefone?: string
  cliente_notas?: string
  service_id?: string
  barber_id?: string
  location_id?: string
  data_hora_inicio: string
  data_hora_fim: string
  estado: "scheduled" | "confirmed" | "in_progress" | "completed" | "canceled" | "no_show"
  notas_internas?: string
  canceled_reason?: string
  canceled_at?: string
  created_at: string
  service?: { nome: string; preco: number }
  barber?: { nome: string }
  payments?: Payment[]
}

interface Barber {
  id: string
  nome: string
  ativo: boolean
  serviceIds?: string[]
  barber_services?: Array<{ service_id: string }>
}

interface Service {
  id: string
  nome: string
  preco: number
  duracao_minutos: number
  ativo: boolean
}

export default function AppointmentsPage() {
  const router = useRouter()
  const { addToast } = useToast()
  const [loading, setLoading] = useState(true)
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [barbers, setBarbers] = useState<Barber[]>([])
  const [allBarbers, setAllBarbers] = useState<Barber[]>([])
  const [services, setServices] = useState<Service[]>([])
  const [filteredAppointments, setFilteredAppointments] = useState<Appointment[]>([])
  
  // Filtros
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [dateFilter, setDateFilter] = useState<string>("all")
  
  // Modal states
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [showCancelModal, setShowCancelModal] = useState(false)
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null)
  
  // Form states
  const [formData, setFormData] = useState({
    cliente_nome: "",
    cliente_email: "",
    cliente_telefone: "",
    cliente_notas: "",
    service_id: "",
    barber_id: "",
    data_hora_inicio: "",
    data_hora_fim: "",
    notas_internas: "",
  })
  
  const [cancelReason, setCancelReason] = useState("")
  const [conflictError, setConflictError] = useState<string | null>(null)
  const [tenantId, setTenantId] = useState<string | null>(null)
  const [tenant, setTenant] = useState<{ slug: string } | null>(null)
  const [pagamentoAntecipado, setPagamentoAntecipado] = useState(false)
  const [paymentData, setPaymentData] = useState({
    metodo_pagamento: "cash" as "card" | "cash" | "bank_transfer" | "other",
    valor: "",
    pago: false,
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

      if (!tenantUser?.tenant_id) {
        router.push("/onboarding")
        return
      }

      const id = tenantUser.tenant_id
      setTenantId(id)

      // Buscar tenant para obter slug
      const { data: tenantData } = await supabase
        .from("tenants")
        .select("slug")
        .eq("id", id)
        .maybeSingle()
      
      if (tenantData) {
        setTenant(tenantData)
      }

      // Buscar configurações de pagamento antecipado
      const { data: settings } = await supabase
        .from("tenant_settings")
        .select("pagamento_antecipado")
        .eq("tenant_id", id)
        .maybeSingle()

      if (settings) {
        setPagamentoAntecipado(settings.pagamento_antecipado || false)
      }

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
            barber:barbers(nome),
            payments:payments(id, status, valor, metodo_pagamento, data_pagamento)
          `)
          .eq("tenant_id", id)
          .is("deleted_at", null)
          .order("data_hora_inicio", { ascending: false }),
        supabase
          .from("barbers")
          .select(`
            id, 
            nome, 
            ativo,
            barber_services:barber_services(service_id)
          `)
          .eq("tenant_id", id)
          .is("deleted_at", null)
          .eq("ativo", true),
        supabase
          .from("services")
          .select("id, nome, preco, duracao_minutos, ativo")
          .eq("tenant_id", id)
          .is("deleted_at", null)
          .eq("ativo", true),
      ])

      // Processar barbeiros com serviços associados
      const processedBarbers = (barbersData || []).map((barber: Barber & { barber_services?: Array<{ service_id: string }> }) => ({
        ...barber,
        serviceIds: barber.barber_services?.map((bs) => bs.service_id).filter(Boolean) || [],
      }))

      setAppointments((appointmentsData || []) as Appointment[])
      setAllBarbers(processedBarbers)
      setBarbers(processedBarbers)
      setServices(servicesData || [])
    } catch (error) {
      console.error("Erro ao carregar dados:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível carregar as marcações.",
      })
    } finally {
      setLoading(false)
    }
  }, [router, addToast])

  useEffect(() => {
    loadData()
  }, [loadData])

  // Filtrar marcações
  useEffect(() => {
    let filtered = [...appointments]

    // Filtro de pesquisa
    if (searchQuery) {
      const query = searchQuery.toLowerCase()
      filtered = filtered.filter(
        (apt) =>
          apt.cliente_nome.toLowerCase().includes(query) ||
          apt.cliente_email?.toLowerCase().includes(query) ||
          apt.cliente_telefone?.includes(query) ||
          apt.service?.nome.toLowerCase().includes(query) ||
          apt.barber?.nome.toLowerCase().includes(query)
      )
    }

    // Filtro de status
    if (statusFilter !== "all") {
      filtered = filtered.filter((apt) => apt.estado === statusFilter)
    }

    // Filtro de data
    if (dateFilter !== "all") {
      const now = new Date()
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
      
      filtered = filtered.filter((apt) => {
        const aptDate = new Date(apt.data_hora_inicio)
        
        switch (dateFilter) {
          case "today":
            return aptDate >= today && aptDate < new Date(today.getTime() + 24 * 60 * 60 * 1000)
          case "week":
            return aptDate >= today && aptDate < new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000)
          case "month":
            return aptDate >= today && aptDate < new Date(today.getFullYear(), today.getMonth() + 1, 1)
          case "past":
            return aptDate < today
          default:
            return true
        }
      })
    }

    setFilteredAppointments(filtered)
  }, [appointments, searchQuery, statusFilter, dateFilter])

  // Filtrar barbeiros por serviço selecionado
  useEffect(() => {
    if (!formData.service_id) {
      // Se não há serviço selecionado, mostrar todos os barbeiros ativos
      setBarbers(allBarbers)
      return
    }

    // Filtrar barbeiros que oferecem o serviço selecionado
    // Se um barbeiro não tem serviços associados, ele pode fazer todos os serviços
    const filtered = allBarbers.filter((barber) => {
      // Se não tem serviços associados, pode fazer todos
      if (!barber.serviceIds || barber.serviceIds.length === 0) {
        return true
      }
      // Se tem serviços associados, verificar se inclui o serviço selecionado
      return barber.serviceIds.includes(formData.service_id)
    })

    setBarbers(filtered)
    
    // Se o barbeiro atual não está na lista filtrada, limpar seleção
    if (formData.barber_id && !filtered.find((b) => b.id === formData.barber_id)) {
      setFormData((prev) => ({ ...prev, barber_id: "" }))
    }
  }, [formData.service_id, formData.barber_id, allBarbers])

  // Calcular data/hora fim baseado no serviço
  const calculateEndTime = (startTime: string, serviceId: string) => {
    if (!startTime || !serviceId) return ""
    
    const service = services.find((s) => s.id === serviceId)
    if (!service) return ""

    const start = new Date(startTime)
    const end = new Date(start.getTime() + service.duracao_minutos * 60 * 1000)
    return end.toISOString().slice(0, 16)
  }

  // Validar conflitos
  const validateConflicts = async (barberId: string, startTime: string, endTime: string, excludeId?: string) => {
    if (!barberId || !startTime || !endTime) {
      setConflictError(null)
      return true
    }

    const supabase = createClient()
    const start = new Date(startTime)
    const end = new Date(endTime)

    let query = supabase
      .from("appointments")
      .select("id, data_hora_inicio, data_hora_fim, cliente_nome")
      .eq("barber_id", barberId)
      .eq("tenant_id", tenantId!)
      .is("deleted_at", null)
      .in("estado", ["scheduled", "confirmed", "in_progress"])

    if (excludeId) {
      query = query.neq("id", excludeId)
    }

    const { data: conflicts } = await query

    if (!conflicts || conflicts.length === 0) {
      setConflictError(null)
      return true
    }

    const hasConflict = conflicts.some((conflict) => {
      const conflictStart = new Date(conflict.data_hora_inicio)
      const conflictEnd = new Date(conflict.data_hora_fim)

      return (
        (start >= conflictStart && start < conflictEnd) ||
        (end > conflictStart && end <= conflictEnd) ||
        (start <= conflictStart && end >= conflictEnd)
      )
    })

    if (hasConflict) {
      const conflict = conflicts.find((c) => {
        const cStart = new Date(c.data_hora_inicio)
        const cEnd = new Date(c.data_hora_fim)
        return (
          (start >= cStart && start < cEnd) ||
          (end > cStart && end <= cEnd) ||
          (start <= cStart && end >= cEnd)
        )
      })
      
      setConflictError(
        `Conflito com marcação de ${conflict?.cliente_nome || "cliente"} no mesmo horário.`
      )
      return false
    }

    setConflictError(null)
    return true
  }

  // Abrir modal de criar
  const handleCreate = () => {
    setFormData({
      cliente_nome: "",
      cliente_email: "",
      cliente_telefone: "",
      cliente_notas: "",
      service_id: "",
      barber_id: "",
      data_hora_inicio: "",
      data_hora_fim: "",
      notas_internas: "",
    })
    setPaymentData({
      metodo_pagamento: "cash",
      valor: "",
      pago: false,
    })
    setConflictError(null)
    setShowCreateModal(true)
  }

  // Abrir modal de editar
  const handleEdit = (appointment: Appointment) => {
    setSelectedAppointment(appointment)
    setFormData({
      cliente_nome: appointment.cliente_nome,
      cliente_email: appointment.cliente_email || "",
      cliente_telefone: appointment.cliente_telefone || "",
      cliente_notas: appointment.cliente_notas || "",
      service_id: appointment.service_id || "",
      barber_id: appointment.barber_id || "",
      data_hora_inicio: appointment.data_hora_inicio.slice(0, 16),
      data_hora_fim: appointment.data_hora_fim.slice(0, 16),
      notas_internas: appointment.notas_internas || "",
    })
    setConflictError(null)
    setShowEditModal(true)
  }

  // Abrir modal de cancelar
  const handleCancel = (appointment: Appointment) => {
    setSelectedAppointment(appointment)
    setCancelReason("")
    setShowCancelModal(true)
  }

  // Salvar marcação
  const handleSave = async (isEdit: boolean) => {
    if (!formData.cliente_nome || !formData.service_id || !formData.barber_id || !formData.data_hora_inicio) {
      addToast({
        type: "error",
        title: "Erro",
        message: "Preencha todos os campos obrigatórios.",
      })
      return
    }

    // Validar pagamento antecipado se estiver ativo
    if (pagamentoAntecipado && !isEdit) {
      const selectedService = services.find((s) => s.id === formData.service_id)
      const valorEsperado = selectedService?.preco || 0

      if (!paymentData.pago) {
        addToast({
          type: "error",
          title: "Pagamento Obrigatório",
          message: "O pagamento antecipado é obrigatório. Por favor, registe o pagamento antes de criar a marcação.",
        })
        return
      }

      if (parseFloat(paymentData.valor) < valorEsperado) {
        addToast({
          type: "error",
          title: "Valor Insuficiente",
          message: `O valor pago (${paymentData.valor}€) é inferior ao valor do serviço (${valorEsperado}€).`,
        })
        return
      }
    }

    const isValid = await validateConflicts(
      formData.barber_id,
      formData.data_hora_inicio,
      formData.data_hora_fim,
      isEdit ? selectedAppointment?.id : undefined
    )

    if (!isValid) {
      return
    }

    try {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()

      // Find or create client if telefone is provided (only for new appointments)
      let clientId: string | null = null
      if (formData.cliente_telefone && !isEdit) {
        try {
          // Try to find existing client
          const { data: existingClient } = await supabase
            .from("clients")
            .select("id")
            .eq("tenant_id", tenantId!)
            .eq("telefone", formData.cliente_telefone)
            .is("deleted_at", null)
            .maybeSingle()

          if (existingClient) {
            clientId = existingClient.id
            // Update client info if needed
            await supabase
              .from("clients")
              .update({
                nome: formData.cliente_nome,
                email: formData.cliente_email || null,
                updated_at: new Date().toISOString(),
              })
              .eq("id", clientId)
          } else {
            // Create new client
            const { data: newClient, error: clientError } = await supabase
              .from("clients")
              .insert({
                tenant_id: tenantId!,
                nome: formData.cliente_nome,
                telefone: formData.cliente_telefone,
                email: formData.cliente_email || null,
                status: "ativo",
              })
              .select("id")
              .single()

            if (!clientError && newClient) {
              clientId = newClient.id
            }
          }
        } catch (error) {
          console.warn("Erro ao processar cliente:", error)
          // Continue without client_id if there's an error
        }
      }

      const appointmentData = {
        tenant_id: tenantId,
        client_id: clientId,
        cliente_nome: formData.cliente_nome,
        cliente_email: formData.cliente_email || null,
        cliente_telefone: formData.cliente_telefone || null,
        cliente_notas: formData.cliente_notas || null,
        service_id: formData.service_id,
        barber_id: formData.barber_id,
        data_hora_inicio: new Date(formData.data_hora_inicio).toISOString(),
        data_hora_fim: new Date(formData.data_hora_fim).toISOString(),
        notas_internas: formData.notas_internas || null,
        created_by: user?.id || null,
      }

      if (isEdit && selectedAppointment) {
        const { error } = await supabase
          .from("appointments")
          .update(appointmentData)
          .eq("id", selectedAppointment.id)

        if (error) {
          // Extrair mensagem de erro amigável
          let errorMessage = "Erro ao atualizar marcação. Por favor, tente novamente."
          
          if (error.message) {
            const match = error.message.match(/ERROR:\s*(.+)/i)
            if (match) {
              errorMessage = match[1].trim()
            } else if (error.message.includes("Limite") || 
                       error.message.includes("horário") ||
                       error.message.includes("disponível") ||
                       error.message.includes("conflito") ||
                       error.message.includes("buffer")) {
              errorMessage = error.message
            }
          }
          
          throw new Error(errorMessage)
        }

        addToast({
          type: "success",
          title: "Sucesso",
          message: "Marcação atualizada com sucesso.",
        })
        setShowEditModal(false)
      } else {
        const { data: newAppointment, error } = await supabase
          .from("appointments")
          .insert([{ ...appointmentData, estado: "scheduled" }])
          .select()
          .single()

        if (error) {
          // Extrair mensagem de erro amigável
          let errorMessage = "Erro ao criar marcação. Por favor, tente novamente."
          
          if (error.message) {
            const match = error.message.match(/ERROR:\s*(.+)/i)
            if (match) {
              errorMessage = match[1].trim()
            } else if (error.message.includes("Limite") || 
                       error.message.includes("horário") ||
                       error.message.includes("disponível") ||
                       error.message.includes("conflito") ||
                       error.message.includes("buffer")) {
              errorMessage = error.message
            }
          }
          
          throw new Error(errorMessage)
        }

        // Criar pagamento se pagamento antecipado estiver ativo
        if (pagamentoAntecipado && newAppointment && paymentData.pago) {
          const selectedService = services.find((s) => s.id === formData.service_id)
          const valor = parseFloat(paymentData.valor) || selectedService?.preco || 0

          await supabase.from("payments").insert([
            {
              tenant_id: tenantId,
              appointment_id: newAppointment.id,
              valor,
              moeda: "EUR",
              status: "completed",
              metodo_pagamento: paymentData.metodo_pagamento,
              data_pagamento: new Date().toISOString(),
            },
          ])
        }

        addToast({
          type: "success",
          title: "Sucesso",
          message: "Marcação criada com sucesso.",
        })
        setShowCreateModal(false)
      }

      await loadData()
    } catch (error) {
      console.error("Erro ao salvar marcação:", error)
      const errorMessage = error instanceof Error ? error.message : "Não foi possível salvar a marcação."
      addToast({
        type: "error",
        title: "Erro",
        message: errorMessage,
      })
    }
  }

  // Cancelar marcação
  const handleCancelAppointment = async () => {
    if (!cancelReason.trim()) {
      addToast({
        type: "error",
        title: "Erro",
        message: "Por favor, indique o motivo do cancelamento.",
      })
      return
    }

    if (!selectedAppointment) return

    try {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()

      const { error } = await supabase
        .from("appointments")
        .update({
          estado: "canceled",
          canceled_reason: cancelReason,
          canceled_at: new Date().toISOString(),
          canceled_by: user?.id || null,
        })
        .eq("id", selectedAppointment.id)

      if (error) {
        // Extrair mensagem de erro amigável
        let errorMessage = "Não foi possível cancelar a marcação. Por favor, tente novamente."
        
        if (error.message) {
          const match = error.message.match(/ERROR:\s*(.+)/i)
          if (match) {
            errorMessage = match[1].trim()
          } else if (error.message.includes("cancelar") || 
                     error.message.includes("prazo") ||
                     error.message.includes("horas")) {
            errorMessage = error.message
          }
        }
        
        throw new Error(errorMessage)
      }

      addToast({
        type: "success",
        title: "Sucesso",
        message: "Marcação cancelada com sucesso.",
      })

      setShowCancelModal(false)
      await loadData()
    } catch (error) {
      console.error("Erro ao cancelar marcação:", error)
      const errorMessage = error instanceof Error ? error.message : "Não foi possível cancelar a marcação."
      addToast({
        type: "error",
        title: "Erro",
        message: errorMessage,
      })
    }
  }

  // Obter cor do status
  const getStatusColor = (status: string) => {
    switch (status) {
      case "scheduled":
        return "bg-blue-500/10 text-blue-400 border-blue-500/30"
      case "confirmed":
        return "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
      case "in_progress":
        return "bg-amber-500/10 text-amber-400 border-amber-500/30"
      case "completed":
        return "bg-zinc-500/10 text-zinc-400 border-zinc-500/30"
      case "canceled":
        return "bg-red-500/10 text-red-400 border-red-500/30"
      case "no_show":
        return "bg-orange-500/10 text-orange-400 border-orange-500/30"
      default:
        return "bg-zinc-500/10 text-zinc-400 border-zinc-500/30"
    }
  }

  // Obter label do status
  const getStatusLabel = (status: string) => {
    const labels: Record<string, string> = {
      scheduled: "Agendada",
      confirmed: "Confirmada",
      in_progress: "Em Progresso",
      completed: "Concluída",
      canceled: "Cancelada",
      no_show: "Não Compareceu",
    }
    return labels[status] || status
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="mb-4 inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-amber-400 border-r-transparent" />
          <p className="text-sm text-zinc-400">A carregar marcações...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 animate__animated animate__fadeIn">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold text-zinc-50">Gestão de Marcações</h1>
          <p className="mt-1 text-sm text-zinc-400">
            {filteredAppointments.length} marcação{filteredAppointments.length !== 1 ? "" : ""} encontrada{filteredAppointments.length !== 1 ? "s" : ""}
          </p>
        </div>
        <Button
          onClick={handleCreate}
          className="rounded-full bg-amber-400 text-zinc-950 text-xs font-semibold uppercase tracking-[0.2em] shadow-[0_18px_40px_rgba(250,204,21,0.4)] hover:bg-amber-300 transition-all duration-300"
        >
          <Plus className="h-4 w-4" />
          Nova Marcação
        </Button>
      </div>

      {/* Filtros */}
      <div className="grid gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4 backdrop-blur-sm sm:grid-cols-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <Input
            placeholder="Pesquisar..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">Todos os Estados</option>
          <option value="scheduled">Agendada</option>
          <option value="confirmed">Confirmada</option>
          <option value="in_progress">Em Progresso</option>
          <option value="completed">Concluída</option>
          <option value="canceled">Cancelada</option>
          <option value="no_show">Não Compareceu</option>
        </Select>
        <Select value={dateFilter} onChange={(e) => setDateFilter(e.target.value)}>
          <option value="all">Todas as Datas</option>
          <option value="today">Hoje</option>
          <option value="week">Esta Semana</option>
          <option value="month">Este Mês</option>
          <option value="past">Passadas</option>
        </Select>
      </div>

      {/* Lista de Marcações */}
      <div className="grid gap-4">
        {filteredAppointments.length === 0 ? (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-12 text-center backdrop-blur-sm">
            <Calendar className="mx-auto h-12 w-12 text-zinc-600" />
            <p className="mt-4 text-lg font-semibold text-zinc-400">Nenhuma marcação encontrada</p>
            <p className="mt-2 text-sm text-zinc-500">
              {searchQuery || statusFilter !== "all" || dateFilter !== "all"
                ? "Tente ajustar os filtros"
                : "Crie a primeira marcação"}
            </p>
          </div>
        ) : (
          filteredAppointments.map((appointment) => {
            const date = new Date(appointment.data_hora_inicio)
            const time = date.toLocaleTimeString("pt-PT", {
              hour: "2-digit",
              minute: "2-digit",
            })
            const dateStr = date.toLocaleDateString("pt-PT", {
              day: "numeric",
              month: "long",
              year: "numeric",
            })

            return (
              <div
                key={appointment.id}
                className="group relative overflow-hidden rounded-2xl border border-zinc-800/50 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6 backdrop-blur-md transition-all duration-300 hover:border-amber-400/50 hover:shadow-[0_12px_40px_rgba(250,204,21,0.25)] hover:-translate-y-1"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  {/* Informações principais */}
                  <div className="flex-1 space-y-4">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="text-xl font-semibold text-zinc-50">{appointment.cliente_nome}</h3>
                        <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-zinc-400">
                          {appointment.cliente_telefone && (
                            <span className="flex items-center gap-1.5">
                              <Phone className="h-3.5 w-3.5" />
                              {appointment.cliente_telefone}
                            </span>
                          )}
                          {appointment.cliente_email && (
                            <span className="flex items-center gap-1.5">
                              <Mail className="h-3.5 w-3.5" />
                              {appointment.cliente_email}
                            </span>
                          )}
                        </div>
                      </div>
                      <span
                        className={`rounded-full border px-3 py-1 text-xs font-semibold ${getStatusColor(
                          appointment.estado
                        )}`}
                      >
                        {getStatusLabel(appointment.estado)}
                      </span>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      <div className="flex items-center gap-2 text-sm">
                        <Clock className="h-4 w-4 text-amber-400" />
                        <div>
                          <p className="font-medium text-zinc-50">{time}</p>
                          <p className="text-xs text-zinc-400">{dateStr}</p>
                        </div>
                      </div>
                      {appointment.service && (
                        <div className="flex items-center gap-2 text-sm">
                          <Scissors className="h-4 w-4 text-amber-400" />
                          <div>
                            <p className="font-medium text-zinc-50">{appointment.service.nome}</p>
                            <p className="text-xs text-zinc-400">{appointment.service.preco}€</p>
                          </div>
                        </div>
                      )}
                      {appointment.barber && (
                        <div className="flex items-center gap-2 text-sm">
                          <User className="h-4 w-4 text-amber-400" />
                          <div>
                            <p className="font-medium text-zinc-50">{appointment.barber.nome}</p>
                            <p className="text-xs text-zinc-400">Barbeiro</p>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Status de Pagamento */}
                    {appointment.payments && appointment.payments.length > 0 && (
                      <div className="rounded-lg border border-zinc-800 bg-zinc-950/50 p-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <CreditCard className="h-4 w-4 text-amber-400" />
                            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                              Pagamento
                            </span>
                          </div>
                          {appointment.payments.some((p) => p.status === "completed") ? (
                            <div className="flex items-center gap-2">
                              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                              <span className="text-sm font-semibold text-emerald-400">
                                {appointment.payments
                                  .filter((p) => p.status === "completed")
                                  .reduce((sum, p) => sum + Number(p.valor), 0)
                                  .toFixed(2)}
                                € Pago
                              </span>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <XCircle className="h-4 w-4 text-yellow-400" />
                              <span className="text-sm font-semibold text-yellow-400">Pendente</span>
                            </div>
                          )}
                        </div>
                        {appointment.payments[0]?.metodo_pagamento && (
                          <p className="mt-1 text-xs text-zinc-500">
                            Método:{" "}
                            {appointment.payments[0].metodo_pagamento === "cash"
                              ? "Dinheiro"
                              : appointment.payments[0].metodo_pagamento === "card"
                              ? "Cartão"
                              : appointment.payments[0].metodo_pagamento === "bank_transfer"
                              ? "Transferência"
                              : "Outro"}
                          </p>
                        )}
                      </div>
                    )}

                    {appointment.cliente_notas && (
                      <div className="rounded-lg border border-zinc-800 bg-zinc-950/50 p-3">
                        <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                          Notas do Cliente
                        </p>
                        <p className="mt-1 text-sm text-zinc-300">{appointment.cliente_notas}</p>
                      </div>
                    )}

                    {appointment.notas_internas && (
                      <div className="rounded-lg border border-zinc-800 bg-zinc-950/50 p-3">
                        <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                          Notas Internas
                        </p>
                        <p className="mt-1 text-sm text-zinc-300">{appointment.notas_internas}</p>
                      </div>
                    )}

                    {appointment.canceled_reason && (
                      <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3">
                        <p className="text-xs font-semibold uppercase tracking-wider text-red-400">
                          Motivo do Cancelamento
                        </p>
                        <p className="mt-1 text-sm text-red-300">{appointment.canceled_reason}</p>
                      </div>
                    )}
                  </div>

                  {/* Ações */}
                  <div className="flex flex-col gap-2 lg:min-w-[140px]">
                    {appointment.estado === "completed" && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={async () => {
                          const reviewUrl = typeof window !== "undefined"
                            ? `${window.location.origin}/${tenant?.slug}/review/${appointment.id}`
                            : `/${tenant?.slug}/review/${appointment.id}`
                          try {
                            await navigator.clipboard.writeText(reviewUrl)
                            addToast({
                              type: "success",
                              title: "Link copiado!",
                              message: "Link de avaliação copiado para a área de transferência.",
                            })
                          } catch {
                            addToast({
                              type: "error",
                              title: "Erro",
                              message: "Não foi possível copiar o link.",
                            })
                          }
                        }}
                        className="w-full border-amber-400/30 text-amber-300 hover:bg-amber-400/10"
                      >
                        <Star className="h-4 w-4 mr-2" />
                        Link Avaliação
                      </Button>
                    )}
                    {appointment.estado !== "canceled" && appointment.estado !== "completed" && (
                      <>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleEdit(appointment)}
                          className="w-full border-zinc-700 hover:border-amber-400 hover:text-amber-300"
                        >
                          <Edit className="h-4 w-4" />
                          Editar
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleCancel(appointment)}
                          className="w-full border-zinc-700 hover:border-red-400 hover:text-red-300"
                        >
                          <X className="h-4 w-4" />
                          Cancelar
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* Modal Criar/Editar */}
      {(showCreateModal || showEditModal) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/80 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-2xl rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl animate__animated animate__fadeInUp">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-2xl font-semibold text-zinc-50">
                {showEditModal ? "Editar Marcação" : "Nova Marcação"}
              </h2>
              <button
                onClick={() => {
                  setShowCreateModal(false)
                  setShowEditModal(false)
                  setConflictError(null)
                }}
                className="rounded-lg p-2 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-2">
              {/* Cliente */}
              <div>
                <label className="mb-2 block text-sm font-semibold text-zinc-300">
                  Nome do Cliente <span className="text-red-400">*</span>
                </label>
                <Input
                  value={formData.cliente_nome}
                  onChange={(e) => setFormData({ ...formData, cliente_nome: e.target.value })}
                  placeholder="Nome completo"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">Email</label>
                  <Input
                    type="email"
                    value={formData.cliente_email}
                    onChange={(e) => setFormData({ ...formData, cliente_email: e.target.value })}
                    placeholder="email@exemplo.com"
                  />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">Telefone</label>
                  <Input
                    type="tel"
                    value={formData.cliente_telefone}
                    onChange={(e) => setFormData({ ...formData, cliente_telefone: e.target.value })}
                    placeholder="+351 912 345 678"
                  />
                </div>
              </div>

              {/* Serviço e Barbeiro */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">
                    Serviço <span className="text-red-400">*</span>
                  </label>
                  <Select
                    value={formData.service_id}
                    onChange={async (e) => {
                      const serviceId = e.target.value
                      const selectedService = services.find((s) => s.id === serviceId)
                      
                      setFormData({ ...formData, service_id: serviceId })
                      
                      // Calcular data fim automaticamente
                      if (formData.data_hora_inicio && serviceId) {
                        const endTime = calculateEndTime(formData.data_hora_inicio, serviceId)
                        setFormData({ ...formData, service_id: serviceId, data_hora_fim: endTime })
                      }

                      // Atualizar valor do pagamento se pagamento antecipado estiver ativo
                      if (pagamentoAntecipado && selectedService && !showEditModal) {
                        setPaymentData({
                          ...paymentData,
                          valor: selectedService.preco.toString(),
                          pago: true,
                        })
                      }
                    }}
                  >
                    <option value="">Selecione um serviço</option>
                    {services.map((service) => (
                      <option key={service.id} value={service.id}>
                        {service.nome} - {service.preco}€ ({service.duracao_minutos}min)
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">
                    Barbeiro <span className="text-red-400">*</span>
                  </label>
                  <Select
                    value={formData.barber_id}
                    onChange={async (e) => {
                      const barberId = e.target.value
                      setFormData({ ...formData, barber_id: barberId })
                      
                      // Validar conflitos quando barbeiro mudar
                      if (formData.data_hora_inicio && formData.data_hora_fim && barberId) {
                        await validateConflicts(barberId, formData.data_hora_inicio, formData.data_hora_fim, showEditModal ? selectedAppointment?.id : undefined)
                      }
                    }}
                  >
                    <option value="">Selecione um barbeiro</option>
                    {barbers.map((barber) => (
                      <option key={barber.id} value={barber.id}>
                        {barber.nome}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              {/* Data e Hora */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">
                    Data e Hora de Início <span className="text-red-400">*</span>
                  </label>
                  <Input
                    type="datetime-local"
                    value={formData.data_hora_inicio}
                    onChange={async (e) => {
                      const startTime = e.target.value
                      const endTime = formData.service_id
                        ? calculateEndTime(startTime, formData.service_id)
                        : ""
                      
                      setFormData({
                        ...formData,
                        data_hora_inicio: startTime,
                        data_hora_fim: endTime,
                      })
                      
                      // Validar conflitos quando data mudar
                      if (formData.barber_id && endTime) {
                        await validateConflicts(formData.barber_id, startTime, endTime, showEditModal ? selectedAppointment?.id : undefined)
                      }
                    }}
                  />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">
                    Data e Hora de Fim <span className="text-red-400">*</span>
                  </label>
                  <Input
                    type="datetime-local"
                    value={formData.data_hora_fim}
                    onChange={async (e) => {
                      const endTime = e.target.value
                      setFormData({ ...formData, data_hora_fim: endTime })
                      
                      // Validar conflitos quando data fim mudar
                      if (formData.barber_id && formData.data_hora_inicio) {
                        await validateConflicts(formData.barber_id, formData.data_hora_inicio, endTime, showEditModal ? selectedAppointment?.id : undefined)
                      }
                    }}
                  />
                </div>
              </div>

              {/* Erro de conflito */}
              {conflictError && (
                <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 text-red-400" />
                    <p className="text-sm text-red-300">{conflictError}</p>
                  </div>
                </div>
              )}

              {/* Notas */}
              <div>
                <label className="mb-2 block text-sm font-semibold text-zinc-300">Notas do Cliente</label>
                <Textarea
                  value={formData.cliente_notas}
                  onChange={(e) => setFormData({ ...formData, cliente_notas: e.target.value })}
                  placeholder="Notas adicionais do cliente..."
                  rows={3}
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-zinc-300">Notas Internas</label>
                <Textarea
                  value={formData.notas_internas}
                  onChange={(e) => setFormData({ ...formData, notas_internas: e.target.value })}
                  placeholder="Notas internas (não visíveis para o cliente)..."
                  rows={3}
                />
              </div>

              {/* Pagamento Antecipado */}
              {pagamentoAntecipado && !showEditModal && (
                <div className="rounded-xl border border-amber-400/30 bg-amber-950/20 p-4">
                  <div className="mb-4 flex items-center gap-2">
                    <CreditCard className="h-5 w-5 text-amber-400" />
                    <h3 className="text-lg font-semibold text-amber-400">Pagamento Antecipado</h3>
                  </div>
                  <p className="mb-4 text-sm text-zinc-400">
                    O pagamento é obrigatório para confirmar esta marcação.
                  </p>
                  
                  <div className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-2 block text-sm font-semibold text-zinc-300">
                          Valor do Serviço
                        </label>
                        <div className="rounded-lg border border-zinc-700 bg-zinc-800/50 px-4 py-2">
                          <p className="text-lg font-bold text-amber-400">
                            {services.find((s) => s.id === formData.service_id)?.preco || 0}€
                          </p>
                        </div>
                      </div>
                      <div>
                        <label className="mb-2 block text-sm font-semibold text-zinc-300">
                          Valor Pago <span className="text-red-400">*</span>
                        </label>
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          value={paymentData.valor}
                          onChange={(e) => {
                            const valor = e.target.value
                            const servicePrice = services.find((s) => s.id === formData.service_id)?.preco || 0
                            setPaymentData({
                              ...paymentData,
                              valor,
                              pago: parseFloat(valor) >= servicePrice && valor !== "",
                            })
                          }}
                          className="bg-zinc-800/50 border-zinc-700"
                          placeholder="0.00"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-semibold text-zinc-300">
                        Método de Pagamento <span className="text-red-400">*</span>
                      </label>
                      <Select
                        value={paymentData.metodo_pagamento}
                        onChange={(e) =>
                          setPaymentData({
                            ...paymentData,
                            metodo_pagamento: e.target.value as "card" | "cash" | "bank_transfer" | "other",
                          })
                        }
                      >
                        <option value="cash">Dinheiro</option>
                        <option value="card">Cartão</option>
                        <option value="bank_transfer">Transferência Bancária</option>
                        <option value="other">Outro</option>
                      </Select>
                    </div>

                    {paymentData.valor && formData.service_id && (
                      <div className="rounded-lg border border-zinc-800 bg-zinc-950/50 p-3">
                        <div className="flex items-center justify-between">
                          <span className="text-sm text-zinc-400">Valor do Serviço:</span>
                          <span className="font-semibold text-zinc-50">
                            {services.find((s) => s.id === formData.service_id)?.preco || 0}€
                          </span>
                        </div>
                        <div className="mt-2 flex items-center justify-between">
                          <span className="text-sm text-zinc-400">Valor Pago:</span>
                          <span className="font-semibold text-zinc-50">{paymentData.valor}€</span>
                        </div>
                        <div className="mt-2 flex items-center justify-between border-t border-zinc-800 pt-2">
                          <span className="text-sm font-semibold text-zinc-300">Troco:</span>
                          <span
                            className={`font-bold ${
                              parseFloat(paymentData.valor) >=
                              (services.find((s) => s.id === formData.service_id)?.preco || 0)
                                ? "text-emerald-400"
                                : "text-red-400"
                            }`}
                          >
                            {(
                              parseFloat(paymentData.valor) -
                              (services.find((s) => s.id === formData.service_id)?.preco || 0)
                            ).toFixed(2)}
                            €
                          </span>
                        </div>
                        {paymentData.pago && (
                          <div className="mt-3 flex items-center gap-2 rounded-lg bg-emerald-500/10 p-2">
                            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                            <span className="text-sm font-semibold text-emerald-400">
                              Pagamento válido
                            </span>
                          </div>
                        )}
                        {!paymentData.pago && paymentData.valor && (
                          <div className="mt-3 flex items-center gap-2 rounded-lg bg-red-500/10 p-2">
                            <XCircle className="h-4 w-4 text-red-400" />
                            <span className="text-sm font-semibold text-red-400">
                              Valor insuficiente
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <Button
                variant="outline"
                onClick={() => {
                  setShowCreateModal(false)
                  setShowEditModal(false)
                  setConflictError(null)
                }}
              >
                Cancelar
              </Button>
              <Button
                onClick={() => handleSave(showEditModal)}
                className="bg-amber-400 text-zinc-950 hover:bg-amber-300"
              >
                {showEditModal ? "Atualizar" : "Criar"} Marcação
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Cancelar */}
      {showCancelModal && selectedAppointment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/80 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl animate__animated animate__fadeInUp">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-2xl font-semibold text-zinc-50">Cancelar Marcação</h2>
              <button
                onClick={() => setShowCancelModal(false)}
                className="rounded-lg p-2 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="rounded-lg border border-zinc-800 bg-zinc-950/50 p-4">
                <p className="text-sm font-semibold text-zinc-300">Cliente</p>
                <p className="mt-1 text-lg text-zinc-50">{selectedAppointment.cliente_nome}</p>
                <p className="mt-2 text-sm text-zinc-400">
                  {new Date(selectedAppointment.data_hora_inicio).toLocaleDateString("pt-PT", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </p>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-zinc-300">
                  Motivo do Cancelamento <span className="text-red-400">*</span>
                </label>
                <Textarea
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Indique o motivo do cancelamento..."
                  rows={4}
                />
                <p className="mt-2 text-xs text-zinc-500">
                  O cliente será notificado sobre o cancelamento.
                </p>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <Button variant="outline" onClick={() => setShowCancelModal(false)}>
                Voltar
              </Button>
              <Button
                variant="destructive"
                onClick={handleCancelAppointment}
                disabled={!cancelReason.trim()}
              >
                Confirmar Cancelamento
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

