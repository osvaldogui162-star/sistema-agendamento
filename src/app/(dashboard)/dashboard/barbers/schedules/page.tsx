"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { useToast } from "@/components/ui/toast"
import { Button } from "@/components/ui/button"
import { Clock, Save, Loader2, Calendar, User } from "lucide-react"

interface BarberSchedule {
  dia_semana: number // 0 = Domingo, 6 = Sábado
  aberto: boolean
  hora_entrada: string // HH:mm
  hora_saida: string // HH:mm
  pausas?: Array<{
    inicio: string // HH:mm
    fim: string // HH:mm
  }>
}

interface Barber {
  id: string
  nome: string
  horario_trabalho: BarberSchedule[] | null
}

const diasSemana = [
  { id: 0, nome: "Domingo", abreviacao: "Dom" },
  { id: 1, nome: "Segunda-feira", abreviacao: "Seg" },
  { id: 2, nome: "Terça-feira", abreviacao: "Ter" },
  { id: 3, nome: "Quarta-feira", abreviacao: "Qua" },
  { id: 4, nome: "Quinta-feira", abreviacao: "Qui" },
  { id: 5, nome: "Sexta-feira", abreviacao: "Sex" },
  { id: 6, nome: "Sábado", abreviacao: "Sáb" },
]

