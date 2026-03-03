"use client"

import { useEffect, useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useToast } from "@/components/ui/toast"
import { hasFeature, getUpgradeMessage } from "@/lib/plan-validation"
import {
  Link2,
  Plus,
  Edit,
  Trash2,
  Loader2,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Calendar,
  MessageSquare,
} from "lucide-react"

interface Integration {
  id: string
  tipo: string
  nome: string
  ativo: boolean
  ultima_sincronizacao?: string
  config?: Record<string, any>
}

const integrationTypes = [
  { value: "google_calendar", label: "Google Calendar", icon: Calendar },
  { value: "outlook_calendar", label: "Outlook Calendar", icon: Calendar },
  { value: "apple_calendar", label: "Apple Calendar", icon: Calendar },
  { value: "whatsapp_business", label: "WhatsApp Business", icon: MessageSquare },
  { value: "instagram", label: "Instagram", icon: MessageSquare },
  { value: "facebook", label: "Facebook", icon: MessageSquare },
]

export default function IntegrationsPage() {
  const router = useRouter()
  const { addToast } = useToast()
  const [loading, setLoading] = useState(true)
  const [integrations, setIntegrations] = useState<Integration[]>([])
  const [plan, setPlan] = useState<string>("basic")
  const [showModal, setShowModal] = useState(false)
  const [selectedIntegration, setSelectedIntegration] = useState<Integration | null>(null)

  const [formData, setFormData] = useState({
    tipo: "google_calendar",
    nome: "",
    config: {} as Record<string, any>,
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
      if (!hasFeature(tenant?.plano as any || "basic", "integrations")) {
        addToast({
          type: "warning",
          title: "Funcionalidade Indisponível",
          message: getUpgradeMessage(tenant?.plano as any || "basic", "integrations"),
        })
        router.push("/dashboard/settings")
        return
      }

      // Buscar integrações
      const { data: integrationsData } = await supabase
        .from("integrations")
        .select("*")
        .eq("tenant_id", tenantUser.tenant_id)
        .is("deleted_at", null)
        .order("created_at", { ascending: false })

      setIntegrations((integrationsData || []) as Integration[])
    } catch (error) {
      console.error("Erro ao carregar:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível carregar as integrações.",
      })
    } finally {
      setLoading(false)
    }
  }, [router, addToast])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleConnect = async (tipo: string) => {
    try {
      if (tipo === "google_calendar") {
        // Redirecionar para autenticação Google
        window.location.href = "/api/integrations/google/auth"
      } else if (tipo === "whatsapp_business") {
        // Mostrar modal para configurar WhatsApp
        setFormData({
          tipo: "whatsapp_business",
          nome: "WhatsApp Business",
          config: {},
        })
        setShowModal(true)
        setSelectedIntegration(null)
      } else {
        addToast({
          type: "info",
          title: "Em Desenvolvimento",
          message: `A integração com ${integrationTypes.find((i) => i.value === tipo)?.label} será implementada em breve.`,
        })
      }
    } catch (error) {
      console.error("Erro ao conectar:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível conectar a integração.",
      })
    }
  }

  const handleWhatsAppSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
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
        addToast({
          type: "error",
          title: "Erro",
          message: "Tenant não encontrado.",
        })
        return
      }

      const formDataObj = new FormData(e.target as HTMLFormElement)
      const apiKey = formDataObj.get("api_key") as string
      const phoneNumberId = formDataObj.get("phone_number_id") as string
      const businessAccountId = formDataObj.get("business_account_id") as string

      if (!apiKey || !phoneNumberId) {
        addToast({
          type: "error",
          title: "Erro",
          message: "API Key e Phone Number ID são obrigatórios.",
        })
        return
      }

      // Verificar se já existe
      const { data: existing } = await supabase
        .from("integrations")
        .select("id")
        .eq("tenant_id", tenantUser.tenant_id)
        .eq("tipo", "whatsapp_business")
        .is("deleted_at", null)
        .maybeSingle()

      if (existing) {
        await supabase
          .from("integrations")
          .update({
            credentials: {
              api_key: apiKey,
              phone_number_id: phoneNumberId,
              business_account_id: businessAccountId || undefined,
            },
            ativo: true,
            ultima_sincronizacao: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq("id", existing.id)
      } else {
        await supabase.from("integrations").insert({
          tenant_id: tenantUser.tenant_id,
          tipo: "whatsapp_business",
          nome: "WhatsApp Business",
          credentials: {
            api_key: apiKey,
            phone_number_id: phoneNumberId,
            business_account_id: businessAccountId || undefined,
          },
          ativo: true,
          ultima_sincronizacao: new Date().toISOString(),
        })
      }

      addToast({
        type: "success",
        title: "Sucesso",
        message: "WhatsApp Business conectado com sucesso!",
      })

      setShowModal(false)
      loadData()
    } catch (error) {
      console.error("Erro:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível conectar o WhatsApp.",
      })
    }
  }

  const toggleActive = async (id: string, currentStatus: boolean) => {
    try {
      const supabase = createClient()
      const { error } = await supabase
        .from("integrations")
        .update({ ativo: !currentStatus })
        .eq("id", id)

      if (error) throw error

      addToast({
        type: "success",
        title: "Sucesso",
        message: `Integração ${!currentStatus ? "ativada" : "desativada"}.`,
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

  if (!hasFeature(plan as any, "integrations")) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <AlertCircle className="mx-auto h-12 w-12 text-yellow-400" />
          <h2 className="mt-4 text-2xl font-semibold text-zinc-50">Funcionalidade Indisponível</h2>
          <p className="mt-2 text-zinc-400">{getUpgradeMessage(plan as any, "integrations")}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-7xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-zinc-50">Integrações</h1>
        <p className="mt-2 text-sm text-zinc-400">
          Conecte a sua barbearia com serviços externos
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {integrationTypes.map((integrationType) => {
          const existing = integrations.find((i) => i.tipo === integrationType.value)
          const Icon = integrationType.icon

          return (
            <div
              key={integrationType.value}
              className="rounded-xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6"
            >
              <div className="mb-4 flex items-center gap-3">
                <Icon className="h-6 w-6 text-amber-400" />
                <h3 className="text-lg font-semibold text-zinc-50">{integrationType.label}</h3>
              </div>
              {existing ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    {existing.ativo ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <XCircle className="h-4 w-4 text-zinc-400" />
                    )}
                    <span className={`text-sm ${existing.ativo ? "text-emerald-400" : "text-zinc-400"}`}>
                      {existing.ativo ? "Conectado" : "Desconectado"}
                    </span>
                  </div>
                  {existing.ultima_sincronizacao && (
                    <p className="text-xs text-zinc-500">
                      Última sincronização: {new Date(existing.ultima_sincronizacao).toLocaleString("pt-PT")}
                    </p>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => toggleActive(existing.id, existing.ativo)}
                    className="w-full border-zinc-700"
                  >
                    {existing.ativo ? "Desconectar" : "Conectar"}
                  </Button>
                </div>
              ) : (
                <Button
                  onClick={() => handleConnect(integrationType.value)}
                  className="w-full rounded-full bg-amber-400 text-zinc-950"
                >
                  Conectar
                </Button>
              )}
            </div>
          )
        })}
      </div>

      {/* Modal WhatsApp */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="relative w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-xl">
            <h2 className="mb-4 text-xl font-semibold text-zinc-50">Configurar WhatsApp Business</h2>
            <form onSubmit={handleWhatsAppSubmit} className="space-y-4">
              <div>
                <label className="mb-2 block text-sm font-medium text-zinc-300">
                  API Key (Token de Acesso)
                </label>
                <Input
                  name="api_key"
                  type="password"
                  required
                  placeholder="EAAxxxxxxxxxxxx"
                  className="bg-zinc-800 text-zinc-50"
                />
                <p className="mt-1 text-xs text-zinc-500">
                  Obtenha no Facebook Developers > WhatsApp > API Setup
                </p>
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium text-zinc-300">
                  Phone Number ID
                </label>
                <Input
                  name="phone_number_id"
                  required
                  placeholder="123456789012345"
                  className="bg-zinc-800 text-zinc-50"
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium text-zinc-300">
                  Business Account ID (Opcional)
                </label>
                <Input
                  name="business_account_id"
                  placeholder="123456789012345"
                  className="bg-zinc-800 text-zinc-50"
                />
              </div>
              <div className="flex gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowModal(false)}
                  className="flex-1 border-zinc-700"
                >
                  Cancelar
                </Button>
                <Button type="submit" className="flex-1 rounded-full bg-amber-400 text-zinc-950">
                  Conectar
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

