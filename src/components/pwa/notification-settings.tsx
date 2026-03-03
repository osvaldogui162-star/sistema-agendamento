"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Bell, BellOff, CheckCircle2, XCircle } from "lucide-react"
import { useToast } from "@/components/ui/toast"
import {
  requestNotificationPermission,
  subscribeToPushNotifications,
  unsubscribeFromPushNotifications,
} from "@/lib/pwa/notifications"

export function NotificationSettings() {
  const [permission, setPermission] = useState<NotificationPermission>("default")
  const [isSubscribed, setIsSubscribed] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const { addToast } = useToast()

  useEffect(() => {
    // Verificar permissão atual
    if ("Notification" in window) {
      setPermission(Notification.permission)
    }

    // Verificar se já está subscrito
    checkSubscriptionStatus()
  }, [])

  const checkSubscriptionStatus = async () => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      return
    }

    try {
      const registration = await navigator.serviceWorker.ready
      const subscription = await registration.pushManager.getSubscription()
      setIsSubscribed(!!subscription)
    } catch (error) {
      console.error("Erro ao verificar subscrição:", error)
    }
  }

  const handleEnableNotifications = async () => {
    setIsLoading(true)

    try {
      const newPermission = await requestNotificationPermission()

      if (newPermission === "granted") {
        setPermission("granted")
        addToast({
          type: "success",
          title: "Notificações ativadas",
          message: "Vais receber notificações sobre agendamentos e atualizações.",
        })

        // Se tiveres um server key configurado, podes subscrever aqui
        // const serverKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
        // if (serverKey) {
        //   await subscribeToPushNotifications(serverKey)
        //   setIsSubscribed(true)
        // }
      } else if (newPermission === "denied") {
        setPermission("denied")
        addToast({
          type: "error",
          title: "Permissão negada",
          message: "As notificações foram bloqueadas. Podes ativá-las nas definições do navegador.",
        })
      } else {
        setPermission("default")
      }
    } catch (error) {
      console.error("Erro ao ativar notificações:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível ativar as notificações.",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleDisableNotifications = async () => {
    setIsLoading(true)

    try {
      await unsubscribeFromPushNotifications()
      setIsSubscribed(false)
      addToast({
        type: "info",
        title: "Notificações desativadas",
        message: "Já não vais receber notificações push.",
      })
    } catch (error) {
      console.error("Erro ao desativar notificações:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível desativar as notificações.",
      })
    } finally {
      setIsLoading(false)
    }
  }

  if (!("Notification" in window)) {
    return (
      <div className="rounded-2xl border border-zinc-800/50 bg-zinc-900/40 p-4">
        <div className="flex items-center gap-3">
          <XCircle className="h-5 w-5 text-zinc-500" />
          <div>
            <p className="text-sm font-semibold text-zinc-300">
              Notificações não suportadas
            </p>
            <p className="text-xs text-zinc-500">
              O teu navegador não suporta notificações.
            </p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="rounded-2xl border border-zinc-800/50 bg-zinc-900/40 p-6">
      <div className="mb-4 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/20">
          <Bell className="h-5 w-5 text-amber-400" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-zinc-50">Notificações Push</h3>
          <p className="text-xs text-zinc-400">
            Recebe notificações sobre agendamentos e atualizações
          </p>
        </div>
      </div>

      <div className="space-y-3">
        {permission === "granted" ? (
          <>
            <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              <span className="text-sm text-emerald-400">Notificações ativadas</span>
            </div>
            {isSubscribed && (
              <Button
                onClick={handleDisableNotifications}
                disabled={isLoading}
                variant="outline"
                className="w-full rounded-full border-zinc-700/80 bg-transparent text-zinc-300 hover:border-red-500/50 hover:bg-red-500/10 hover:text-red-400"
              >
                <BellOff className="mr-2 h-4 w-4" />
                Desativar Notificações
              </Button>
            )}
          </>
        ) : permission === "denied" ? (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3">
            <div className="flex items-center gap-2">
              <XCircle className="h-4 w-4 text-red-400" />
              <span className="text-sm text-red-400">
                Notificações bloqueadas. Ativa nas definições do navegador.
              </span>
            </div>
          </div>
        ) : (
          <Button
            onClick={handleEnableNotifications}
            disabled={isLoading}
            className="w-full rounded-full bg-amber-400 px-4 py-2 text-xs font-semibold uppercase tracking-[0.15em] text-zinc-950 shadow-[0_8px_24px_rgba(250,204,21,0.4)] transition-all duration-300 hover:bg-amber-300 disabled:opacity-60"
          >
            <Bell className="mr-2 h-4 w-4" />
            {isLoading ? "A processar..." : "Ativar Notificações"}
          </Button>
        )}
      </div>
    </div>
  )
}

