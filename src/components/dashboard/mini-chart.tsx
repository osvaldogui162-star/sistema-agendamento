"use client"

interface MiniChartProps {
  data: number[]
  color?: string
  height?: number
}

export function MiniChart({ data, color = "#fbbf24", height = 40 }: MiniChartProps) {
  const max = Math.max(...data, 1)
  const min = Math.min(...data)
  const range = max - min || 1

  const points = data.map((value, index) => {
    const x = (index / (data.length - 1)) * 100
    const normalizedValue = (value - min) / range
    const y = 100 - normalizedValue * 100
    return `${x},${y}`
  }).join(" ")

  return (
    <div className="h-10 w-full">
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="h-full w-full"
        style={{ height: `${height}px` }}
      >
        <polyline
          points={points}
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="animate-pulse"
        />
        <defs>
          <linearGradient id={`gradient-${color}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={color} stopOpacity="0.3" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <polygon
          points={`0,100 ${points} 100,100`}
          fill={`url(#gradient-${color})`}
          opacity="0.3"
        />
      </svg>
    </div>
  )
}

