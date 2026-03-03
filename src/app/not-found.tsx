"use client"

import { Button } from "@/components/ui/button"
import { useRouter } from "next/navigation"
import Link from "next/link"
import {
  AlertTriangle,
  Home,
  ArrowLeft,
  Search,
  Sparkles,
} from "lucide-react"

export default function NotFound() {
  const router = useRouter()

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-zinc-950 via-zinc-900 to-zinc-950 px-6">
      <div className="mx-auto w-full max-w-2xl text-center">
        {/* Animated 404 */}
        <div className="mb-8 animate__animated animate__fadeInUp">
          <div className="relative inline-block">
            <div className="absolute inset-0 rounded-full bg-amber-400/20 blur-3xl animate-pulse" />
            <div className="relative flex items-center justify-center">
              <h1 className="text-9xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-amber-500 to-amber-400 animate__animated animate__pulse">
                404
              </h1>
            </div>
          </div>
        </div>

        {/* Icon */}
        <div className="mb-6 flex justify-center animate__animated animate__fadeInUp animate__delay-1s">
          <div className="relative">
            <div className="absolute inset-0 rounded-full bg-amber-400/10 blur-2xl" />
            <div className="relative flex h-24 w-24 items-center justify-center rounded-full border-2 border-amber-400/30 bg-gradient-to-br from-amber-400/20 to-amber-500/10">
              <AlertTriangle className="h-12 w-12 text-amber-400" />
            </div>
          </div>
        </div>

        {/* Title */}
        <h2 className="mb-4 text-4xl font-semibold text-zinc-50 animate__animated animate__fadeInUp animate__delay-2s">
          Página Não Encontrada
        </h2>

        {/* Description */}
        <p className="mb-8 text-lg text-zinc-400 animate__animated animate__fadeInUp animate__delay-3s">
          A página que procuras não existe ou foi movida para outro local.
          <br />
          <span className="text-sm text-zinc-500">
            Verifica o URL ou volta à página inicial.
          </span>
        </p>

        {/* Decorative Elements */}
        <div className="mb-8 flex items-center justify-center gap-2 animate__animated animate__fadeInUp animate__delay-4s">
          <Sparkles className="h-5 w-5 text-amber-400/50" />
          <div className="h-px w-16 bg-gradient-to-r from-transparent via-amber-400/30 to-transparent" />
          <div className="h-2 w-2 rounded-full bg-amber-400/50" />
          <div className="h-px w-16 bg-gradient-to-r from-transparent via-amber-400/30 to-transparent" />
          <Sparkles className="h-5 w-5 text-amber-400/50" />
        </div>

        {/* Actions */}
        <div className="flex flex-col gap-4 sm:flex-row sm:justify-center animate__animated animate__fadeInUp animate__delay-5s">
          <Button
            onClick={() => router.back()}
            variant="outline"
            className="rounded-full border-zinc-700/80 bg-transparent text-zinc-300 hover:border-amber-400 hover:bg-amber-400/10 hover:text-amber-400 transition-all duration-300"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Voltar
          </Button>
          
          <Button
            asChild
            className="rounded-full bg-gradient-to-r from-amber-400 to-amber-500 text-zinc-950 text-sm font-semibold uppercase tracking-[0.2em] shadow-[0_18px_40px_rgba(250,204,21,0.4)] hover:from-amber-300 hover:to-amber-400 transition-all duration-300 hover:scale-105"
          >
            <Link href="/">
              <Home className="mr-2 h-4 w-4" />
              Página Inicial
            </Link>
          </Button>
        </div>

        {/* Search Suggestion */}
        <div className="mt-12 rounded-2xl border border-zinc-800/50 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6 backdrop-blur-md animate__animated animate__fadeInUp animate__delay-6s">
          <div className="flex items-center gap-3 mb-3">
            <Search className="h-5 w-5 text-amber-400" />
            <h3 className="text-sm font-semibold text-zinc-300 uppercase tracking-wider">
              Sugestões
            </h3>
          </div>
          <ul className="space-y-2 text-left text-sm text-zinc-400">
            <li className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-amber-400/50" />
              Verifica se o URL está correto
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-amber-400/50" />
              Tenta voltar à página anterior
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-amber-400/50" />
              Acede à página inicial e navega a partir daí
            </li>
          </ul>
        </div>
      </div>
    </div>
  )
}

