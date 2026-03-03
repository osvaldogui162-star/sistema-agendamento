"use client"

import { useEffect, useState } from "react"
import { DollarSign, TrendingUp } from "lucide-react"

interface RealtimeAreaChartProps {
  data: Array<{ date: string; value: number }>
  title: string
  color?: string
  height?: number
  currency?: string
}

export function RealtimeAreaChart({
  data,
  title,
  color = "#fbbf24",
  height = 300,
  currency = "€",
}: RealtimeAreaChartProps) {
  const [animatedData, setAnimatedData] = useState<number[]>([])
  const [isAnimating, setIsAnimating] = useState(true)

  useEffect(() => {
    if (data.length === 0) return

    const values = data.map((d) => d.value)
    setAnimatedData(new Array(values.length).fill(0))
    setIsAnimating(true)

    const duration = 1500
    const steps = 60
    const stepDuration = duration / steps
    let currentStep = 0

    const interval = setInterval(() => {
      currentStep++
      const progress = Math.min(currentStep / steps, 1)
      const eased = 1 - Math.pow(1 - progress, 3)

      setAnimatedData(values.map((val) => val * eased))

      if (currentStep >= steps) {
        setIsAnimating(false)
        clearInterval(interval)
      }
    }, stepDuration)

    return () => clearInterval(interval)
  }, [data])

  if (data.length === 0) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-sm text-zinc-500">Sem dados disponíveis</p>
      </div>
    )
  }

  const max = Math.max(...data.map((d) => d.value), 1)
  const min = Math.min(...data.map((d) => d.value), 0)
  const range = max - min || 1

  const points = animatedData.map((value, index) => {
    const x = (index / (data.length - 1 || 1)) * 100
    const normalizedValue = range > 0 ? (value - min) / range : 0.5
    const y = 100 - normalizedValue * 100
    return { x, y, value }
  })

  const pathData = points
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x},${point.y}`)
    .join(" ")

  const areaPath = `${pathData} L 100,100 L 0,100 Z`

  // Calcular total e tendência
  const total = animatedData.reduce((sum, val) => sum + val, 0)
  const firstValue = animatedData[0] || 0
  const lastValue = animatedData[animatedData.length - 1] || 0
  const trend = firstValue > 0 ? ((lastValue - firstValue) / firstValue) * 100 : 0
  const isPositive = trend >= 0

  return (
    <div className="relative h-full w-full">
      {/* Header com título e valor total */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-zinc-50">{title}</h3>
          <p className="mt-1 text-2xl font-bold text-amber-400">
            {total.toFixed(2)}
            {currency}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <div className="flex items-center gap-2">
            <TrendingUp
              className={`h-4 w-4 transition-transform duration-300 ${
                isPositive ? "text-emerald-400 rotate-0" : "text-red-400 rotate-180"
              }`}
            />
            <span
              className={`text-sm font-semibold ${
                isPositive ? "text-emerald-400" : "text-red-400"
              }`}
            >
              {isPositive ? "+" : ""}
              {trend.toFixed(1)}%
            </span>
          </div>
          <p className="text-xs text-zinc-500">vs período anterior</p>
        </div>
      </div>

      {/* Gráfico SVG */}
      <div className="relative" style={{ height: `${height}px` }}>
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="h-full w-full"
        >
          <defs>
            <linearGradient id={`area-gradient-${color.replace("#", "")}`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={color} stopOpacity="0.5" />
              <stop offset="50%" stopColor={color} stopOpacity="0.3" />
              <stop offset="100%" stopColor={color} stopOpacity="0.1" />
            </linearGradient>
            <linearGradient id={`line-gradient-${color.replace("#", "")}`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={color} stopOpacity="0.8" />
              <stop offset="50%" stopColor={color} stopOpacity="1" />
              <stop offset="100%" stopColor={color} stopOpacity="0.8" />
            </linearGradient>
            <filter id={`area-glow-${color.replace("#", "")}`}>
              <feGaussianBlur stdDeviation="1.5" result="coloredBlur" />
              <feMerge>
                <feMergeNode in="coloredBlur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Área preenchida com gradiente */}
          <path
            d={areaPath}
            fill={`url(#area-gradient-${color.replace("#", "")})`}
            className="transition-all duration-300"
            style={{
              filter: `drop-shadow(0 0 20px ${color}30)`,
            }}
          />

          {/* Linha principal com gradiente */}
          <path
            d={pathData}
            fill="none"
            stroke={`url(#line-gradient-${color.replace("#", "")})`}
            strokeWidth="1.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            filter={`url(#area-glow-${color.replace("#", "")})`}
            className="transition-all duration-300"
          />

          {/* Pontos destacados */}
          {points.map((point, index) => (
            <g key={index}>
              <circle
                cx={point.x}
                cy={point.y}
                r="2"
                fill={color}
                className="transition-all duration-300"
                style={{
                  filter: `drop-shadow(0 0 4px ${color})`,
                }}
              />
              <circle
                cx={point.x}
                cy={point.y}
                r="4"
                fill="transparent"
                className="cursor-pointer transition-all duration-200"
              />
            </g>
          ))}

          {/* Linhas de grade horizontais */}
          {[0, 25, 50, 75, 100].map((y) => (
            <line
              key={y}
              x1="0"
              y1={y}
              x2="100"
              y2={y}
              stroke="currentColor"
              strokeWidth="0.1"
              strokeOpacity="0.1"
              className="text-zinc-700"
            />
          ))}
        </svg>

        {/* Labels dos eixos */}
        <div className="absolute bottom-0 left-0 right-0 flex justify-between text-[10px] text-zinc-500">
          {data.map((item, index) => {
            const date = new Date(item.date)
            return (
              <span key={index} className="text-[9px]">
                {date.toLocaleDateString("pt-PT", { day: "numeric", month: "short" })}
              </span>
            )
          })}
        </div>
      </div>

      {/* Estatísticas */}
      <div className="mt-4 grid grid-cols-3 gap-4 border-t border-zinc-800 pt-4">
        <div>
          <p className="text-[10px] uppercase tracking-wider text-zinc-500">Média Diária</p>
          <p className="mt-1 text-lg font-bold text-zinc-50">
            {(total / animatedData.length || 0).toFixed(2)}
            {currency}
          </p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-wider text-zinc-500">Melhor Dia</p>
          <p className="mt-1 text-lg font-bold text-amber-400">
            {max.toFixed(2)}
            {currency}
          </p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-wider text-zinc-500">Total</p>
          <p className="mt-1 text-lg font-bold text-zinc-50">
            {total.toFixed(2)}
            {currency}
          </p>
        </div>
      </div>
    </div>
  )
}