export default function BarberSchedulesPage() {
  const { addToast } = useToast()
  const [barbers, setBarbers] = useState<Barber[]>([])
  const [selectedBarberId, setSelectedBarberId] = useState<string | null>(null)
  const [schedules, setSchedules] = useState<BarberSchedule[]>([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    loadBarbers()
  }, [])

  useEffect(() => {
    if (selectedBarberId) {
      loadBarberSchedule(selectedBarberId)
    }
  }, [selectedBarberId])

  const loadBarbers = async () => {
    setLoading(true)
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from("barbers")
        .select("id, nome, horario_trabalho")
        .eq("ativo", true)
        .is("deleted_at", null)
        .order("nome")

      if (error) throw error

      setBarbers(data || [])
      if (data && data.length > 0 && !selectedBarberId) {
        setSelectedBarberId(data[0].id)
      }
    } catch (error) {
      addToast({
        type: "error",
        title: "Erro ao carregar barbeiros",
        message: error instanceof Error ? error.message : "Ocorreu um erro",
      })
    } finally {
      setLoading(false)
    }
  }

  const loadBarberSchedule = async (barberId: string) => {
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from("barbers")
        .select("horario_trabalho")
        .eq("id", barberId)
        .single()

      if (error) throw error

      // Se já tem horário, carrega; senão, cria estrutura padrão
      if (data.horario_trabalho && Array.isArray(data.horario_trabalho)) {
        setSchedules(data.horario_trabalho as BarberSchedule[])
      } else {
        // Inicializa com todos os dias fechados
        const defaultSchedules: BarberSchedule[] = diasSemana.map((dia) => ({
          dia_semana: dia.id,
          aberto: false,
          hora_entrada: "09:00",
          hora_saida: "18:00",
          pausas: [],
        }))
        setSchedules(defaultSchedules)
      }
    } catch (error) {
      addToast({
        type: "error",
        title: "Erro ao carregar horário",
        message: error instanceof Error ? error.message : "Ocorreu um erro",
      })
    }
  }

  const updateSchedule = (
    diaIndex: number,
    field: keyof BarberSchedule,
    value: boolean | string
  ) => {
    const newSchedules = [...schedules]
    if (field === "aberto") {
      newSchedules[diaIndex] = {
        ...newSchedules[diaIndex],
        aberto: value as boolean,
      }
    } else if (field === "hora_entrada" || field === "hora_saida") {
      newSchedules[diaIndex] = {
        ...newSchedules[diaIndex],
        [field]: value as string,
      }
    }
    setSchedules(newSchedules)
  }

  const addPause = (diaIndex: number) => {
    const newSchedules = [...schedules]
    if (!newSchedules[diaIndex].pausas) {
      newSchedules[diaIndex].pausas = []
    }
    newSchedules[diaIndex].pausas!.push({
      inicio: "12:00",
      fim: "13:00",
    })
    setSchedules(newSchedules)
  }

  const removePause = (diaIndex: number, pauseIndex: number) => {
    const newSchedules = [...schedules]
    if (newSchedules[diaIndex].pausas) {
      newSchedules[diaIndex].pausas = newSchedules[diaIndex].pausas!.filter(
        (_, i) => i !== pauseIndex
      )
    }
    setSchedules(newSchedules)
  }

  const updatePause = (
    diaIndex: number,
    pauseIndex: number,
    field: "inicio" | "fim",
    value: string
  ) => {
    const newSchedules = [...schedules]
    if (newSchedules[diaIndex].pausas) {
      newSchedules[diaIndex].pausas![pauseIndex] = {
        ...newSchedules[diaIndex].pausas![pauseIndex],
        [field]: value,
      }
      setSchedules(newSchedules)
    }
  }

  const handleSave = async () => {
    if (!selectedBarberId) return

    setSaving(true)
    try {
      const supabase = createClient()
      const { error } = await supabase
        .from("barbers")
        .update({ horario_trabalho: schedules })
        .eq("id", selectedBarberId)

      if (error) throw error

      addToast({
        type: "success",
        title: "Horário guardado",
        message: "O horário do barbeiro foi atualizado com sucesso.",
      })
    } catch (error) {
      addToast({
        type: "error",
        title: "Erro ao guardar",
        message: error instanceof Error ? error.message : "Ocorreu um erro",
      })
    } finally {
      setSaving(false)
    }
  }

  const selectedBarber = barbers.find((b) => b.id === selectedBarberId)

  return (
    <div className="min-h-screen bg-zinc-950 px-6 py-12">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <Clock className="h-6 w-6 text-amber-400" />
            <h1 className="text-3xl font-semibold text-zinc-50">
              Horários dos Barbeiros
            </h1>
          </div>
          <p className="text-sm text-zinc-400">
            Define os dias e horários de trabalho de cada barbeiro
          </p>
        </div>

        {/* Seleção de Barbeiro */}
        <div className="mb-8 rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6">
          <label className="mb-3 block text-sm font-semibold uppercase tracking-[0.15em] text-zinc-400">
            Selecionar Barbeiro
          </label>
          {loading ? (
            <div className="flex items-center gap-2 text-zinc-400">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>A carregar barbeiros...</span>
            </div>
          ) : barbers.length === 0 ? (
            <p className="text-sm text-zinc-500">
              Ainda não tens barbeiros cadastrados. Adiciona barbeiros primeiro.
            </p>
          ) : (
            <div className="flex flex-wrap gap-3">
              {barbers.map((barber) => (
                <button
                  key={barber.id}
                  onClick={() => setSelectedBarberId(barber.id)}
                  className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition-all ${
                    selectedBarberId === barber.id
                      ? "bg-amber-400 text-zinc-950 shadow-[0_8px_24px_rgba(250,204,21,0.3)]"
                      : "border border-zinc-700 bg-zinc-800/50 text-zinc-300 hover:border-amber-400/50 hover:text-amber-300"
                  }`}
                >
                  <User className="h-4 w-4" />
                  {barber.nome}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Horários */}
        {selectedBarberId && selectedBarber && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6">
              <div className="mb-6 flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-semibold text-zinc-50">
                    Horário de {selectedBarber.nome}
                  </h2>
                  <p className="mt-1 text-sm text-zinc-400">
                    Define os dias e horários que este barbeiro trabalha
                  </p>
                </div>
                <Button
                  onClick={handleSave}
                  disabled={saving}
                  className="rounded-full bg-amber-400 px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.15em] text-zinc-950 shadow-[0_8px_24px_rgba(250,204,21,0.4)] hover:bg-amber-300 disabled:opacity-50"
                >
                  {saving ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      A guardar...
                    </>
                  ) : (
                    <>
                      <Save className="mr-2 h-4 w-4" />
                      Guardar Horário
                    </>
                  )}
                </Button>
              </div>

              <div className="space-y-3">
                {schedules.map((schedule, idx) => {
                  const dia = diasSemana.find((d) => d.id === schedule.dia_semana)
                  return (
                    <div
                      key={schedule.dia_semana}
                      className="rounded-xl border border-zinc-800 bg-zinc-800/30 p-4"
                    >
                      <div className="flex items-center gap-4">
                        {/* Checkbox e Nome do Dia */}
                        <div className="flex w-40 items-center gap-3">
                          <input
                            type="checkbox"
                            checked={schedule.aberto}
                            onChange={(e) =>
                              updateSchedule(idx, "aberto", e.target.checked)
                            }
                            className="h-5 w-5 rounded border-zinc-700 bg-zinc-900 text-amber-400 focus:ring-amber-400/20"
                          />
                          <label className="text-sm font-medium text-zinc-300">
                            {dia?.nome}
                          </label>
                        </div>

                        {/* Horários */}
                        {schedule.aberto && (
                          <div className="flex flex-1 items-center gap-4">
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-zinc-500">Entrada</span>
                              <input
                                type="time"
                                value={schedule.hora_entrada}
                                onChange={(e) =>
                                  updateSchedule(idx, "hora_entrada", e.target.value)
                                }
                                className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-50 focus:border-amber-400/50 focus:outline-none focus:ring-2 focus:ring-amber-400/20"
                              />
                            </div>

                            <span className="text-zinc-600">—</span>

                            <div className="flex items-center gap-2">
                              <span className="text-xs text-zinc-500">Saída</span>
                              <input
                                type="time"
                                value={schedule.hora_saida}
                                onChange={(e) =>
                                  updateSchedule(idx, "hora_saida", e.target.value)
                                }
                                className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-50 focus:border-amber-400/50 focus:outline-none focus:ring-2 focus:ring-amber-400/20"
                              />
                            </div>

                            {/* Pausas */}
                            <div className="ml-auto flex items-center gap-2">
                              {schedule.pausas && schedule.pausas.length > 0 && (
                                <div className="flex items-center gap-2 text-xs text-zinc-400">
                                  <Calendar className="h-3 w-3" />
                                  <span>{schedule.pausas.length} pausa(s)</span>
                                </div>
                              )}
                              <Button
                                onClick={() => addPause(idx)}
                                variant="outline"
                                className="h-8 rounded-lg border-zinc-700 bg-zinc-900 px-3 text-xs text-zinc-300 hover:border-amber-400/50 hover:text-amber-300"
                              >
                                + Pausa
                              </Button>
                            </div>
                          </div>
                        )}

                        {!schedule.aberto && (
                          <div className="flex-1 text-sm text-zinc-500">
                            Não trabalha neste dia
                          </div>
                        )}
                      </div>

                      {/* Lista de Pausas */}
                      {schedule.aberto &&
                        schedule.pausas &&
                        schedule.pausas.length > 0 && (
                          <div className="mt-3 space-y-2 border-t border-zinc-800 pt-3">
                            {schedule.pausas.map((pausa, pauseIdx) => (
                              <div
                                key={pauseIdx}
                                className="flex items-center gap-3 rounded-lg bg-zinc-900/50 p-2"
                              >
                                <span className="text-xs text-zinc-500">Pausa:</span>
                                <input
                                  type="time"
                                  value={pausa.inicio}
                                  onChange={(e) =>
                                    updatePause(idx, pauseIdx, "inicio", e.target.value)
                                  }
                                  className="rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs text-zinc-50 focus:border-amber-400/50 focus:outline-none"
                                />
                                <span className="text-xs text-zinc-600">—</span>
                                <input
                                  type="time"
                                  value={pausa.fim}
                                  onChange={(e) =>
                                    updatePause(idx, pauseIdx, "fim", e.target.value)
                                  }
                                  className="rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs text-zinc-50 focus:border-amber-400/50 focus:outline-none"
                                />
                                <Button
                                  onClick={() => removePause(idx, pauseIdx)}
                                  variant="outline"
                                  className="ml-auto h-6 rounded border-zinc-700 bg-zinc-900 px-2 text-xs text-red-400 hover:border-red-500/50 hover:bg-red-500/10"
                                >
                                  Remover
                                </Button>
                              </div>
                            ))}
                          </div>
                        )}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        )}

        {!selectedBarberId && barbers.length > 0 && (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-12 text-center">
            <Calendar className="mx-auto mb-4 h-12 w-12 text-zinc-600" />
            <p className="text-sm text-zinc-400">
              Seleciona um barbeiro para definir o horário
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

