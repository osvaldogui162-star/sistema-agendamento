"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { RefreshCw, X } from "lucide-react"
import { useToast } from "@/components/ui/toast"

export function UpdatePrompt() {
  const [showPrompt, setShowPrompt] = useState(false)
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null)
  const { addToast } = useToast()

  useEffect(() => {
    // Escutar evento de atualização do Service Worker
    const handler = (event: CustomEvent) => {
      setRegistration(event.detail.registration)
      setShowPrompt(true)
    }

    window.addEventListener("sw-update", handler as EventListener)

    return () => {
      window.removeEventListener("sw-update", handler as EventListener)
    }
  }, [])

  const handleUpdate = () => {
    if (!registration || !registration.waiting) {
      return
    }

    // Enviar mensagem para o Service Worker para pular a espera
    registration.waiting.postMessage({ type: "SKIP_WAITING" })

    // Recarregar página após atualização
    window.location.reload()
  }

  const handleDismiss = () => {
    setShowPrompt(false)
  }

  if (!showPrompt) {
    return null
  }

  return (
    <div className="fixed top-4 left-4 right-4 z-50 mx-auto max-w-md animate__animated animate__fadeInDown">
      <div className="rounded-2xl border border-amber-400/30 bg-gradient-to-br from-zinc-900/95 to-zinc-800/95 p-4 shadow-[0_20px_50px_rgba(0,0,0,0.8)] backdrop-blur-md">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-400/20">
            <RefreshCw className="h-5 w-5 text-amber-400" />
          </div>
          <div className="flex-1">
            <h3 className="mb-1 text-sm font-semibold text-zinc-50">
              Nova versão disponível
            </h3>
            <p className="mb-3 text-xs leading-relaxed text-zinc-400">
              Uma nova versão da aplicação está disponível. Atualiza para teres as últimas funcionalidades.
            </p>
            <div className="flex gap-2">
              <Button
                onClick={handleUpdate}
                className="flex-1 rounded-full bg-amber-400 px-4 py-2 text-xs font-semibold uppercase tracking-[0.15em] text-zinc-950 shadow-[0_8px_24px_rgba(250,204,21,0.4)] transition-all duration-300 hover:bg-amber-300"
              >
                Atualizar agora
              </Button>
              <Button
                onClick={handleDismiss}
                variant="outline"
                className="rounded-full border-zinc-700/80 bg-transparent px-3 py-2 text-xs text-zinc-400 hover:border-zinc-600 hover:text-zinc-300"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

