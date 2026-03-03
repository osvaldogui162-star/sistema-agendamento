"use client"

import { useEffect, useState } from "react"
import { useRouter, useParams } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/components/ui/toast"
import {
  ArrowLeft,
  UserCircle,
  Phone,
  Mail,
  MapPin,
  Calendar,
  DollarSign,
  Star,
  TrendingUp,
  Edit,
  Save,
  X,
  Clock,
  Scissors,
  User,
  AlertTriangle,
  Tag,
} from "lucide-react"
import Link from "next/link"

interface Client {
  id: string
  nome: string
  email?: string
  telefone: string
  data_nascimento?: string
  genero?: string
  morada?: string
  cidade?: string
  codigo_postal?: string
  pais?: string
  preferencias?: Record<string, unknown>
  alergias?: string
  notas?: string
  notas_internas?: string
  status: "ativo" | "inativo" | "bloqueado"
  vip: boolean
  frequente: boolean
  tags?: string[]
  total_marcacoes: number
  total_gasto: number
  ultima_marcacao?: string
  primeira_marcacao?: string
  permite_email: boolean
  permite_sms: boolean
  permite_whatsapp: boolean
  created_at: string
}

interface Appointment {
  id: string
  data_hora_inicio: string
  data_hora_fim: string
  estado: string
  service?: { nome: string; preco: number }
  barber?: { nome: string }
  notas_internas?: string
}

