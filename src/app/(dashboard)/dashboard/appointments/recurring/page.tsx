"use client"

import { useEffect, useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useToast } from "@/components/ui/toast"
import { hasFeature, getUpgradeMessage, type Plan } from "@/lib/plan-validation"
import {
  Repeat,
  Plus,
  Edit,
  Play,
  Pause,
  Loader2,
  AlertCircle,
} from "lucide-react"

interface RecurringAppointment {
  id: string
  frequencia: string
  intervalo: number
  dia_semana?: number[]
  dia_mes?: number
  data_inicio: string
  data_fim?: string
  ocorrencias?: number
  service_id: string
  barber_id: string
  client_id?: string
  cliente_nome: string
  cliente_email?: string
  cliente_telefone?: string
  hora_inicio: string
  duracao_minutos: number
  notas?: string
  ativo: boolean
  geradas: number
  service?: { nome: string }
  barber?: { nome: string }
}

export default function RecurringAppointmentsPage() {
  const router = useRouter()
  const { addToast } = useToast()
  const [loading, setLoading] = useState(true)
  const [recurring, setRecurring] = useState<RecurringAppointment[]>([])
  const [services, setServices] = useState<Array<{ id: string; nome: string }>>([])
  const [barbers, setBarbers] = useState<Array<{ id: string; nome: string }>>([])
  const [plan, setPlan] = useState<string>("basic")
  const [showModal, setShowModal] = useState(false)
  const [selectedRecurring, setSelectedRecurring] = useState<RecurringAppointment | null>(null)

  const [formData, setFormData] = useState({
    frequencia: "weekly",
    intervalo: "1",
    dia_semana: [] as number[],
    dia_mes: "",
    data_inicio: "",
    data_fim: "",
    ocorrencias: "",
    service_id: "",
    barber_id: "",
    client_id: "",
    cliente_nome: "",
    cliente_email: "",
    cliente_telefone: "",
    hora_inicio: "",
    duracao_minutos: "",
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

      // Buscar plano
      const { data: tenant } = await supabase
        .from("tenants")
        .select("plano")
        .eq("id", tenantUser.tenant_id)
        .maybeSingle()

      if (tenant) {
        setPlan(tenant.plano || "basic")
      }

      // Verificar se tem acesso
      const tenantPlan = (tenant?.plano || "basic") as Plan
      if (!hasFeature(tenantPlan, "recurring_appointments")) {
        addToast({
          type: "warning",
          title: "Funcionalidade Indisponível",
          message: getUpgradeMessage(tenantPlan, "recurring_appointments"),
        })
        router.push("/dashboard/appointments")
        return
      }

      // Buscar agendamentos recorrentes
      const { data: recurringData } = await supabase
        .from("recurring_appointments")
        .select(`
          *,
          service:services(nome),
          barber:barbers(nome)
        `)
        .eq("tenant_id", tenantUser.tenant_id)
        .is("deleted_at", null)
        .order("created_at", { ascending: false })

      // Transformar dados
      const transformed = (recurringData || []).map((r: {
        service?: Array<{ nome: string }> | { nome: string }
        barber?: Array<{ nome: string }> | { nome: string }
        [key: string]: unknown
      }) => ({
        ...r,
        service: Array.isArray(r.service) ? r.service[0] : r.service,
        barber: Array.isArray(r.barber) ? r.barber[0] : r.barber,
      })) as RecurringAppointment[]

      setRecurring(transformed)

      // Buscar serviços e barbeiros
      const { data: servicesData } = await supabase
        .from("services")
        .select("id, nome")
        .eq("tenant_id", tenantUser.tenant_id)
        .eq("ativo", true)
        .is("deleted_at", null)

      const { data: barbersData } = await supabase
        .from("barbers")
        .select("id, nome")
        .eq("tenant_id", tenantUser.tenant_id)
        .eq("ativo", true)
        .is("deleted_at", null)

      setServices((servicesData || []) as Array<{ id: string; nome: string }>)
      setBarbers((barbersData || []) as Array<{ id: string; nome: string }>)
    } catch (error) {
      console.error("Erro ao carregar:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível carregar os agendamentos recorrentes.",
      })
    } finally {
      setLoading(false)
    }
  }, [router, addToast])

  useEffect(() => {
    loadData()
  }, [loadData])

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

      const recurringData = {
        tenant_id: tenantUser.tenant_id,
        frequencia: formData.frequencia,
        intervalo: parseInt(formData.intervalo),
        dia_semana: formData.dia_semana.length > 0 ? formData.dia_semana : null,
        dia_mes: formData.dia_mes ? parseInt(formData.dia_mes) : null,
        data_inicio: formData.data_inicio,
        data_fim: formData.data_fim || null,
        ocorrencias: formData.ocorrencias ? parseInt(formData.ocorrencias) : null,
        service_id: formData.service_id,
        barber_id: formData.barber_id,
        client_id: formData.client_id || null,
        cliente_nome: formData.cliente_nome,
        cliente_email: formData.cliente_email || null,
        cliente_telefone: formData.cliente_telefone || null,
        hora_inicio: formData.hora_inicio,
        duracao_minutos: parseInt(formData.duracao_minutos),
        notas: formData.notas || null,
        created_by: user.id,
      }

      if (selectedRecurring) {
        const { error } = await supabase
          .from("recurring_appointments")
          .update(recurringData)
          .eq("id", selectedRecurring.id)

        if (error) throw error
        addToast({
          type: "success",
          title: "Sucesso",
          message: "Agendamento recorrente atualizado.",
        })
      } else {
        const { error } = await supabase
          .from("recurring_appointments")
          .insert([recurringData])

        if (error) throw error
        addToast({
          type: "success",
          title: "Sucesso",
          message: "Agendamento recorrente criado.",
        })
      }

      setShowModal(false)
      setSelectedRecurring(null)
      loadData()
    } catch (error) {
      console.error("Erro ao salvar:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível salvar o agendamento recorrente.",
      })
    }
  }

  const toggleActive = async (id: string, currentStatus: boolean) => {
    try {
      const supabase = createClient()
      const { error } = await supabase
        .from("recurring_appointments")
        .update({ ativo: !currentStatus })
        .eq("id", id)

      if (error) throw error

      addToast({
        type: "success",
        title: "Sucesso",
        message: `Agendamento recorrente ${!currentStatus ? "ativado" : "desativado"}.`,
      })
      loadData()
    } catch (error) {
      console.error("Erro:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível alterar o status.",
      })
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-amber-400" />
      </div>
    )
  }

  if (!hasFeature(plan as Plan, "recurring_appointments")) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <AlertCircle className="mx-auto h-12 w-12 text-yellow-400" />
          <h2 className="mt-4 text-2xl font-semibold text-zinc-50">Funcionalidade Indisponível</h2>
          <p className="mt-2 text-zinc-400">{getUpgradeMessage(plan as Plan, "recurring_appointments")}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-7xl">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-zinc-50">Agendamentos Recorrentes</h1>
          <p className="mt-2 text-sm text-zinc-400">
            Configure agendamentos que se repetem automaticamente
          </p>
        </div>
        <Button
          onClick={() => {
            setSelectedRecurring(null)
            setFormData({
              frequencia: "weekly",
              intervalo: "1",
              dia_semana: [],
              dia_mes: "",
              data_inicio: "",
              data_fim: "",
              ocorrencias: "",
              service_id: "",
              barber_id: "",
              client_id: "",
              cliente_nome: "",
              cliente_email: "",
              cliente_telefone: "",
              hora_inicio: "",
              duracao_minutos: "",
              notas: "",
            })
            setShowModal(true)
          }}
          className="rounded-full bg-amber-400 text-zinc-950"
        >
          <Plus className="mr-2 h-4 w-4" />
          Novo Recorrente
        </Button>
      </div>

      <div className="space-y-4">
        {recurring.map((item) => (
          <div
            key={item.id}
            className="rounded-xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6"
          >
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="mb-4 flex items-center gap-3">
                  <Repeat className="h-5 w-5 text-amber-400" />
                  <div>
                    <h3 className="text-lg font-semibold text-zinc-50">{item.cliente_nome}</h3>
                    <p className="text-sm text-zinc-400">
                      {item.service?.nome} • {item.barber?.nome} • {item.hora_inicio}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-medium ${
                      item.ativo
                        ? "bg-emerald-400/20 text-emerald-400"
                        : "bg-zinc-400/20 text-zinc-400"
                    }`}
                  >
                    {item.ativo ? "Ativo" : "Inativo"}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div>
                    <p className="text-xs text-zinc-400">Frequência</p>
                    <p className="text-sm font-semibold text-zinc-50 capitalize">{item.frequencia}</p>
                  </div>
                  <div>
                    <p className="text-xs text-zinc-400">Início</p>
                    <p className="text-sm font-semibold text-zinc-50">{new Date(item.data_inicio).toLocaleDateString("pt-PT")}</p>
                  </div>
                  <div>
                    <p className="text-xs text-zinc-400">Geradas</p>
                    <p className="text-sm font-semibold text-zinc-50">{item.geradas}</p>
                  </div>
                  <div>
                    <p className="text-xs text-zinc-400">Duração</p>
                    <p className="text-sm font-semibold text-zinc-50">{item.duracao_minutos} min</p>
                  </div>
                </div>
              </div>
              <div className="ml-4 flex flex-col gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => toggleActive(item.id, item.ativo)}
                  className={item.ativo ? "border-zinc-700" : "border-emerald-500 text-emerald-400"}
                >
                  {item.ativo ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelectedRecurring(item)
                    setFormData({
                      frequencia: item.frequencia,
                      intervalo: item.intervalo.toString(),
                      dia_semana: item.dia_semana || [],
                      dia_mes: item.dia_mes?.toString() || "",
                      data_inicio: item.data_inicio,
                      data_fim: item.data_fim || "",
                      ocorrencias: item.ocorrencias?.toString() || "",
                      service_id: item.service_id,
                      barber_id: item.barber_id,
                      client_id: item.client_id || "",
                      cliente_nome: item.cliente_nome,
                      cliente_email: item.cliente_email || "",
                      cliente_telefone: item.cliente_telefone || "",
                      hora_inicio: item.hora_inicio,
                      duracao_minutos: item.duracao_minutos.toString(),
                      notas: item.notas || "",
                    })
                    setShowModal(true)
                  }}
                  className="border-zinc-700"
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
          <div className="w-full max-w-2xl rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900/95 to-zinc-800/90 p-6">
            <h2 className="mb-6 text-2xl font-semibold text-zinc-50">
              {selectedRecurring ? "Editar Agendamento Recorrente" : "Novo Agendamento Recorrente"}
            </h2>
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">Frequência *</label>
                  <select
                    value={formData.frequencia}
                    onChange={(e) => setFormData({ ...formData, frequencia: e.target.value })}
                    className="w-full rounded-xl border border-zinc-700 bg-zinc-800/50 px-4 py-2 text-sm text-zinc-50"
                  >
                    <option value="daily">Diário</option>
                    <option value="weekly">Semanal</option>
                    <option value="biweekly">Quinzenal</option>
                    <option value="monthly">Mensal</option>
                  </select>
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">Intervalo *</label>
                  <Input
                    type="number"
                    value={formData.intervalo}
                    onChange={(e) => setFormData({ ...formData, intervalo: e.target.value })}
                    className="bg-zinc-800/50 border-zinc-700"
                    min="1"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">Data Início *</label>
                  <Input
                    type="date"
                    value={formData.data_inicio}
                    onChange={(e) => setFormData({ ...formData, data_inicio: e.target.value })}
                    className="bg-zinc-800/50 border-zinc-700"
                  />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">Data Fim</label>
                  <Input
                    type="date"
                    value={formData.data_fim}
                    onChange={(e) => setFormData({ ...formData, data_fim: e.target.value })}
                    className="bg-zinc-800/50 border-zinc-700"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">Serviço *</label>
                  <select
                    value={formData.service_id}
                    onChange={(e) => setFormData({ ...formData, service_id: e.target.value })}
                    className="w-full rounded-xl border border-zinc-700 bg-zinc-800/50 px-4 py-2 text-sm text-zinc-50"
                  >
                    <option value="">Selecione...</option>
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nome}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">Barbeiro *</label>
                  <select
                    value={formData.barber_id}
                    onChange={(e) => setFormData({ ...formData, barber_id: e.target.value })}
                    className="w-full rounded-xl border border-zinc-700 bg-zinc-800/50 px-4 py-2 text-sm text-zinc-50"
                  >
                    <option value="">Selecione...</option>
                    {barbers.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.nome}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">Hora Início *</label>
                  <Input
                    type="time"
                    value={formData.hora_inicio}
                    onChange={(e) => setFormData({ ...formData, hora_inicio: e.target.value })}
                    className="bg-zinc-800/50 border-zinc-700"
                  />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">Duração (min) *</label>
                  <Input
                    type="number"
                    value={formData.duracao_minutos}
                    onChange={(e) => setFormData({ ...formData, duracao_minutos: e.target.value })}
                    className="bg-zinc-800/50 border-zinc-700"
                  />
                </div>
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-zinc-300">Nome do Cliente *</label>
                <Input
                  value={formData.cliente_nome}
                  onChange={(e) => setFormData({ ...formData, cliente_nome: e.target.value })}
                  className="bg-zinc-800/50 border-zinc-700"
                />
              </div>
            </div>
            <div className="mt-6 flex gap-3">
              <Button
                variant="outline"
                onClick={() => {
                  setShowModal(false)
                  setSelectedRecurring(null)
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

