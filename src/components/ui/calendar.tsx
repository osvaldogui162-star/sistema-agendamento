import * as React from "react"
import { cn } from "@/lib/utils"
import { ChevronLeft, ChevronRight } from "lucide-react"

interface CalendarProps {
  selectedDate: Date | null
  onSelectDate: (date: Date) => void
  minDate?: Date
  maxDate?: Date
  disabledDates?: Date[]
  className?: string
}

export function Calendar({
  selectedDate,
  onSelectDate,
  minDate,
  maxDate,
  disabledDates = [],
  className,
}: CalendarProps) {
  const [currentMonth, setCurrentMonth] = React.useState(new Date())

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const monthStart = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1)
  const startDate = new Date(monthStart)
  startDate.setDate(startDate.getDate() - startDate.getDay())

  const days: Date[] = []
  for (let i = 0; i < 42; i++) {
    const date = new Date(startDate)
    date.setDate(startDate.getDate() + i)
    days.push(date)
  }

  const monthNames = [
    "Janeiro",
    "Fevereiro",
    "Março",
    "Abril",
    "Maio",
    "Junho",
    "Julho",
    "Agosto",
    "Setembro",
    "Outubro",
    "Novembro",
    "Dezembro",
  ]

  const weekDays = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"]

  const isSameDay = (date1: Date, date2: Date) => {
    return (
      date1.getDate() === date2.getDate() &&
      date1.getMonth() === date2.getMonth() &&
      date1.getFullYear() === date2.getFullYear()
    )
  }

  const isDisabled = (date: Date) => {
    if (minDate && date < minDate) return true
    if (maxDate && date > maxDate) return true
    if (disabledDates.some((d) => isSameDay(d, date))) return true
    return false
  }

  const isToday = (date: Date) => isSameDay(date, today)

  const isSelected = (date: Date) => selectedDate && isSameDay(date, selectedDate)

  const isCurrentMonth = (date: Date) =>
    date.getMonth() === currentMonth.getMonth()

  const prevMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1))
  }

  const nextMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1))
  }

  return (
    <div className={cn("rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6", className)}>
      <div className="mb-6 flex items-center justify-between">
        <button
          onClick={prevMonth}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-800/50 text-zinc-300 transition-all hover:border-amber-400/50 hover:bg-amber-400/10 hover:text-amber-400"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <h3 className="text-lg font-semibold text-zinc-50">
          {monthNames[currentMonth.getMonth()]} {currentMonth.getFullYear()}
        </h3>
        <button
          onClick={nextMonth}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-800/50 text-zinc-300 transition-all hover:border-amber-400/50 hover:bg-amber-400/10 hover:text-amber-400"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-2">
        {weekDays.map((day) => (
          <div
            key={day}
            className="text-center text-xs font-semibold uppercase tracking-wider text-zinc-500"
          >
            {day}
          </div>
        ))}
        {days.map((date, idx) => {
          const disabled = isDisabled(date)
          const today = isToday(date)
          const selected = isSelected(date)
          const currentMonth = isCurrentMonth(date)
          const dateKey = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}-${idx}`

          return (
            <button
              key={dateKey}
              onClick={() => !disabled && onSelectDate(date)}
              disabled={disabled}
              className={cn(
                "relative flex h-10 w-10 items-center justify-center rounded-lg text-sm font-medium transition-all",
                !currentMonth && "text-zinc-600",
                currentMonth && !disabled && "text-zinc-300 hover:bg-amber-400/10 hover:text-amber-400",
                disabled && "cursor-not-allowed text-zinc-700 opacity-50",
                today && !selected && "border border-amber-400/30 bg-amber-400/5 text-amber-400",
                selected && "bg-amber-400 text-zinc-950 shadow-lg shadow-amber-400/30"
              )}
            >
              {date.getDate()}
            </button>
          )
        })}
      </div>
    </div>
  )
}