export default function ClientProfilePage() {
  const router = useRouter()
  const params = useParams()
  const { addToast } = useToast()
  const clientId = params.id as string

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [editing, setEditing] = useState(false)
  const [client, setClient] = useState<Client | null>(null)
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [formData, setFormData] = useState<Partial<Client>>({})

  const loadData = async () => {
    try {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        router.push("/login")
        return
      }

      // Buscar tenant_id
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

      // Buscar cliente
      const { data: clientData, error: clientError } = await supabase
        .from("clients")
        .select("*")
        .eq("id", clientId)
        .eq("tenant_id", tenantUser.tenant_id)
        .is("deleted_at", null)
        .single()

      if (clientError) throw clientError

      setClient(clientData)
      setFormData(clientData)

      // Buscar marcações do cliente
      const { data: appointmentsData, error: appointmentsError } = await supabase
        .from("appointments")
        .select("id, data_hora_inicio, data_hora_fim, estado, notas_internas, service_id, barber_id")
        .eq("client_id", clientId)
        .eq("tenant_id", tenantUser.tenant_id)
        .is("deleted_at", null)
        .order("data_hora_inicio", { ascending: false })
        .limit(50)

      if (appointmentsError) throw appointmentsError

      // Buscar serviços e barbeiros separadamente
      const serviceIds = [
        ...new Set(
          (appointmentsData || [])
            .map((apt: { service_id?: string | null }) => apt.service_id)
            .filter((id): id is string => Boolean(id))
        ),
      ]
      const barberIds = [
        ...new Set(
          (appointmentsData || [])
            .map((apt: { barber_id?: string | null }) => apt.barber_id)
            .filter((id): id is string => Boolean(id))
        ),
      ]

      const [servicesResult, barbersResult] = await Promise.all([
        serviceIds.length > 0
          ? supabase.from("services").select("id, nome, preco").in("id", serviceIds)
          : Promise.resolve({ data: [] }),
        barberIds.length > 0
          ? supabase.from("barbers").select("id, nome").in("id", barberIds)
          : Promise.resolve({ data: [] }),
      ])

      const servicesMap = new Map((servicesResult.data || []).map((s: { id: string; nome: string; preco: number }) => [s.id, s]))
      const barbersMap = new Map((barbersResult.data || []).map((b: { id: string; nome: string }) => [b.id, b]))

      // Transformar dados para o formato esperado
      const transformedAppointments: Appointment[] = (appointmentsData || []).map((apt: {
        id: string
        data_hora_inicio: string
        data_hora_fim: string
        estado: string
        notas_internas?: string
        service_id?: string
        barber_id?: string
      }) => ({
        id: apt.id,
        data_hora_inicio: apt.data_hora_inicio,
        data_hora_fim: apt.data_hora_fim,
        estado: apt.estado,
        notas_internas: apt.notas_internas,
        service: apt.service_id ? servicesMap.get(apt.service_id) : undefined,
        barber: apt.barber_id ? barbersMap.get(apt.barber_id) : undefined,
      }))

      setAppointments(transformedAppointments)
    } catch (error) {
      console.error("Erro ao carregar dados:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível carregar os dados do cliente.",
      })
      router.push("/dashboard/clients")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (clientId) {
      loadData()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientId])

  const handleSave = async () => {
    if (!client) return

    setSaving(true)
    try {
      const supabase = createClient()
      const { error } = await supabase
        .from("clients")
        .update({
          ...formData,
          updated_at: new Date().toISOString(),
        })
        .eq("id", clientId)

      if (error) throw error

      addToast({
        type: "success",
        title: "Sucesso",
        message: "Cliente atualizado com sucesso!",
      })

      setEditing(false)
      loadData()
    } catch (error) {
      console.error("Erro ao salvar:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível atualizar o cliente.",
      })
    } finally {
      setSaving(false)
    }
  }

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-PT", {
      style: "currency",
      currency: "EUR",
    }).format(value)
  }

  const formatDateTime = (dateString: string) => {
    return new Date(dateString).toLocaleString("pt-PT", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "completed":
        return "bg-emerald-400/20 text-emerald-400"
      case "canceled":
        return "bg-red-400/20 text-red-400"
      case "no_show":
        return "bg-orange-400/20 text-orange-400"
      case "confirmed":
        return "bg-blue-400/20 text-blue-400"
      default:
        return "bg-zinc-400/20 text-zinc-400"
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="mb-4 h-8 w-8 animate-spin rounded-full border-4 border-amber-400 border-t-transparent mx-auto"></div>
          <p className="text-zinc-400">A carregar...</p>
        </div>
      </div>
    )
  }

  if (!client) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <AlertTriangle className="mx-auto mb-4 h-12 w-12 text-zinc-600" />
          <h3 className="mb-2 text-lg font-semibold text-zinc-50">Cliente não encontrado</h3>
          <Link href="/dashboard/clients">
            <Button variant="outline" className="mt-4">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Voltar
            </Button>
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-7xl">
        {/* Header */}
        <div className="mb-8">
          <Link href="/dashboard/clients">
            <Button variant="outline" className="mb-4 border-zinc-700 text-zinc-400">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Voltar
            </Button>
          </Link>

          <div className="flex items-start justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400/20 to-amber-500/10 border border-amber-400/30">
                <UserCircle className="h-8 w-8 text-amber-400" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-zinc-50">{client.nome}</h1>
                <div className="mt-2 flex items-center gap-2">
                  {client.vip && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2 py-1 text-xs font-medium text-amber-400">
                      <Star className="h-3 w-3" />
                      VIP
                    </span>
                  )}
                  {client.frequente && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-blue-400/20 px-2 py-1 text-xs font-medium text-blue-400">
                      <TrendingUp className="h-3 w-3" />
                      Frequente
                    </span>
                  )}
                  <span
                    className={`inline-flex rounded-full px-2 py-1 text-xs font-medium ${
                      client.status === "ativo"
                        ? "bg-emerald-400/20 text-emerald-400"
                        : client.status === "bloqueado"
                        ? "bg-red-400/20 text-red-400"
                        : "bg-zinc-400/20 text-zinc-400"
                    }`}
                  >
                    {client.status}
                  </span>
                </div>
              </div>
            </div>

            {!editing ? (
              <Button
                onClick={() => setEditing(true)}
                className="rounded-full bg-amber-400 text-zinc-950 hover:bg-amber-300"
              >
                <Edit className="mr-2 h-4 w-4" />
                Editar
              </Button>
            ) : (
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setEditing(false)
                    setFormData(client)
                  }}
                  className="border-zinc-700 text-zinc-400"
                >
                  <X className="mr-2 h-4 w-4" />
                  Cancelar
                </Button>
                <Button
                  onClick={handleSave}
                  disabled={saving}
                  className="rounded-full bg-amber-400 text-zinc-950 hover:bg-amber-300"
                >
                  <Save className="mr-2 h-4 w-4" />
                  {saving ? "A guardar..." : "Guardar"}
                </Button>
              </div>
            )}
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Coluna Esquerda - Informações */}
          <div className="lg:col-span-2 space-y-6">
            {/* Informações Básicas */}
            <div className="rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6">
              <h2 className="mb-4 text-xl font-semibold text-zinc-50">Informações Básicas</h2>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-400">Nome</label>
                  {editing ? (
                    <Input
                      value={formData.nome || ""}
                      onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                      className="bg-zinc-800/50 border-zinc-700 text-zinc-50"
                    />
                  ) : (
                    <p className="text-zinc-50">{client.nome}</p>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-400">Telefone</label>
                  {editing ? (
                    <Input
                      value={formData.telefone || ""}
                      onChange={(e) => setFormData({ ...formData, telefone: e.target.value })}
                      className="bg-zinc-800/50 border-zinc-700 text-zinc-50"
                    />
                  ) : (
                    <div className="flex items-center gap-2 text-zinc-50">
                      <Phone className="h-4 w-4 text-zinc-400" />
                      {client.telefone}
                    </div>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-400">Email</label>
                  {editing ? (
                    <Input
                      type="email"
                      value={formData.email || ""}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="bg-zinc-800/50 border-zinc-700 text-zinc-50"
                    />
                  ) : (
                    <div className="flex items-center gap-2 text-zinc-50">
                      <Mail className="h-4 w-4 text-zinc-400" />
                      {client.email || "Não informado"}
                    </div>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-400">Status</label>
                  {editing ? (
                    <select
                      value={formData.status || "ativo"}
                    onChange={(e) =>
                      setFormData({ ...formData, status: e.target.value as "ativo" | "inativo" | "bloqueado" })
                    }
                      className="w-full rounded-xl border border-zinc-700 bg-zinc-800/50 px-4 py-2 text-sm text-zinc-50 focus:border-amber-400 focus:outline-none"
                    >
                      <option value="ativo">Ativo</option>
                      <option value="inativo">Inativo</option>
                      <option value="bloqueado">Bloqueado</option>
                    </select>
                  ) : (
                    <p className="text-zinc-50 capitalize">{client.status}</p>
                  )}
                </div>

                {client.cidade && (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-zinc-400">Cidade</label>
                    {editing ? (
                      <Input
                        value={formData.cidade || ""}
                        onChange={(e) => setFormData({ ...formData, cidade: e.target.value })}
                        className="bg-zinc-800/50 border-zinc-700 text-zinc-50"
                      />
                    ) : (
                      <div className="flex items-center gap-2 text-zinc-50">
                        <MapPin className="h-4 w-4 text-zinc-400" />
                        {client.cidade}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Preferências e Notas */}
            <div className="rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6">
              <h2 className="mb-4 text-xl font-semibold text-zinc-50">Preferências e Notas</h2>
              <div className="space-y-4">
                {client.alergias && (
                  <div>
                    <label className="mb-1 flex items-center gap-2 text-xs font-medium text-zinc-400">
                      <AlertTriangle className="h-4 w-4" />
                      Alergias
                    </label>
                    {editing ? (
                      <Textarea
                        value={formData.alergias || ""}
                        onChange={(e) => setFormData({ ...formData, alergias: e.target.value })}
                        className="bg-zinc-800/50 border-zinc-700 text-zinc-50"
                        rows={2}
                      />
                    ) : (
                      <p className="text-zinc-50">{client.alergias}</p>
                    )}
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-400">Notas</label>
                  {editing ? (
                    <Textarea
                      value={formData.notas || ""}
                      onChange={(e) => setFormData({ ...formData, notas: e.target.value })}
                      className="bg-zinc-800/50 border-zinc-700 text-zinc-50"
                      rows={3}
                    />
                  ) : (
                    <p className="text-zinc-50">{client.notas || "Sem notas"}</p>
                  )}
                </div>

                {client.notas_internas && (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-zinc-400">
                      Notas Internas (apenas staff)
                    </label>
                    {editing ? (
                      <Textarea
                        value={formData.notas_internas || ""}
                        onChange={(e) =>
                          setFormData({ ...formData, notas_internas: e.target.value })
                        }
                        className="bg-zinc-800/50 border-zinc-700 text-zinc-50"
                        rows={3}
                      />
                    ) : (
                      <p className="text-zinc-50">{client.notas_internas}</p>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Histórico de Marcações */}
            <div className="rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6">
              <h2 className="mb-4 text-xl font-semibold text-zinc-50">
                Histórico de Marcações ({appointments.length})
              </h2>
              {appointments.length === 0 ? (
                <p className="text-center text-zinc-400 py-8">Nenhuma marcação ainda</p>
              ) : (
                <div className="space-y-3">
                  {appointments.map((apt) => (
                    <Link
                      key={apt.id}
                      href={`/dashboard/appointments?highlight=${apt.id}`}
                      className="block rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 transition-all hover:border-amber-400/50 hover:bg-zinc-800/50"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="mb-2 flex items-center gap-2">
                            <Calendar className="h-4 w-4 text-zinc-400" />
                            <span className="text-sm font-medium text-zinc-50">
                              {formatDateTime(apt.data_hora_inicio)}
                            </span>
                          </div>
                          {apt.service && (
                            <div className="mb-1 flex items-center gap-2 text-sm text-zinc-400">
                              <Scissors className="h-4 w-4" />
                              {apt.service.nome}
                              {apt.service.preco && (
                                <span className="ml-2">• {formatCurrency(apt.service.preco)}</span>
                              )}
                            </div>
                          )}
                          {apt.barber && (
                            <div className="flex items-center gap-2 text-sm text-zinc-400">
                              <User className="h-4 w-4" />
                              {apt.barber.nome}
                            </div>
                          )}
                        </div>
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-medium ${getStatusColor(
                            apt.estado
                          )}`}
                        >
                          {apt.estado}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Coluna Direita - Estatísticas */}
          <div className="space-y-6">
            {/* Estatísticas */}
            <div className="rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6">
              <h2 className="mb-4 text-xl font-semibold text-zinc-50">Estatísticas</h2>
              <div className="space-y-4">
                <div className="flex items-center justify-between rounded-xl bg-zinc-800/50 p-4">
                  <div className="flex items-center gap-3">
                    <Calendar className="h-5 w-5 text-amber-400" />
                    <span className="text-sm text-zinc-400">Total de Marcações</span>
                  </div>
                  <span className="text-lg font-bold text-zinc-50">{client.total_marcacoes}</span>
                </div>

                <div className="flex items-center justify-between rounded-xl bg-zinc-800/50 p-4">
                  <div className="flex items-center gap-3">
                    <DollarSign className="h-5 w-5 text-emerald-400" />
                    <span className="text-sm text-zinc-400">Total Gasto</span>
                  </div>
                  <span className="text-lg font-bold text-zinc-50">
                    {formatCurrency(client.total_gasto)}
                  </span>
                </div>

                {client.ultima_marcacao && (
                  <div className="flex items-center justify-between rounded-xl bg-zinc-800/50 p-4">
                    <div className="flex items-center gap-3">
                      <Clock className="h-5 w-5 text-blue-400" />
                      <span className="text-sm text-zinc-400">Última Marcação</span>
                    </div>
                    <span className="text-sm font-medium text-zinc-50">
                      {formatDateTime(client.ultima_marcacao)}
                    </span>
                  </div>
                )}

                {client.primeira_marcacao && (
                  <div className="flex items-center justify-between rounded-xl bg-zinc-800/50 p-4">
                    <div className="flex items-center gap-3">
                      <UserCircle className="h-5 w-5 text-purple-400" />
                      <span className="text-sm text-zinc-400">Cliente desde</span>
                    </div>
                    <span className="text-sm font-medium text-zinc-50">
                      {new Date(client.primeira_marcacao).toLocaleDateString("pt-PT")}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Tags */}
            {client.tags && client.tags.length > 0 && (
              <div className="rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6">
                <h2 className="mb-4 text-xl font-semibold text-zinc-50">Tags</h2>
                <div className="flex flex-wrap gap-2">
                  {client.tags.map((tag, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 rounded-full bg-zinc-800 px-3 py-1 text-sm text-zinc-300"
                    >
                      <Tag className="h-3 w-3" />
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
    </div>
  )
}

