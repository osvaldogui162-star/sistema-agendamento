"use client"

import { useState, useRef } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { createClient } from "@/lib/supabase/client"
import { useToast } from "@/components/ui/toast"
import { Mail, Lock, User, Loader2, AlertCircle } from "lucide-react"

// Função para validar email
function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  return emailRegex.test(email)
}

export default function SignupPage() {
  const router = useRouter()
  const { addToast } = useToast()
  const [nome, setNome] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [emailError, setEmailError] = useState("")
  const lastRequestTime = useRef<number>(0)

  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.trim().toLowerCase()
    setEmail(value)
    
    // Validação em tempo real
    if (value && !isValidEmail(value)) {
      setEmailError("Email inválido")
    } else {
      setEmailError("")
    }
  }

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault()
    
    // Validação de email
    const normalizedEmail = email.trim().toLowerCase()
    if (!isValidEmail(normalizedEmail)) {
      addToast({
        type: "error",
        title: "Email inválido",
        message: "Por favor, insere um email válido.",
      })
      return
    }

    // Rate limiting - prevenir muitos pedidos
    const now = Date.now()
    const timeSinceLastRequest = now - lastRequestTime.current
    if (timeSinceLastRequest < 2000) {
      addToast({
        type: "warning",
        title: "Aguarda um momento",
        message: "Por favor, aguarda alguns segundos antes de tentar novamente.",
      })
      return
    }
    lastRequestTime.current = now

    setLoading(true)
    setEmailError("")

    try {
      const supabase = createClient()
      
      // Criar user no auth
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          data: {
            nome: nome.trim(),
          },
          emailRedirectTo: `${window.location.origin}/onboarding`,
        },
      })

      if (authError) {
        // Tratamento específico de erros
        if (authError.message.includes("429") || authError.status === 429) {
          throw new Error(
            "Muitos pedidos. Por favor, aguarda alguns minutos antes de tentar novamente."
          )
        }
        if (authError.message.includes("invalid") || authError.message.includes("Email")) {
          throw new Error("Email inválido. Verifica o formato do teu email.")
        }
        if (authError.message.includes("already registered")) {
          throw new Error(
            "Este email já está registado. Tenta fazer login ou usa outro email."
          )
        }
        throw authError
      }

      if (authData.user) {
        // Criar perfil na tabela users usando upsert para evitar erros se já existir
        const { error: profileError } = await supabase
          .from("users")
          .upsert(
            {
              id: authData.user.id,
              nome: nome.trim(),
              email: normalizedEmail,
              role: "tenant_user",
            },
            {
              onConflict: "id",
            }
          )

        if (profileError) {
          // Se falhar ao criar perfil, tenta criar no onboarding
          // Não mostra erro ao utilizador, apenas loga para debug
          if (process.env.NODE_ENV === "development") {
            console.warn("Aviso ao criar perfil (será criado no onboarding):", profileError.message)
          }
        }

        addToast({
          type: "success",
          title: "Conta criada com sucesso!",
          message: "A redirecionar para o onboarding...",
        })

        // Pequeno delay para garantir que tudo foi processado
        setTimeout(() => {
          router.push("/onboarding")
        }, 500)
      }
    } catch (error) {
      let errorMessage = "Ocorreu um erro. Tenta novamente."
      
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
        title: "Erro ao criar conta",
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
            Criar conta
          </h1>
          <p className="text-sm text-zinc-400">
            Regista-te para começar a gerir a tua barbearia
          </p>
        </div>

        <form onSubmit={handleSignup} className="space-y-6">
          <div>
            <label
              htmlFor="nome"
              className="mb-2 block text-xs font-semibold uppercase tracking-[0.15em] text-zinc-400"
            >
              Nome completo
            </label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                id="nome"
                type="text"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                required
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900/50 py-3 pl-10 pr-4 text-sm text-zinc-50 placeholder:text-zinc-500 focus:border-amber-400/50 focus:outline-none focus:ring-2 focus:ring-amber-400/20"
                placeholder="João Silva"
              />
            </div>
          </div>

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
                onChange={handleEmailChange}
                onBlur={() => {
                  if (email && !isValidEmail(email.trim().toLowerCase())) {
                    setEmailError("Email inválido")
                  }
                }}
                required
                className={`w-full rounded-xl border bg-zinc-900/50 py-3 pl-10 pr-4 text-sm text-zinc-50 placeholder:text-zinc-500 focus:outline-none focus:ring-2 ${
                  emailError
                    ? "border-red-500/50 focus:border-red-500/50 focus:ring-red-500/20"
                    : "border-zinc-800 focus:border-amber-400/50 focus:ring-amber-400/20"
                }`}
                placeholder="o-teu-email@exemplo.com"
              />
              {emailError && (
                <div className="mt-2 flex items-center gap-2 text-xs text-red-400">
                  <AlertCircle className="h-3 w-3" />
                  <span>{emailError}</span>
                </div>
              )}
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
                minLength={6}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900/50 py-3 pl-10 pr-4 text-sm text-zinc-50 placeholder:text-zinc-500 focus:border-amber-400/50 focus:outline-none focus:ring-2 focus:ring-amber-400/20"
                placeholder="Mínimo 6 caracteres"
              />
            </div>
          </div>

          <Button
            type="submit"
            disabled={loading || !!emailError || !nome.trim() || !email.trim() || password.length < 6}
            className="w-full rounded-full bg-amber-400 px-6 py-3 text-sm font-semibold uppercase tracking-[0.15em] text-zinc-950 shadow-[0_8px_24px_rgba(250,204,21,0.4)] transition-all duration-300 hover:bg-amber-300 hover:shadow-[0_12px_32px_rgba(250,204,21,0.5)] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                A criar conta...
              </>
            ) : (
              "Criar conta"
            )}
          </Button>
        </form>

        <div className="mt-6 text-center text-sm text-zinc-400">
          <p>
            Já tens conta?{" "}
            <Link
              href="/login"
              className="font-semibold text-amber-400 hover:text-amber-300 transition-colors"
            >
              Iniciar sessão
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}

