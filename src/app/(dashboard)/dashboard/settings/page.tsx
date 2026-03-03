"use client"

import { useEffect, useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Select } from "@/components/ui/select"
import { useToast } from "@/components/ui/toast"
import {
  Clock,
  CreditCard,
  Calendar,
  MessageSquare,
  Save,
  Globe,
  DollarSign,
} from "lucide-react"
import { LanguageSelector } from "@/components/ui/language-selector"
import { getLocaleConfig } from "@/lib/i18n/utils"
import { NotificationSettings } from "@/components/pwa/notification-settings"

interface WorkSchedule {
  [key: string]: {
    enabled: boolean
    start: string
    end: string
  }
}

const DAYS_OF_WEEK = [
  { key: "monday", label: "Segunda-feira" },
  { key: "tuesday", label: "Terça-feira" },
  { key: "wednesday", label: "Quarta-feira" },
  { key: "thursday", label: "Quinta-feira" },
  { key: "friday", label: "Sexta-feira" },
  { key: "saturday", label: "Sábado" },
  { key: "sunday", label: "Domingo" },
]

const DEFAULT_DURATIONS = [15, 30, 45, 60, 90, 120]

export default function SettingsPage() {
  const router = useRouter()
  const { addToast } = useToast()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [activeTab, setActiveTab] = useState<"general" | "hours">("general")
  const [tenantId, setTenantId] = useState<string | null>(null)

  // Configurações gerais
  const [pagamentoAntecipado, setPagamentoAntecipado] = useState(false)
  const [duracaoPadrao, setDuracaoPadrao] = useState(30)
  const [limiteAgendamentos, setLimiteAgendamentos] = useState(2)
  const [mensagemSucesso, setMensagemSucesso] = useState("")
  const [idioma, setIdioma] = useState<"pt-PT" | "en-US" | "fr-FR">("pt-PT")
  const [timezone, setTimezone] = useState("Europe/Lisbon")
  const [moeda, setMoeda] = useState<"EUR" | "USD" | "GBP" | "BRL" | "AOA">("EUR")

  // Horários de atendimento
  const [horariosAtendimento, setHorariosAtendimento] = useState<WorkSchedule>({})

  // Inicializar horários padrão
  const initializeWorkSchedule = (): WorkSchedule => {
    const schedule: WorkSchedule = {}
    DAYS_OF_WEEK.forEach((day) => {
      schedule[day.key] = {
        enabled: day.key !== "sunday",
        start: "09:00",
        end: "18:00",
      }
    })
    return schedule
  }

  const loadSettings = useCallback(async () => {
    try {
      const supabase = createClient()

      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        router.push("/login")
        return
      }

      const { data: tenantUser } = await supabase
        .from("tenant_users")
        .select("tenant_id")
        .eq("user_id", user.id)
        .is("deleted_at", null)
        .maybeSingle()

      if (!tenantUser?.tenant_id) {
        router.push("/onboarding")
        return
      }

      const id = tenantUser.tenant_id
      setTenantId(id)

      // Carregar configurações
      const { data: settings } = await supabase
        .from("tenant_settings")
        .select("*")
        .eq("tenant_id", id)
        .maybeSingle()

      if (settings) {
        setPagamentoAntecipado(settings.pagamento_antecipado || false)
        setDuracaoPadrao(settings.duracao_padrao_minutos || 30)
        setLimiteAgendamentos(settings.limite_agendamentos_por_cliente || 2)
        setMensagemSucesso(settings.mensagem_agendamento_sucesso || "")
        setIdioma((settings.idioma as "pt-PT" | "en-US" | "fr-FR") || "pt-PT")
        setTimezone(settings.timezone || "Europe/Lisbon")
        setMoeda((settings.moeda as "EUR" | "USD" | "GBP" | "BRL" | "AOA") || "EUR")
        setHorariosAtendimento(
          (settings.horarios_atendimento as WorkSchedule) || initializeWorkSchedule()
        )
      } else {
        // Usar valores padrão se não existir configuração
        setHorariosAtendimento(initializeWorkSchedule())
      }
    } catch (error) {
      console.error("Erro ao carregar configurações:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível carregar as configurações.",
      })
    } finally {
      setLoading(false)
    }
  }, [router, addToast])

  useEffect(() => {
    loadSettings()
  }, [loadSettings])

  const handleSave = async () => {
    if (!tenantId) return

    setSaving(true)
    try {
      const supabase = createClient()

      const settingsData = {
        tenant_id: tenantId,
        pagamento_antecipado: pagamentoAntecipado,
        duracao_padrao_minutos: duracaoPadrao,
        limite_agendamentos_por_cliente: limiteAgendamentos,
        mensagem_agendamento_sucesso: mensagemSucesso.trim() || null,
        idioma: idioma,
        timezone: timezone,
        moeda: moeda,
        horarios_atendimento: horariosAtendimento,
      }

      // Upsert (insert ou update)
      const { error } = await supabase
        .from("tenant_settings")
        .upsert(settingsData, {
          onConflict: "tenant_id",
        })

      if (error) throw error

      addToast({
        type: "success",
        title: "Sucesso",
        message: "Configurações salvas com sucesso.",
      })
    } catch (error) {
      console.error("Erro ao salvar configurações:", error)
      const errorMessage = error instanceof Error ? error.message : "Não foi possível salvar as configurações."
      addToast({
        type: "error",
        title: "Erro",
        message: errorMessage,
      })
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="mb-4 inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-amber-400 border-r-transparent" />
          <p className="text-sm text-zinc-400">A carregar configurações...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 animate__animated animate__fadeIn">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold text-zinc-50">Configurações</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Gerir as configurações do sistema da barbearia
          </p>
        </div>
        <Button
          onClick={handleSave}
          disabled={saving}
          className="rounded-full bg-amber-400 text-zinc-950 text-xs font-semibold uppercase tracking-[0.2em] shadow-[0_18px_40px_rgba(250,204,21,0.4)] hover:bg-amber-300 transition-all duration-300"
        >
          <Save className="h-4 w-4" />
          {saving ? "A guardar..." : "Salvar"}
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-zinc-800">
        <button
          onClick={() => setActiveTab("general")}
          className={`px-6 py-3 text-sm font-semibold transition-colors ${
            activeTab === "general"
              ? "border-b-2 border-amber-400 text-amber-400"
              : "text-zinc-500 hover:text-zinc-300"
          }`}
        >
          Geral
        </button>
        <button
          onClick={() => setActiveTab("hours")}
          className={`px-6 py-3 text-sm font-semibold transition-colors ${
            activeTab === "hours"
              ? "border-b-2 border-amber-400 text-amber-400"
              : "text-zinc-500 hover:text-zinc-300"
          }`}
        >
          Horários de Atendimento
        </button>
      </div>

      {/* Conteúdo das Tabs */}
      <div className="space-y-6">
        {activeTab === "general" ? (
          /* Tab Geral */
          <div className="space-y-6">
            {/* Pagamento Antecipado */}
            <div className="rounded-2xl border border-zinc-800/50 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6 backdrop-blur-md">
              <div className="flex items-start justify-between gap-6">
                <div className="flex-1">
                  <div className="mb-3 flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-400/10 text-amber-400">
                      <CreditCard className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-zinc-50">Pagamento Antecipado</h3>
                      <p className="mt-1 text-sm text-zinc-400">
                        Exigir pagamento antes do agendamento?
                      </p>
                    </div>
                  </div>
                  <p className="ml-13 text-xs text-zinc-500">
                    {pagamentoAntecipado ? (
                      <span>
                        <span className="font-semibold text-amber-400">ON:</span> O cliente deve
                        pagar antes de agendar o serviço.
                      </span>
                    ) : (
                      <span>
                        <span className="font-semibold text-zinc-500">OFF:</span> O cliente pode
                        agendar sem pagamento antecipado.
                      </span>
                    )}
                  </p>
                </div>
                <div className="flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => setPagamentoAntecipado(!pagamentoAntecipado)}
                    className={`group relative inline-flex h-8 w-14 cursor-pointer items-center rounded-full transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-amber-400/50 focus:ring-offset-2 focus:ring-offset-zinc-900 ${
                      pagamentoAntecipado
                        ? "bg-amber-400 shadow-[0_0_20px_rgba(250,204,21,0.4)]"
                        : "bg-zinc-700 hover:bg-zinc-600"
                    }`}
                    role="switch"
                    aria-checked={pagamentoAntecipado}
                    aria-label="Ativar pagamento antecipado"
                  >
                    <span
                      className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-lg transition-all duration-300 ${
                        pagamentoAntecipado ? "translate-x-7" : "translate-x-1"
                      } ${pagamentoAntecipado ? "scale-110" : ""}`}
                    />
                  </button>
                </div>
              </div>
            </div>

            {/* Duração Padrão */}
            <div className="rounded-2xl border border-zinc-800/50 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6 backdrop-blur-md">
              <div className="mb-4 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-400/10 text-blue-400">
                  <Clock className="h-5 w-5" />
                </div>
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-zinc-50">
                    Duração padrão dos serviços
                  </h3>
                  <p className="mt-1 text-sm text-zinc-400">
                    Tempo padrão (caso não seja definido por serviço)
                  </p>
                </div>
              </div>
              <Select
                value={duracaoPadrao.toString()}
                onChange={(e) => setDuracaoPadrao(parseInt(e.target.value))}
                className="max-w-xs"
              >
                {DEFAULT_DURATIONS.map((duration) => (
                  <option key={duration} value={duration.toString()}>
                    {duration} min
                  </option>
                ))}
              </Select>
            </div>

            {/* Limite de Agendamentos */}
            <div className="rounded-2xl border border-zinc-800/50 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6 backdrop-blur-md">
              <div className="mb-4 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-400/10 text-emerald-400">
                  <Calendar className="h-5 w-5" />
                </div>
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-zinc-50">
                    Limite de Agendamentos por Cliente
                  </h3>
                  <p className="mt-1 text-sm text-zinc-400">
                    Máximo de agendamentos por cliente por dia
                  </p>
                </div>
              </div>
              <Input
                type="number"
                min="1"
                max="10"
                value={limiteAgendamentos}
                onChange={(e) => {
                  const value = parseInt(e.target.value) || 1
                  if (value >= 1 && value <= 10) {
                    setLimiteAgendamentos(value)
                  }
                }}
                className="max-w-xs"
              />
            </div>

            {/* Mensagem Personalizada */}
            <div className="rounded-2xl border border-zinc-800/50 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6 backdrop-blur-md">
              <div className="mb-4 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-400/10 text-purple-400">
                  <MessageSquare className="h-5 w-5" />
                </div>
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-zinc-50">
                    Mensagem personalizada ao final do agendamento{" "}
                    <span className="text-xs font-normal text-zinc-500">(Opcional)</span>
                  </h3>
                  <p className="mt-1 text-sm text-zinc-400">
                    Escreva uma mensagem de agradecimento ou instruções que aparecerá na tela de
                    sucesso do agendamento.
                  </p>
                </div>
              </div>
              <Textarea
                value={mensagemSucesso}
                onChange={(e) => setMensagemSucesso(e.target.value)}
                placeholder="Ex: Obrigado por agendar conosco. Se faltar a gente vai te caçar onde quer que você se esconda!"
                rows={4}
                className="max-w-2xl"
              />
            </div>

            {/* Notificações PWA */}
            <NotificationSettings />

            {/* Idioma e Localização */}
            <div className="rounded-2xl border border-zinc-800/50 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6 backdrop-blur-md">
              <div className="mb-4 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-cyan-400/10 text-cyan-400">
                  <Globe className="h-5 w-5" />
                </div>
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-zinc-50">Idioma e Localização</h3>
                  <p className="mt-1 text-sm text-zinc-400">
                    Configure o idioma da interface e o fuso horário do estabelecimento
                  </p>
                </div>
              </div>
              <div className="space-y-4">
                {/* Idioma */}
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">Idioma</label>
                  <LanguageSelector
                    currentLocale={idioma}
                    onLocaleChange={(newLocale) => {
                      setIdioma(newLocale)
                      const config = getLocaleConfig(newLocale)
                      setTimezone(config.timezone)
                      if (config.currency === "EUR" || config.currency === "USD") {
                        setMoeda(config.currency)
                      }
                    }}
                    className="max-w-xs"
                  />
                </div>

                {/* Timezone */}
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">Fuso Horário</label>
                  <Select
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className="max-w-xs"
                  >
                    <optgroup label="Europa">
                      <option value="Europe/Lisbon">Lisboa (GMT+0/+1)</option>
                      <option value="Europe/Paris">Paris (GMT+1/+2)</option>
                      <option value="Europe/London">Londres (GMT+0/+1)</option>
                      <option value="Europe/Madrid">Madrid (GMT+1/+2)</option>
                    </optgroup>
                    <optgroup label="América">
                      <option value="America/New_York">Nova Iorque (GMT-5/-4)</option>
                      <option value="America/Los_Angeles">Los Angeles (GMT-8/-7)</option>
                      <option value="America/Sao_Paulo">São Paulo (GMT-3)</option>
                    </optgroup>
                    <optgroup label="África">
                      <option value="Africa/Luanda">Luanda (GMT+1)</option>
                    </optgroup>
                  </Select>
                </div>

                {/* Moeda */}
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">Moeda</label>
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-400/10 text-emerald-400">
                      <DollarSign className="h-5 w-5" />
                    </div>
                    <Select
                      value={moeda}
                      onChange={(e) => setMoeda(e.target.value as "EUR" | "USD" | "GBP" | "BRL" | "AOA")}
                      className="max-w-xs"
                    >
                      <option value="EUR">EUR - Euro (€)</option>
                      <option value="USD">USD - Dólar Americano ($)</option>
                      <option value="GBP">GBP - Libra Esterlina (£)</option>
                      <option value="BRL">BRL - Real Brasileiro (R$)</option>
                      <option value="AOA">AOA - Kwanza Angolano (Kz)</option>
                    </Select>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Tab Horários de Atendimento */
          <div className="space-y-6">
            <div className="rounded-2xl border border-zinc-800/50 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6 backdrop-blur-md">
              <div className="mb-6 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-400/10 text-amber-400">
                  <Clock className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-zinc-50">
                    Horários de Atendimento do Estabelecimento
                  </h3>
                  <p className="mt-1 text-sm text-zinc-400">
                    Configure os horários de funcionamento da barbearia
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                {DAYS_OF_WEEK.map((day) => {
                  const schedule = horariosAtendimento[day.key] || {
                    enabled: false,
                    start: "09:00",
                    end: "18:00",
                  }
                  return (
                    <div
                      key={day.key}
                      className="flex items-center gap-4 rounded-lg border border-zinc-800 bg-zinc-950/50 p-4"
                    >
                      <label className="flex min-w-[140px] items-center gap-2">
                        <input
                          type="checkbox"
                          checked={schedule.enabled}
                          onChange={(e) => {
                            setHorariosAtendimento({
                              ...horariosAtendimento,
                              [day.key]: {
                                ...schedule,
                                enabled: e.target.checked,
                              },
                            })
                          }}
                          className="h-4 w-4 rounded border-zinc-700 bg-zinc-800 text-amber-400 focus:ring-amber-400/50"
                        />
                        <span className="text-sm font-medium text-zinc-300">{day.label}</span>
                      </label>
                      {schedule.enabled && (
                        <div className="flex flex-1 items-center gap-2">
                          <Input
                            type="time"
                            value={schedule.start}
                            onChange={(e) => {
                              setHorariosAtendimento({
                                ...horariosAtendimento,
                                [day.key]: {
                                  ...schedule,
                                  start: e.target.value,
                                },
                              })
                            }}
                            className="flex-1"
                          />
                          <span className="text-zinc-500">até</span>
                          <Input
                            type="time"
                            value={schedule.end}
                            onChange={(e) => {
                              setHorariosAtendimento({
                                ...horariosAtendimento,
                                [day.key]: {
                                  ...schedule,
                                  end: e.target.value,
                                },
                              })
                            }}
                            className="flex-1"
                          />
                        </div>
                      )}
                      {!schedule.enabled && (
                        <span className="text-xs text-zinc-500 italic">Fechado</span>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

