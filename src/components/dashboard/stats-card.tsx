"use client"

import { ReactNode } from "react"

interface StatsCardProps {
  title: string
  value: string | number
  icon: ReactNode
  trend?: {
    value: number
    isPositive: boolean
  }
  subtitle?: string
  children?: ReactNode
}

export function StatsCard({
  title,
  value,
  icon,
  trend,
  subtitle,
  children,
}: StatsCardProps) {
  return (
    <div className="group relative overflow-hidden rounded-xl border border-zinc-800/50 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-4 backdrop-blur-md transition-all duration-500 ease-out hover:border-amber-400/80 hover:shadow-[0_20px_60px_rgba(250,204,21,0.4)] hover:-translate-y-2 hover:scale-[1.02]">
      {/* Imagem de fundo sutil */}
      <div
        className="absolute inset-0 bg-cover bg-center opacity-10 transition-all duration-500 group-hover:opacity-20 group-hover:scale-110"
        style={{
          backgroundImage:
            "url(https://images.unsplash.com/photo-1503951914875-452162b0f3f1?w=400&h=300&fit=crop&q=80)",
        }}
      />
      {/* Background gradient effect - apenas amarelo */}
      <div className="absolute inset-0 bg-gradient-to-br from-amber-400/0 via-amber-400/0 to-amber-500/0 opacity-0 transition-all duration-500 group-hover:from-amber-400/30 group-hover:via-amber-400/20 group-hover:to-amber-500/15 group-hover:opacity-100" />
      {/* Efeito de brilho animado */}
      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-amber-400/0 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100 group-hover:animate-[shimmer_2s_ease-in-out_infinite]" />
      {/* Overlay escuro para contraste */}
      <div className="absolute inset-0 bg-zinc-950/40 backdrop-blur-sm transition-opacity duration-500 group-hover:bg-zinc-950/20" />

      <div className="relative z-10">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-amber-400/20 to-amber-500/10 border border-amber-400/20 text-amber-400 transition-all duration-500 group-hover:scale-125 group-hover:rotate-6 group-hover:bg-amber-400/30 group-hover:border-amber-400/60 group-hover:shadow-[0_8px_24px_rgba(250,204,21,0.5)] group-hover:text-amber-300">
            {icon}
          </div>
          {trend && (
            <div
              className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                trend.isPositive
                  ? "bg-emerald-500/10 text-emerald-400"
                  : "bg-red-500/10 text-red-400"
              }`}
            >
              <span>{trend.isPositive ? "↑" : "↓"}</span>
              <span>{Math.abs(trend.value)}%</span>
            </div>
          )}
        </div>

        <div className="space-y-0.5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-zinc-500 transition-colors duration-500 group-hover:text-amber-400/70">
            {title}
          </p>
          <p className="text-2xl font-bold text-zinc-50 transition-all duration-500 group-hover:text-amber-300 group-hover:scale-105">{value}</p>
          {subtitle && (
            <p className="text-xs text-zinc-400 transition-colors duration-500 group-hover:text-zinc-300">{subtitle}</p>
          )}
        </div>

        {children && <div className="mt-3">{children}</div>}
      </div>
    </div>
  )
}

