"use client"

interface BarChartProps {
  data: Array<{ label: string; value: number; color?: string }>
  maxValue?: number
}

export function BarChart({ data, maxValue }: BarChartProps) {
  const max = maxValue || Math.max(...data.map((d) => d.value), 1)

  return (
    <div className="space-y-3">
      {data.map((item, index) => {
        const percentage = (item.value / max) * 100
        const color = item.color || "#fbbf24"

        return (
          <div key={index} className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-zinc-300">{item.label}</span>
              <span className="font-semibold text-zinc-50">{item.value}</span>
            </div>
            <div className="relative h-2 overflow-hidden rounded-full bg-zinc-800">
              <div
                className="h-full rounded-full transition-all duration-1000 ease-out"
                style={{
                  width: `${percentage}%`,
                  backgroundColor: color,
                  boxShadow: `0 0 8px ${color}40`,
                }}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}

