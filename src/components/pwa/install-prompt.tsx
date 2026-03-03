"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Download, X } from "lucide-react"
import { useToast } from "@/components/ui/toast"

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>
}

export function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [showPrompt, setShowPrompt] = useState(false)
  const { addToast } = useToast()

  useEffect(() => {
    // Verificar se já está instalado
    if (window.matchMedia("(display-mode: standalone)").matches) {
      return
    }

    // Escutar evento beforeinstallprompt
    const handler = (e: Event) => {
      e.preventDefault()
      setDeferredPrompt(e as BeforeInstallPromptEvent)
      setShowPrompt(true)
    }

    window.addEventListener("beforeinstallprompt", handler)

    // Verificar se já foi instalado anteriormente (localStorage)
    const wasInstalled = localStorage.getItem("pwa-installed")
    if (wasInstalled) {
      setShowPrompt(false)
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handler)
    }
  }, [])

  const handleInstall = async () => {
    if (!deferredPrompt) {
      return
    }

    try {
      // Mostrar prompt de instalação
      await deferredPrompt.prompt()

      // Aguardar escolha do utilizador
      const { outcome } = await deferredPrompt.userChoice

      if (outcome === "accepted") {
        addToast({
          type: "success",
          title: "Instalação iniciada",
          message: "A aplicação está a ser instalada...",
        })
        localStorage.setItem("pwa-installed", "true")
      } else {
        addToast({
          type: "info",
          title: "Instalação cancelada",
          message: "Podes instalar a aplicação mais tarde.",
        })
      }

      setDeferredPrompt(null)
      setShowPrompt(false)
    } catch (error) {
      console.error("Erro ao instalar PWA:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível instalar a aplicação.",
      })
    }
  }

  const handleDismiss = () => {
    setShowPrompt(false)
    // Não mostrar novamente por 7 dias
    localStorage.setItem("pwa-prompt-dismissed", Date.now().toString())
  }

  // Verificar se foi dispensado recentemente
  useEffect(() => {
    const dismissed = localStorage.getItem("pwa-prompt-dismissed")
    if (dismissed) {
      const dismissedTime = parseInt(dismissed, 10)
      const daysSinceDismissed = (Date.now() - dismissedTime) / (1000 * 60 * 60 * 24)
      if (daysSinceDismissed < 7) {
        setShowPrompt(false)
      }
    }
  }, [])

  if (!showPrompt || !deferredPrompt) {
    return null
  }

  return (
    <div className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-md animate__animated animate__fadeInUp">
      <div className="rounded-2xl border border-amber-400/30 bg-gradient-to-br from-zinc-900/95 to-zinc-800/95 p-4 shadow-[0_20px_50px_rgba(0,0,0,0.8)] backdrop-blur-md">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-400/20">
            <Download className="h-5 w-5 text-amber-400" />
          </div>
          <div className="flex-1">
            <h3 className="mb-1 text-sm font-semibold text-zinc-50">
              Instalar Barbers Platform
            </h3>
            <p className="mb-3 text-xs leading-relaxed text-zinc-400">
              Instala a aplicação no teu dispositivo para acesso rápido e funcionalidades offline.
            </p>
            <div className="flex gap-2">
              <Button
                onClick={handleInstall}
                className="flex-1 rounded-full bg-amber-400 px-4 py-2 text-xs font-semibold uppercase tracking-[0.15em] text-zinc-950 shadow-[0_8px_24px_rgba(250,204,21,0.4)] transition-all duration-300 hover:bg-amber-300"
              >
                Instalar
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

