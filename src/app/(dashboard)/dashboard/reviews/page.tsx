"use client"

import { useEffect, useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/components/ui/toast"
import {
  Star,
  MessageSquare,
  CheckCircle,
  X,
  Eye,
  EyeOff,
  Reply,
  User,
  Scissors,
  Calendar,
  Search,
} from "lucide-react"

interface Review {
  id: string
  appointment_id?: string
  client_id?: string
  review_type: "service" | "barber" | "overall"
  service_id?: string
  barber_id?: string
  rating: number
  comentario?: string
  status: "pending" | "approved" | "rejected" | "hidden"
  moderado_por?: string
  moderado_at?: string
  motivo_rejeicao?: string
  resposta?: string
  resposta_por?: string
  resposta_at?: string
  cliente_nome?: string
  cliente_email?: string
  created_at: string
  service?: { nome: string }
  barber?: { nome: string }
  client?: { nome: string }
  appointment?: { data_hora_inicio: string }
}

export default function ReviewsPage() {
  const router = useRouter()
  const { addToast } = useToast()
  const [loading, setLoading] = useState(true)
  const [reviews, setReviews] = useState<Review[]>([])
  const [filteredReviews, setFilteredReviews] = useState<Review[]>([])
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [typeFilter, setTypeFilter] = useState<string>("all")
  const [selectedReview, setSelectedReview] = useState<Review | null>(null)
  const [showReplyModal, setShowReplyModal] = useState(false)
  const [replyText, setReplyText] = useState("")
  const [replying, setReplying] = useState(false)

  const loadReviews = useCallback(async () => {
    try {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        router.push("/login")
        return
      }

      // Buscar tenant_id
      const { data: tenantUser } = await supabase
        .from("tenant_users")
        .select("tenant_id")
        .eq("user_id", user.id)
        .is("deleted_at", null)
        .maybeSingle()

      if (!tenantUser) {
        router.push("/onboarding")
        return
      }

      // Buscar reviews
      const { data: reviewsData, error } = await supabase
        .from("reviews")
        .select(
          `
          *,
          service:services(id, nome),
          barber:barbers(id, nome),
          client:clients(id, nome),
          appointment:appointments(id, data_hora_inicio)
        `
        )
        .eq("tenant_id", tenantUser.tenant_id)
        .is("deleted_at", null)
        .order("created_at", { ascending: false })

      if (error) throw error

      // Transformar dados
      const transformedReviews: Review[] = (reviewsData || []).map((review: {
        id: string
        appointment_id?: string
        client_id?: string
        review_type: string
        service_id?: string
        barber_id?: string
        rating: number
        comentario?: string
        status: string
        cliente_nome?: string
        created_at: string
        service?: Array<{ id: string; nome: string }> | { id: string; nome: string }
        barber?: Array<{ id: string; nome: string }> | { id: string; nome: string }
        client?: Array<{ id: string; nome: string }> | { id: string; nome: string }
        appointment?: Array<{ id: string; data_hora_inicio: string }> | { id: string; data_hora_inicio: string }
        [key: string]: unknown
      }) => ({
        ...review,
        review_type: review.review_type as "service" | "barber" | "overall",
        status: review.status as "pending" | "approved" | "rejected" | "hidden",
        service: Array.isArray(review.service) ? review.service[0] : review.service,
        barber: Array.isArray(review.barber) ? review.barber[0] : review.barber,
        client: Array.isArray(review.client) ? review.client[0] : review.client,
        appointment: Array.isArray(review.appointment) ? review.appointment[0] : review.appointment,
      }))

      setReviews(transformedReviews)
      setFilteredReviews(transformedReviews)
    } catch (error) {
      console.error("Erro ao carregar reviews:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível carregar as avaliações.",
      })
    } finally {
      setLoading(false)
    }
  }, [router, addToast])

  useEffect(() => {
    loadReviews()
  }, [loadReviews])

  // Filtros
  useEffect(() => {
    let filtered = [...reviews]

    // Busca
    if (searchTerm) {
      const term = searchTerm.toLowerCase()
      filtered = filtered.filter(
        (review) =>
          review.cliente_nome?.toLowerCase().includes(term) ||
          review.client?.nome?.toLowerCase().includes(term) ||
          review.comentario?.toLowerCase().includes(term) ||
          review.service?.nome?.toLowerCase().includes(term) ||
          review.barber?.nome?.toLowerCase().includes(term)
      )
    }

    // Filtro de status
    if (statusFilter !== "all") {
      filtered = filtered.filter((review) => review.status === statusFilter)
    }

    // Filtro de tipo
    if (typeFilter !== "all") {
      filtered = filtered.filter((review) => review.review_type === typeFilter)
    }

    setFilteredReviews(filtered)
  }, [reviews, searchTerm, statusFilter, typeFilter])

  const handleModerate = async (reviewId: string, newStatus: "approved" | "rejected" | "hidden", motivo?: string) => {
    try {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) return

      const { error } = await supabase
        .from("reviews")
        .update({
          status: newStatus,
          moderado_por: user.id,
          moderado_at: new Date().toISOString(),
          motivo_rejeicao: motivo || null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", reviewId)

      if (error) throw error

      addToast({
        type: "success",
        title: "Sucesso",
        message: `Avaliação ${newStatus === "approved" ? "aprovada" : newStatus === "rejected" ? "rejeitada" : "ocultada"} com sucesso.`,
      })

      loadReviews()
    } catch (error) {
      console.error("Erro ao moderar:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível moderar a avaliação.",
      })
    }
  }

  const handleReply = async () => {
    if (!selectedReview || !replyText.trim()) return

    setReplying(true)
    try {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) return

      const { error } = await supabase
        .from("reviews")
        .update({
          resposta: replyText.trim(),
          resposta_por: user.id,
          resposta_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", selectedReview.id)

      if (error) throw error

      addToast({
        type: "success",
        title: "Sucesso",
        message: "Resposta adicionada com sucesso!",
      })

      setShowReplyModal(false)
      setReplyText("")
      setSelectedReview(null)
      loadReviews()
    } catch (error) {
      console.error("Erro ao responder:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível adicionar a resposta.",
      })
    } finally {
      setReplying(false)
    }
  }

  const renderStars = (rating: number) => {
    return (
      <div className="flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={`h-4 w-4 ${
              star <= rating ? "fill-amber-400 text-amber-400" : "text-zinc-600"
            }`}
          />
        ))}
      </div>
    )
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "approved":
        return "bg-emerald-400/20 text-emerald-400"
      case "pending":
        return "bg-yellow-400/20 text-yellow-400"
      case "rejected":
        return "bg-red-400/20 text-red-400"
      case "hidden":
        return "bg-zinc-400/20 text-zinc-400"
      default:
        return "bg-zinc-400/20 text-zinc-400"
    }
  }

  const getTypeLabel = (type: string) => {
    switch (type) {
      case "service":
        return "Serviço"
      case "barber":
        return "Barbeiro"
      case "overall":
        return "Geral"
      default:
        return type
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="mb-4 h-8 w-8 animate-spin rounded-full border-4 border-amber-400 border-t-transparent mx-auto"></div>
          <p className="text-zinc-400">A carregar avaliações...</p>
        </div>
      </div>
    )
  }

  const pendingCount = reviews.filter((r) => r.status === "pending").length
  const approvedCount = reviews.filter((r) => r.status === "approved").length
  const rejectedCount = reviews.filter((r) => r.status === "rejected").length
  const hiddenCount = reviews.filter((r) => r.status === "hidden").length
  
  // Calcular estatísticas
  const averageRating = reviews.length > 0
    ? reviews
        .filter((r) => r.status === "approved")
        .reduce((sum, r) => sum + r.rating, 0) / approvedCount || 0
    : 0
  
  const ratingDistribution = [1, 2, 3, 4, 5].map((rating) => ({
    rating,
    count: reviews.filter((r) => r.status === "approved" && r.rating === rating).length,
  }))

  return (
    <div className="mx-auto max-w-7xl">
      {/* Header */}
      <div className="mb-8">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-zinc-50">Avaliações e Reviews</h1>
            <p className="mt-2 text-sm text-zinc-400">
              {filteredReviews.length} {filteredReviews.length === 1 ? "avaliação" : "avaliações"}
              {pendingCount > 0 && (
                <span className="ml-2 text-amber-400">
                  • {pendingCount} {pendingCount === 1 ? "pendente" : "pendentes"}
                </span>
              )}
            </p>
          </div>
        </div>

        {/* Estatísticas */}
        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {/* Rating Médio */}
          <div className="rounded-xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-4">
            <div className="mb-2 flex items-center gap-2">
              <Star className="h-5 w-5 text-amber-400 fill-amber-400" />
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Rating Médio
              </span>
            </div>
            <p className="text-2xl font-bold text-zinc-50">
              {averageRating > 0 ? averageRating.toFixed(1) : "0.0"}
            </p>
            <p className="text-xs text-zinc-500 mt-1">
              {approvedCount} {approvedCount === 1 ? "avaliação" : "avaliações"} aprovadas
            </p>
          </div>

          {/* Pendentes */}
          <div className="rounded-xl border border-yellow-400/20 bg-gradient-to-br from-yellow-950/30 to-zinc-800/70 p-4">
            <div className="mb-2 flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-yellow-400" />
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Pendentes
              </span>
            </div>
            <p className="text-2xl font-bold text-yellow-400">{pendingCount}</p>
            <p className="text-xs text-zinc-500 mt-1">Aguardando moderação</p>
          </div>

          {/* Aprovadas */}
          <div className="rounded-xl border border-emerald-400/20 bg-gradient-to-br from-emerald-950/30 to-zinc-800/70 p-4">
            <div className="mb-2 flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-emerald-400" />
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Aprovadas
              </span>
            </div>
            <p className="text-2xl font-bold text-emerald-400">{approvedCount}</p>
            <p className="text-xs text-zinc-500 mt-1">Publicadas</p>
          </div>

          {/* Rejeitadas */}
          <div className="rounded-xl border border-red-400/20 bg-gradient-to-br from-red-950/30 to-zinc-800/70 p-4">
            <div className="mb-2 flex items-center gap-2">
              <X className="h-5 w-5 text-red-400" />
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Rejeitadas
              </span>
            </div>
            <p className="text-2xl font-bold text-red-400">{rejectedCount}</p>
            <p className="text-xs text-zinc-500 mt-1">Não publicadas</p>
          </div>

          {/* Ocultas */}
          <div className="rounded-xl border border-zinc-400/20 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-4">
            <div className="mb-2 flex items-center gap-2">
              <EyeOff className="h-5 w-5 text-zinc-400" />
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Ocultas
              </span>
            </div>
            <p className="text-2xl font-bold text-zinc-400">{hiddenCount}</p>
            <p className="text-xs text-zinc-500 mt-1">Não visíveis</p>
          </div>
        </div>

        {/* Distribuição de Ratings */}
        {approvedCount > 0 && (
          <div className="mb-6 rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-zinc-400">
              Distribuição de Ratings
            </h3>
            <div className="space-y-2">
              {ratingDistribution.reverse().map(({ rating, count }) => {
                const percentage = approvedCount > 0 ? (count / approvedCount) * 100 : 0
                return (
                  <div key={rating} className="flex items-center gap-3">
                    <div className="flex items-center gap-1 w-20">
                      <span className="text-sm font-semibold text-zinc-300">{rating}</span>
                      <Star className="h-4 w-4 text-amber-400 fill-amber-400" />
                    </div>
                    <div className="flex-1 h-2 bg-zinc-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-amber-400 to-amber-500 transition-all duration-500"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                    <span className="text-sm text-zinc-400 w-12 text-right">{count}</span>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Filtros */}
        <div className="flex flex-wrap gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4">
          {/* Busca */}
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <Input
              type="text"
              placeholder="Buscar por cliente, comentário..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 bg-zinc-800/50 border-zinc-700 text-zinc-50"
            />
          </div>

          {/* Filtro de Status */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-zinc-700 bg-zinc-800/50 px-4 py-2 text-sm text-zinc-50 focus:border-amber-400 focus:outline-none"
          >
            <option value="all">Todos os status</option>
            <option value="pending">Pendente</option>
            <option value="approved">Aprovado</option>
            <option value="rejected">Rejeitado</option>
            <option value="hidden">Oculto</option>
          </select>

          {/* Filtro de Tipo */}
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-xl border border-zinc-700 bg-zinc-800/50 px-4 py-2 text-sm text-zinc-50 focus:border-amber-400 focus:outline-none"
          >
            <option value="all">Todos os tipos</option>
            <option value="service">Serviço</option>
            <option value="barber">Barbeiro</option>
            <option value="overall">Geral</option>
          </select>
        </div>
      </div>

      {/* Lista de Reviews */}
      {filteredReviews.length === 0 ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-12 text-center">
          <MessageSquare className="mx-auto mb-4 h-12 w-12 text-zinc-600" />
          <h3 className="mb-2 text-lg font-semibold text-zinc-50">
            {reviews.length === 0 ? "Nenhuma avaliação ainda" : "Nenhuma avaliação encontrada"}
          </h3>
          <p className="text-sm text-zinc-400">
            {reviews.length === 0
              ? "As avaliações dos clientes aparecerão aqui."
              : "Tente ajustar os filtros de busca."}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredReviews.map((review) => (
            <div
              key={review.id}
              className="rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  {/* Header do Review */}
                  <div className="mb-4 flex items-start justify-between">
                    <div className="flex-1">
                      <div className="mb-2 flex items-center gap-3">
                        <div className="flex items-center gap-2">
                          {renderStars(review.rating)}
                          <span className="text-sm font-semibold text-zinc-50">{review.rating}.0</span>
                        </div>
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-medium ${getStatusColor(
                            review.status
                          )}`}
                        >
                          {review.status === "pending"
                            ? "Pendente"
                            : review.status === "approved"
                            ? "Aprovado"
                            : review.status === "rejected"
                            ? "Rejeitado"
                            : "Oculto"}
                        </span>
                        <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-xs text-zinc-400">
                          {getTypeLabel(review.review_type)}
                        </span>
                      </div>

                      <div className="mb-2 flex items-center gap-4 text-sm text-zinc-400">
                        <div className="flex items-center gap-1">
                          <User className="h-4 w-4" />
                          <span>{review.client?.nome || review.cliente_nome || "Cliente"}</span>
                        </div>
                        {review.service && (
                          <div className="flex items-center gap-1">
                            <Scissors className="h-4 w-4" />
                            <span>{review.service.nome}</span>
                          </div>
                        )}
                        {review.barber && (
                          <div className="flex items-center gap-1">
                            <User className="h-4 w-4" />
                            <span>{review.barber.nome}</span>
                          </div>
                        )}
                        {review.appointment && (
                          <div className="flex items-center gap-1">
                            <Calendar className="h-4 w-4" />
                            <span>
                              {new Date(review.appointment.data_hora_inicio).toLocaleDateString("pt-PT")}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Comentário */}
                  {review.comentario && (
                    <div className="mb-4 rounded-lg bg-zinc-800/50 p-4">
                      <p className="text-sm leading-relaxed text-zinc-300">{review.comentario}</p>
                    </div>
                  )}

                  {/* Resposta da Barbearia */}
                  {review.resposta && (
                    <div className="mb-4 rounded-lg border-l-4 border-amber-400 bg-amber-400/10 p-4">
                      <div className="mb-2 flex items-center gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                          Resposta da Barbearia
                        </span>
                        {review.resposta_at && (
                          <span className="text-xs text-zinc-500">
                            {new Date(review.resposta_at).toLocaleDateString("pt-PT")}
                          </span>
                        )}
                      </div>
                      <p className="text-sm leading-relaxed text-zinc-200">{review.resposta}</p>
                    </div>
                  )}

                  {/* Motivo de Rejeição */}
                  {review.status === "rejected" && review.motivo_rejeicao && (
                    <div className="mb-4 rounded-lg border-l-4 border-red-400 bg-red-400/10 p-4">
                      <p className="text-xs font-semibold text-red-400 mb-1">Motivo da Rejeição:</p>
                      <p className="text-sm text-zinc-300">{review.motivo_rejeicao}</p>
                    </div>
                  )}

                  {/* Data */}
                  <div className="text-xs text-zinc-500">
                    {new Date(review.created_at).toLocaleDateString("pt-PT", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </div>
                </div>

                {/* Ações */}
                <div className="ml-4 flex flex-col gap-2">
                  {review.status === "pending" && (
                    <>
                      <Button
                        onClick={() => handleModerate(review.id, "approved")}
                        className="rounded-full bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
                        size="sm"
                      >
                        <CheckCircle className="mr-2 h-4 w-4" />
                        Aprovar
                      </Button>
                      <Button
                        onClick={() => {
                          const motivo = prompt("Motivo da rejeição (opcional):")
                          handleModerate(review.id, "rejected", motivo || undefined)
                        }}
                        variant="outline"
                        className="border-red-500 text-red-400 hover:bg-red-500/10"
                        size="sm"
                      >
                        <X className="mr-2 h-4 w-4" />
                        Rejeitar
                      </Button>
                    </>
                  )}

                  {review.status === "approved" && (
                    <>
                      {!review.resposta && (
                        <Button
                          onClick={() => {
                            setSelectedReview(review)
                            setShowReplyModal(true)
                          }}
                          className="rounded-full bg-amber-400 text-zinc-950 hover:bg-amber-300"
                          size="sm"
                        >
                          <Reply className="mr-2 h-4 w-4" />
                          Responder
                        </Button>
                      )}
                      <Button
                        onClick={() => handleModerate(review.id, "hidden")}
                        variant="outline"
                        className="border-zinc-700 text-zinc-400"
                        size="sm"
                      >
                        <EyeOff className="mr-2 h-4 w-4" />
                        Ocultar
                      </Button>
                    </>
                  )}

                  {review.status === "hidden" && (
                    <Button
                      onClick={() => handleModerate(review.id, "approved")}
                      className="rounded-full bg-amber-400 text-zinc-950 hover:bg-amber-300"
                      size="sm"
                    >
                      <Eye className="mr-2 h-4 w-4" />
                      Mostrar
                    </Button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal de Resposta */}
      {showReplyModal && selectedReview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/80 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900/95 to-zinc-800/90 p-6">
            <h2 className="mb-4 text-xl font-semibold text-zinc-50">Responder à Avaliação</h2>
            <div className="mb-4 rounded-lg bg-zinc-800/50 p-4">
              <p className="text-sm text-zinc-300">{selectedReview.comentario}</p>
            </div>
            <Textarea
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Escreva a sua resposta..."
              className="mb-4 bg-zinc-800/50 border-zinc-700 text-zinc-50"
              rows={4}
            />
            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={() => {
                  setShowReplyModal(false)
                  setReplyText("")
                  setSelectedReview(null)
                }}
                className="flex-1 border-zinc-700 text-zinc-400"
              >
                Cancelar
              </Button>
              <Button
                onClick={handleReply}
                disabled={replying || !replyText.trim()}
                className="flex-1 rounded-full bg-amber-400 text-zinc-950 hover:bg-amber-300"
              >
                {replying ? "A enviar..." : "Enviar Resposta"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
