"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { ReviewForm } from "@/components/reviews/review-form"
import { Button } from "@/components/ui/button"
import { useToast } from "@/components/ui/toast"
import {
  Loader2,
  ArrowLeft,
  CheckCircle2,
  Star,
  Calendar,
  Scissors,
  User,
  MapPin,
} from "lucide-react"
import Image from "next/image"

interface Appointment {
  id: string
  data_hora_inicio: string
  estado: string
  service?: { id: string; nome: string }
  barber?: { id: string; nome: string; avatar_url?: string }
  tenant?: { id: string; nome: string; logo_url?: string; cidade?: string }
}

export default function ReviewPage() {
  const params = useParams()
  const router = useRouter()
  const { addToast } = useToast()
  const [loading, setLoading] = useState(true)
  const [appointment, setAppointment] = useState<Appointment | null>(null)
  const [hasReviewed, setHasReviewed] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  const appointmentId = params.appointmentId as string
  const slug = params.slug as string

  useEffect(() => {
    async function loadData() {
      try {
        const supabase = createClient()

        // Buscar appointment
        const { data: appointmentData, error: appointmentError } = await supabase
          .from("appointments")
          .select(
            `
            id,
            data_hora_inicio,
            estado,
            tenant_id,
            service:services(id, nome),
            barber:barbers(id, nome, avatar_url),
            tenant:tenants(id, nome, logo_url, cidade)
          `
          )
          .eq("id", appointmentId)
          .is("deleted_at", null)
          .maybeSingle()

        if (appointmentError) throw appointmentError
        if (!appointmentData) {
          addToast({
            type: "error",
            title: "Agendamento não encontrado",
            message: "O agendamento que procuras não existe.",
          })
          router.push(`/${slug}`)
          return
        }

        // Verificar se já avaliou
        const { data: reviewsData } = await supabase
          .from("reviews")
          .select("id, review_type")
          .eq("appointment_id", appointmentId)
          .is("deleted_at", null)

        // Transformar dados do appointment
        const transformedAppointment: Appointment = {
          id: appointmentData.id,
          data_hora_inicio: appointmentData.data_hora_inicio,
          estado: appointmentData.estado,
          service: Array.isArray(appointmentData.service) 
            ? appointmentData.service[0] 
            : appointmentData.service,
          barber: Array.isArray(appointmentData.barber) 
            ? appointmentData.barber[0] 
            : appointmentData.barber,
          tenant: Array.isArray(appointmentData.tenant) 
            ? appointmentData.tenant[0] 
            : appointmentData.tenant,
        }
        setAppointment(transformedAppointment)
        setHasReviewed((reviewsData?.length || 0) > 0)
      } catch (error) {
        console.error("Erro ao carregar dados:", error)
        addToast({
          type: "error",
          title: "Erro",
          message: "Não foi possível carregar os dados do agendamento.",
        })
        router.push(`/${slug}`)
      } finally {
        setLoading(false)
      }
    }

    if (appointmentId) {
      loadData()
    }
  }, [appointmentId, router, slug, addToast])

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-950">
        <div className="text-center space-y-4">
          <Loader2 className="h-8 w-8 animate-spin text-amber-400 mx-auto" />
          <p className="text-sm text-zinc-400">A carregar...</p>
        </div>
      </div>
    )
  }

  if (!appointment) {
    return null
  }

  if (submitted) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-zinc-950 via-zinc-900 to-zinc-950">
        <div className="mx-auto max-w-2xl px-6 py-12 lg:px-10">
          <div className="rounded-3xl border border-emerald-400/20 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-8 backdrop-blur-md shadow-2xl text-center">
            <div className="mb-6 inline-flex h-20 w-20 items-center justify-center rounded-full bg-emerald-400/10">
              <CheckCircle2 className="h-10 w-10 text-emerald-400" />
            </div>
            <h1 className="mb-4 text-3xl font-semibold text-zinc-50">
              Avaliação Enviada!
            </h1>
            <p className="mb-8 text-zinc-400">
              Obrigado pela tua avaliação. Ela será moderada antes de ser publicada.
            </p>
            <Button
              onClick={() => router.push(`/${slug}`)}
              className="rounded-full bg-amber-400 text-zinc-950 text-xs font-semibold uppercase tracking-[0.2em] shadow-[0_18px_40px_rgba(250,204,21,0.4)] hover:bg-amber-300"
            >
              Voltar à Página
            </Button>
          </div>
        </div>
      </div>
    )
  }

  if (hasReviewed) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-zinc-950 via-zinc-900 to-zinc-950">
        <div className="mx-auto max-w-2xl px-6 py-12 lg:px-10">
          <div className="rounded-3xl border border-amber-400/20 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-8 backdrop-blur-md shadow-2xl text-center">
            <div className="mb-6 inline-flex h-20 w-20 items-center justify-center rounded-full bg-amber-400/10">
              <Star className="h-10 w-10 text-amber-400" />
            </div>
            <h1 className="mb-4 text-3xl font-semibold text-zinc-50">
              Já Avaliaste
            </h1>
            <p className="mb-8 text-zinc-400">
              Já enviaste uma avaliação para este agendamento. Obrigado!
            </p>
            <Button
              onClick={() => router.push(`/${slug}`)}
              className="rounded-full bg-amber-400 text-zinc-950 text-xs font-semibold uppercase tracking-[0.2em] shadow-[0_18px_40px_rgba(250,204,21,0.4)] hover:bg-amber-300"
            >
              Voltar à Página
            </Button>
          </div>
        </div>
      </div>
    )
  }

  if (appointment.estado !== "completed") {
    return (
      <div className="min-h-screen bg-gradient-to-br from-zinc-950 via-zinc-900 to-zinc-950">
        <div className="mx-auto max-w-2xl px-6 py-12 lg:px-10">
          <div className="rounded-3xl border border-yellow-400/20 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-8 backdrop-blur-md shadow-2xl text-center">
            <div className="mb-6 inline-flex h-20 w-20 items-center justify-center rounded-full bg-yellow-400/10">
              <Calendar className="h-10 w-10 text-yellow-400" />
            </div>
            <h1 className="mb-4 text-3xl font-semibold text-zinc-50">
              Agendamento Pendente
            </h1>
            <p className="mb-8 text-zinc-400">
              Só podes avaliar após o agendamento ser completado.
            </p>
            <Button
              onClick={() => router.push(`/${slug}`)}
              className="rounded-full bg-amber-400 text-zinc-950 text-xs font-semibold uppercase tracking-[0.2em] shadow-[0_18px_40px_rgba(250,204,21,0.4)] hover:bg-amber-300"
            >
              Voltar à Página
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-zinc-950 via-zinc-900 to-zinc-950">
      {/* Header */}
      <header className="mx-auto flex w-full max-w-7xl items-center justify-between gap-6 px-6 pt-8 lg:px-10">
        <div className="flex items-center gap-3">
          {appointment.tenant?.logo_url ? (
            <Image
              src={appointment.tenant.logo_url}
              alt={appointment.tenant.nome}
              width={48}
              height={48}
              className="rounded-xl"
            />
          ) : (
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-amber-500 text-zinc-950 font-bold text-lg shadow-lg shadow-amber-400/30">
              {appointment.tenant?.nome.charAt(0).toUpperCase() || "B"}
            </div>
          )}
          <div>
            <h1 className="text-xl font-semibold text-zinc-50">
              {appointment.tenant?.nome || "Barbearia"}
            </h1>
            {appointment.tenant?.cidade && (
              <p className="text-xs text-zinc-500 flex items-center gap-1">
                <MapPin className="h-3 w-3" />
                {appointment.tenant.cidade}
              </p>
            )}
          </div>
        </div>
        <Button
          variant="outline"
          onClick={() => router.push(`/${slug}`)}
          className="rounded-full border-zinc-700/80 bg-transparent text-zinc-300 hover:border-amber-400 hover:text-amber-300"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Voltar
        </Button>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-4xl px-6 py-10 lg:px-10">
        <div className="rounded-3xl border border-zinc-800/50 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-8 backdrop-blur-md shadow-2xl">
          <div className="mb-8">
            <div className="mb-4 flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400/20 to-amber-500/10 border border-amber-400/30">
                <Star className="h-7 w-7 text-amber-400" />
              </div>
              <div>
                <h2 className="text-3xl font-semibold text-zinc-50">
                  Avaliar Agendamento
                </h2>
                <p className="mt-1 text-sm text-zinc-400">
                  Partilha a tua experiência connosco
                </p>
              </div>
            </div>

            {/* Appointment Details */}
            <div className="rounded-xl border border-zinc-800 bg-zinc-950/50 p-6">
              <h3 className="mb-4 text-lg font-semibold text-zinc-50">
                Detalhes do Agendamento
              </h3>
              <div className="space-y-3 text-sm text-zinc-400">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-amber-400" />
                  <span>
                    {new Date(appointment.data_hora_inicio).toLocaleDateString(
                      "pt-PT",
                      {
                        weekday: "long",
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      }
                    )}
                  </span>
                </div>
                {appointment.service && (
                  <div className="flex items-center gap-2">
                    <Scissors className="h-4 w-4 text-amber-400" />
                    <span>{appointment.service.nome}</span>
                  </div>
                )}
                {appointment.barber && (
                  <div className="flex items-center gap-2">
                    <User className="h-4 w-4 text-amber-400" />
                    <div className="flex items-center gap-2">
                      {appointment.barber.avatar_url && (
                        <Image
                          src={appointment.barber.avatar_url}
                          alt={appointment.barber.nome}
                          width={24}
                          height={24}
                          className="rounded-full object-cover"
                        />
                      )}
                      <span>{appointment.barber.nome}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Review Form */}
          <ReviewForm
            appointmentId={appointmentId}
            tenantId={appointment.tenant?.id || ""}
            serviceId={appointment.service?.id}
            barberId={appointment.barber?.id}
            serviceName={appointment.service?.nome}
            barberName={appointment.barber?.nome}
            onSuccess={() => setSubmitted(true)}
          />
        </div>
      </main>
    </div>
  )
}

