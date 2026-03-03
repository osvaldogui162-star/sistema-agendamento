"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/components/ui/toast"
import { ArrowLeft, Save, UserCircle, AlertTriangle } from "lucide-react"
import Link from "next/link"

export default function NewClientPage() {
  const router = useRouter()
  const { addToast } = useToast()
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    nome: "",
    telefone: "",
    email: "",
    data_nascimento: "",
    genero: "",
    morada: "",
    cidade: "",
    codigo_postal: "",
    pais: "",
    alergias: "",
    notas: "",
    notas_internas: "",
    status: "ativo" as "ativo" | "inativo" | "bloqueado",
    permite_email: true,
    permite_sms: true,
    permite_whatsapp: false,
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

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

      // Criar cliente
      const { data: newClient, error } = await supabase
        .from("clients")
        .insert({
          tenant_id: tenantUser.tenant_id,
          ...formData,
          data_nascimento: formData.data_nascimento || null,
          genero: formData.genero || null,
        })
        .select()
        .single()

      if (error) throw error

      addToast({
        type: "success",
        title: "Sucesso",
        message: "Cliente criado com sucesso!",
      })

      router.push(`/dashboard/clients/${newClient.id}`)
    } catch (error) {
      console.error("Erro ao criar cliente:", error)
      const errorMessage = error instanceof Error ? error.message : "Não foi possível criar o cliente."
      addToast({
        type: "error",
        title: "Erro",
        message: errorMessage,
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
        <Link href="/dashboard/clients">
          <Button variant="outline" className="mb-6 border-zinc-700 text-zinc-400">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Voltar
          </Button>
        </Link>

        <div className="rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-8">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-amber-400/20 to-amber-500/10 border border-amber-400/30">
              <UserCircle className="h-6 w-6 text-amber-400" />
            </div>
            <h1 className="text-2xl font-bold text-zinc-50">Novo Cliente</h1>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Informações Básicas */}
            <div>
              <h2 className="mb-4 text-lg font-semibold text-zinc-50">Informações Básicas</h2>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium text-zinc-400">
                    Nome <span className="text-red-400">*</span>
                  </label>
                  <Input
                    required
                    value={formData.nome}
                    onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                    className="bg-zinc-800/50 border-zinc-700 text-zinc-50"
                    placeholder="Nome completo"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-zinc-400">
                    Telefone <span className="text-red-400">*</span>
                  </label>
                  <Input
                    required
                    type="tel"
                    value={formData.telefone}
                    onChange={(e) => setFormData({ ...formData, telefone: e.target.value })}
                    className="bg-zinc-800/50 border-zinc-700 text-zinc-50"
                    placeholder="+351 912 345 678"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-zinc-400">Email</label>
                  <Input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="bg-zinc-800/50 border-zinc-700 text-zinc-50"
                    placeholder="email@exemplo.com"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-zinc-400">
                    Data de Nascimento
                  </label>
                  <Input
                    type="date"
                    value={formData.data_nascimento}
                    onChange={(e) => setFormData({ ...formData, data_nascimento: e.target.value })}
                    className="bg-zinc-800/50 border-zinc-700 text-zinc-50"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-zinc-400">Género</label>
                  <select
                    value={formData.genero}
                    onChange={(e) => setFormData({ ...formData, genero: e.target.value })}
                    className="w-full rounded-xl border border-zinc-700 bg-zinc-800/50 px-4 py-2 text-sm text-zinc-50 focus:border-amber-400 focus:outline-none"
                  >
                    <option value="">Não especificado</option>
                    <option value="masculino">Masculino</option>
                    <option value="feminino">Feminino</option>
                    <option value="outro">Outro</option>
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-zinc-400">Status</label>
                  <select
                    value={formData.status}
                    onChange={(e) =>
                      setFormData({ ...formData, status: e.target.value as "ativo" | "inativo" | "bloqueado" })
                    }
                    className="w-full rounded-xl border border-zinc-700 bg-zinc-800/50 px-4 py-2 text-sm text-zinc-50 focus:border-amber-400 focus:outline-none"
                  >
                    <option value="ativo">Ativo</option>
                    <option value="inativo">Inativo</option>
                    <option value="bloqueado">Bloqueado</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Endereço */}
            <div>
              <h2 className="mb-4 text-lg font-semibold text-zinc-50">Endereço</h2>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="md:col-span-2">
                  <label className="mb-2 block text-sm font-medium text-zinc-400">Morada</label>
                  <Input
                    value={formData.morada}
                    onChange={(e) => setFormData({ ...formData, morada: e.target.value })}
                    className="bg-zinc-800/50 border-zinc-700 text-zinc-50"
                    placeholder="Rua, número"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-zinc-400">Cidade</label>
                  <Input
                    value={formData.cidade}
                    onChange={(e) => setFormData({ ...formData, cidade: e.target.value })}
                    className="bg-zinc-800/50 border-zinc-700 text-zinc-50"
                    placeholder="Cidade"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-zinc-400">
                    Código Postal
                  </label>
                  <Input
                    value={formData.codigo_postal}
                    onChange={(e) => setFormData({ ...formData, codigo_postal: e.target.value })}
                    className="bg-zinc-800/50 border-zinc-700 text-zinc-50"
                    placeholder="1234-567"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-zinc-400">País</label>
                  <Input
                    value={formData.pais}
                    onChange={(e) => setFormData({ ...formData, pais: e.target.value })}
                    className="bg-zinc-800/50 border-zinc-700 text-zinc-50"
                    placeholder="Portugal"
                  />
                </div>
              </div>
            </div>

            {/* Informações Adicionais */}
            <div>
              <h2 className="mb-4 text-lg font-semibold text-zinc-50">Informações Adicionais</h2>
              <div className="space-y-4">
                <div>
                  <label className="mb-2 flex items-center gap-2 text-sm font-medium text-zinc-400">
                    <AlertTriangle className="h-4 w-4" />
                    Alergias
                  </label>
                  <Textarea
                    value={formData.alergias}
                    onChange={(e) => setFormData({ ...formData, alergias: e.target.value })}
                    className="bg-zinc-800/50 border-zinc-700 text-zinc-50"
                    rows={2}
                    placeholder="Liste qualquer alergia conhecida..."
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-zinc-400">Notas</label>
                  <Textarea
                    value={formData.notas}
                    onChange={(e) => setFormData({ ...formData, notas: e.target.value })}
                    className="bg-zinc-800/50 border-zinc-700 text-zinc-50"
                    rows={3}
                    placeholder="Notas gerais sobre o cliente..."
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-zinc-400">
                    Notas Internas (apenas staff)
                  </label>
                  <Textarea
                    value={formData.notas_internas}
                    onChange={(e) =>
                      setFormData({ ...formData, notas_internas: e.target.value })
                    }
                    className="bg-zinc-800/50 border-zinc-700 text-zinc-50"
                    rows={3}
                    placeholder="Notas visíveis apenas para a equipa..."
                  />
                </div>
              </div>
            </div>

            {/* Preferências de Comunicação */}
            <div>
              <h2 className="mb-4 text-lg font-semibold text-zinc-50">Preferências de Comunicação</h2>
              <div className="space-y-3">
                <label className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={formData.permite_email}
                    onChange={(e) =>
                      setFormData({ ...formData, permite_email: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-zinc-700 bg-zinc-800 text-amber-400 focus:ring-amber-400"
                  />
                  <span className="text-sm text-zinc-300">Permitir comunicações por email</span>
                </label>

                <label className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={formData.permite_sms}
                    onChange={(e) => setFormData({ ...formData, permite_sms: e.target.checked })}
                    className="h-4 w-4 rounded border-zinc-700 bg-zinc-800 text-amber-400 focus:ring-amber-400"
                  />
                  <span className="text-sm text-zinc-300">Permitir comunicações por SMS</span>
                </label>

                <label className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={formData.permite_whatsapp}
                    onChange={(e) =>
                      setFormData({ ...formData, permite_whatsapp: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-zinc-700 bg-zinc-800 text-amber-400 focus:ring-amber-400"
                  />
                  <span className="text-sm text-zinc-300">Permitir comunicações por WhatsApp</span>
                </label>
              </div>
            </div>

            {/* Botões */}
            <div className="flex gap-4 pt-4">
              <Link href="/dashboard/clients" className="flex-1">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full border-zinc-700 text-zinc-400"
                >
                  Cancelar
                </Button>
              </Link>
              <Button
                type="submit"
                disabled={loading}
                className="flex-1 rounded-full bg-amber-400 text-zinc-950 hover:bg-amber-300"
              >
                <Save className="mr-2 h-4 w-4" />
                {loading ? "A criar..." : "Criar Cliente"}
              </Button>
            </div>
          </form>
        </div>
    </div>
  )
}

