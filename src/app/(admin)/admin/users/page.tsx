"use client"

import { useEffect, useState, useCallback } from "react"
import { createClient } from "@/lib/supabase/client"
import { useToast } from "@/components/ui/toast"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import { Users, Search, Loader2, Shield, User as UserIcon, Edit, X, Save } from "lucide-react"
import { cn } from "@/lib/utils"

interface User {
  id: string
  nome: string
  email: string
  telefone: string | null
  role: "platform_admin" | "tenant_user"
  created_at: string
  last_login_at: string | null
}

export default function AdminUsersPage() {
  const { addToast } = useToast()
  const [loading, setLoading] = useState(true)
  const [users, setUsers] = useState<User[]>([])
  const [filteredUsers, setFilteredUsers] = useState<User[]>([])
  const [searchQuery, setSearchQuery] = useState("")
  const [roleFilter, setRoleFilter] = useState<string>("all")
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const [editForm, setEditForm] = useState<Partial<User>>({})
  const [saving, setSaving] = useState(false)

  const loadUsers = useCallback(async () => {
    try {
      setLoading(true)
      const supabase = createClient()

      const { data, error } = await supabase
        .from("users")
        .select("*")
        .is("deleted_at", null)
        .order("created_at", { ascending: false })

      if (error) throw error

      setUsers(data || [])
      setFilteredUsers(data || [])
    } catch (error) {
      console.error("Erro ao carregar utilizadores:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível carregar os utilizadores.",
      })
    } finally {
      setLoading(false)
    }
  }, [addToast])

  useEffect(() => {
    loadUsers()
  }, [loadUsers])

  // Filtrar users
  useEffect(() => {
    let filtered = [...users]

    if (searchQuery) {
      filtered = filtered.filter(
        (u) =>
          u.nome.toLowerCase().includes(searchQuery.toLowerCase()) ||
          u.email.toLowerCase().includes(searchQuery.toLowerCase())
      )
    }

    if (roleFilter !== "all") {
      filtered = filtered.filter((u) => u.role === roleFilter)
    }

    setFilteredUsers(filtered)
  }, [users, searchQuery, roleFilter])

  const handleEditUser = (user: User) => {
    setEditingUser(user)
    setEditForm({
      nome: user.nome,
      telefone: user.telefone || "",
      role: user.role,
    })
  }

  const handleSaveUser = async () => {
    if (!editingUser) return

    try {
      setSaving(true)
      const supabase = createClient()

      const { error } = await supabase
        .from("users")
        .update({
          nome: editForm.nome,
          telefone: editForm.telefone || null,
          role: editForm.role,
        })
        .eq("id", editingUser.id)

      if (error) throw error

      addToast({
        type: "success",
        title: "Sucesso",
        message: "Utilizador atualizado com sucesso.",
      })

      setEditingUser(null)
      setEditForm({})
      await loadUsers()
    } catch (error) {
      console.error("Erro ao atualizar utilizador:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível atualizar o utilizador.",
      })
    } finally {
      setSaving(false)
    }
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
      <div>
        <h1 className="text-3xl font-bold text-zinc-50">Gestão de Utilizadores</h1>
        <p className="mt-2 text-zinc-400">Gerir todos os utilizadores da plataforma</p>
      </div>

      {/* Filtros */}
      <div className="grid gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4 sm:grid-cols-2">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <Input
            placeholder="Pesquisar..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
          <option value="all">Todos os Papéis</option>
          <option value="platform_admin">Administrador</option>
          <option value="tenant_user">Utilizador</option>
        </Select>
      </div>

      {/* Lista */}
      <div className="grid gap-4">
        {filteredUsers.length === 0 ? (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-12 text-center">
            <Users className="mx-auto h-12 w-12 text-zinc-600" />
            <p className="mt-4 text-zinc-400">Nenhum utilizador encontrado</p>
          </div>
        ) : (
          filteredUsers.map((user) => (
            <div
              key={user.id}
              className="rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6 backdrop-blur-md"
            >
              {editingUser?.id === user.id ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-zinc-50">Editar Utilizador</h3>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setEditingUser(null)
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
                        placeholder="Nome completo"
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
                      <label className="mb-2 block text-sm font-medium text-zinc-300">Papel</label>
                      <Select
                        value={editForm.role || "tenant_user"}
                        onChange={(e) => setEditForm({ ...editForm, role: e.target.value as "platform_admin" | "tenant_user" })}
                      >
                        <option value="tenant_user">Utilizador</option>
                        <option value="platform_admin">Administrador</option>
                      </Select>
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-medium text-zinc-300">Email</label>
                      <Input value={user.email} disabled className="bg-zinc-800/50" />
                      <p className="mt-1 text-xs text-zinc-500">Email não pode ser alterado</p>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setEditingUser(null)
                        setEditForm({})
                      }}
                      disabled={saving}
                    >
                      Cancelar
                    </Button>
                    <Button onClick={handleSaveUser} disabled={saving}>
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
                  <div className="flex items-center gap-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-purple-400/20 to-purple-500/10 border border-purple-400/30">
                      {user.role === "platform_admin" ? (
                        <Shield className="h-6 w-6 text-purple-400" />
                      ) : (
                        <UserIcon className="h-6 w-6 text-purple-400" />
                      )}
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-zinc-50">{user.nome}</h3>
                      <p className="text-sm text-zinc-400">{user.email}</p>
                      {user.telefone && <p className="text-sm text-zinc-400">{user.telefone}</p>}
                      <div className="mt-1 flex items-center gap-2">
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-xs",
                            user.role === "platform_admin"
                              ? "bg-purple-400/10 text-purple-400"
                              : "bg-blue-400/10 text-blue-400"
                          )}
                        >
                          {user.role === "platform_admin" ? "Administrador" : "Utilizador"}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-xs text-zinc-500">
                      {user.last_login_at
                        ? `Último login: ${new Date(user.last_login_at).toLocaleDateString("pt-PT")}`
                        : "Nunca fez login"}
                    </div>
                    <Button
                      variant="outline"
                      onClick={() => handleEditUser(user)}
                      className="border-zinc-700 hover:border-blue-400 hover:text-blue-400"
                      title="Editar utilizador"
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
