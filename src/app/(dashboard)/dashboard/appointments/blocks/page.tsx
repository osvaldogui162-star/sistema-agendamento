"use client"

import { useEffect, useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/components/ui/toast"
import {
  Ban,
  Plus,
  Edit,
  Trash2,
  Calendar,
  Clock,
  Loader2,
  AlertTriangle,
} from "lucide-react"

interface TimeBlock {
  id: string
  tipo: string
  motivo: string
  descricao?: string
  data_inicio: string
  data_fim: string
  hora_inicio?: string
  hora_fim?: string
  repetir_semanalmente: boolean
  dias_semana?: number[]
  ativo: boolean
  barber_id?: string
  barber?: { nome: string }
}

export default function TimeBlocksPage() {
  const router = useRouter()
  const { addToast } = useToast()
  const [loading, setLoading] = useState(true)
  const [blocks, setBlocks] = useState<TimeBlock[]>([])
  const [barbers, setBarbers] = useState<Array<{ id: string; nome: string }>>([])
  const [showModal, setShowModal] = useState(false)
  const [selectedBlock, setSelectedBlock] = useState<TimeBlock | null>(null)

  const [formData, setFormData] = useState({
    tipo: "ferias",
    motivo: "",
    descricao: "",
    data_inicio: "",
    data_fim: "",
    hora_inicio: "",
    hora_fim: "",
    repetir_semanalmente: false,
    dias_semana: [] as number[],
    barber_id: "",
  })

  const loadData = useCallback(async () => {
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

      if (!tenantUser) {
        router.push("/onboarding")
        return
      }

      // Buscar bloqueios
      const { data: blocksData } = await supabase
        .from("time_blocks")
        .select(`
          *,
          barber:barbers(nome)
        `)
        .eq("tenant_id", tenantUser.tenant_id)
        .is("deleted_at", null)
        .order("data_inicio", { ascending: false })

      const transformed = (blocksData || []).map((b: any) => ({
        ...b,
        barber: Array.isArray(b.barber) ? b.barber[0] : b.barber,
      })) as TimeBlock[]

      setBlocks(transformed)

      // Buscar barbeiros
      const { data: barbersData } = await supabase
        .from("barbers")
        .select("id, nome")
        .eq("tenant_id", tenantUser.tenant_id)
        .eq("ativo", true)
        .is("deleted_at", null)

      setBarbers((barbersData || []) as any)
    } catch (error) {
      console.error("Erro ao carregar:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível carregar os bloqueios.",
      })
    } finally {
      setLoading(false)
    }
  }, [router, addToast])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleSave = async () => {
    try {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) return

      const { data: tenantUser } = await supabase
        .from("tenant_users")
        .select("tenant_id")
        .eq("user_id", user.id)
        .is("deleted_at", null)
        .maybeSingle()

      if (!tenantUser) return

      const blockData = {
        tenant_id: tenantUser.tenant_id,
        tipo: formData.tipo,
        motivo: formData.motivo,
        descricao: formData.descricao || null,
        data_inicio: formData.data_inicio,
        data_fim: formData.data_fim,
        hora_inicio: formData.hora_inicio || null,
        hora_fim: formData.hora_fim || null,
        repetir_semanalmente: formData.repetir_semanalmente,
        dias_semana: formData.dias_semana.length > 0 ? formData.dias_semana : null,
        barber_id: formData.barber_id || null,
        created_by: user.id,
      }

      if (selectedBlock) {
        const { error } = await supabase
          .from("time_blocks")
          .update(blockData)
          .eq("id", selectedBlock.id)

        if (error) throw error
        addToast({
          type: "success",
          title: "Sucesso",
          message: "Bloqueio atualizado.",
        })
      } else {
        const { error } = await supabase.from("time_blocks").insert([blockData])

        if (error) throw error
        addToast({
          type: "success",
          title: "Sucesso",
          message: "Bloqueio criado.",
        })
      }

      setShowModal(false)
      setSelectedBlock(null)
      loadData()
    } catch (error) {
      console.error("Erro ao salvar:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível salvar o bloqueio.",
      })
    }
  }

  const toggleActive = async (id: string, currentStatus: boolean) => {
    try {
      const supabase = createClient()
      const { error } = await supabase
        .from("time_blocks")
        .update({ ativo: !currentStatus })
        .eq("id", id)

      if (error) throw error

      addToast({
        type: "success",
        title: "Sucesso",
        message: `Bloqueio ${!currentStatus ? "ativado" : "desativado"}.`,
      })
      loadData()
    } catch (error) {
      console.error("Erro:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível alterar o status.",
      })
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-amber-400" />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-7xl">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-zinc-50">Bloqueios de Horário</h1>
          <p className="mt-2 text-sm text-zinc-400">
            Bloqueie horários para férias, manutenção ou eventos
          </p>
        </div>
        <Button
          onClick={() => {
            setSelectedBlock(null)
            setFormData({
              tipo: "ferias",
              motivo: "",
              descricao: "",
              data_inicio: "",
              data_fim: "",
              hora_inicio: "",
              hora_fim: "",
              repetir_semanalmente: false,
              dias_semana: [],
              barber_id: "",
            })
            setShowModal(true)
          }}
          className="rounded-full bg-amber-400 text-zinc-950"
        >
          <Plus className="mr-2 h-4 w-4" />
          Novo Bloqueio
        </Button>
      </div>

      <div className="space-y-4">
        {blocks.map((block) => (
          <div
            key={block.id}
            className="rounded-xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6"
          >
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="mb-4 flex items-center gap-3">
                  <Ban className="h-5 w-5 text-red-400" />
                  <div>
                    <h3 className="text-lg font-semibold text-zinc-50">{block.motivo}</h3>
                    <p className="text-sm text-zinc-400 capitalize">
                      {block.tipo} {block.barber ? `• ${block.barber.nome}` : "• Geral"}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-medium ${
                      block.ativo
                        ? "bg-red-400/20 text-red-400"
                        : "bg-zinc-400/20 text-zinc-400"
                    }`}
                  >
                    {block.ativo ? "Ativo" : "Inativo"}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div>
                    <p className="text-xs text-zinc-400">Data Início</p>
                    <p className="text-sm font-semibold text-zinc-50">
                      {new Date(block.data_inicio).toLocaleDateString("pt-PT")}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-zinc-400">Data Fim</p>
                    <p className="text-sm font-semibold text-zinc-50">
                      {new Date(block.data_fim).toLocaleDateString("pt-PT")}
                    </p>
                  </div>
                  {block.hora_inicio && (
                    <div>
                      <p className="text-xs text-zinc-400">Hora</p>
                      <p className="text-sm font-semibold text-zinc-50">
                        {block.hora_inicio} - {block.hora_fim}
                      </p>
                    </div>
                  )}
                  {block.repetir_semanalmente && (
                    <div>
                      <p className="text-xs text-zinc-400">Repetição</p>
                      <p className="text-sm font-semibold text-zinc-50">Semanal</p>
                    </div>
                  )}
                </div>
              </div>
              <div className="ml-4 flex flex-col gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => toggleActive(block.id, block.ativo)}
                  className={block.ativo ? "border-zinc-700" : "border-emerald-500 text-emerald-400"}
                >
                  {block.ativo ? "Desativar" : "Ativar"}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelectedBlock(block)
                    setFormData({
                      tipo: block.tipo,
                      motivo: block.motivo,
                      descricao: block.descricao || "",
                      data_inicio: block.data_inicio,
                      data_fim: block.data_fim,
                      hora_inicio: block.hora_inicio || "",
                      hora_fim: block.hora_fim || "",
                      repetir_semanalmente: block.repetir_semanalmente,
                      dias_semana: block.dias_semana || [],
                      barber_id: block.barber_id || "",
                    })
                    setShowModal(true)
                  }}
                  className="border-zinc-700"
                >
                  <Edit className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900/95 to-zinc-800/90 p-6">
            <h2 className="mb-6 text-2xl font-semibold text-zinc-50">
              {selectedBlock ? "Editar Bloqueio" : "Novo Bloqueio"}
            </h2>
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">Tipo *</label>
                  <select
                    value={formData.tipo}
                    onChange={(e) => setFormData({ ...formData, tipo: e.target.value })}
                    className="w-full rounded-xl border border-zinc-700 bg-zinc-800/50 px-4 py-2 text-sm text-zinc-50"
                  >
                    <option value="ferias">Férias</option>
                    <option value="manutencao">Manutenção</option>
                    <option value="evento">Evento</option>
                    <option value="outro">Outro</option>
                  </select>
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">Barbeiro</label>
                  <select
                    value={formData.barber_id}
                    onChange={(e) => setFormData({ ...formData, barber_id: e.target.value })}
                    className="w-full rounded-xl border border-zinc-700 bg-zinc-800/50 px-4 py-2 text-sm text-zinc-50"
                  >
                    <option value="">Geral (todos os barbeiros)</option>
                    {barbers.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.nome}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-zinc-300">Motivo *</label>
                <Input
                  value={formData.motivo}
                  onChange={(e) => setFormData({ ...formData, motivo: e.target.value })}
                  className="bg-zinc-800/50 border-zinc-700"
                  placeholder="Ex: Férias de Verão"
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">Data Início *</label>
                  <Input
                    type="date"
                    value={formData.data_inicio}
                    onChange={(e) => setFormData({ ...formData, data_inicio: e.target.value })}
                    className="bg-zinc-800/50 border-zinc-700"
                  />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">Data Fim *</label>
                  <Input
                    type="date"
                    value={formData.data_fim}
                    onChange={(e) => setFormData({ ...formData, data_fim: e.target.value })}
                    className="bg-zinc-800/50 border-zinc-700"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">Hora Início</label>
                  <Input
                    type="time"
                    value={formData.hora_inicio}
                    onChange={(e) => setFormData({ ...formData, hora_inicio: e.target.value })}
                    className="bg-zinc-800/50 border-zinc-700"
                  />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-300">Hora Fim</label>
                  <Input
                    type="time"
                    value={formData.hora_fim}
                    onChange={(e) => setFormData({ ...formData, hora_fim: e.target.value })}
                    className="bg-zinc-800/50 border-zinc-700"
                  />
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-950/50 p-4">
                <input
                  type="checkbox"
                  id="repetir"
                  checked={formData.repetir_semanalmente}
                  onChange={(e) => setFormData({ ...formData, repetir_semanalmente: e.target.checked })}
                  className="h-5 w-5 rounded border-zinc-700 bg-zinc-800 text-amber-400"
                />
                <label htmlFor="repetir" className="text-sm font-semibold text-zinc-300">
                  Repetir semanalmente
                </label>
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-zinc-300">Descrição</label>
                <Textarea
                  value={formData.descricao}
                  onChange={(e) => setFormData({ ...formData, descricao: e.target.value })}
                  className="bg-zinc-800/50 border-zinc-700"
                  rows={3}
                />
              </div>
            </div>
            <div className="mt-6 flex gap-3">
              <Button
                variant="outline"
                onClick={() => {
                  setShowModal(false)
                  setSelectedBlock(null)
                }}
                className="flex-1 border-zinc-700"
              >
                Cancelar
              </Button>
              <Button onClick={handleSave} className="flex-1 rounded-full bg-amber-400 text-zinc-950">
                Salvar
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

