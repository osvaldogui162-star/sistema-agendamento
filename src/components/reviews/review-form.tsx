"use client"

import { useState } from "react"
import { Star, Loader2, CheckCircle2, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/components/ui/toast"
import { createClient } from "@/lib/supabase/client"

interface ReviewFormProps {
  appointmentId: string
  tenantId: string
  serviceId?: string
  barberId?: string
  serviceName?: string
  barberName?: string
  onSuccess?: () => void
  onCancel?: () => void
}

export function ReviewForm({
  appointmentId,
  tenantId,
  serviceId,
  barberId,
  serviceName,
  barberName,
  onSuccess,
  onCancel,
}: ReviewFormProps) {
  const { addToast } = useToast()
  const [loading, setLoading] = useState(false)
  const [serviceRating, setServiceRating] = useState(0)
  const [barberRating, setBarberRating] = useState(0)
  const [overallRating, setOverallRating] = useState(0)
  const [serviceComment, setServiceComment] = useState("")
  const [barberComment, setBarberComment] = useState("")
  const [overallComment, setOverallComment] = useState("")

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (overallRating === 0) {
      addToast({
        type: "error",
        title: "Avaliação obrigatória",
        message: "Por favor, avalia a experiência geral.",
      })
      return
    }

    setLoading(true)
    try {
      const supabase = createClient()

      // Criar avaliações
      const reviewsToCreate = []

      // Avaliação do serviço (se houver serviceId)
      if (serviceId && serviceRating > 0) {
        reviewsToCreate.push({
          tenant_id: tenantId,
          appointment_id: appointmentId,
          review_type: "service",
          service_id: serviceId,
          rating: serviceRating,
          comentario: serviceComment.trim() || null,
          status: "pending",
        })
      }

      // Avaliação do barbeiro (se houver barberId)
      if (barberId && barberRating > 0) {
        reviewsToCreate.push({
          tenant_id: tenantId,
          appointment_id: appointmentId,
          review_type: "barber",
          barber_id: barberId,
          rating: barberRating,
          comentario: barberComment.trim() || null,
          status: "pending",
        })
      }

      // Avaliação geral (sempre obrigatória)
      reviewsToCreate.push({
        tenant_id: tenantId,
        appointment_id: appointmentId,
        review_type: "overall",
        service_id: serviceId || null,
        barber_id: barberId || null,
        rating: overallRating,
        comentario: overallComment.trim() || null,
        status: "pending",
      })

      // Inserir todas as avaliações
      const { error } = await supabase.from("reviews").insert(reviewsToCreate)

      if (error) throw error

      addToast({
        type: "success",
        title: "Avaliação enviada!",
        message: "Obrigado pela tua avaliação. Ela será moderada antes de ser publicada.",
      })

      if (onSuccess) {
        onSuccess()
      }
    } catch (error) {
      console.error("Erro ao enviar avaliação:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível enviar a avaliação. Tenta novamente.",
      })
    } finally {
      setLoading(false)
    }
  }

  const renderStars = (
    rating: number,
    setRating: (rating: number) => void,
    label: string
  ) => {
    return (
      <div className="space-y-2">
        <label className="text-sm font-semibold text-zinc-300">{label}</label>
        <div className="flex items-center gap-2">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              onClick={() => setRating(star)}
              className="transition-transform hover:scale-110 active:scale-95"
              disabled={loading}
            >
              <Star
                className={`h-8 w-8 transition-colors ${
                  star <= rating
                    ? "fill-amber-400 text-amber-400"
                    : "text-zinc-600 hover:text-amber-400/50"
                }`}
              />
            </button>
          ))}
          {rating > 0 && (
            <span className="ml-2 text-sm font-semibold text-amber-400">
              {rating}.0
            </span>
          )}
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Overall Rating (obrigatório) */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-6">
        {renderStars(overallRating, setOverallRating, "Avaliação Geral *")}
        <Textarea
          value={overallComment}
          onChange={(e) => setOverallComment(e.target.value)}
          placeholder="Partilha a tua experiência geral..."
          className="mt-4 bg-zinc-800/50 border-zinc-700 text-zinc-50"
          rows={3}
          disabled={loading}
        />
      </div>

      {/* Service Rating (opcional) */}
      {serviceId && serviceName && (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-6">
          {renderStars(
            serviceRating,
            setServiceRating,
            `Avaliação do Serviço: ${serviceName}`
          )}
          <Textarea
            value={serviceComment}
            onChange={(e) => setServiceComment(e.target.value)}
            placeholder={`Como foi o serviço "${serviceName}"?`}
            className="mt-4 bg-zinc-800/50 border-zinc-700 text-zinc-50"
            rows={3}
            disabled={loading}
          />
        </div>
      )}

      {/* Barber Rating (opcional) */}
      {barberId && barberName && (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-6">
          {renderStars(
            barberRating,
            setBarberRating,
            `Avaliação do Barbeiro: ${barberName}`
          )}
          <Textarea
            value={barberComment}
            onChange={(e) => setBarberComment(e.target.value)}
            placeholder={`Como foi o atendimento do ${barberName}?`}
            className="mt-4 bg-zinc-800/50 border-zinc-700 text-zinc-50"
            rows={3}
            disabled={loading}
          />
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-3">
        {onCancel && (
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={loading}
            className="flex-1 border-zinc-700 text-zinc-400 hover:bg-zinc-800"
          >
            <X className="mr-2 h-4 w-4" />
            Cancelar
          </Button>
        )}
        <Button
          type="submit"
          disabled={loading || overallRating === 0}
          className="flex-1 rounded-full bg-amber-400 text-zinc-950 hover:bg-amber-300 disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              A enviar...
            </>
          ) : (
            <>
              <CheckCircle2 className="mr-2 h-4 w-4" />
              Enviar Avaliação
            </>
          )}
        </Button>
      </div>
    </form>
  )
}

