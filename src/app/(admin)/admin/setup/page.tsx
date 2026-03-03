"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { useToast } from "@/components/ui/toast"
import { Shield, Loader2, CheckCircle2, AlertCircle } from "lucide-react"

export default function AdminSetupPage() {
  const router = useRouter()
  const { addToast } = useToast()
  const [loading, setLoading] = useState(false)
  const [created, setCreated] = useState(false)

  const handleCreateAdmin = async () => {
    setLoading(true)
    try {
      const response = await fetch("/api/admin/create-admin", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
      })

      const data = await response.json()

      if (!response.ok) {
        // Se tiver instruções SQL, mostrar de forma especial
        if (data.sqlInstruction) {
          console.log("Instruções SQL:", data.sqlInstruction)
          addToast({
            type: "warning",
            title: "Ação Manual Necessária",
            message: "Utilizador criado, mas precisa atualizar o perfil. Veja o console do navegador para instruções SQL.",
            duration: 15000,
          })
          // Mostrar instruções SQL no console e em um alert
          alert(`Utilizador criado no auth!\n\nExecute este SQL no Supabase Dashboard:\n\n${data.sqlInstruction}`)
          setCreated(true)
          return
        }

        // Mostrar mensagem de erro mais detalhada
        const errorMsg = data.details 
          ? `${data.error}: ${data.details}`
          : data.error || "Erro ao criar utilizador admin"
        
        if (data.suggestion) {
          throw new Error(`${errorMsg}\n\nSugestão: ${data.suggestion}`)
        }
        
        throw new Error(errorMsg)
      }

      // Se sucesso mas tiver instruções SQL (status 200 mas com sqlInstruction)
      if (data.sqlInstruction) {
        console.log("Instruções SQL:", data.sqlInstruction)
        alert(`Utilizador criado no auth!\n\nExecute este SQL no Supabase Dashboard:\n\n${data.sqlInstruction}`)
        setCreated(true)
        addToast({
          type: "warning",
          title: "Ação Manual Necessária",
          message: "Utilizador criado, mas precisa atualizar o perfil. Veja o alerta para instruções SQL.",
          duration: 15000,
        })
        return
      }

      setCreated(true)
      addToast({
        type: "success",
        title: "Sucesso!",
        message: "Utilizador admin criado com sucesso! Pode fazer login agora.",
        duration: 10000,
      })

      // Redirecionar para login após 2 segundos
      setTimeout(() => {
        router.push("/login")
      }, 2000)
    } catch (error) {
      console.error("Erro:", error)
      const errorMessage = error instanceof Error ? error.message : "Erro ao criar utilizador admin"
      
      // Se o erro contém sugestão de SQL, mostrar de forma mais clara
      if (errorMessage.includes("UPDATE public.users") || errorMessage.includes("SQL")) {
        addToast({
          type: "error",
          title: "Ação Manual Necessária",
          message: "O utilizador foi criado, mas precisa atualizar o papel manualmente. Veja o console para instruções SQL.",
          duration: 15000,
        })
      } else {
        addToast({
          type: "error",
          title: "Erro",
          message: errorMessage,
          duration: 10000,
        })
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-950 px-6">
      <div className="w-full max-w-md">
        <div className="rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-8 backdrop-blur-md shadow-2xl">
          <div className="mb-6 flex items-center justify-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400/20 to-amber-500/10 border border-amber-400/30 shadow-lg shadow-amber-400/10">
              <Shield className="h-8 w-8 text-amber-400" />
            </div>
          </div>

          <h1 className="mb-2 text-center text-2xl font-bold text-zinc-50">Criar Utilizador Admin</h1>
          <p className="mb-8 text-center text-sm text-zinc-400">
            Configure o utilizador administrador da plataforma
          </p>

          {created ? (
            <div className="space-y-4">
              <div className="flex items-center justify-center gap-3 rounded-lg border border-emerald-400/20 bg-emerald-400/10 p-4">
                <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                <p className="text-sm font-medium text-emerald-400">Utilizador admin criado com sucesso!</p>
              </div>
              <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-4">
                <p className="mb-2 text-xs font-medium text-zinc-400">Credenciais:</p>
                <div className="space-y-2 text-sm">
                  <div>
                    <span className="text-zinc-500">Email:</span>
                    <span className="ml-2 font-mono text-zinc-300">lauzen551@gmail.com</span>
                  </div>
                  <div>
                    <span className="text-zinc-500">Senha:</span>
                    <span className="ml-2 font-mono text-zinc-300">Beto@guildo12</span>
                  </div>
                </div>
              </div>
              <Button
                onClick={() => router.push("/login")}
                className="w-full rounded-full bg-amber-400 text-zinc-950 hover:bg-amber-300"
              >
                Ir para Login
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-lg border border-amber-400/20 bg-amber-400/10 p-4">
                <div className="flex items-start gap-3">
                  <AlertCircle className="h-5 w-5 text-amber-400 mt-0.5" />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-amber-400">Atenção</p>
                    <p className="mt-1 text-xs text-zinc-400">
                      Este processo criará um utilizador administrador com acesso total à plataforma.
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-4">
                <p className="mb-3 text-xs font-medium text-zinc-400">Credenciais que serão criadas:</p>
                <div className="space-y-2 text-sm">
                  <div>
                    <span className="text-zinc-500">Email:</span>
                    <span className="ml-2 font-mono text-zinc-300">lauzen551@gmail.com</span>
                  </div>
                  <div>
                    <span className="text-zinc-500">Senha:</span>
                    <span className="ml-2 font-mono text-zinc-300">Beto@guildo12</span>
                  </div>
                </div>
              </div>

              <Button
                onClick={handleCreateAdmin}
                disabled={loading}
                className="w-full rounded-full bg-amber-400 text-zinc-950 hover:bg-amber-300"
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    A criar...
                  </>
                ) : (
                  <>
                    <Shield className="mr-2 h-4 w-4" />
                    Criar Utilizador Admin
                  </>
                )}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

