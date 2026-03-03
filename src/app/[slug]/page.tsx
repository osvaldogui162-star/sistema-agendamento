"use client"
/* eslint-disable */

import { useEffect, useState, useCallback } from "react"
import { useParams, useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Calendar } from "@/components/ui/calendar"
import { CustomSelect } from "@/components/ui/custom-select"
import { LanguageSelector } from "@/components/ui/language-selector"
import { useLocale } from "@/lib/i18n/client"
import { type LocaleCode } from "@/lib/i18n/utils"
import { useToast } from "@/components/ui/toast"
import { cn } from "@/lib/utils"
import Image from "next/image"
import { CheckoutButton } from "@/components/stripe/checkout-button"
import {
  Calendar as CalendarIcon,
  Clock,
  Scissors,
  User,
  Phone,
  Mail,
  MapPin,
  CheckCircle2,
  Loader2,
  ArrowLeft,
  Sparkles,
  Star,
  CreditCard,
  XCircle,
} from "lucide-react"

interface Tenant {
  id: string
  nome: string
  slug: string
  email: string
  telefone: string
  morada: string
  cidade: string
  logo_url: string | null
  descricao: string | null
}

interface Service {
  id: string
  nome: string
  preco: number
  duracao_minutos: number
  descricao: string | null
}

interface Barber {
  id: string
  nome: string
  avatar_url: string | null
  especialidades: string[] | null
}

interface TenantSettings {
  pagamento_antecipado: boolean
  mensagem_agendamento_sucesso: string | null
  horarios_atendimento: {
    [key: string]: {
      enabled: boolean
      start: string
      end: string
    }
  }
}

interface TimeSlot {
  time: string
  available: boolean
}

const slides = [
  {
    id: 1,
    imageUrl: "https://images.unsplash.com/photo-1621605815971-fbc98d665033?w=1200&h=800&fit=crop&q=80",
    alt: "Barbeiro profissional a cortar cabelo",
  },
  {
    id: 2,
    imageUrl: "https://images.unsplash.com/photo-1585747860715-2ba37e788b70?w=1200&h=800&fit=crop&q=80",
    alt: "Barbeiro a fazer corte moderno",
  },
  {
    id: 3,
    imageUrl: "https://images.unsplash.com/photo-1622296242916-c28dd47c3a1a?w=1200&h=800&fit=crop&q=80",
    alt: "Profissional de barbearia a trabalhar",
  },
  {
    id: 4,
    imageUrl: "https://images.unsplash.com/photo-1503951914875-452162b0f3f1?w=1200&h=800&fit=crop&q=80",
    alt: "Corte de cabelo profissional",
  },
]

function HeroSlideshow() {
  const [activeIndex, setActiveIndex] = useState(0)

  useEffect(() => {
    const interval = setInterval(() => {
      setActiveIndex((current) => (current + 1) % slides.length)
    }, 6000)

    return () => clearInterval(interval)
  }, [])

  return (
    <div className="relative h-full w-full overflow-hidden rounded-3xl bg-gradient-to-br from-zinc-900 via-zinc-800 to-zinc-900 shadow-2xl">
      {slides.map((slide, index) => (
        <div
          key={slide.id}
          className={`absolute inset-0 transition-all duration-[1500ms] ease-out ${
            index === activeIndex
              ? "opacity-100 scale-105"
              : "opacity-0 scale-100"
          }`}
        >
          <Image
            src={slide.imageUrl}
            alt={slide.alt}
            fill
            priority={index === 0}
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="object-cover"
          />
        </div>
      ))}
      <div className="absolute inset-0 bg-gradient-to-t from-zinc-950/80 via-zinc-950/40 to-transparent" />
    </div>
  )
}

// Helper para obter datas rápidas
function getQuickDates(): Array<{ id: string; label: string; date: Date; value: string }> {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  
  const tomorrow = new Date(today)
  tomorrow.setDate(tomorrow.getDate() + 1)
  
  const dayAfter = new Date(today)
  dayAfter.setDate(dayAfter.getDate() + 2)
  
  const thisWeekend = new Date(today)
  const dayOfWeek = today.getDay()
  const daysUntilSaturday = 6 - dayOfWeek
  thisWeekend.setDate(today.getDate() + (daysUntilSaturday > 0 ? daysUntilSaturday : 7))
  
  const nextWeek = new Date(today)
  nextWeek.setDate(nextWeek.getDate() + 7)

  return [
    {
      id: "today",
      label: "Hoje",
      date: today,
      value: today.toISOString().split("T")[0],
    },
    {
      id: "tomorrow",
      label: "Amanhã",
      date: tomorrow,
      value: tomorrow.toISOString().split("T")[0],
    },
    {
      id: "day-after",
      label: dayAfter.toLocaleDateString("pt-PT", { weekday: "long", day: "numeric" }),
      date: dayAfter,
      value: dayAfter.toISOString().split("T")[0],
    },
    {
      id: "weekend",
      label: "Este Fim de Semana",
      date: thisWeekend,
      value: thisWeekend.toISOString().split("T")[0],
    },
    {
      id: "next-week",
      label: "Próxima Semana",
      date: nextWeek,
      value: nextWeek.toISOString().split("T")[0],
    },
  ]
}

