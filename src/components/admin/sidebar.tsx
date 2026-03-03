"use client"

import { usePathname, useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { cn } from "@/lib/utils"
import {
  LayoutDashboard,
  Building2,
  Users,
  CreditCard,
  FileText,
  Activity,
  LogOut,
  Shield,
  Sparkles,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { useEffect, useState } from "react"

const menuItems = [
  {
    title: "Dashboard",
    href: "/admin",
    icon: LayoutDashboard,
    description: "Visão geral",
  },
  {
    title: "Barbearias",
    href: "/admin/tenants",
    icon: Building2,
    description: "Gerir barbearias",
  },
  {
    title: "Utilizadores",
    href: "/admin/users",
    icon: Users,
    description: "Gerir utilizadores",
  },
  {
    title: "Subscrições",
    href: "/admin/subscriptions",
    icon: CreditCard,
    description: "Gerir subscrições",
  },
  {
    title: "Logs de Auditoria",
    href: "/admin/audit-logs",
    icon: FileText,
    description: "Histórico de ações",
  },
  {
    title: "Métricas",
    href: "/admin/metrics",
    icon: Activity,
    description: "Análise detalhada",
  },
]

export function AdminSidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const [userName, setUserName] = useState<string>("")

  useEffect(() => {
    async function loadUser() {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (user) {
        const { data: userData } = await supabase
          .from("users")
          .select("nome")
          .eq("id", user.id)
          .single()
        if (userData) {
          setUserName(userData.nome)
        }
      }
    }
    loadUser()
  }, [])

  const handleLogout = async () => {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push("/login")
  }

  return (
    <aside className="fixed left-0 top-0 z-40 h-screen w-64 border-r border-zinc-800/80 bg-gradient-to-b from-zinc-900/95 via-zinc-900/90 to-zinc-900/95 backdrop-blur-xl">
      <div className="flex h-full flex-col">
        {/* Header */}
        <div className="border-b border-zinc-800/80 p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400/20 to-amber-500/10 border border-amber-400/30 shadow-lg shadow-amber-400/10">
              <Shield className="h-5 w-5 text-amber-400" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-zinc-50">Admin Panel</h1>
              <p className="text-xs text-zinc-400">Plataforma de Gestão</p>
            </div>
          </div>
          {userName && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-zinc-800/50 bg-zinc-900/50 px-3 py-2">
              <div className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-xs font-medium text-zinc-300">{userName}</span>
            </div>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-1 overflow-y-auto p-4">
          {menuItems.map((item) => {
            const Icon = item.icon
            const isActive = pathname === item.href || pathname?.startsWith(item.href + "/")

            return (
              <button
                key={item.href}
                onClick={() => router.push(item.href)}
                className={cn(
                  "group relative flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all duration-200",
                  isActive
                    ? "bg-gradient-to-r from-amber-400/10 to-amber-500/5 text-amber-400 shadow-lg shadow-amber-400/10 border border-amber-400/20"
                    : "text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-50 border border-transparent"
                )}
              >
                {isActive && (
                  <div className="absolute left-0 top-1/2 h-8 w-1 -translate-y-1/2 rounded-r-full bg-amber-400" />
                )}
                <Icon className={cn("h-5 w-5 transition-transform group-hover:scale-110", isActive && "text-amber-400")} />
                <div className="flex-1 text-left">
                  <div className="font-semibold">{item.title}</div>
                  <div className={cn("text-xs", isActive ? "text-amber-400/70" : "text-zinc-500")}>
                    {item.description}
                  </div>
                </div>
                {isActive && (
                  <Sparkles className="h-4 w-4 text-amber-400 animate-pulse" />
                )}
              </button>
            )
          })}
        </nav>

        {/* Footer */}
        <div className="border-t border-zinc-800/80 p-4">
          <Button
            onClick={handleLogout}
            variant="ghost"
            className="w-full justify-start gap-3 rounded-xl border border-zinc-800/50 bg-zinc-900/50 text-zinc-400 transition-all hover:border-red-400/50 hover:bg-red-400/10 hover:text-red-400"
          >
            <LogOut className="h-5 w-5" />
            <span className="font-medium">Sair</span>
          </Button>
        </div>
      </div>
    </aside>
  )
}
