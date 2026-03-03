"use client"

import { useEffect, useState, useCallback } from "react"
import { createClient } from "@/lib/supabase/client"
import { useToast } from "@/components/ui/toast"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import {
  Building2,
  Search,
  Edit,
  Eye,
  X,
  Loader2,
  Save,
} from "lucide-react"
import { cn } from "@/lib/utils"

interface Tenant {
  id: string
  nome: string
  slug: string
  email: string | null
  telefone: string | null
  cidade: string | null
  morada: string | null
  codigo_postal: string | null
  plano: "basic" | "standard" | "premium"
  estado_subscricao: "trial" | "active" | "past_due" | "canceled" | "expired"
  created_at: string
  trial_ends_at: string | null
  subscription_ends_at: string | null
}

export default function AdminTenantsPage() {
  const { addToast } = useToast()
  const [loading, setLoading] = useState(true)
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [filteredTenants, setFilteredTenants] = useState<Tenant[]>([])
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [planFilter, setPlanFilter] = useState<string>("all")
  const [editingTenant, setEditingTenant] = useState<Tenant | null>(null)
  const [editForm, setEditForm] = useState<Partial<Tenant>>({})
  const [saving, setSaving] = useState(false)

  const loadTenants = useCallback(async () => {
    try {
      setLoading(true)
      const supabase = createClient()

      const { data, error } = await supabase
        .from("tenants")
        .select("*")
        .is("deleted_at", null)
        .order("created_at", { ascending: false })

      if (error) throw error

      setTenants(data || [])
      setFilteredTenants(data || [])
    } catch (error) {
      console.error("Erro ao carregar barbearias:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível carregar as barbearias.",
      })
    } finally {
      setLoading(false)
    }
  }, [addToast])

  useEffect(() => {
    loadTenants()
  }, [loadTenants])

  // Filtrar tenants
  useEffect(() => {
    let filtered = [...tenants]

    if (searchQuery) {
      filtered = filtered.filter(
        (t) =>
          t.nome.toLowerCase().includes(searchQuery.toLowerCase()) ||
          t.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          t.slug.toLowerCase().includes(searchQuery.toLowerCase())
      )
    }

    if (statusFilter !== "all") {
      filtered = filtered.filter((t) => t.estado_subscricao === statusFilter)
    }

    if (planFilter !== "all") {
      filtered = filtered.filter((t) => t.plano === planFilter)
    }

    setFilteredTenants(filtered)
  }, [tenants, searchQuery, statusFilter, planFilter])

  const handleEditTenant = (tenant: Tenant) => {
    setEditingTenant(tenant)
    setEditForm({
      nome: tenant.nome,
      email: tenant.email || "",
      telefone: tenant.telefone || "",
      cidade: tenant.cidade || "",
      morada: tenant.morada || "",
      codigo_postal: tenant.codigo_postal || "",
      plano: tenant.plano,
      estado_subscricao: tenant.estado_subscricao,
    })
  }

  const handleSaveTenant = async () => {
    if (!editingTenant) return

    try {
      setSaving(true)
      const supabase = createClient()

      const { error } = await supabase
        .from("tenants")
        .update({
          nome: editForm.nome,
          email: editForm.email || null,
          telefone: editForm.telefone || null,
          cidade: editForm.cidade || null,
          morada: editForm.morada || null,
          codigo_postal: editForm.codigo_postal || null,
          plano: editForm.plano,
          estado_subscricao: editForm.estado_subscricao,
        })
        .eq("id", editingTenant.id)

      if (error) throw error

      addToast({
        type: "success",
        title: "Sucesso",
        message: "Barbearia atualizada com sucesso.",
      })

      setEditingTenant(null)
      setEditForm({})
      await loadTenants()
    } catch (error) {
      console.error("Erro ao atualizar barbearia:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível atualizar a barbearia.",
      })
    } finally {
      setSaving(false)
    }
  }

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      trial: { label: "Trial", color: "bg-orange-400/10 text-orange-400" },
      active: { label: "Ativo", color: "bg-green-400/10 text-green-400" },
      past_due: { label: "Atrasado", color: "bg-red-400/10 text-red-400" },
      canceled: { label: "Cancelado", color: "bg-zinc-400/10 text-zinc-400" },
      expired: { label: "Expirado", color: "bg-red-400/10 text-red-400" },
    }

    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.trial

    return (
      <span className={cn("rounded-full px-3 py-1 text-xs font-medium", config.color)}>
        {config.label}
      </span>
    )
  }

  const getPlanBadge = (plan: string) => {
    const planConfig = {
      basic: { label: "Básico", color: "bg-blue-400/10 text-blue-400" },
      standard: { label: "Standard", color: "bg-purple-400/10 text-purple-400" },
      premium: { label: "Premium", color: "bg-amber-400/10 text-amber-400" },
    }

    const config = planConfig[plan as keyof typeof planConfig] || planConfig.basic

    return (
      <span className={cn("rounded-full px-3 py-1 text-xs font-medium", config.color)}>
        {config.label}
      </span>
    )
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-amber-400" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-zinc-50">Gestão de Barbearias</h1>
          <p className="mt-2 text-zinc-400">Gerir todas as barbearias da plataforma</p>
        </div>
      </div>

      {/* Filtros */}
      <div className="grid gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4 sm:grid-cols-3">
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
          <option value="trial">Trial</option>
          <option value="active">Ativo</option>
          <option value="past_due">Atrasado</option>
          <option value="canceled">Cancelado</option>
          <option value="expired">Expirado</option>
        </Select>
        <Select value={planFilter} onChange={(e) => setPlanFilter(e.target.value)}>
          <option value="all">Todos os Planos</option>
          <option value="basic">Básico</option>
          <option value="standard">Standard</option>
          <option value="premium">Premium</option>
        </Select>
      </div>

      {/* Lista de Tenants */}
      <div className="grid gap-4">
        {filteredTenants.length === 0 ? (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-12 text-center">
            <Building2 className="mx-auto h-12 w-12 text-zinc-600" />
            <p className="mt-4 text-zinc-400">Nenhuma barbearia encontrada</p>
          </div>
        ) : (
          filteredTenants.map((tenant) => (
            <div
              key={tenant.id}
              className="rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6 backdrop-blur-md transition-all hover:border-zinc-700"
            >
              {editingTenant?.id === tenant.id ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-zinc-50">Editar Barbearia</h3>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setEditingTenant(null)
                        setEditForm({})
                      }}
                      className="text-zinc-400 hover:text-zinc-50"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-2 block text-sm font-medium text-zinc-300">Nome</label>
                      <Input
                        value={editForm.nome || ""}
                        onChange={(e) => setEditForm({ ...editForm, nome: e.target.value })}
                        placeholder="Nome da barbearia"
                      />
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-medium text-zinc-300">Email</label>
                      <Input
                        type="email"
                        value={editForm.email || ""}
                        onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                        placeholder="email@exemplo.com"
                      />
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-medium text-zinc-300">Telefone</label>
                      <Input
                        value={editForm.telefone || ""}
                        onChange={(e) => setEditForm({ ...editForm, telefone: e.target.value })}
                        placeholder="+351 123 456 789"
                      />
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-medium text-zinc-300">Cidade</label>
                      <Input
                        value={editForm.cidade || ""}
                        onChange={(e) => setEditForm({ ...editForm, cidade: e.target.value })}
                        placeholder="Cidade"
                      />
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-medium text-zinc-300">Plano</label>
                      <Select
                        value={editForm.plano || "basic"}
                        onChange={(e) => setEditForm({ ...editForm, plano: e.target.value as "basic" | "standard" | "premium" })}
                      >
                        <option value="basic">Básico</option>
                        <option value="standard">Standard</option>
                        <option value="premium">Premium</option>
                      </Select>
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-medium text-zinc-300">Estado</label>
                      <Select
                        value={editForm.estado_subscricao || "trial"}
                        onChange={(e) => setEditForm({ ...editForm, estado_subscricao: e.target.value as "trial" | "active" | "past_due" | "canceled" | "expired" })}
                      >
                        <option value="trial">Trial</option>
                        <option value="active">Ativo</option>
                        <option value="past_due">Atrasado</option>
                        <option value="canceled">Cancelado</option>
                        <option value="expired">Expirado</option>
                      </Select>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setEditingTenant(null)
                        setEditForm({})
                      }}
                      disabled={saving}
                    >
                      Cancelar
                    </Button>
                    <Button onClick={handleSaveTenant} disabled={saving}>
                      {saving ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          A guardar...
                        </>
                      ) : (
                        <>
                          <Save className="mr-2 h-4 w-4" />
                          Guardar
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400/20 to-amber-500/10 border border-amber-400/30">
                        <Building2 className="h-6 w-6 text-amber-400" />
                      </div>
                      <div>
                        <h3 className="text-lg font-semibold text-zinc-50">{tenant.nome}</h3>
                        <p className="text-sm text-zinc-400">@{tenant.slug}</p>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-4">
                      {tenant.email && (
                        <div className="flex items-center gap-2 text-sm text-zinc-400">
                          <span>{tenant.email}</span>
                        </div>
                      )}
                      {tenant.cidade && (
                        <div className="flex items-center gap-2 text-sm text-zinc-400">
                          <span>{tenant.cidade}</span>
                        </div>
                      )}
                      <div className="flex items-center gap-2">
                        {getStatusBadge(tenant.estado_subscricao)}
                        {getPlanBadge(tenant.plano)}
                      </div>
                    </div>

                    <div className="mt-2 text-xs text-zinc-500">
                      Criado em: {new Date(tenant.created_at).toLocaleDateString("pt-PT")}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      onClick={() => window.open(`/${tenant.slug}`, "_blank")}
                      className="border-zinc-700 hover:border-amber-400 hover:text-amber-400"
                      title="Ver página pública"
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => handleEditTenant(tenant)}
                      className="border-zinc-700 hover:border-blue-400 hover:text-blue-400"
                      title="Editar barbearia"
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  )
}