export default function PublicBookingPage() {
  const params = useParams()
  const router = useRouter()
  const slug = params?.slug as string
  const { locale, changeLocale } = useLocale()
  const { addToast } = useToast()

  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [step, setStep] = useState<"form" | "success">("form")
  const [showCalendar, setShowCalendar] = useState(false)
  const [createdAppointmentId, setCreatedAppointmentId] = useState<string | null>(null)

  const [tenant, setTenant] = useState<Tenant | null>(null)
  const [settings, setSettings] = useState<TenantSettings | null>(null)
  const [services, setServices] = useState<Service[]>([])
  const [barbers, setBarbers] = useState<Barber[]>([])

  // Form state
  const [selectedService, setSelectedService] = useState<string>("")
  const [selectedBarber, setSelectedBarber] = useState<string>("")
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)
  const [selectedDateString, setSelectedDateString] = useState<string>("")
  const [selectedTime, setSelectedTime] = useState<string>("")
  const [timeSlots, setTimeSlots] = useState<TimeSlot[]>([])
  const [loadingSlots, setLoadingSlots] = useState(false)

  // Client info
  const [clienteNome, setClienteNome] = useState("")
  const [clienteEmail, setClienteEmail] = useState("")
  const [clienteTelefone, setClienteTelefone] = useState("")
  const [clienteNotas, setClienteNotas] = useState("")

  // Payment info
  const [paymentData, setPaymentData] = useState({
    metodo_pagamento: "card" as "card" | "cash" | "bank_transfer" | "other",
    valor: "",
    pago: false,
  })
  
  // Stripe payment state
  const [stripeClientSecret, setStripeClientSecret] = useState<string | null>(null)
  const [stripeLoading, setStripeLoading] = useState(false)
  const [paymentProcessed, setPaymentProcessed] = useState(false)

  // Load tenant and data
  const loadData = useCallback(async () => {
    if (!slug) {
      setLoading(false)
      return
    }

    try {
      const supabase = createClient()

      // Buscar tenant pelo slug
      const { data: tenantData, error: tenantError } = await supabase
        .from("tenants")
        .select("id, nome, slug, email, telefone, morada, cidade, logo_url, descricao")
        .eq("slug", slug)
        .is("deleted_at", null)
        .maybeSingle()

      if (tenantError) {
        console.error("Erro ao buscar tenant:", tenantError)
        setLoading(false)
        return
      }

      if (!tenantData) {
        setLoading(false)
        return
      }

      setTenant(tenantData as Tenant)
      const tenantId = tenantData.id

      // Buscar dados em paralelo
      const [settingsResult, servicesResult, barbersResult] = await Promise.allSettled([
        supabase
          .from("tenant_settings")
          .select("*")
          .eq("tenant_id", tenantId)
          .maybeSingle(),
        supabase
          .from("services")
          .select("*")
          .eq("tenant_id", tenantId)
          .eq("ativo", true)
          .is("deleted_at", null)
          .order("nome"),
        supabase
          .from("barbers")
          .select("id, nome, avatar_url, especialidades")
          .eq("tenant_id", tenantId)
          .eq("ativo", true)
          .is("deleted_at", null)
          .order("nome"),
      ])

      // Processar configurações
      if (settingsResult.status === "fulfilled" && settingsResult.value.data) {
        setSettings({
          pagamento_antecipado: settingsResult.value.data.pagamento_antecipado || false,
          mensagem_agendamento_sucesso: settingsResult.value.data.mensagem_agendamento_sucesso,
          horarios_atendimento: (settingsResult.value.data.horarios_atendimento as TenantSettings["horarios_atendimento"]) || {},
        })
      }

      // Processar serviços
      if (servicesResult.status === "fulfilled" && servicesResult.value.data) {
        setServices(servicesResult.value.data as Service[])
      }

      // Processar barbeiros
      if (barbersResult.status === "fulfilled" && barbersResult.value.data) {
        setBarbers(barbersResult.value.data as Barber[])
      }
    } catch (error) {
      console.error("Erro ao carregar dados:", error)
      addToast({
        type: "error",
        title: "Erro ao carregar dados",
        message: "Não foi possível carregar as informações da barbearia. Por favor, tente novamente.",
      })
    } finally {
      setLoading(false)
    }
  }, [slug, addToast])

  useEffect(() => {
    if (slug) {
      loadData()
    }
  }, [slug, loadData])

  // Generate available time slots
  const generateTimeSlots = useCallback(async () => {
    if (!selectedDateString || !selectedBarber || !selectedService) {
      setTimeSlots([])
      return
    }

    setLoadingSlots(true)
    try {
      const supabase = createClient()
      if (!tenant) return

      // Get service duration
      const service = services.find((s) => s.id === selectedService)
      if (!service) return

      const duration = service.duracao_minutos || 30

      // Get barber schedule
      const { data: barberData } = await supabase
        .from("barbers")
        .select("horario_trabalho")
        .eq("id", selectedBarber)
        .single()

      const selectedDateObj = new Date(selectedDateString)
      const dayOfWeek = selectedDateObj.getDay()

      // Get working hours
      let workHours: { enabled: boolean; start: string; end: string } | null = null

      if (barberData?.horario_trabalho && Array.isArray(barberData.horario_trabalho)) {
        const barberSchedule = barberData.horario_trabalho.find(
          (s: { dia_semana: number; aberto: boolean; hora_entrada?: string; hora_saida?: string }) => s.dia_semana === dayOfWeek
        )
        if (barberSchedule && barberSchedule.aberto) {
          workHours = {
            enabled: true,
            start: barberSchedule.hora_entrada || "09:00",
            end: barberSchedule.hora_saida || "18:00",
          }
        }
      }

      // Fallback to tenant settings
      if (!workHours) {
        const dayNames = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"]
        const dayName = dayNames[dayOfWeek]
        const tenantHours = settings?.horarios_atendimento?.[dayName]
        
        if (tenantHours && tenantHours.enabled) {
          workHours = {
            enabled: true,
            start: tenantHours.start || "09:00",
            end: tenantHours.end || "18:00",
          }
        } else {
          workHours = {
            enabled: dayOfWeek !== 0 && dayOfWeek !== 6,
            start: "09:00",
            end: "18:00",
          }
        }
      }

      if (!workHours.enabled) {
        setTimeSlots([])
        setLoadingSlots(false)
        return
      }

      // Get existing appointments
      const startOfDay = new Date(selectedDateString)
      startOfDay.setHours(0, 0, 0, 0)
      const endOfDay = new Date(selectedDateString)
      endOfDay.setHours(23, 59, 59, 999)

      const { data: existingAppointments } = await supabase
        .from("appointments")
        .select("data_hora_inicio, data_hora_fim")
        .eq("tenant_id", tenant.id)
        .eq("barber_id", selectedBarber)
        .gte("data_hora_inicio", startOfDay.toISOString())
        .lte("data_hora_inicio", endOfDay.toISOString())
        .in("estado", ["scheduled", "confirmed", "in_progress"])
        .is("deleted_at", null)

      const now = new Date()

      // Generate slots
      const slots: TimeSlot[] = []
      const [startHour, startMin] = workHours.start.split(":").map(Number)
      const [endHour, endMin] = workHours.end.split(":").map(Number)

      const startTime = new Date(selectedDateString)
      startTime.setHours(startHour, startMin, 0, 0)

      const endTime = new Date(selectedDateString)
      endTime.setHours(endHour, endMin, 0, 0)

      let currentTime = new Date(startTime)

      while (currentTime < endTime) {
        const slotEnd = new Date(currentTime.getTime() + duration * 60000)

        if (slotEnd <= endTime) {
          const timeStr = `${String(currentTime.getHours()).padStart(2, "0")}:${String(currentTime.getMinutes()).padStart(2, "0")}`
          const slotStartISO = currentTime.toISOString()
          const slotEndISO = slotEnd.toISOString()

          // Check conflicts
          const hasConflict = existingAppointments?.some((apt) => {
            const aptStart = new Date(apt.data_hora_inicio)
            const aptEnd = new Date(apt.data_hora_fim)
            const slotStart = new Date(slotStartISO)
            const slotEnd = new Date(slotEndISO)
            return (
              (aptStart < slotEnd && aptEnd > slotStart) ||
              (aptStart.toISOString() === slotStartISO)
            )
          })

          const isPast = currentTime < now

          slots.push({
            time: timeStr,
            available: !hasConflict && !isPast,
          })
        }

        currentTime = new Date(currentTime.getTime() + 30 * 60000)
      }

      setTimeSlots(slots)
    } catch (error) {
      console.error("Erro ao gerar slots:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível carregar os horários disponíveis. Por favor, tente novamente.",
      })
    } finally {
      setLoadingSlots(false)
    }
  }, [selectedDateString, selectedBarber, selectedService, tenant, services, settings, addToast])

  useEffect(() => {
    generateTimeSlots()
  }, [generateTimeSlots])

  // Handle date selection
  const handleDateSelect = (date: Date) => {
    setSelectedDate(date)
    setSelectedDateString(date.toISOString().split("T")[0])
    setSelectedTime("")
    setShowCalendar(false)
  }

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!tenant || !selectedService || !selectedBarber || !selectedDateString || !selectedTime) return

    // VALIDAÇÃO RIGOROSA: Pagamento antecipado é obrigatório
    if (settings?.pagamento_antecipado) {
      const service = services.find((s) => s.id === selectedService)
      const valorEsperado = service?.preco || 0

      // Para pagamento com cartão, verificar ambos os estados
      if (paymentData.metodo_pagamento === "card") {
        if (!paymentProcessed || !paymentData.pago) {
          addToast({
            type: "error",
            title: "Pagamento Obrigatório",
            message: "O pagamento com cartão deve ser concluído antes de confirmar a marcação. Por favor, complete o pagamento.",
          })
          e.preventDefault()
          return
        }
      } else {
        // Para pagamento offline, verificar se foi pago e se o valor é suficiente
        if (!paymentData.pago) {
          addToast({
            type: "error",
            title: "Pagamento Obrigatório",
            message: "O pagamento antecipado é obrigatório. Por favor, complete o pagamento antes de confirmar a marcação.",
          })
          e.preventDefault()
          return
        }

        const valorPago = parseFloat(paymentData.valor) || 0
        if (valorPago < valorEsperado) {
          addToast({
            type: "error",
            title: "Valor Insuficiente",
            message: `O valor pago (${valorPago.toFixed(2)}€) é inferior ao valor do serviço (${valorEsperado.toFixed(2)}€).`,
          })
          e.preventDefault()
          return
        }
      }
    }

    setSubmitting(true)
    try {
      const supabase = createClient()

      const service = services.find((s) => s.id === selectedService)
      if (!service) return

      const duration = service.duracao_minutos || 30

      // Create datetime
      const [hours, minutes] = selectedTime.split(":").map(Number)
      const appointmentStart = new Date(selectedDateString)
      appointmentStart.setHours(hours, minutes, 0, 0)
      const appointmentEnd = new Date(appointmentStart.getTime() + duration * 60000)

      // Find or create client
      let clientId: string | null = null
      if (clienteTelefone) {
        try {
          // Try to find existing client
          const { data: existingClient } = await supabase
            .from("clients")
            .select("id")
            .eq("tenant_id", tenant.id)
            .eq("telefone", clienteTelefone)
            .is("deleted_at", null)
            .maybeSingle()

          if (existingClient) {
            clientId = existingClient.id
            // Update client info if needed
            await supabase
              .from("clients")
              .update({
                nome: clienteNome,
                email: clienteEmail || null,
                updated_at: new Date().toISOString(),
              })
              .eq("id", clientId)
          } else {
            // Create new client
            const { data: newClient, error: clientError } = await supabase
              .from("clients")
              .insert({
                tenant_id: tenant.id,
                nome: clienteNome,
                telefone: clienteTelefone,
                email: clienteEmail || null,
                status: "ativo",
              })
              .select("id")
              .single()

            if (clientError) {
              console.warn("Erro ao criar cliente:", clientError)
              // Continue without client_id if creation fails
            } else {
              clientId = newClient.id
            }
          }
        } catch (error) {
          console.warn("Erro ao processar cliente:", error)
          // Continue without client_id if there's an error
        }
      }

      // Create appointment
      const { data: appointmentData, error: appointmentError } = await supabase
        .from("appointments")
        .insert({
          tenant_id: tenant.id,
          service_id: selectedService,
          barber_id: selectedBarber,
          client_id: clientId,
          cliente_nome: clienteNome,
          cliente_email: clienteEmail || null,
          cliente_telefone: clienteTelefone || null,
          cliente_notas: clienteNotas || null,
          data_hora_inicio: appointmentStart.toISOString(),
          data_hora_fim: appointmentEnd.toISOString(),
          estado: "scheduled",
        })
        .select("id")
        .single()

      if (appointmentError) {
        // Extrair mensagem de erro amigável
        let errorMessage = "Erro ao criar marcação. Por favor, tente novamente."
        
        // Se o erro contém uma mensagem de validação do banco de dados
        if (appointmentError.message) {
          // Mensagens de erro do PostgreSQL geralmente vêm no formato "ERROR: mensagem"
          const match = appointmentError.message.match(/ERROR:\s*(.+)/i)
          if (match) {
            errorMessage = match[1].trim()
          } else if (appointmentError.message.includes("Limite") || 
                     appointmentError.message.includes("horário") ||
                     appointmentError.message.includes("disponível") ||
                     appointmentError.message.includes("conflito") ||
                     appointmentError.message.includes("buffer")) {
            errorMessage = appointmentError.message
          }
        }
        
        throw new Error(errorMessage)
      }

      if (appointmentData?.id) {
        setCreatedAppointmentId(appointmentData.id)

        // VALIDAÇÃO FINAL: Verificar novamente antes de criar o pagamento
        if (settings?.pagamento_antecipado) {
          const service = services.find((s) => s.id === selectedService)
          const valorEsperado = service?.preco || 0
          
          // Verificação rigorosa para pagamento com cartão
          if (paymentData.metodo_pagamento === "card") {
            if (!paymentProcessed || !paymentData.pago) {
              // Se chegou aqui sem pagamento, algo está errado - deletar o appointment
              await supabase.from("appointments").delete().eq("id", appointmentData.id)
              throw new Error("Pagamento não confirmado. A marcação foi cancelada.")
            }
          } else {
            // Verificação rigorosa para pagamento offline
            const valorPago = parseFloat(paymentData.valor) || 0
            if (!paymentData.pago || valorPago < valorEsperado) {
              // Se chegou aqui sem pagamento válido, algo está errado - deletar o appointment
              await supabase.from("appointments").delete().eq("id", appointmentData.id)
              throw new Error("Pagamento inválido. A marcação foi cancelada.")
            }
          }
        }

        // Criar pagamento se pagamento antecipado estiver ativo
        if (settings?.pagamento_antecipado && paymentData.pago) {
          const valor = parseFloat(paymentData.valor) || service.preco
          
          // Se foi pagamento com Stripe, buscar payment intent
          let gatewayPaymentIntentId = null
          if (paymentData.metodo_pagamento === "card" && stripeClientSecret) {
            // O payment intent já foi criado, buscar do estado ou metadata
            // Em produção, isso viria do webhook ou da resposta do checkout
            const paymentIntentMatch = stripeClientSecret.match(/pi_[a-zA-Z0-9]+/)
            if (paymentIntentMatch) {
              gatewayPaymentIntentId = paymentIntentMatch[0]
            }
          }

          await supabase.from("payments").insert([
            {
              tenant_id: tenant.id,
              appointment_id: appointmentData.id,
              gateway_payment_intent_id: gatewayPaymentIntentId,
              valor,
              moeda: "EUR",
              status: paymentData.metodo_pagamento === "card" ? "processing" : "completed",
              metodo_pagamento: paymentData.metodo_pagamento,
              data_pagamento: paymentData.metodo_pagamento === "card" ? null : new Date().toISOString(),
            },
          ])
        }

        // Enviar email de confirmação e sincronizar com Google Calendar (em background)
        if (clienteEmail) {
          try {
            // Enviar email de confirmação
            await fetch("/api/notifications/send-email", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                type: "confirmation",
                appointmentId: appointmentData.id,
                tenantId: tenant.id,
              }),
            })

            // Sincronizar com Google Calendar (se integrado)
            try {
              await fetch("/api/integrations/google/sync", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  appointmentId: appointmentData.id,
                  tenantId: tenant.id,
                }),
              })
            } catch (error) {
              // Silenciar erro se Google Calendar não estiver configurado
              console.log("Google Calendar não configurado ou erro na sincronização")
            }
          } catch (error) {
            // Não bloquear o fluxo se houver erro nas notificações
            console.error("Erro ao enviar notificações:", error)
          }
        }
      }

      setStep("success")
    } catch (error) {
      console.error("Erro ao criar marcação:", error)
      const errorMessage = error instanceof Error ? error.message : "Erro ao criar marcação. Por favor, tente novamente."
      addToast({
        type: "error",
        title: "Erro ao criar marcação",
        message: errorMessage,
      })
    } finally {
      setSubmitting(false)
    }
  }

  // Get min/max dates
  const getMinDate = () => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    return today
  }

  const getMaxDate = () => {
    const maxDate = new Date()
    maxDate.setDate(maxDate.getDate() + 30)
    return maxDate
  }

  const quickDates = getQuickDates()

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-950">
        <div className="text-center space-y-4">
          <Loader2 className="mb-4 h-8 w-8 animate-spin text-amber-400 mx-auto" />
          <p className="text-sm text-zinc-400">A carregar informações da barbearia...</p>
        </div>
      </div>
    )
  }

  if (!tenant) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-950">
        <div className="text-center space-y-4">
          <h1 className="text-2xl font-semibold text-zinc-50">Barbearia não encontrada</h1>
          <p className="text-zinc-400">A barbearia que procuras não existe ou não está disponível.</p>
          <Button 
            onClick={() => router.push("/")} 
            className="mt-4 rounded-full bg-amber-400 text-zinc-950 text-xs font-semibold uppercase tracking-[0.2em] shadow-[0_18px_40px_rgba(250,204,21,0.4)] hover:bg-amber-300"
          >
            Voltar ao Início
          </Button>
        </div>
      </div>
    )
  }

  if (step === "success") {
    return (
      <div className="min-h-screen bg-gradient-to-br from-zinc-950 via-zinc-900 to-zinc-950">
        <div className="mx-auto max-w-4xl px-6 py-12 lg:px-10">
          <div className="rounded-3xl border border-amber-400/20 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-8 backdrop-blur-md shadow-2xl animate__animated animate__fadeIn">
            <div className="text-center">
              <div className="mb-6 inline-flex h-20 w-20 items-center justify-center rounded-full bg-amber-400/10">
                <CheckCircle2 className="h-10 w-10 text-amber-400" />
              </div>
              <h1 className="mb-4 text-3xl font-semibold text-zinc-50">
                Marcação Confirmada!
              </h1>
              <p className="mb-8 text-zinc-400">
                {settings?.mensagem_agendamento_sucesso ||
                  "A tua marcação foi confirmada com sucesso. Esperamos por ti!"}
              </p>
              <div className="mb-8 rounded-2xl border border-zinc-800 bg-zinc-950/50 p-6 text-left">
                <h3 className="mb-4 text-lg font-semibold text-zinc-50">Detalhes da Marcação</h3>
                <div className="space-y-2 text-sm text-zinc-400">
                  <p>
                    <span className="font-semibold text-zinc-300">Data:</span>{" "}
                    {selectedDate?.toLocaleDateString("pt-PT", {
                      weekday: "long",
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })}
                  </p>
                  {settings?.pagamento_antecipado && paymentData.pago && (
                    <div className="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                        <span className="font-semibold text-emerald-400">Pagamento Confirmado</span>
                      </div>
                      <div className="space-y-1 text-sm">
                        <p className="text-zinc-300">
                          <span className="font-semibold">Valor Pago:</span> {paymentData.valor}€
                        </p>
                        <p className="text-zinc-400">
                          <span className="font-semibold">Método:</span>{" "}
                          {paymentData.metodo_pagamento === "card"
                            ? "Cartão"
                            : paymentData.metodo_pagamento === "cash"
                            ? "Dinheiro"
                            : paymentData.metodo_pagamento === "bank_transfer"
                            ? "Transferência Bancária"
                            : "Outro"}
                        </p>
                      </div>
                    </div>
                  )}
                  <p>
                    <span className="font-semibold text-zinc-300">Hora:</span> {selectedTime}
                  </p>
                  <p>
                    <span className="font-semibold text-zinc-300">Serviço:</span>{" "}
                    {services.find((s) => s.id === selectedService)?.nome}
                  </p>
                  <div className="flex items-center gap-3">
                    <span className="font-semibold text-zinc-300">Barbeiro:</span>
                    {(() => {
                      const selectedBarberData = barbers.find((b) => b.id === selectedBarber)
                      return selectedBarberData ? (
                        <div className="flex items-center gap-2">
                          {selectedBarberData.avatar_url ? (
                            <Image
                              src={selectedBarberData.avatar_url}
                              alt={selectedBarberData.nome}
                              width={32}
                              height={32}
                              className="rounded-full object-cover border-2 border-amber-400/30"
                            />
                          ) : (
                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-amber-400/20 to-amber-500/10 border border-amber-400/30">
                              <User className="h-4 w-4 text-amber-400" />
                            </div>
                          )}
                          <span>{selectedBarberData.nome}</span>
                        </div>
                      ) : null
                    })()}
                  </div>
                </div>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row">
                {createdAppointmentId && (
                  <Button
                    onClick={() => {
                      router.push(`/${slug}/review/${createdAppointmentId}`)
                    }}
                    className="flex-1 rounded-full bg-gradient-to-r from-amber-400 to-amber-500 text-zinc-950 text-xs font-semibold uppercase tracking-[0.2em] shadow-[0_18px_40px_rgba(250,204,21,0.4)] hover:from-amber-300 hover:to-amber-400"
                  >
                    <Star className="h-4 w-4 mr-2" />
                    Avaliar Agendamento
                  </Button>
                )}
                <Button
                  onClick={() => {
                    setStep("form")
                    setSelectedService("")
                    setSelectedBarber("")
                    setSelectedDate(null)
                    setSelectedDateString("")
                    setSelectedTime("")
                    setClienteNome("")
                    setClienteEmail("")
                    setClienteTelefone("")
                    setClienteNotas("")
                    setCreatedAppointmentId(null)
                    setPaymentData({
                      metodo_pagamento: "card",
                      valor: "",
                      pago: false,
                    })
                  }}
                  className={createdAppointmentId ? "flex-1 rounded-full border border-zinc-700 bg-transparent text-zinc-300 hover:border-amber-400 hover:text-amber-400" : "rounded-full bg-amber-400 text-zinc-950 text-xs font-semibold uppercase tracking-[0.2em] shadow-[0_18px_40px_rgba(250,204,21,0.4)] hover:bg-amber-300"}
                >
                  Fazer Nova Marcação
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (!tenant) {
    return null
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-zinc-950 via-zinc-900 to-zinc-950">
      {/* Header */}
      <header className="mx-auto flex w-full max-w-7xl items-center justify-between gap-6 px-6 pt-8 lg:px-10">
        <div className="flex items-center gap-3">
          {tenant.logo_url ? (
            <Image
              src={tenant.logo_url}
              alt={tenant.nome}
              width={48}
              height={48}
              className="rounded-xl"
            />
          ) : (
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-amber-500 text-zinc-950 font-bold text-lg shadow-lg shadow-amber-400/30">
              {tenant.nome.charAt(0).toUpperCase()}
            </div>
          )}
          <div>
            <h1 className="text-xl font-semibold text-zinc-50">{tenant.nome}</h1>
            {tenant.cidade && (
              <p className="text-xs text-zinc-500 flex items-center gap-1">
                <MapPin className="h-3 w-3" />
                {tenant.cidade}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <LanguageSelector
            currentLocale={locale}
            onLocaleChange={(newLocale: LocaleCode) => {
              changeLocale(newLocale)
            }}
          />
          <Button
            variant="outline"
            onClick={() => router.push("/")}
            className="rounded-full border-zinc-700/80 bg-transparent text-zinc-300 hover:border-amber-400 hover:text-amber-300"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Voltar
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-3xl px-6 py-8 lg:px-10 lg:py-12">
        <div className="space-y-6 animate__animated animate__fadeInUp animate__faster">
          <div className="rounded-3xl border border-zinc-800/50 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6 lg:p-8 backdrop-blur-md shadow-2xl relative z-10">
            <div className="mb-8 flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400/20 to-amber-500/10 border border-amber-400/30">
                <CalendarIcon className="h-7 w-7 text-amber-400" />
              </div>
              <div>
                <h2 className="text-3xl font-semibold text-zinc-50">Agendar Marcação</h2>
                <p className="mt-1 text-sm text-zinc-400">Preenche o formulário abaixo</p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
                {/* Service Selection */}
                <div className="space-y-2">
                  <label className="flex items-center gap-2 text-sm font-semibold text-zinc-300">
                    <Scissors className="h-4 w-4 text-amber-400" />
                    Selecione o corte desejado:
                  </label>
                    <CustomSelect
                      options={services.map((service) => ({
                        value: service.id,
                        label: service.nome,
                        description: `${service.preco.toFixed(2)}€ • ${service.duracao_minutos} min`,
                        icon: <Scissors className="h-4 w-4" />,
                      }))}
                      value={selectedService}
                      onChange={(value) => {
                        setSelectedService(value)
                        setSelectedTime("")
                        // Resetar pagamento ao mudar serviço
                        setPaymentData({
                          metodo_pagamento: "card",
                          valor: "",
                          pago: false,
                        })
                        setStripeClientSecret(null)
                        setPaymentProcessed(false)
                        // Atualizar valor do serviço se pagamento antecipado estiver ativo
                        if (settings?.pagamento_antecipado) {
                          const selectedServiceObj = services.find((s) => s.id === value)
                          if (selectedServiceObj) {
                            setPaymentData({
                              metodo_pagamento: "card",
                              valor: selectedServiceObj.preco.toString(),
                              pago: false, // NÃO marcar como pago automaticamente
                            })
                          }
                        }
                      }}
                      placeholder="Selecione o corte"
                    />
                </div>

                {/* Barber Selection */}
                {selectedService && (
                  <div className="space-y-2 animate__animated animate__fadeIn">
                    <label className="flex items-center gap-2 text-sm font-semibold text-zinc-300">
                      <User className="h-4 w-4 text-amber-400" />
                      Selecione o barbeiro:
                    </label>
                    <CustomSelect
                      options={barbers.map((barber) => ({
                        value: barber.id,
                        label: barber.nome,
                        description: barber.especialidades?.join(", ") || "Barbeiro profissional",
                        icon: barber.avatar_url ? (
                          <Image
                            src={barber.avatar_url}
                            alt={barber.nome}
                            width={24}
                            height={24}
                            className="rounded-full object-cover"
                          />
                        ) : (
                          <User className="h-4 w-4" />
                        ),
                      }))}
                      value={selectedBarber}
                      onChange={(value) => {
                        setSelectedBarber(value)
                        setSelectedTime("")
                      }}
                      placeholder="Seleciona um barbeiro"
                    />
                  </div>
                )}

                {/* Date Selection */}
                {selectedBarber && (
                  <div className="space-y-4 animate__animated animate__fadeIn">
                    <label className="flex items-center gap-2 text-sm font-semibold text-zinc-300">
                      <CalendarIcon className="h-4 w-4 text-amber-400" />
                      Data
                    </label>
                    
                    {/* Quick Date Buttons */}
                    <div className="flex flex-wrap gap-2">
                      {quickDates.map((quickDate) => {
                        const isSelected = selectedDateString === quickDate.value
                        return (
                          <button
                            key={quickDate.id}
                            type="button"
                            onClick={() => {
                              handleDateSelect(quickDate.date)
                            }}
                            className={cn(
                              "rounded-xl border px-4 py-2.5 text-sm font-medium transition-all",
                              isSelected
                                ? "border-amber-400 bg-amber-400/20 text-amber-400 shadow-lg shadow-amber-400/20"
                                : "border-zinc-700 bg-zinc-800/50 text-zinc-300 hover:border-amber-400/50 hover:bg-amber-400/10 hover:text-amber-400"
                            )}
                          >
                            {quickDate.label}
                          </button>
                        )
                      })}
                      <button
                        type="button"
                        onClick={() => setShowCalendar(!showCalendar)}
                        className={cn(
                          "rounded-xl border px-4 py-2.5 text-sm font-medium transition-all",
                          showCalendar
                            ? "border-amber-400 bg-amber-400/20 text-amber-400"
                            : "border-zinc-700 bg-zinc-800/50 text-zinc-300 hover:border-amber-400/50 hover:bg-amber-400/10 hover:text-amber-400"
                        )}
                      >
                        <CalendarIcon className="h-4 w-4 inline mr-2" />
                        Outra Data
                      </button>
                    </div>

                    {/* Calendar */}
                    {showCalendar && (
                      <div className="animate__animated animate__fadeIn">
                        <Calendar
                          selectedDate={selectedDate}
                          onSelectDate={handleDateSelect}
                          minDate={getMinDate()}
                          maxDate={getMaxDate()}
                        />
                      </div>
                    )}

                    {/* Selected Date Display */}
                    {selectedDate && !showCalendar && (
                      <div className="rounded-xl border border-amber-400/30 bg-amber-400/5 px-4 py-3">
                        <p className="text-sm text-amber-400">
                          <CalendarIcon className="h-4 w-4 inline mr-2" />
                          {selectedDate.toLocaleDateString("pt-PT", {
                            weekday: "long",
                            year: "numeric",
                            month: "long",
                            day: "numeric",
                          })}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Time Selection */}
                {selectedDateString && (
                  <div className="space-y-2 animate__animated animate__fadeIn">
                    <label className="flex items-center gap-2 text-sm font-semibold text-zinc-300">
                      <Clock className="h-4 w-4 text-amber-400" />
                      Hora
                    </label>
                    {loadingSlots ? (
                      <div className="flex items-center justify-center py-12 rounded-xl border border-zinc-800 bg-zinc-950/50">
                        <Loader2 className="h-6 w-6 animate-spin text-amber-400" />
                      </div>
                    ) : timeSlots.length === 0 ? (
                      <div className="rounded-xl border border-zinc-800 bg-zinc-950/50 p-6 text-center">
                        <p className="text-sm text-zinc-500">Não há horários disponíveis neste dia.</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-4 gap-2">
                        {timeSlots.map((slot) => (
                          <button
                            key={slot.time}
                            type="button"
                            onClick={() => setSelectedTime(slot.time)}
                            disabled={!slot.available}
                            className={cn(
                              "rounded-xl border px-4 py-3 text-sm font-semibold transition-all",
                              selectedTime === slot.time
                                ? "border-amber-400 bg-amber-400 text-zinc-950 shadow-lg shadow-amber-400/30 scale-105"
                                : slot.available
                                  ? "border-zinc-700 bg-zinc-800/50 text-zinc-300 hover:border-amber-400/50 hover:bg-amber-400/10 hover:text-amber-400 hover:scale-105"
                                  : "border-zinc-800 bg-zinc-900/50 text-zinc-600 cursor-not-allowed opacity-50"
                            )}
                          >
                            {slot.time}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Client Info */}
                {selectedTime && (
                  <div className="space-y-4 pt-4 border-t border-zinc-800 animate__animated animate__fadeIn">
                    <div className="flex items-center gap-2 mb-4">
                      <Sparkles className="h-5 w-5 text-amber-400" />
                      <h3 className="text-lg font-semibold text-zinc-50">Os teus dados</h3>
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-semibold text-zinc-300">
                        Nome Completo *
                      </label>
                      <Input
                        type="text"
                        value={clienteNome}
                        onChange={(e) => setClienteNome(e.target.value)}
                        required
                        placeholder="O teu nome completo"
                        className="w-full rounded-xl border-zinc-700 bg-zinc-900/50 focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20"
                      />
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-2 block text-sm font-semibold text-zinc-300">
                          <Phone className="h-4 w-4 inline mr-2 text-amber-400" />
                          Telefone
                        </label>
                        <Input
                          type="tel"
                          value={clienteTelefone}
                          onChange={(e) => setClienteTelefone(e.target.value)}
                          placeholder="+351 912 345 678"
                          className="w-full rounded-xl border-zinc-700 bg-zinc-900/50 focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20"
                        />
                      </div>

                      <div>
                        <label className="mb-2 block text-sm font-semibold text-zinc-300">
                          <Mail className="h-4 w-4 inline mr-2 text-amber-400" />
                          Email
                        </label>
                        <Input
                          type="email"
                          value={clienteEmail}
                          onChange={(e) => setClienteEmail(e.target.value)}
                          placeholder="teu@email.com"
                          className="w-full rounded-xl border-zinc-700 bg-zinc-900/50 focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-semibold text-zinc-300">
                        Notas (opcional)
                      </label>
                      <Textarea
                        value={clienteNotas}
                        onChange={(e) => setClienteNotas(e.target.value)}
                        placeholder="Alguma informação adicional que queiras partilhar..."
                        rows={3}
                        className="w-full rounded-xl border-zinc-700 bg-zinc-900/50 focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20"
                      />
                    </div>
                  </div>
                )}

                {/* Pagamento Antecipado */}
                {settings?.pagamento_antecipado && selectedService && selectedTime && clienteNome && (
                  <div className="rounded-xl border border-amber-400/30 bg-amber-950/20 p-6 animate__animated animate__fadeIn">
                    <div className="mb-4 flex items-center gap-2">
                      <CreditCard className="h-5 w-5 text-amber-400" />
                      <h3 className="text-lg font-semibold text-amber-400">Pagamento Antecipado</h3>
                    </div>
                    <p className="mb-4 text-sm text-zinc-400">
                      O pagamento é obrigatório para confirmar esta marcação.
                    </p>
                    
                    {paymentData.metodo_pagamento === "card" && !paymentProcessed ? (
                      // Stripe Checkout para pagamento com cartão
                      <div className="space-y-4">
                        <div className="rounded-lg border border-zinc-700 bg-zinc-800/50 px-4 py-3">
                          <p className="text-sm text-zinc-400 mb-1">Valor do Serviço</p>
                          <p className="text-2xl font-bold text-amber-400">
                            {services.find((s) => s.id === selectedService)?.preco.toFixed(2) || "0.00"}€
                          </p>
                        </div>
                        
                        {!stripeClientSecret ? (
                          <Button
                            type="button"
                            onClick={async () => {
                              const service = services.find((s) => s.id === selectedService)
                              if (!service || !tenant) return
                              
                              setStripeLoading(true)
                              try {
                                const response = await fetch("/api/stripe/create-checkout", {
                                  method: "POST",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({
                                    appointmentId: null, // Será criado após pagamento
                                    tenantId: tenant.id,
                                    amount: service.preco,
                                    currency: "eur",
                                    customerEmail: clienteEmail || undefined,
                                    customerName: clienteNome,
                                    metadata: {
                                      service_id: selectedService,
                                      barber_id: selectedBarber,
                                      cliente_nome: clienteNome,
                                    },
                                  }),
                                })

                                if (!response.ok) {
                                  const text = await response.text()
                                  try {
                                    const json = JSON.parse(text) as { error?: string }
                                    if (json.error) {
                                      throw new Error(json.error)
                                    }
                                  } catch {
                                    // resposta não é JSON (ex: HTML de erro do Next)
                                    throw new Error("Falha ao comunicar com o servidor de pagamentos.")
                                  }
                                }

                                const data = (await response.json()) as { clientSecret?: string }
                                if (!data.clientSecret) {
                                  throw new Error("Resposta inválida do servidor de pagamentos.")
                                }
                                
                                setStripeClientSecret(data.clientSecret)
                                setPaymentData({
                                  ...paymentData,
                                  valor: service.preco.toString(),
                                })
                              } catch (error) {
                                const message = error instanceof Error ? error.message : "Não foi possível iniciar o pagamento"
                                addToast({
                                  type: "error",
                                  title: "Erro ao iniciar pagamento",
                                  message,
                                })
                              } finally {
                                setStripeLoading(false)
                              }
                            }}
                            disabled={stripeLoading}
                            className="w-full rounded-full bg-amber-400 text-zinc-950 text-sm font-semibold uppercase tracking-[0.1em] shadow-[0_18px_40px_rgba(250,204,21,0.4)] hover:bg-amber-300"
                          >
                            {stripeLoading ? (
                              <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                A preparar pagamento...
                              </>
                            ) : (
                              <>
                                <CreditCard className="mr-2 h-4 w-4" />
                                Pagar com Cartão
                              </>
                            )}
                          </Button>
                        ) : (
                          <div className="space-y-4">
                            <CheckoutButton
                              clientSecret={stripeClientSecret}
                              amount={services.find((s) => s.id === selectedService)?.preco || 0}
                              currency="EUR"
                              onSuccess={() => {
                                setPaymentProcessed(true)
                                setPaymentData({
                                  ...paymentData,
                                  pago: true,
                                })
                                addToast({
                                  type: "success",
                                  title: "Pagamento confirmado",
                                  message: "O seu pagamento foi processado com sucesso",
                                })
                              }}
                              onError={(error) => {
                                addToast({
                                  type: "error",
                                  title: "Erro no pagamento",
                                  message: error,
                                })
                              }}
                            />
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() => {
                                setStripeClientSecret(null)
                                setPaymentProcessed(false)
                                setPaymentData({
                                  ...paymentData,
                                  pago: false,
                                })
                              }}
                              className="w-full border-zinc-700 text-zinc-300 hover:border-amber-400 hover:text-amber-300"
                            >
                              Cancelar pagamento
                            </Button>
                          </div>
                        )}
                      </div>
                    ) : paymentData.metodo_pagamento !== "card" ? (
                      // Métodos de pagamento offline (dinheiro, transferência, etc)
                      <div className="space-y-4">
                        <div className="grid gap-4 sm:grid-cols-2">
                          <div>
                            <label className="mb-2 block text-sm font-semibold text-zinc-300">
                              Valor do Serviço
                            </label>
                            <div className="rounded-lg border border-zinc-700 bg-zinc-800/50 px-4 py-3">
                              <p className="text-xl font-bold text-amber-400">
                                {services.find((s) => s.id === selectedService)?.preco.toFixed(2) || "0.00"}€
                              </p>
                            </div>
                          </div>
                          <div>
                            <label className="mb-2 block text-sm font-semibold text-zinc-300">
                              Valor a Pagar <span className="text-red-400">*</span>
                            </label>
                            <Input
                              type="number"
                              step="0.01"
                              min="0"
                              value={paymentData.valor}
                              onChange={(e) => {
                                const valor = e.target.value
                                const servicePrice = services.find((s) => s.id === selectedService)?.preco || 0
                                setPaymentData({
                                  ...paymentData,
                                  valor,
                                  pago: parseFloat(valor) >= servicePrice && valor !== "",
                                })
                              }}
                              className="w-full rounded-xl border-zinc-700 bg-zinc-900/50 focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20"
                              placeholder="0.00"
                              required={settings.pagamento_antecipado}
                            />
                          </div>
                        </div>

                        <div>
                          <label className="mb-2 block text-sm font-semibold text-zinc-300">
                            Método de Pagamento <span className="text-red-400">*</span>
                          </label>
                          <select
                            value={paymentData.metodo_pagamento}
                            onChange={(e) => {
                              const novoMetodo = e.target.value as "card" | "cash" | "bank_transfer" | "other"
                              setPaymentData({
                                ...paymentData,
                                metodo_pagamento: novoMetodo,
                                pago: false, // Resetar pagamento ao mudar método
                                valor: novoMetodo === "card" ? paymentData.valor : "", // Manter valor apenas para cartão
                              })
                              setStripeClientSecret(null)
                              setPaymentProcessed(false)
                            }}
                            className="w-full rounded-xl border border-zinc-700 bg-zinc-900/50 px-4 py-3 text-sm text-zinc-50 focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20"
                            required={settings.pagamento_antecipado}
                          >
                            <option value="card">Cartão (Online)</option>
                            <option value="cash">Dinheiro</option>
                            <option value="bank_transfer">Transferência Bancária</option>
                            <option value="other">Outro</option>
                          </select>
                        </div>

                        {paymentData.valor && selectedService && (
                          <div className="rounded-lg border border-zinc-800 bg-zinc-950/50 p-4">
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-sm text-zinc-400">Valor do Serviço:</span>
                              <span className="font-semibold text-zinc-50">
                                {services.find((s) => s.id === selectedService)?.preco.toFixed(2) || "0.00"}€
                              </span>
                            </div>
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-sm text-zinc-400">Valor Pago:</span>
                              <span className="font-semibold text-zinc-50">{paymentData.valor}€</span>
                            </div>
                            <div className="flex items-center justify-between border-t border-zinc-800 pt-2">
                              <span className="text-sm font-semibold text-zinc-300">Troco:</span>
                              <span
                                className={`font-bold ${
                                  parseFloat(paymentData.valor) >=
                                  (services.find((s) => s.id === selectedService)?.preco || 0)
                                    ? "text-emerald-400"
                                    : "text-red-400"
                                }`}
                              >
                                {(
                                  parseFloat(paymentData.valor) -
                                  (services.find((s) => s.id === selectedService)?.preco || 0)
                                ).toFixed(2)}
                                €
                              </span>
                            </div>
                            {paymentData.pago && (
                              <div className="mt-3 flex items-center gap-2 rounded-lg bg-emerald-500/10 p-2">
                                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                                <span className="text-sm font-semibold text-emerald-400">
                                  Pagamento válido
                                </span>
                              </div>
                            )}
                            {!paymentData.pago && paymentData.valor && (
                              <div className="mt-3 flex items-center gap-2 rounded-lg bg-red-500/10 p-2">
                                <XCircle className="h-4 w-4 text-red-400" />
                                <span className="text-sm font-semibold text-red-400">
                                  Valor insuficiente
                                </span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ) : paymentProcessed && (
                      <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/20 p-4">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                          <span className="font-semibold text-emerald-400">Pagamento confirmado</span>
                        </div>
                        <p className="mt-2 text-sm text-zinc-400">
                          O seu pagamento foi processado com sucesso. Pode continuar com a marcação.
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Submit Button */}
                {selectedTime && clienteNome && (
                  <div className="space-y-2">
                    <Button
                      type="submit"
                      disabled={
                        submitting ||
                        (settings?.pagamento_antecipado
                          ? paymentData.metodo_pagamento === "card"
                            ? !paymentProcessed || !paymentData.pago
                            : !paymentData.pago || parseFloat(paymentData.valor || "0") < (services.find((s) => s.id === selectedService)?.preco || 0)
                          : false)
                      }
                      className="w-full rounded-full bg-gradient-to-r from-amber-400 to-amber-500 text-zinc-950 text-sm font-semibold uppercase tracking-[0.2em] shadow-[0_18px_40px_rgba(250,204,21,0.4)] hover:from-amber-300 hover:to-amber-400 transition-all duration-300 hover:scale-105 disabled:opacity-60 disabled:hover:scale-100 disabled:cursor-not-allowed"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          A processar...
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="mr-2 h-4 w-4" />
                          {settings?.pagamento_antecipado
                            ? paymentData.metodo_pagamento === "card"
                              ? paymentProcessed && paymentData.pago
                                ? "Confirmar Marcação"
                                : "Concluir Pagamento para Confirmar"
                              : paymentData.pago && parseFloat(paymentData.valor || "0") >= (services.find((s) => s.id === selectedService)?.preco || 0)
                                ? "Confirmar Marcação"
                                : "Concluir Pagamento para Confirmar"
                            : "Confirmar Marcação"}
                        </>
                      )}
                    </Button>

                    {settings?.pagamento_antecipado && (
                      paymentData.metodo_pagamento === "card" ? (
                        !paymentProcessed || !paymentData.pago ? (
                          <p className="text-xs text-red-400">
                            O pagamento com cartão é obrigatório. Por favor, complete o pagamento antes de confirmar a marcação.
                          </p>
                        ) : null
                      ) : (
                        !paymentData.pago || parseFloat(paymentData.valor || "0") < (services.find((s) => s.id === selectedService)?.preco || 0) ? (
                          <p className="text-xs text-red-400">
                            O pagamento antecipado é obrigatório. Por favor, insira um valor igual ou superior ao valor do serviço.
                          </p>
                        ) : null
                      )
                    )}
                  </div>
                )}
            </form>
          </div>

          {/* Reviews Section */}
          <PublicReviewsSection tenantId={tenant.id} />
        </div>
      </main>

      <PublicFooter tenant={tenant} />
    </div>
  )
}

function PublicFooter({ tenant }: { tenant: Tenant | null }) {
  if (!tenant) return null
  return (
    <footer className="border-t border-zinc-900/80 bg-zinc-950/95">
      <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-4 px-6 py-6 text-sm text-zinc-400 lg:flex-row lg:px-10">
        <div className="flex flex-wrap items-center justify-center gap-4 lg:justify-start">
          {tenant.telefone && (
            <span className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-amber-400" />
              {tenant.telefone}
            </span>
          )}
          {tenant.email && (
            <span className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-amber-400" />
              {tenant.email}
            </span>
          )}
          {tenant.morada && (
            <span className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-amber-400" />
              {tenant.morada}
              {tenant.cidade ? `, ${tenant.cidade}` : ""}
            </span>
          )}
        </div>

        <p className="text-xs text-zinc-500 text-center lg:text-right">
          Escolhe o serviço, o barbeiro e depois a data/hora. Se o pagamento antecipado estiver ativo, conclui o pagamento
          antes de confirmar.
        </p>
      </div>
    </footer>
  )
}

// Componente para exibir reviews públicos
function PublicReviewsSection({ tenantId }: { tenantId: string }) {
  const [reviews, setReviews] = useState<Array<{
    id: string
    rating: number
    comentario?: string
    cliente_nome?: string
    created_at: string
    service?: { nome: string }
    barber?: { nome: string }
    resposta?: string
  }>>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadReviews() {
      try {
        const supabase = createClient()
        const { data, error } = await supabase
          .from("reviews")
          .select(
            `
            id,
            rating,
            comentario,
            cliente_nome,
            created_at,
            service:services(nome),
            barber:barbers(nome),
            resposta
          `
          )
          .eq("tenant_id", tenantId)
          .eq("status", "approved")
          .is("deleted_at", null)
          .order("created_at", { ascending: false })
          .limit(10)

        if (error) throw error

        const transformed = (data || []).map((review: {
          service?: Array<{ nome: string }> | { nome: string }
          barber?: Array<{ nome: string }> | { nome: string }
          [key: string]: unknown
        }) => ({
          ...review,
          service: Array.isArray(review.service) ? review.service[0] : review.service,
          barber: Array.isArray(review.barber) ? review.barber[0] : review.barber,
        })) as typeof reviews

        setReviews(transformed)
      } catch (error) {
        console.error("Erro ao carregar reviews:", error)
      } finally {
        setLoading(false)
      }
    }

    loadReviews()
  }, [tenantId])

  if (loading) {
    return (
      <div className="rounded-2xl border border-zinc-800/50 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6 backdrop-blur-md">
        <div className="text-center text-zinc-400">A carregar avaliações...</div>
      </div>
    )
  }

  if (reviews.length === 0) {
    return null
  }

  const averageRating =
    reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length

  return (
    <div className="rounded-2xl border border-zinc-800/50 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6 backdrop-blur-md">
      <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold text-zinc-50">
        <Star className="h-5 w-5 text-amber-400" />
        Avaliações dos Clientes
      </h3>
      
      {/* Rating médio */}
      <div className="mb-6 flex items-center gap-3">
        <div className="flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((star) => (
            <Star
              key={star}
              className={`h-5 w-5 ${
                star <= Math.round(averageRating)
                  ? "fill-amber-400 text-amber-400"
                  : "text-zinc-600"
              }`}
            />
          ))}
        </div>
        <span className="text-lg font-semibold text-zinc-50">
          {averageRating.toFixed(1)} ({reviews.length} {reviews.length === 1 ? "avaliação" : "avaliações"})
        </span>
      </div>

      {/* Lista de reviews */}
      <div className="space-y-4">
        {reviews.slice(0, 5).map((review) => (
          <div key={review.id} className="rounded-lg border border-zinc-800 bg-zinc-950/50 p-4">
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      className={`h-3 w-3 ${
                        star <= review.rating
                          ? "fill-amber-400 text-amber-400"
                          : "text-zinc-600"
                      }`}
                    />
                  ))}
                </div>
                <span className="text-sm font-semibold text-zinc-300">
                  {review.cliente_nome || "Cliente"}
                </span>
              </div>
              <span className="text-xs text-zinc-500">
                {new Date(review.created_at).toLocaleDateString("pt-PT")}
              </span>
            </div>
            {review.comentario && (
              <p className="mb-2 text-sm text-zinc-400">{review.comentario}</p>
            )}
            {review.resposta && (
              <div className="mt-3 rounded-lg border-l-4 border-amber-400 bg-amber-400/10 p-3">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-amber-400">
                  Resposta da Barbearia
                </p>
                <p className="text-sm text-zinc-300">{review.resposta}</p>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
