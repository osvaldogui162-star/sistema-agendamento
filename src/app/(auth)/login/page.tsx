"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { createClient } from "@/lib/supabase/client"
import { useToast } from "@/components/ui/toast"
import { Mail, Lock, Loader2 } from "lucide-react"

export default function LoginPage() {
  const router = useRouter()
  const { addToast } = useToast()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    
    // Normalizar email
    const normalizedEmail = email.trim().toLowerCase()
    if (!normalizedEmail) {
      addToast({
        type: "error",
        title: "Email obrigatório",
        message: "Por favor, insere o teu email.",
      })
      return
    }

    setLoading(true)

    try {
      const supabase = createClient()
      const { data, error } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      })

      if (error) {
        // Tratamento específico de erros
        if (error.message.includes("Invalid login credentials")) {
          throw new Error("Email ou palavra-passe incorretos.")
        }
        if (error.message.includes("429") || error.status === 429) {
          throw new Error(
            "Muitos pedidos. Por favor, aguarda alguns minutos antes de tentar novamente."
          )
        }
        throw error
      }

      if (data.user) {
        // Primeiro verificar se é platform_admin
        const { data: userData } = await supabase
          .from("users")
          .select("role")
          .eq("id", data.user.id)
          .is("deleted_at", null)
          .maybeSingle()

        addToast({
          type: "success",
          title: "Login realizado com sucesso!",
          message: "A redirecionar...",
        })

        // Se for platform_admin, redirecionar para /admin
        if (userData?.role === "platform_admin") {
          router.push("/admin")
          return
        }

        // Verificar se o user tem tenant
        const { data: tenantUser } = await supabase
          .from("tenant_users")
          .select("tenant_id")
          .eq("user_id", data.user.id)
          .is("deleted_at", null)
          .maybeSingle()

        if (tenantUser) {
          router.push("/dashboard")
        } else {
          // User sem tenant, vai para onboarding
          router.push("/onboarding")
        }
      }
    } catch (error) {
      let errorMessage = "Credenciais inválidas"
      
      if (error instanceof Error) {
        errorMessage = error.message
      } else if (typeof error === "object" && error !== null && "status" in error) {
        if (error.status === 429) {
          errorMessage =
            "Muitos pedidos. Por favor, aguarda alguns minutos antes de tentar novamente."
        }
      }

      addToast({
        type: "error",
        title: "Erro no login",
        message: errorMessage,
        duration: 6000,
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-950 px-6 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mb-4 flex justify-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-400 text-zinc-950 text-2xl font-black">
              B
            </div>
          </div>
          <h1 className="mb-2 text-3xl font-semibold text-zinc-50">
            Bem-vindo de volta
          </h1>
          <p className="text-sm text-zinc-400">
            Inicia sessão na tua conta para continuar
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-6">
          <div>
            <label
              htmlFor="email"
              className="mb-2 block text-xs font-semibold uppercase tracking-[0.15em] text-zinc-400"
            >
              Email
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value.trim().toLowerCase())}
                required
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900/50 py-3 pl-10 pr-4 text-sm text-zinc-50 placeholder:text-zinc-500 focus:border-amber-400/50 focus:outline-none focus:ring-2 focus:ring-amber-400/20"
                placeholder="o-teu-email@exemplo.com"
                autoComplete="email"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-2 block text-xs font-semibold uppercase tracking-[0.15em] text-zinc-400"
            >
              Palavra-passe
            </label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900/50 py-3 pl-10 pr-4 text-sm text-zinc-50 placeholder:text-zinc-500 focus:border-amber-400/50 focus:outline-none focus:ring-2 focus:ring-amber-400/20"
                placeholder="••••••••"
                autoComplete="current-password"
              />
            </div>
          </div>

          <Button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-amber-400 px-6 py-3 text-sm font-semibold uppercase tracking-[0.15em] text-zinc-950 shadow-[0_8px_24px_rgba(250,204,21,0.4)] transition-all duration-300 hover:bg-amber-300 hover:shadow-[0_12px_32px_rgba(250,204,21,0.5)] disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                A iniciar sessão...
              </>
            ) : (
              "Iniciar sessão"
            )}
          </Button>
        </form>

        <div className="mt-6 text-center text-sm text-zinc-400">
          <p>
            Não tens conta?{" "}
            <Link
              href="/signup"
              className="font-semibold text-amber-400 hover:text-amber-300 transition-colors"
            >
              Criar conta
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}

