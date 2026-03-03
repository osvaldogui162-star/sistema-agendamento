"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  LayoutDashboard,
  Calendar,
  Users,
  UserCircle,
  Scissors,
  Clock,
  Settings,
  BarChart3,
  MessageSquare,
  Menu,
  X,
  LogOut,
  DollarSign,
} from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { useRouter } from "next/navigation"
import { useToast } from "@/components/ui/toast"
import { LanguageSelector } from "@/components/ui/language-selector"
import { useLocale } from "@/lib/i18n/client"
import { type LocaleCode } from "@/lib/i18n/utils"

const menuItems = [
  { icon: LayoutDashboard, label: "Dashboard", href: "/dashboard" },
  { icon: Calendar, label: "Marcações", href: "/dashboard/appointments" },
  { icon: UserCircle, label: "Clientes", href: "/dashboard/clients" },
  { icon: Users, label: "Barbeiros", href: "/dashboard/barbers" },
  { icon: Scissors, label: "Serviços", href: "/dashboard/services" },
  { icon: Clock, label: "Horários", href: "/dashboard/barbers/schedules" },
  { icon: MessageSquare, label: "Avaliações", href: "/dashboard/reviews" },
  { icon: DollarSign, label: "Financeiro", href: "/dashboard/financial" },
  { icon: BarChart3, label: "Relatórios", href: "/dashboard/reports" },
  { icon: Settings, label: "Configurações", href: "/dashboard/settings" },
]

// Submenu items (aparecem quando o item pai está ativo)
const submenuItems: Record<string, Array<{ label: string; href: string }>> = {
  "/dashboard/clients": [
    { label: "Lista de Espera", href: "/dashboard/clients/waitlist" },
  ],
  "/dashboard/appointments": [
    { label: "Recorrentes", href: "/dashboard/appointments/recurring" },
    { label: "Em Grupo", href: "/dashboard/appointments/group" },
    { label: "Transferências", href: "/dashboard/appointments/transfers" },
    { label: "Bloqueios", href: "/dashboard/appointments/blocks" },
    { label: "Por Telefone", href: "/dashboard/appointments/phone" },
  ],
  "/dashboard/financial": [
    { label: "Despesas", href: "/dashboard/financial/expenses" },
    { label: "Folha de Pagamento", href: "/dashboard/financial/payroll" },
    { label: "Impostos", href: "/dashboard/financial/taxes" },
    { label: "Relatórios", href: "/dashboard/financial/reports" },
    { label: "Configurações", href: "/dashboard/financial/settings" },
  ],
  "/dashboard/settings": [
    { label: "Integrações", href: "/dashboard/settings/integrations" },
    { label: "API & Webhooks", href: "/dashboard/settings/api" },
    { label: "Faturação", href: "/dashboard/settings/billing" },
    { label: "Avisos", href: "/dashboard/settings/warnings" },
  ],
}

export function Sidebar() {
  const [isOpen, setIsOpen] = useState(false)
  const pathname = usePathname()
  const router = useRouter()
  const { addToast } = useToast()
  const { locale, changeLocale } = useLocale()

  const handleLogout = async () => {
    const supabase = createClient()
    await supabase.auth.signOut()
    addToast({
      type: "success",
      title: "Sessão terminada",
      message: "Até breve!",
    })
    router.push("/login")
  }

  return (
    <>
      {/* Mobile menu button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="fixed left-4 top-4 z-50 rounded-lg border border-zinc-800 bg-zinc-900/90 p-2 text-zinc-400 backdrop-blur-sm lg:hidden"
      >
        {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>

      {/* Overlay para mobile */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-zinc-950/80 backdrop-blur-sm lg:hidden"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed left-0 top-0 z-50 h-screen w-64 border-r border-zinc-800 bg-zinc-900/95 backdrop-blur-xl transition-transform duration-300 pointer-events-auto ${
          isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="flex h-full flex-col relative z-10 pointer-events-auto">
          {/* Logo */}
          <div className="border-b border-zinc-800 p-6 relative z-10">
            <Link href="/dashboard" className="flex items-center gap-3 relative z-10 pointer-events-auto cursor-pointer">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-amber-500 text-zinc-950 text-lg font-black shadow-[0_8px_24px_rgba(250,204,21,0.3)]">
                B
              </div>
              <div>
                <div className="text-sm font-semibold text-zinc-50">Barbers</div>
                <div className="text-xs text-zinc-500">Platform</div>
              </div>
            </Link>
          </div>

          {/* Menu Items */}
          <nav className="flex-1 space-y-1 p-4 relative z-10">
            {menuItems.map((item) => {
              const Icon = item.icon
              const isActive = pathname === item.href || pathname?.startsWith(item.href + "/")
              const submenu = submenuItems[item.href]
              const hasSubmenu = submenu && isActive
              
              return (
                <div key={item.href}>
                  <Link
                    href={item.href}
                    onClick={(e) => {
                      e.stopPropagation()
                      setIsOpen(false)
                    }}
                    className={`group flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all duration-200 relative z-10 pointer-events-auto cursor-pointer ${
                      isActive
                        ? "bg-amber-400/10 text-amber-400 shadow-[0_4px_12px_rgba(250,204,21,0.15)]"
                        : "text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200"
                    }`}
                  >
                    <Icon
                      className={`h-5 w-5 transition-transform duration-200 ${
                        isActive ? "scale-110" : "group-hover:scale-105"
                      }`}
                    />
                    <span>{item.label}</span>
                  </Link>
                  {hasSubmenu && (
                    <div className="ml-4 mt-1 space-y-1 border-l border-zinc-800 pl-4">
                      {submenu.map((subItem) => {
                        const isSubActive = pathname === subItem.href
                        return (
                          <Link
                            key={subItem.href}
                            href={subItem.href}
                            onClick={(e) => {
                              e.stopPropagation()
                              setIsOpen(false)
                            }}
                            className={`block rounded-lg px-3 py-2 text-xs font-medium transition-colors pointer-events-auto cursor-pointer ${
                              isSubActive
                                ? "text-amber-400"
                                : "text-zinc-500 hover:text-zinc-300"
                            }`}
                          >
                            {subItem.label}
                          </Link>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })}
          </nav>

          {/* Idioma e Logout */}
          <div className="border-t border-zinc-800 p-4 space-y-3 relative z-10">
            {/* Seletor de Idioma */}
            <div className="px-2">
              <LanguageSelector
                currentLocale={locale}
                onLocaleChange={(newLocale: LocaleCode) => {
                  changeLocale(newLocale)
                }}
              />
            </div>
            
            {/* Logout */}
            <button
              onClick={(e) => {
                e.stopPropagation()
                handleLogout()
              }}
              className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-zinc-400 transition-all duration-200 hover:bg-red-500/10 hover:text-red-400 pointer-events-auto cursor-pointer"
            >
              <LogOut className="h-5 w-5" />
              <span>Sair</span>
            </button>
          </div>
        </div>
      </aside>
    </>
  )
}

