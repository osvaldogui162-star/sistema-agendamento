"use client"

import { Button } from "@/components/ui/button"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import {
  WifiOff,
  RefreshCw,
  Home,
  AlertCircle,
  CheckCircle2,
  Loader2,
} from "lucide-react"

export default function OfflinePage() {
  const router = useRouter()
  const [isOnline, setIsOnline] = useState(false)
  const [isChecking, setIsChecking] = useState(false)

  useEffect(() => {
    // Verificar status inicial
    setIsOnline(navigator.onLine)

    // Listeners para mudanças de conexão
    const handleOnline = () => {
      setIsOnline(true)
      setIsChecking(false)
    }

    const handleOffline = () => {
      setIsOnline(false)
      setIsChecking(false)
    }

    window.addEventListener("online", handleOnline)
    window.addEventListener("offline", handleOffline)

    return () => {
      window.removeEventListener("online", handleOnline)
      window.removeEventListener("offline", handleOffline)
    }
  }, [])

  const checkConnection = async () => {
    setIsChecking(true)
    try {
      // Tentar fazer uma requisição simples
      const response = await fetch("/api/health", {
        method: "HEAD",
        cache: "no-store",
      })
      
      if (response.ok) {
        setIsOnline(true)
        // Redirecionar após 1 segundo
        setTimeout(() => {
          router.push("/")
        }, 1000)
      } else {
        setIsOnline(false)
      }
    } catch (error) {
      setIsOnline(false)
    } finally {
      setIsChecking(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-zinc-950 via-zinc-900 to-zinc-950 px-6">
      <div className="mx-auto w-full max-w-2xl text-center">
        {/* Animated Icon */}
        <div className="mb-8 animate__animated animate__fadeInUp">
          <div className="relative inline-block">
            <div className="absolute inset-0 rounded-full bg-amber-400/20 blur-3xl animate-pulse" />
            <div className="relative flex items-center justify-center">
              <div className="flex h-32 w-32 items-center justify-center rounded-full border-2 border-amber-400/30 bg-gradient-to-br from-amber-400/20 to-amber-500/10">
                {isOnline ? (
                  <CheckCircle2 className="h-16 w-16 text-emerald-400 animate__animated animate__zoomIn" />
                ) : (
                  <WifiOff className="h-16 w-16 text-amber-400 animate__animated animate__pulse" />
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Status Indicator */}
        {isOnline ? (
          <div className="mb-6 animate__animated animate__fadeInUp animate__delay-1s">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-4 py-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              <span className="text-sm font-semibold text-emerald-400">
                Conexão Restaurada
              </span>
            </div>
          </div>
        ) : (
          <div className="mb-6 animate__animated animate__fadeInUp animate__delay-1s">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-4 py-2">
              <AlertCircle className="h-4 w-4 text-amber-400" />
              <span className="text-sm font-semibold text-amber-400">
                Sem Conexão à Internet
              </span>
            </div>
          </div>
        )}

        {/* Title */}
        <h1 className="mb-4 text-4xl font-semibold text-zinc-50 animate__animated animate__fadeInUp animate__delay-2s">
          {isOnline ? "Conexão Restaurada!" : "Sem Conexão à Internet"}
        </h1>

        {/* Description */}
        <p className="mb-8 text-lg text-zinc-400 animate__animated animate__fadeInUp animate__delay-3s">
          {isOnline ? (
            <>
              A tua conexão foi restaurada com sucesso.
              <br />
              <span className="text-sm text-zinc-500">
                A redirecionar para a página inicial...
              </span>
            </>
          ) : (
            <>
              Não conseguimos estabelecer uma conexão com a internet.
              <br />
              <span className="text-sm text-zinc-500">
                Verifica a tua conexão e tenta novamente.
              </span>
            </>
          )}
        </p>

        {/* Decorative Elements */}
        <div className="mb-8 flex items-center justify-center gap-2 animate__animated animate__fadeInUp animate__delay-4s">
          <div className="h-px w-16 bg-gradient-to-r from-transparent via-amber-400/30 to-transparent" />
          <div className="h-2 w-2 rounded-full bg-amber-400/50" />
          <div className="h-px w-16 bg-gradient-to-r from-transparent via-amber-400/30 to-transparent" />
        </div>

        {/* Actions */}
        {!isOnline && (
          <div className="flex flex-col gap-4 sm:flex-row sm:justify-center animate__animated animate__fadeInUp animate__delay-5s">
            <Button
              onClick={checkConnection}
              disabled={isChecking}
              className="rounded-full bg-gradient-to-r from-amber-400 to-amber-500 text-zinc-950 text-sm font-semibold uppercase tracking-[0.2em] shadow-[0_18px_40px_rgba(250,204,21,0.4)] hover:from-amber-300 hover:to-amber-400 transition-all duration-300 hover:scale-105 disabled:opacity-60 disabled:hover:scale-100"
            >
              {isChecking ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  A verificar...
                </>
              ) : (
                <>
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Verificar Conexão
                </>
              )}
            </Button>

            <Button
              onClick={() => router.push("/")}
              variant="outline"
              className="rounded-full border-zinc-700/80 bg-transparent text-zinc-300 hover:border-amber-400 hover:bg-amber-400/10 hover:text-amber-400 transition-all duration-300"
            >
              <Home className="mr-2 h-4 w-4" />
              Página Inicial
            </Button>
          </div>
        )}

        {/* Troubleshooting Tips */}
        {!isOnline && (
          <div className="mt-12 rounded-2xl border border-zinc-800/50 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6 backdrop-blur-md animate__animated animate__fadeInUp animate__delay-6s">
            <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-zinc-300 uppercase tracking-wider">
              <WifiOff className="h-5 w-5 text-amber-400" />
              Como Resolver
            </h3>
            <ul className="space-y-3 text-left text-sm text-zinc-400">
              <li className="flex items-start gap-3">
                <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-amber-400/50 flex-shrink-0" />
                <span>
                  <strong className="text-zinc-300">Verifica o Wi-Fi:</strong> Certifica-te de que estás conectado a uma rede Wi-Fi ou dados móveis
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-amber-400/50 flex-shrink-0" />
                <span>
                  <strong className="text-zinc-300">Reinicia o Router:</strong> Desliga e liga o router ou modem
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-amber-400/50 flex-shrink-0" />
                <span>
                  <strong className="text-zinc-300">Verifica Outros Dispositivos:</strong> Testa se outros dispositivos conseguem aceder à internet
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-amber-400/50 flex-shrink-0" />
                <span>
                  <strong className="text-zinc-300">Contacta o Fornecedor:</strong> Se o problema persistir, pode ser um problema do fornecedor de internet
                </span>
              </li>
            </ul>
          </div>
        )}

        {/* Connection Status Indicator */}
        <div className="mt-8 flex items-center justify-center gap-2 text-xs text-zinc-500">
          <div
            className={`h-2 w-2 rounded-full ${
              isOnline ? "bg-emerald-400 animate-pulse" : "bg-amber-400"
            }`}
          />
          <span>
            {isOnline ? "Online" : "Offline"}
          </span>
        </div>
      </div>
    </div>
  )
}

