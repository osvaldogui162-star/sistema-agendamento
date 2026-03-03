"use client"

import { useEffect, useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/components/ui/toast"
import { hasFeature, getUpgradeMessage } from "@/lib/plan-validation"
import {
  Key,
  Webhook,
  Plus,
  Edit,
  Trash2,
  Copy,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from "lucide-react"

interface ApiKey {
  id: string
  nome: string
  prefix: string
  ativo: boolean
  ultimo_uso?: string
  created_at: string
}

interface Webhook {
  id: string
  nome: string
  url: string
  eventos: string[]
  ativo: boolean
  total_requests: number
  sucesso_requests: number
  falha_requests: number
  ultima_requisicao?: string
}

const webhookEvents = [
  "appointment.created",
  "appointment.updated",
  "appointment.cancelled",
  "appointment.completed",
  "client.created",
  "client.updated",
]

export default function ApiWebhooksPage() {
  const router = useRouter()
  const { addToast } = useToast()
  const [loading, setLoading] = useState(true)
  const [apiKeys, setApiKeys] = useState<ApiKey[]>([])
  const [webhooks, setWebhooks] = useState<Webhook[]>([])
  const [plan, setPlan] = useState<string>("basic")
  const [showApiKeyModal, setShowApiKeyModal] = useState(false)
  const [showWebhookModal, setShowWebhookModal] = useState(false)
  const [selectedWebhook, setSelectedWebhook] = useState<Webhook | null>(null)

  const [webhookForm, setWebhookForm] = useState({
    nome: "",
    url: "",
    eventos: [] as string[],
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
      if (!hasFeature(tenant?.plano as any || "basic", "api_access")) {
        addToast({
          type: "warning",
          title: "Funcionalidade Indisponível",
          message: getUpgradeMessage(tenant?.plano as any || "basic", "api_access"),
        })
        router.push("/dashboard/settings")
        return
      }

      // Buscar API keys
      const { data: keysData } = await supabase
        .from("api_keys")
        .select("*")
        .eq("tenant_id", tenantUser.tenant_id)
        .is("deleted_at", null)
        .order("created_at", { ascending: false })

      setApiKeys((keysData || []) as ApiKey[])

      // Buscar webhooks
      const { data: webhooksData } = await supabase
        .from("webhooks")
        .select("*")
        .eq("tenant_id", tenantUser.tenant_id)
        .is("deleted_at", null)
        .order("created_at", { ascending: false })

      setWebhooks((webhooksData || []) as Webhook[])
    } catch (error) {
      console.error("Erro ao carregar:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível carregar os dados.",
      })
    } finally {
      setLoading(false)
    }
  }, [router, addToast])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleCreateApiKey = async () => {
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

      // Gerar chave de API
      const prefix = "sk_live_"
      const randomKey = Array.from(crypto.getRandomValues(new Uint8Array(32)))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("")
      const fullKey = prefix + randomKey

      // Hash da chave (SHA-256)
      const encoder = new TextEncoder()
      const data = encoder.encode(fullKey)
      const hashBuffer = await crypto.subtle.digest("SHA-256", data)
      const hashArray = Array.from(new Uint8Array(hashBuffer))
      const keyHash = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("")

      const { error } = await supabase.from("api_keys").insert([
        {
          tenant_id: tenantUser.tenant_id,
          nome: `API Key ${new Date().toLocaleDateString()}`,
          key_hash: keyHash,
          prefix,
          created_by: user.id,
        },
      ])

      if (error) throw error

      // Mostrar chave apenas uma vez
      addToast({
        type: "success",
        title: "Chave Criada",
        message: `Sua chave de API: ${fullKey.substring(0, 20)}... (copie agora, não será mostrada novamente)`,
      })

      loadData()
    } catch (error) {
      console.error("Erro:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível criar a chave de API.",
      })
    }
  }

  const handleSaveWebhook = async () => {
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

      const webhookData = {
        tenant_id: tenantUser.tenant_id,
        nome: webhookForm.nome,
        url: webhookForm.url,
        eventos: webhookForm.eventos,
        metodo: "POST",
        created_by: user.id,
      }

      if (selectedWebhook) {
        const { error } = await supabase
          .from("webhooks")
          .update(webhookData)
          .eq("id", selectedWebhook.id)

        if (error) throw error
        addToast({
          type: "success",
          title: "Sucesso",
          message: "Webhook atualizado.",
        })
      } else {
        const { error } = await supabase.from("webhooks").insert([webhookData])

        if (error) throw error
        addToast({
          type: "success",
          title: "Sucesso",
          message: "Webhook criado.",
        })
      }

      setShowWebhookModal(false)
      setSelectedWebhook(null)
      setWebhookForm({ nome: "", url: "", eventos: [] })
      loadData()
    } catch (error) {
      console.error("Erro:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível salvar o webhook.",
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

  if (!hasFeature(plan as any, "api_access")) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <AlertCircle className="mx-auto h-12 w-12 text-yellow-400" />
          <h2 className="mt-4 text-2xl font-semibold text-zinc-50">Funcionalidade Indisponível</h2>
          <p className="mt-2 text-zinc-400">{getUpgradeMessage(plan as any, "api_access")}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-7xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-zinc-50">API & Webhooks</h1>
        <p className="mt-2 text-sm text-zinc-400">
          Gerencie chaves de API e webhooks para integrações
        </p>
      </div>

      {/* API Keys */}
      <div className="mb-8">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-semibold text-zinc-50 flex items-center gap-2">
            <Key className="h-5 w-5 text-amber-400" />
            Chaves de API
          </h2>
          <Button
            onClick={handleCreateApiKey}
            className="rounded-full bg-amber-400 text-zinc-950"
          >
            <Plus className="mr-2 h-4 w-4" />
            Nova Chave
          </Button>
        </div>
        <div className="space-y-4">
          {apiKeys.map((key) => (
            <div
              key={key.id}
              className="rounded-xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-4"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-semibold text-zinc-50">{key.nome}</p>
                  <p className="text-sm text-zinc-400">{key.prefix}••••••••</p>
                </div>
                <div className="flex items-center gap-2">
                  {key.ativo ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <AlertCircle className="h-4 w-4 text-zinc-400" />
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Webhooks */}
      <div>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-semibold text-zinc-50 flex items-center gap-2">
            <Webhook className="h-5 w-5 text-amber-400" />
            Webhooks
          </h2>
          <Button
            onClick={() => {
              setSelectedWebhook(null)
              setWebhookForm({ nome: "", url: "", eventos: [] })
              setShowWebhookModal(true)
            }}
            className="rounded-full bg-amber-400 text-zinc-950"
          >
            <Plus className="mr-2 h-4 w-4" />
            Novo Webhook
          </Button>
        </div>
        <div className="space-y-4">
          {webhooks.map((webhook) => (
            <div
              key={webhook.id}
              className="rounded-xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-zinc-50">{webhook.nome}</h3>
                  <p className="text-sm text-zinc-400">{webhook.url}</p>
                  <div className="mt-4 grid grid-cols-3 gap-4">
                    <div>
                      <p className="text-xs text-zinc-400">Total</p>
                      <p className="text-sm font-semibold text-zinc-50">{webhook.total_requests}</p>
                    </div>
                    <div>
                      <p className="text-xs text-zinc-400">Sucesso</p>
                      <p className="text-sm font-semibold text-emerald-400">{webhook.sucesso_requests}</p>
                    </div>
                    <div>
                      <p className="text-xs text-zinc-400">Falhas</p>
                      <p className="text-sm font-semibold text-red-400">{webhook.falha_requests}</p>
                    </div>
                  </div>
                </div>
                <div className="ml-4 flex flex-col gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSelectedWebhook(webhook)
                      setWebhookForm({
                        nome: webhook.nome,
                        url: webhook.url,
                        eventos: webhook.eventos,
                      })
                      setShowWebhookModal(true)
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
      </div>

      {/* Modal Webhook */}
      {showWebhookModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900/95 to-zinc-800/90 p-6">
            <h2 className="mb-6 text-2xl font-semibold text-zinc-50">
              {selectedWebhook ? "Editar Webhook" : "Novo Webhook"}
            </h2>
            <div className="space-y-4">
              <div>
                <label className="mb-2 block text-sm font-semibold text-zinc-300">Nome *</label>
                <Input
                  value={webhookForm.nome}
                  onChange={(e) => setWebhookForm({ ...webhookForm, nome: e.target.value })}
                  className="bg-zinc-800/50 border-zinc-700"
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-zinc-300">URL *</label>
                <Input
                  value={webhookForm.url}
                  onChange={(e) => setWebhookForm({ ...webhookForm, url: e.target.value })}
                  className="bg-zinc-800/50 border-zinc-700"
                  placeholder="https://exemplo.com/webhook"
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-zinc-300">Eventos *</label>
                <div className="space-y-2">
                  {webhookEvents.map((event) => (
                    <label key={event} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={webhookForm.eventos.includes(event)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setWebhookForm({
                              ...webhookForm,
                              eventos: [...webhookForm.eventos, event],
                            })
                          } else {
                            setWebhookForm({
                              ...webhookForm,
                              eventos: webhookForm.eventos.filter((e) => e !== event),
                            })
                          }
                        }}
                        className="h-4 w-4 rounded border-zinc-700 bg-zinc-800 text-amber-400"
                      />
                      <span className="text-sm text-zinc-300">{event}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
            <div className="mt-6 flex gap-3">
              <Button
                variant="outline"
                onClick={() => {
                  setShowWebhookModal(false)
                  setSelectedWebhook(null)
                }}
                className="flex-1 border-zinc-700"
              >
                Cancelar
              </Button>
              <Button onClick={handleSaveWebhook} className="flex-1 rounded-full bg-amber-400 text-zinc-950">
                Salvar
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

