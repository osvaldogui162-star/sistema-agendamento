"use client"

import { useEffect, useState, useCallback } from "react"
import { createClient } from "@/lib/supabase/client"
import { useToast } from "@/components/ui/toast"
import { FileText, Search, Loader2 } from "lucide-react"
import { Input } from "@/components/ui/input"

interface AuditLog {
  id: string
  tenant_id: string | null
  user_id: string | null
  acao: string
  tabela: string
  registro_id: string | null
  dados_antes: any
  dados_depois: any
  created_at: string
  user?: {
    nome: string
    email: string
  }
  tenant?: {
    nome: string
  }
}

export default function AdminAuditLogsPage() {
  const { addToast } = useToast()
  const [loading, setLoading] = useState(true)
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [filteredLogs, setFilteredLogs] = useState<AuditLog[]>([])
  const [searchQuery, setSearchQuery] = useState("")

  const loadLogs = useCallback(async () => {
    try {
      setLoading(true)
      const supabase = createClient()

      const { data, error } = await supabase
        .from("audit_log")
        .select(`
          *,
          user:users!audit_log_user_id_fkey(nome, email),
          tenant:tenants!audit_log_tenant_id_fkey(nome)
        `)
        .order("created_at", { ascending: false })
        .limit(100)

      if (error) throw error

      setLogs(data || [])
      setFilteredLogs(data || [])
    } catch (error) {
      console.error("Erro ao carregar logs:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível carregar os logs de auditoria.",
      })
    } finally {
      setLoading(false)
    }
  }, [addToast])

  useEffect(() => {
    loadLogs()
  }, [loadLogs])

  useEffect(() => {
    let filtered = [...logs]

    if (searchQuery) {
      filtered = filtered.filter(
        (l) =>
          l.acao.toLowerCase().includes(searchQuery.toLowerCase()) ||
          l.tabela.toLowerCase().includes(searchQuery.toLowerCase()) ||
          l.user?.nome.toLowerCase().includes(searchQuery.toLowerCase()) ||
          l.tenant?.nome.toLowerCase().includes(searchQuery.toLowerCase())
      )
    }

    setFilteredLogs(filtered)
  }, [logs, searchQuery])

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
        <h1 className="text-3xl font-bold text-zinc-50">Logs de Auditoria</h1>
        <p className="mt-2 text-zinc-400">Registo de todas as ações na plataforma</p>
      </div>

      {/* Filtro */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <Input
            placeholder="Pesquisar por ação, tabela, utilizador..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      {/* Lista */}
      <div className="space-y-4">
        {filteredLogs.length === 0 ? (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-12 text-center">
            <FileText className="mx-auto h-12 w-12 text-zinc-600" />
            <p className="mt-4 text-zinc-400">Nenhum log encontrado</p>
          </div>
        ) : (
          filteredLogs.map((log) => (
            <div
              key={log.id}
              className="rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6 backdrop-blur-md"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-400/20 to-blue-500/10 border border-blue-400/30">
                      <FileText className="h-5 w-5 text-blue-400" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-zinc-50">
                        {log.acao} em {log.tabela}
                      </h3>
                      <p className="text-sm text-zinc-400">
                        {log.user?.nome || "Sistema"} • {log.tenant?.nome || "N/A"}
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 text-xs text-zinc-500">
                    {new Date(log.created_at).toLocaleString("pt-PT")}
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

