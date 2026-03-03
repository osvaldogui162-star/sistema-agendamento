"use client"

import { useEffect, useState } from "react"
import { TrendingUp } from "lucide-react"

interface RealtimeLineChartProps {
  data: Array<{ date: string; value: number }>
  title: string
  color?: string
  height?: number
}

export function RealtimeLineChart({
  data,
  title,
  color = "#fbbf24",
  height = 300,
}: RealtimeLineChartProps) {
  const [animatedData, setAnimatedData] = useState<number[]>([])
  const [isAnimating, setIsAnimating] = useState(true)

  useEffect(() => {
    if (data.length === 0) return

    // Iniciar animação dos valores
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
      // Easing function para animação suave
      const eased = 1 - Math.pow(1 - progress, 3)

      setAnimatedData(
        values.map((val) => Math.round(val * eased))
      )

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

  // Criar pontos para a linha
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

  // Calcular tendência
  const firstValue = animatedData[0] || 0
  const lastValue = animatedData[animatedData.length - 1] || 0
  const trend = firstValue > 0 ? ((lastValue - firstValue) / firstValue) * 100 : 0
  const isPositive = trend >= 0

  return (
    <div className="relative h-full w-full">
      {/* Header com título e tendência */}
      <div className="mb-6 flex items-center justify-between">
        <h3 className="text-lg font-semibold text-zinc-50">{title}</h3>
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
      </div>

      {/* Gráfico SVG */}
      <div className="relative" style={{ height: `${height}px` }}>
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="h-full w-full"
        >
          {/* Gradiente para área */}
          <defs>
            <linearGradient id={`gradient-${color.replace("#", "")}`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={color} stopOpacity="0.4" />
              <stop offset="50%" stopColor={color} stopOpacity="0.2" />
              <stop offset="100%" stopColor={color} stopOpacity="0" />
            </linearGradient>
            <filter id={`glow-${color.replace("#", "")}`}>
              <feGaussianBlur stdDeviation="2" result="coloredBlur" />
              <feMerge>
                <feMergeNode in="coloredBlur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Área preenchida */}
          <path
            d={areaPath}
            fill={`url(#gradient-${color.replace("#", "")})`}
            className="transition-all duration-300"
          />

          {/* Linha principal */}
          <path
            d={pathData}
            fill="none"
            stroke={color}
            strokeWidth="0.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            filter={`url(#glow-${color.replace("#", "")})`}
            className="transition-all duration-300"
          />

          {/* Pontos nos dados */}
          {points.map((point, index) => (
            <g key={index}>
              <circle
                cx={point.x}
                cy={point.y}
                r="1.5"
                fill={color}
                className="transition-all duration-300"
                style={{
                  filter: `drop-shadow(0 0 3px ${color})`,
                }}
              />
              {/* Tooltip hover */}
              <circle
                cx={point.x}
                cy={point.y}
                r="3"
                fill="transparent"
                className="cursor-pointer transition-all duration-200 hover:r-4"
              />
            </g>
          ))}

          {/* Linhas de grade */}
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

      {/* Estatísticas abaixo do gráfico */}
      <div className="mt-4 grid grid-cols-3 gap-4 border-t border-zinc-800 pt-4">
        <div>
          <p className="text-[10px] uppercase tracking-wider text-zinc-500">Mínimo</p>
          <p className="mt-1 text-lg font-bold text-zinc-50">{min}</p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-wider text-zinc-500">Média</p>
          <p className="mt-1 text-lg font-bold text-amber-400">
            {Math.round(animatedData.reduce((a, b) => a + b, 0) / animatedData.length || 0)}
          </p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-wider text-zinc-500">Máximo</p>
          <p className="mt-1 text-lg font-bold text-zinc-50">{max}</p>
        </div>
      </div>
    </div>
  )
}

