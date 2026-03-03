"use client"

import { useEffect, useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { useToast } from "@/components/ui/toast"
import {
  ArrowLeft,
  Clock,
  User,
  Scissors,
  Calendar,
  Phone,
  Mail,
  CheckCircle,
  X,
} from "lucide-react"
import Link from "next/link"

interface WaitlistEntry {
  id: string
  client_id?: string
  cliente_nome?: string
  cliente_telefone?: string
  cliente_email?: string
  service_id?: string
  barber_id?: string
  data_preferencia?: string
  hora_preferencia_min?: string
  hora_preferencia_max?: string
  flexivel: boolean
  status: "pendente" | "notificado" | "convertido" | "cancelado" | "expirado"
  prioridade: number
  notificado_at?: string
  converted_to_appointment_id?: string
  notas?: string
  created_at: string
  service?: { nome: string }
  barber?: { nome: string }
  client?: { nome: string; telefone: string }
}

export default function WaitlistPage() {
  const router = useRouter()
  const { addToast } = useToast()
  const [loading, setLoading] = useState(true)
  const [waitlist, setWaitlist] = useState<WaitlistEntry[]>([])
  const [filteredWaitlist, setFilteredWaitlist] = useState<WaitlistEntry[]>([])
  const [statusFilter, setStatusFilter] = useState<string>("all")

  const loadWaitlist = useCallback(async () => {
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

      // Buscar waitlist
      const { data: waitlistData, error } = await supabase
        .from("waitlist")
        .select(
          `
          *,
          service:services(nome),
          barber:barbers(nome),
          client:clients(nome, telefone)
        `
        )
        .eq("tenant_id", tenantUser.tenant_id)
        .is("deleted_at", null)
        .order("prioridade", { ascending: false })
        .order("created_at", { ascending: true })

      if (error) throw error

      setWaitlist(waitlistData || [])
      setFilteredWaitlist(waitlistData || [])
    } catch (error) {
      console.error("Erro ao carregar lista de espera:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível carregar a lista de espera.",
      })
    } finally {
      setLoading(false)
    }
  }, [router, addToast])

  useEffect(() => {
    loadWaitlist()
  }, [loadWaitlist])

  // Filtro de status
  useEffect(() => {
    if (statusFilter === "all") {
      setFilteredWaitlist(waitlist)
    } else {
      setFilteredWaitlist(waitlist.filter((entry) => entry.status === statusFilter))
    }
  }, [waitlist, statusFilter])

  const handleConvertToAppointment = async () => {
    // TODO: Implementar conversão para marcação
    addToast({
      type: "info",
      title: "Em desenvolvimento",
      message: "Funcionalidade de conversão será implementada em breve.",
    })
  }

  const handleCancel = async (entryId: string) => {
    try {
      const supabase = createClient()
      const { error } = await supabase
        .from("waitlist")
        .update({ status: "cancelado", updated_at: new Date().toISOString() })
        .eq("id", entryId)

      if (error) throw error

      addToast({
        type: "success",
        title: "Sucesso",
        message: "Entrada cancelada com sucesso.",
      })

      loadWaitlist()
    } catch (error) {
      console.error("Erro ao cancelar:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível cancelar a entrada.",
      })
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "pendente":
        return "bg-yellow-400/20 text-yellow-400"
      case "notificado":
        return "bg-blue-400/20 text-blue-400"
      case "convertido":
        return "bg-emerald-400/20 text-emerald-400"
      case "cancelado":
        return "bg-red-400/20 text-red-400"
      case "expirado":
        return "bg-zinc-400/20 text-zinc-400"
      default:
        return "bg-zinc-400/20 text-zinc-400"
    }
  }

  const getPriorityColor = (priority: number) => {
    if (priority >= 2) return "text-red-400"
    if (priority === 1) return "text-orange-400"
    return "text-zinc-400"
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="mb-4 h-8 w-8 animate-spin rounded-full border-4 border-amber-400 border-t-transparent mx-auto"></div>
          <p className="text-zinc-400">A carregar lista de espera...</p>
        </div>
      </div>
    )
  }

  const pendingCount = waitlist.filter((e) => e.status === "pendente").length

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

          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-zinc-50">Lista de Espera</h1>
              <p className="mt-2 text-sm text-zinc-400">
                {filteredWaitlist.length} {filteredWaitlist.length === 1 ? "entrada" : "entradas"}
                {pendingCount > 0 && (
                  <span className="ml-2 text-amber-400">
                    • {pendingCount} {pendingCount === 1 ? "pendente" : "pendentes"}
                  </span>
                )}
              </p>
            </div>

            {/* Filtro de Status */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-zinc-700 bg-zinc-800/50 px-4 py-2 text-sm text-zinc-50 focus:border-amber-400 focus:outline-none"
            >
              <option value="all">Todos os status</option>
              <option value="pendente">Pendente</option>
              <option value="notificado">Notificado</option>
              <option value="convertido">Convertido</option>
              <option value="cancelado">Cancelado</option>
              <option value="expirado">Expirado</option>
            </select>
          </div>
        </div>

        {/* Lista */}
        {filteredWaitlist.length === 0 ? (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-12 text-center">
            <Clock className="mx-auto mb-4 h-12 w-12 text-zinc-600" />
            <h3 className="mb-2 text-lg font-semibold text-zinc-50">
              {waitlist.length === 0 ? "Lista de espera vazia" : "Nenhuma entrada encontrada"}
            </h3>
            <p className="text-sm text-zinc-400">
              {waitlist.length === 0
                ? "Quando clientes solicitarem horários indisponíveis, aparecerão aqui."
                : "Tente ajustar o filtro de status."}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredWaitlist.map((entry) => (
              <div
                key={entry.id}
                className="rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="mb-4 flex items-start justify-between">
                      <div>
                        <div className="mb-2 flex items-center gap-2">
                          <User className="h-5 w-5 text-zinc-400" />
                          <h3 className="text-lg font-semibold text-zinc-50">
                            {entry.client?.nome || entry.cliente_nome || "Cliente"}
                          </h3>
                          {entry.prioridade > 0 && (
                            <span className={`text-xs font-medium ${getPriorityColor(entry.prioridade)}`}>
                              Prioridade {entry.prioridade}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-4 text-sm text-zinc-400">
                          {(entry.client?.telefone || entry.cliente_telefone) && (
                            <div className="flex items-center gap-1">
                              <Phone className="h-4 w-4" />
                              {entry.client?.telefone || entry.cliente_telefone}
                            </div>
                          )}
                          {entry.cliente_email && (
                            <div className="flex items-center gap-1">
                              <Mail className="h-4 w-4" />
                              {entry.cliente_email}
                            </div>
                          )}
                        </div>
                      </div>
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-medium ${getStatusColor(
                          entry.status
                        )}`}
                      >
                        {entry.status}
                      </span>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                      {entry.service && (
                        <div className="flex items-center gap-2 text-sm text-zinc-300">
                          <Scissors className="h-4 w-4 text-zinc-400" />
                          <span>{entry.service.nome}</span>
                        </div>
                      )}

                      {entry.barber && (
                        <div className="flex items-center gap-2 text-sm text-zinc-300">
                          <User className="h-4 w-4 text-zinc-400" />
                          <span>{entry.barber.nome}</span>
                        </div>
                      )}

                      {entry.data_preferencia && (
                        <div className="flex items-center gap-2 text-sm text-zinc-300">
                          <Calendar className="h-4 w-4 text-zinc-400" />
                          <span>
                            {new Date(entry.data_preferencia).toLocaleDateString("pt-PT")}
                            {entry.hora_preferencia_min &&
                              entry.hora_preferencia_max &&
                              ` • ${entry.hora_preferencia_min} - ${entry.hora_preferencia_max}`}
                          </span>
                        </div>
                      )}

                      <div className="flex items-center gap-2 text-sm text-zinc-300">
                        <Clock className="h-4 w-4 text-zinc-400" />
                        <span>
                          Criado em {new Date(entry.created_at).toLocaleDateString("pt-PT")}
                        </span>
                      </div>
                    </div>

                    {entry.flexivel && (
                      <div className="mt-3 text-xs text-zinc-500">
                        Cliente aceita outras datas/horas
                      </div>
                    )}

                    {entry.notas && (
                      <div className="mt-3 rounded-lg bg-zinc-800/50 p-3">
                        <p className="text-sm text-zinc-300">{entry.notas}</p>
                      </div>
                    )}
                  </div>

                  {/* Ações */}
                  {entry.status === "pendente" && (
                    <div className="ml-4 flex flex-col gap-2">
                      <Button
                        onClick={handleConvertToAppointment}
                        className="rounded-full bg-amber-400 text-zinc-950 hover:bg-amber-300"
                        size="sm"
                      >
                        <CheckCircle className="mr-2 h-4 w-4" />
                        Converter
                      </Button>
                      <Button
                        onClick={() => handleCancel(entry.id)}
                        variant="outline"
                        className="border-zinc-700 text-zinc-400"
                        size="sm"
                      >
                        <X className="mr-2 h-4 w-4" />
                        Cancelar
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
    </div>
  )
}

