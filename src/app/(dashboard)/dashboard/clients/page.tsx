"use client"

import { useEffect, useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useToast } from "@/components/ui/toast"
import {
  Search,
  Plus,
  UserCircle,
  Phone,
  Mail,
  MapPin,
  Star,
  TrendingUp,
  X,
  Calendar,
  DollarSign,
  Tag,
  Clock,
} from "lucide-react"
import Link from "next/link"

interface Client {
  id: string
  nome: string
  email?: string
  telefone: string
  morada?: string
  cidade?: string
  status: "ativo" | "inativo" | "bloqueado"
  vip: boolean
  frequente: boolean
  tags?: string[]
  total_marcacoes: number
  total_gasto: number
  ultima_marcacao?: string
  primeira_marcacao?: string
  alergias?: string
  notas?: string
  created_at: string
}

export default function ClientsPage() {
  const router = useRouter()
  const { addToast } = useToast()
  const [loading, setLoading] = useState(true)
  const [clients, setClients] = useState<Client[]>([])
  const [filteredClients, setFilteredClients] = useState<Client[]>([])
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [segmentFilter, setSegmentFilter] = useState<string>("all")

  const loadClients = useCallback(async () => {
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

      // Buscar clientes
      const { data: clientsData, error } = await supabase
        .from("clients")
        .select("*")
        .eq("tenant_id", tenantUser.tenant_id)
        .is("deleted_at", null)
        .order("created_at", { ascending: false })

      if (error) throw error

      setClients(clientsData || [])
      setFilteredClients(clientsData || [])
    } catch (error) {
      console.error("Erro ao carregar clientes:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível carregar os clientes.",
      })
    } finally {
      setLoading(false)
    }
  }, [router, addToast])

  useEffect(() => {
    loadClients()
  }, [loadClients])

  // Filtros
  useEffect(() => {
    let filtered = [...clients]

    // Busca
    if (searchTerm) {
      const term = searchTerm.toLowerCase()
      filtered = filtered.filter(
        (client) =>
          client.nome.toLowerCase().includes(term) ||
          client.telefone?.includes(term) ||
          client.email?.toLowerCase().includes(term) ||
          client.cidade?.toLowerCase().includes(term)
      )
    }

    // Filtro de status
    if (statusFilter !== "all") {
      filtered = filtered.filter((client) => client.status === statusFilter)
    }

    // Filtro de segmento
    if (segmentFilter === "vip") {
      filtered = filtered.filter((client) => client.vip)
    } else if (segmentFilter === "frequente") {
      filtered = filtered.filter((client) => client.frequente)
    } else if (segmentFilter === "novo") {
      const thirtyDaysAgo = new Date()
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)
      filtered = filtered.filter(
        (client) => new Date(client.created_at) >= thirtyDaysAgo
      )
    }

    setFilteredClients(filtered)
  }, [clients, searchTerm, statusFilter, segmentFilter])

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-PT", {
      style: "currency",
      currency: "EUR",
    }).format(value)
  }

  const formatDate = (dateString?: string) => {
    if (!dateString) return "Nunca"
    return new Date(dateString).toLocaleDateString("pt-PT", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    })
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="mb-4 h-8 w-8 animate-spin rounded-full border-4 border-amber-400 border-t-transparent mx-auto"></div>
          <p className="text-zinc-400">A carregar clientes...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-7xl">
      {/* Header */}
      <div className="mb-8">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-zinc-50">Clientes</h1>
              <p className="mt-2 text-sm text-zinc-400">
                {filteredClients.length} {filteredClients.length === 1 ? "cliente" : "clientes"}
                {searchTerm || statusFilter !== "all" || segmentFilter !== "all"
                  ? ` (filtrado de ${clients.length})`
                  : ""}
              </p>
            </div>
            <Link href="/dashboard/clients/new">
              <Button className="rounded-full bg-amber-400 text-zinc-950 hover:bg-amber-300">
                <Plus className="mr-2 h-4 w-4" />
                Novo Cliente
              </Button>
            </Link>
          </div>

          {/* Filtros */}
          <div className="flex flex-wrap gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4">
            {/* Busca */}
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <Input
                type="text"
                placeholder="Buscar por nome, telefone, email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 bg-zinc-800/50 border-zinc-700 text-zinc-50"
              />
            </div>

            {/* Filtro de Status */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-zinc-700 bg-zinc-800/50 px-4 py-2 text-sm text-zinc-50 focus:border-amber-400 focus:outline-none"
            >
              <option value="all">Todos os status</option>
              <option value="ativo">Ativo</option>
              <option value="inativo">Inativo</option>
              <option value="bloqueado">Bloqueado</option>
            </select>

            {/* Filtro de Segmento */}
            <select
              value={segmentFilter}
              onChange={(e) => setSegmentFilter(e.target.value)}
              className="rounded-xl border border-zinc-700 bg-zinc-800/50 px-4 py-2 text-sm text-zinc-50 focus:border-amber-400 focus:outline-none"
            >
              <option value="all">Todos os segmentos</option>
              <option value="vip">VIP</option>
              <option value="frequente">Frequentes</option>
              <option value="novo">Novos (30 dias)</option>
            </select>

            {/* Limpar filtros */}
            {(searchTerm || statusFilter !== "all" || segmentFilter !== "all") && (
              <Button
                variant="outline"
                onClick={() => {
                  setSearchTerm("")
                  setStatusFilter("all")
                  setSegmentFilter("all")
                }}
                className="border-zinc-700 text-zinc-400 hover:bg-zinc-800"
              >
                <X className="mr-2 h-4 w-4" />
                Limpar
              </Button>
            )}
          </div>
        </div>

        {/* Lista de Clientes */}
        {filteredClients.length === 0 ? (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-12 text-center">
            <UserCircle className="mx-auto mb-4 h-12 w-12 text-zinc-600" />
            <h3 className="mb-2 text-lg font-semibold text-zinc-50">
              {clients.length === 0 ? "Nenhum cliente ainda" : "Nenhum cliente encontrado"}
            </h3>
            <p className="mb-6 text-sm text-zinc-400">
              {clients.length === 0
                ? "Comece adicionando o primeiro cliente à base de dados."
                : "Tente ajustar os filtros de busca."}
            </p>
            {clients.length === 0 && (
              <Link href="/dashboard/clients/new">
                <Button className="rounded-full bg-amber-400 text-zinc-950 hover:bg-amber-300">
                  <Plus className="mr-2 h-4 w-4" />
                  Adicionar Primeiro Cliente
                </Button>
              </Link>
            )}
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredClients.map((client) => (
              <Link
                key={client.id}
                href={`/dashboard/clients/${client.id}`}
                className="group rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6 transition-all duration-300 hover:border-amber-400/50 hover:shadow-[0_8px_24px_rgba(250,204,21,0.15)]"
              >
                <div className="mb-4 flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-amber-400/20 to-amber-500/10 border border-amber-400/30">
                      <UserCircle className="h-6 w-6 text-amber-400" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-zinc-50 group-hover:text-amber-300 transition-colors">
                        {client.nome}
                      </h3>
                      <div className="flex items-center gap-2 mt-1">
                        {client.vip && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2 py-0.5 text-xs font-medium text-amber-400">
                            <Star className="h-3 w-3" />
                            VIP
                          </span>
                        )}
                        {client.frequente && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-blue-400/20 px-2 py-0.5 text-xs font-medium text-blue-400">
                            <TrendingUp className="h-3 w-3" />
                            Frequente
                          </span>
                        )}
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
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
                </div>

                <div className="space-y-2 text-sm">
                  {client.telefone && (
                    <div className="flex items-center gap-2 text-zinc-400">
                      <Phone className="h-4 w-4" />
                      <span>{client.telefone}</span>
                    </div>
                  )}
                  {client.email && (
                    <div className="flex items-center gap-2 text-zinc-400">
                      <Mail className="h-4 w-4" />
                      <span className="truncate">{client.email}</span>
                    </div>
                  )}
                  {client.cidade && (
                    <div className="flex items-center gap-2 text-zinc-400">
                      <MapPin className="h-4 w-4" />
                      <span>{client.cidade}</span>
                    </div>
                  )}
                </div>

                <div className="mt-4 grid grid-cols-2 gap-4 border-t border-zinc-800 pt-4">
                  <div>
                    <div className="flex items-center gap-1 text-xs text-zinc-500 mb-1">
                      <Calendar className="h-3 w-3" />
                      Marcações
                    </div>
                    <p className="text-sm font-semibold text-zinc-50">{client.total_marcacoes}</p>
                  </div>
                  <div>
                    <div className="flex items-center gap-1 text-xs text-zinc-500 mb-1">
                      <DollarSign className="h-3 w-3" />
                      Total Gasto
                    </div>
                    <p className="text-sm font-semibold text-zinc-50">
                      {formatCurrency(client.total_gasto)}
                    </p>
                  </div>
                </div>

                {client.ultima_marcacao && (
                  <div className="mt-3 flex items-center gap-1 text-xs text-zinc-500">
                    <Clock className="h-3 w-3" />
                    Última: {formatDate(client.ultima_marcacao)}
                  </div>
                )}

                {client.tags && client.tags.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1">
                    {client.tags.slice(0, 3).map((tag, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1 rounded-full bg-zinc-800 px-2 py-0.5 text-xs text-zinc-400"
                      >
                        <Tag className="h-3 w-3" />
                        {tag}
                      </span>
                    ))}
                    {client.tags.length > 3 && (
                      <span className="text-xs text-zinc-500">+{client.tags.length - 3}</span>
                    )}
                  </div>
                )}
              </Link>
            ))}
          </div>
        )}
    </div>
  )
}

