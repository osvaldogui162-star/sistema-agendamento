"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { useToast } from "@/components/ui/toast"
import { AlertCircle, CheckCircle2, Loader2, Calendar, X } from "lucide-react"

interface Warning {
  id: string
  tipo: "payment_failed" | "subscription_expiring" | "trial_ending" | "limit_reached"
  mensagem: string
  data_aviso: string
  data_limite: string | null
  lida: boolean
  dados: any
}

export default function WarningsPage() {
  const router = useRouter()
  const { addToast } = useToast()
  const [loading, setLoading] = useState(true)
  const [warnings, setWarnings] = useState<Warning[]>([])

  useEffect(() => {
    loadWarnings()
  }, [])

  const loadWarnings = async () => {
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

      const { data: warningsData } = await supabase
        .from("subscription_warnings")
        .select("*")
        .eq("tenant_id", tenantUser.tenant_id)
        .is("deleted_at", null)
        .eq("lida", false)
        .order("data_aviso", { ascending: false })

      if (warningsData) {
        setWarnings(warningsData as Warning[])
      }
    } catch (error) {
      console.error("Erro ao carregar avisos:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível carregar os avisos",
      })
    } finally {
      setLoading(false)
    }
  }

  const markAsRead = async (warningId: string) => {
    try {
      const supabase = createClient()
      await supabase
        .from("subscription_warnings")
        .update({
          lida: true,
          lida_at: new Date().toISOString(),
        })
        .eq("id", warningId)

      setWarnings(warnings.filter((w) => w.id !== warningId))
      addToast({
        type: "success",
        title: "Aviso marcado como lido",
        message: "",
      })
    } catch (error) {
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível marcar o aviso como lido",
      })
    }
  }

  const getWarningIcon = (tipo: Warning["tipo"]) => {
    switch (tipo) {
      case "payment_failed":
      case "subscription_expiring":
        return <AlertCircle className="h-5 w-5 text-red-400" />
      case "trial_ending":
        return <Calendar className="h-5 w-5 text-amber-400" />
      case "limit_reached":
        return <AlertCircle className="h-5 w-5 text-orange-400" />
      default:
        return <AlertCircle className="h-5 w-5 text-zinc-400" />
    }
  }

  const getWarningColor = (tipo: Warning["tipo"]) => {
    switch (tipo) {
      case "payment_failed":
      case "subscription_expiring":
        return "border-red-500/30 bg-red-950/20"
      case "trial_ending":
        return "border-amber-500/30 bg-amber-950/20"
      case "limit_reached":
        return "border-orange-500/30 bg-orange-950/20"
      default:
        return "border-zinc-800 bg-zinc-900/50"
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-amber-400" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-zinc-50">Avisos de Subscrição</h1>
        <p className="mt-2 text-zinc-400">Avisos importantes sobre a tua subscrição e funcionalidades</p>
      </div>

      {warnings.length === 0 ? (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-12 text-center">
          <CheckCircle2 className="h-12 w-12 text-emerald-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-zinc-50 mb-2">Sem avisos pendentes</h3>
          <p className="text-sm text-zinc-400">Tudo está a funcionar corretamente!</p>
        </div>
      ) : (
        <div className="space-y-4">
          {warnings.map((warning) => (
            <div
              key={warning.id}
              className={`rounded-xl border p-6 ${getWarningColor(warning.tipo)}`}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-4 flex-1">
                  {getWarningIcon(warning.tipo)}
                  <div className="flex-1">
                    <h3 className="font-semibold text-zinc-50 mb-2">{warning.mensagem}</h3>
                    <div className="flex items-center gap-4 text-sm text-zinc-400">
                      <span className="flex items-center gap-1">
                        <Calendar className="h-4 w-4" />
                        {new Date(warning.data_aviso).toLocaleDateString("pt-PT", {
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                      {warning.data_limite && (
                        <span className="flex items-center gap-1">
                          <AlertCircle className="h-4 w-4" />
                          Limite: {new Date(warning.data_limite).toLocaleDateString("pt-PT")}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <Button
                  onClick={() => markAsRead(warning.id)}
                  variant="outline"
                  className="shrink-0 border-zinc-700 text-zinc-300 hover:border-amber-400 hover:text-amber-300"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

