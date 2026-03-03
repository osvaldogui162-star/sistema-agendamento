"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { createClient } from "@/lib/supabase/client"
import { useToast } from "@/components/ui/toast"
import {
  Building2,
  Package,
  Scissors,
  Users,
  Clock,
  Check,
  ArrowRight,
  ArrowLeft,
  Loader2,
} from "lucide-react"

interface OnboardingData {
  // Step 1: Dados da barbearia
  nome: string
  email: string
  telefone: string
  morada: string
  cidade: string
  codigo_postal: string

  // Step 2: Plano
  plano: "basic" | "standard" | "premium"

  // Step 3: Serviços
  services: Array<{
    nome: string
    preco: number
    duracao_minutos: number
  }>

  // Step 4: Barbeiros
  barbers: Array<{
    nome: string
    email?: string
    telefone?: string
  }>

  // Step 5: Horário
  operatingHours: Array<{
    dia_semana: number
    aberto: boolean
    hora_abertura: string
    hora_fecho: string
  }>
}

const steps = [
  { id: 1, title: "Dados da barbearia", icon: Building2 },
  { id: 2, title: "Escolher plano", icon: Package },
  { id: 3, title: "Serviços", icon: Scissors },
  { id: 4, title: "Barbeiros", icon: Users },
  { id: 5, title: "Horário", icon: Clock },
]

export default function OnboardingPage() {
  const router = useRouter()
  const { addToast } = useToast()
  const [currentStep, setCurrentStep] = useState(1)
  const [loading, setLoading] = useState(false)
  const [data, setData] = useState<OnboardingData>({
    nome: "",
    email: "",
    telefone: "",
    morada: "",
    cidade: "",
    codigo_postal: "",
    plano: "basic",
    services: [{ nome: "Corte de cabelo", preco: 15, duracao_minutos: 30 }],
    barbers: [{ nome: "" }],
    operatingHours: [
      { dia_semana: 1, aberto: true, hora_abertura: "09:00", hora_fecho: "18:00" },
      { dia_semana: 2, aberto: true, hora_abertura: "09:00", hora_fecho: "18:00" },
      { dia_semana: 3, aberto: true, hora_abertura: "09:00", hora_fecho: "18:00" },
      { dia_semana: 4, aberto: true, hora_abertura: "09:00", hora_fecho: "18:00" },
      { dia_semana: 5, aberto: true, hora_abertura: "09:00", hora_fecho: "18:00" },
      { dia_semana: 6, aberto: true, hora_abertura: "09:00", hora_fecho: "18:00" },
      { dia_semana: 0, aberto: false, hora_abertura: "", hora_fecho: "" },
    ],
  })

  useEffect(() => {
    // Verificar se user está autenticado e se já tem tenant (evitar loop)
    const checkAuth = async () => {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()
      
      if (!user) {
        router.replace("/login")
        return
      }

      // Verificar se é platform_admin primeiro
      const { data: userData } = await supabase
        .from("users")
        .select("role")
        .eq("id", user.id)
        .is("deleted_at", null)
        .maybeSingle()

      // Se for platform_admin, redirecionar para /admin
      if (userData?.role === "platform_admin") {
        window.location.href = "/admin"
        return
      }

      // Se já tem tenant_user, redireciona para dashboard
      const { data: tenantUser, error } = await supabase
        .from("tenant_users")
        .select("tenant_id")
        .eq("user_id", user.id)
        .is("deleted_at", null)
        .maybeSingle()

      // Se encontrar tenant_user, redireciona imediatamente
      if (tenantUser && tenantUser.tenant_id && !error) {
        // Usar window.location para forçar reload completo
        window.location.href = "/dashboard"
      }
    }
    checkAuth()
  }, [router])

  const handleSubmit = async () => {
    setLoading(true)
    try {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) throw new Error("Utilizador não autenticado")

      // Garantir que existe registo em public.users (evita erro de FK em tenant_users)
      const displayNameFromEmail =
        user.email?.split("@")[0].replace(/[\W_]+/g, " ").trim() || "Utilizador"

      const { error: upsertUserError } = await supabase
        .from("users")
        .upsert(
          {
            id: user.id,
            nome:
              (user.user_metadata as { nome?: string } | null | undefined)?.nome ||
              displayNameFromEmail,
            email: user.email,
            role: "tenant_user",
          },
          { onConflict: "id" }
        )

      if (upsertUserError) {
        console.error("Erro ao garantir perfil do utilizador:", upsertUserError)
        // Não fazemos throw aqui para não bloquear o onboarding se já existir
      }

      // Gerar slug único
      const slug = data.nome
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "")

      // 1. Criar tenant
      const { data: tenant, error: tenantError } = await supabase
        .from("tenants")
        .insert({
          nome: data.nome,
          slug: `${slug}-${Date.now()}`,
          email: data.email,
          telefone: data.telefone,
          morada: data.morada,
          cidade: data.cidade,
          codigo_postal: data.codigo_postal,
          plano: data.plano,
          estado_subscricao: "trial",
          trial_ends_at: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
        })
        .select()
        .single()

      if (tenantError) {
        console.error("Erro ao criar tenant:", tenantError)
        throw new Error(
          tenantError.message || "Não foi possível criar a barbearia. Verifica as permissões."
        )
      }

      if (!tenant) {
        throw new Error("Erro ao criar tenant: resposta vazia")
      }

      // 2. Criar tenant_user (owner)
      const { data: tenantUser, error: tenantUserError } = await supabase
        .from("tenant_users")
        .insert({
          tenant_id: tenant.id,
          user_id: user.id,
          papel: "owner",
          accepted_at: new Date().toISOString(),
        })
        .select()
        .single()

      if (tenantUserError) {
        console.error("Erro ao criar tenant_user:", tenantUserError)
        throw new Error(
          tenantUserError.message || "Não foi possível associar o utilizador à barbearia."
        )
      }

      if (!tenantUser) {
        throw new Error("Erro ao criar tenant_user: resposta vazia")
      }

      // 3. Criar location padrão
      const { data: location, error: locationError } = await supabase
        .from("locations")
        .insert({
          tenant_id: tenant.id,
          nome: "Loja Principal",
          morada: data.morada,
          cidade: data.cidade,
          codigo_postal: data.codigo_postal,
        })
        .select()
        .single()

      if (locationError) throw locationError

      // 4. Criar services
      if (data.services.length > 0) {
        const servicesToInsert = data.services.map((service) => ({
          tenant_id: tenant.id,
          nome: service.nome,
          preco: service.preco,
          duracao_minutos: service.duracao_minutos,
        }))

        const { error: servicesError } = await supabase
          .from("services")
          .insert(servicesToInsert)

        if (servicesError) throw servicesError
      }

      // 5. Criar barbers
      if (data.barbers.length > 0) {
        const barbersToInsert = data.barbers
          .filter((b) => b.nome.trim() !== "")
          .map((barber) => ({
            tenant_id: tenant.id,
            location_id: location.id,
            nome: barber.nome,
            email: barber.email || null,
            telefone: barber.telefone || null,
          }))

        if (barbersToInsert.length > 0) {
          const { error: barbersError } = await supabase
            .from("barbers")
            .insert(barbersToInsert)

          if (barbersError) throw barbersError
        }
      }

      // 6. Criar operating hours
      const hoursToInsert = data.operatingHours.map((hour) => ({
        tenant_id: tenant.id,
        location_id: location.id,
        dia_semana: hour.dia_semana,
        aberto: hour.aberto,
        hora_abertura: hour.aberto ? hour.hora_abertura : null,
        hora_fecho: hour.aberto ? hour.hora_fecho : null,
      }))

      const { error: hoursError } = await supabase
        .from("operating_hours")
        .insert(hoursToInsert)

      if (hoursError) throw hoursError

      // Verificar se tenant_user foi criado antes de redirecionar
      const { data: verifyTenantUser, error: verifyError } = await supabase
        .from("tenant_users")
        .select("tenant_id")
        .eq("user_id", user.id)
        .is("deleted_at", null)
        .maybeSingle()

      if (verifyError) {
        console.error("Erro ao verificar tenant_user:", verifyError)
        // Continua mesmo assim, pode ser problema temporário
      }

      if (!verifyTenantUser || !verifyTenantUser.tenant_id) {
        throw new Error("Erro ao verificar associação com a barbearia. Tenta novamente.")
      }

      addToast({
        type: "success",
        title: "Configuração concluída!",
        message: "A redirecionar para o dashboard...",
      })

      // Aguardar um pouco para garantir que tudo foi guardado e o toast aparece
      await new Promise((resolve) => setTimeout(resolve, 800))

      // Forçar reload completo para garantir que o dashboard vê os dados atualizados
      window.location.href = "/dashboard"
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Ocorreu um erro. Tenta novamente."

      addToast({
        type: "error",
        title: "Erro ao configurar",
        message,
      })
    } finally {
      setLoading(false)
    }
  }

  const nextStep = () => {
    if (currentStep < steps.length) {
      setCurrentStep(currentStep + 1)
    }
  }

  const prevStep = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1)
    }
  }

  return (
    <div className="min-h-screen bg-zinc-950 px-6 py-12">
      <div className="mx-auto max-w-4xl">
        {/* Progress bar */}
        <div className="mb-12">
          <div className="mb-4 flex items-center justify-between">
            {steps.map((step, idx) => (
              <div key={step.id} className="flex items-center">
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-full border-2 transition-all ${
                    currentStep >= step.id
                      ? "border-amber-400 bg-amber-400/20 text-amber-400"
                      : "border-zinc-700 text-zinc-500"
                  }`}
                >
                  {currentStep > step.id ? (
                    <Check className="h-5 w-5" />
                  ) : (
                    <step.icon className="h-5 w-5" />
                  )}
                </div>
                {idx < steps.length - 1 && (
                  <div
                    className={`h-1 w-24 transition-all ${
                      currentStep > step.id ? "bg-amber-400" : "bg-zinc-700"
                    }`}
                  />
                )}
              </div>
            ))}
          </div>
          <h2 className="text-center text-xl font-semibold text-zinc-50">
            {steps[currentStep - 1].title}
          </h2>
        </div>

        {/* Step content */}
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-8 backdrop-blur-sm">
          {currentStep === 1 && <Step1 data={data} setData={setData} />}
          {currentStep === 2 && <Step2 data={data} setData={setData} />}
          {currentStep === 3 && <Step3 data={data} setData={setData} />}
          {currentStep === 4 && <Step4 data={data} setData={setData} />}
          {currentStep === 5 && <Step5 data={data} setData={setData} />}
        </div>

        {/* Navigation */}
        <div className="mt-8 flex items-center justify-between">
          <Button
            variant="outline"
            onClick={prevStep}
            disabled={currentStep === 1}
            className="rounded-full border-zinc-700/80 bg-transparent px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.15em] text-zinc-300 hover:border-amber-400 hover:text-amber-300 disabled:opacity-50"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Anterior
          </Button>

          {currentStep < steps.length ? (
            <Button
              onClick={nextStep}
              className="rounded-full bg-amber-400 px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.15em] text-zinc-950 shadow-[0_8px_24px_rgba(250,204,21,0.4)] hover:bg-amber-300"
            >
              Seguinte
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          ) : (
            <Button
              onClick={handleSubmit}
              disabled={loading}
              className="rounded-full bg-amber-400 px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.15em] text-zinc-950 shadow-[0_8px_24px_rgba(250,204,21,0.4)] hover:bg-amber-300 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  A configurar...
                </>
              ) : (
                <>
                  Concluir
                  <Check className="ml-2 h-4 w-4" />
                </>
              )}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

// Step 1: Dados da barbearia
function Step1({
  data,
  setData,
}: {
  data: OnboardingData
  setData: (data: OnboardingData) => void
}) {
  return (
    <div className="space-y-6">
      <div>
        <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.15em] text-zinc-400">
          Nome da barbearia *
        </label>
        <input
          type="text"
          value={data.nome}
          onChange={(e) => setData({ ...data, nome: e.target.value })}
          required
          className="w-full rounded-xl border border-zinc-800 bg-zinc-900/50 px-4 py-3 text-sm text-zinc-50 placeholder:text-zinc-500 focus:border-amber-400/50 focus:outline-none focus:ring-2 focus:ring-amber-400/20"
          placeholder="Ex: Elite Barbers"
        />
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div>
          <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.15em] text-zinc-400">
            Email *
          </label>
          <input
            type="email"
            value={data.email}
            onChange={(e) => setData({ ...data, email: e.target.value })}
            required
            className="w-full rounded-xl border border-zinc-800 bg-zinc-900/50 px-4 py-3 text-sm text-zinc-50 placeholder:text-zinc-500 focus:border-amber-400/50 focus:outline-none focus:ring-2 focus:ring-amber-400/20"
            placeholder="barbearia@exemplo.com"
          />
        </div>

        <div>
          <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.15em] text-zinc-400">
            Telefone *
          </label>
          <input
            type="tel"
            value={data.telefone}
            onChange={(e) => setData({ ...data, telefone: e.target.value })}
            required
            className="w-full rounded-xl border border-zinc-800 bg-zinc-900/50 px-4 py-3 text-sm text-zinc-50 placeholder:text-zinc-500 focus:border-amber-400/50 focus:outline-none focus:ring-2 focus:ring-amber-400/20"
            placeholder="+244 900 000 000"
          />
        </div>
      </div>

      <div>
        <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.15em] text-zinc-400">
          Morada *
        </label>
        <input
          type="text"
          value={data.morada}
          onChange={(e) => setData({ ...data, morada: e.target.value })}
          required
          className="w-full rounded-xl border border-zinc-800 bg-zinc-900/50 px-4 py-3 text-sm text-zinc-50 placeholder:text-zinc-500 focus:border-amber-400/50 focus:outline-none focus:ring-2 focus:ring-amber-400/20"
          placeholder="Rua, número"
        />
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div>
          <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.15em] text-zinc-400">
            Cidade *
          </label>
          <input
            type="text"
            value={data.cidade}
            onChange={(e) => setData({ ...data, cidade: e.target.value })}
            required
            className="w-full rounded-xl border border-zinc-800 bg-zinc-900/50 px-4 py-3 text-sm text-zinc-50 placeholder:text-zinc-500 focus:border-amber-400/50 focus:outline-none focus:ring-2 focus:ring-amber-400/20"
            placeholder="Luanda"
          />
        </div>

        <div>
          <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.15em] text-zinc-400">
            Código postal
          </label>
          <input
            type="text"
            value={data.codigo_postal}
            onChange={(e) => setData({ ...data, codigo_postal: e.target.value })}
            className="w-full rounded-xl border border-zinc-800 bg-zinc-900/50 px-4 py-3 text-sm text-zinc-50 placeholder:text-zinc-500 focus:border-amber-400/50 focus:outline-none focus:ring-2 focus:ring-amber-400/20"
            placeholder="0000-000"
          />
        </div>
      </div>
    </div>
  )
}

// Step 2: Escolher plano
function Step2({
  data,
  setData,
}: {
  data: OnboardingData
  setData: (data: OnboardingData) => void
}) {
  const plans = [
    {
      id: "basic" as const,
      nome: "Básico",
      preco: 20,
      features: ["Até 3 barbeiros", "300 marcações/mês", "Agenda e calendário"],
    },
    {
      id: "standard" as const,
      nome: "Standard",
      preco: 89,
      features: ["Até 10 barbeiros", "Marcações ilimitadas", "Relatórios avançados"],
      popular: true,
    },
    {
      id: "premium" as const,
      nome: "Premium",
      preco: 96,
      features: ["Barbeiros ilimitados", "Múltiplas localizações", "Suporte dedicado"],
    },
  ]

  return (
    <div className="grid gap-6 md:grid-cols-3">
      {plans.map((plan) => (
        <button
          key={plan.id}
          onClick={() => setData({ ...data, plano: plan.id })}
          className={`relative rounded-2xl border-2 p-6 text-left transition-all ${
            data.plano === plan.id
              ? "border-amber-400 bg-amber-400/10"
              : "border-zinc-800 bg-zinc-900/50 hover:border-zinc-700"
          }`}
        >
          {plan.popular && (
            <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-amber-400 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.15em] text-zinc-950">
              Popular
            </span>
          )}
          <h3 className="mb-2 text-lg font-semibold text-zinc-50">{plan.nome}</h3>
          <div className="mb-4">
            <span className="text-3xl font-bold text-zinc-50">€{plan.preco}</span>
            <span className="text-sm text-zinc-400">/mês</span>
          </div>
          <ul className="space-y-2">
            {plan.features.map((feature, idx) => (
              <li key={idx} className="flex items-start gap-2 text-sm text-zinc-300">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                {feature}
              </li>
            ))}
          </ul>
        </button>
      ))}
    </div>
  )
}

// Step 3: Serviços
function Step3({
  data,
  setData,
}: {
  data: OnboardingData
  setData: (data: OnboardingData) => void
}) {
  const addService = () => {
    setData({
      ...data,
      services: [...data.services, { nome: "", preco: 0, duracao_minutos: 30 }],
    })
  }

  const updateService = (
    idx: number,
    field: keyof OnboardingData["services"][number],
    value: string | number
  ) => {
    const newServices = [...data.services]
    newServices[idx] = { ...newServices[idx], [field]: value }
    setData({ ...data, services: newServices })
  }

  const removeService = (idx: number) => {
    setData({
      ...data,
      services: data.services.filter((_, i) => i !== idx),
    })
  }

  return (
    <div className="space-y-6">
      {data.services.map((service, idx) => (
        <div
          key={idx}
          className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4"
        >
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-zinc-50">Serviço {idx + 1}</h3>
            {data.services.length > 1 && (
              <button
                onClick={() => removeService(idx)}
                className="text-xs text-red-400 hover:text-red-300"
              >
                Remover
              </button>
            )}
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs text-zinc-400">Nome *</label>
              <input
                type="text"
                value={service.nome}
                onChange={(e) => updateService(idx, "nome", e.target.value)}
                required
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-50 focus:border-amber-400/50 focus:outline-none"
                placeholder="Corte de cabelo"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-400">Preço (€) *</label>
              <input
                type="number"
                value={service.preco || ""}
                onChange={(e) => {
                  const val = e.target.value === "" ? 0 : parseFloat(e.target.value)
                  updateService(idx, "preco", isNaN(val) ? 0 : val)
                }}
                required
                min="0"
                step="0.01"
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-50 focus:border-amber-400/50 focus:outline-none"
                placeholder="15.00"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-400">Duração (min) *</label>
              <input
                type="number"
                value={service.duracao_minutos || ""}
                onChange={(e) => {
                  const val = e.target.value === "" ? 0 : parseInt(e.target.value)
                  updateService(idx, "duracao_minutos", isNaN(val) ? 30 : val)
                }}
                required
                min="5"
                step="5"
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-50 focus:border-amber-400/50 focus:outline-none"
                placeholder="30"
              />
            </div>
          </div>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        onClick={addService}
        className="w-full rounded-full border-zinc-700/80 bg-transparent text-zinc-300 hover:border-amber-400 hover:text-amber-300"
      >
        + Adicionar serviço
      </Button>
    </div>
  )
}

// Step 4: Barbeiros
function Step4({
  data,
  setData,
}: {
  data: OnboardingData
  setData: (data: OnboardingData) => void
}) {
  const addBarber = () => {
    setData({
      ...data,
      barbers: [...data.barbers, { nome: "" }],
    })
  }

  const updateBarber = (idx: number, field: string, value: string) => {
    const newBarbers = [...data.barbers]
    newBarbers[idx] = { ...newBarbers[idx], [field]: value }
    setData({ ...data, barbers: newBarbers })
  }

  const removeBarber = (idx: number) => {
    setData({
      ...data,
      barbers: data.barbers.filter((_, i) => i !== idx),
    })
  }

  return (
    <div className="space-y-6">
      {data.barbers.map((barber, idx) => (
        <div
          key={idx}
          className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4"
        >
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-zinc-50">Barbeiro {idx + 1}</h3>
            {data.barbers.length > 1 && (
              <button
                onClick={() => removeBarber(idx)}
                className="text-xs text-red-400 hover:text-red-300"
              >
                Remover
              </button>
            )}
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs text-zinc-400">Nome *</label>
              <input
                type="text"
                value={barber.nome}
                onChange={(e) => updateBarber(idx, "nome", e.target.value)}
                required
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-50 focus:border-amber-400/50 focus:outline-none"
                placeholder="João Silva"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-400">Email</label>
              <input
                type="email"
                value={barber.email || ""}
                onChange={(e) => updateBarber(idx, "email", e.target.value)}
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-50 focus:border-amber-400/50 focus:outline-none"
                placeholder="joao@exemplo.com"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-400">Telefone</label>
              <input
                type="tel"
                value={barber.telefone || ""}
                onChange={(e) => updateBarber(idx, "telefone", e.target.value)}
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-50 focus:border-amber-400/50 focus:outline-none"
                placeholder="+244 900 000 000"
              />
            </div>
          </div>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        onClick={addBarber}
        className="w-full rounded-full border-zinc-700/80 bg-transparent text-zinc-300 hover:border-amber-400 hover:text-amber-300"
      >
        + Adicionar barbeiro
      </Button>
    </div>
  )
}

// Step 5: Horário
function Step5({
  data,
  setData,
}: {
  data: OnboardingData
  setData: (data: OnboardingData) => void
}) {
  const diasSemana = [
    "Domingo",
    "Segunda-feira",
    "Terça-feira",
    "Quarta-feira",
    "Quinta-feira",
    "Sexta-feira",
    "Sábado",
  ]

  const updateHour = (
    idx: number,
    field: keyof OnboardingData["operatingHours"][number],
    value: string | boolean
  ) => {
    const newHours = [...data.operatingHours]
    newHours[idx] = { ...newHours[idx], [field]: value }
    setData({ ...data, operatingHours: newHours })
  }

  return (
    <div className="space-y-4">
      {data.operatingHours.map((hour, idx) => (
        <div
          key={idx}
          className="flex items-center gap-4 rounded-xl border border-zinc-800 bg-zinc-900/50 p-4"
        >
          <div className="w-32">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={hour.aberto}
                onChange={(e) => updateHour(idx, "aberto", e.target.checked)}
                className="h-4 w-4 rounded border-zinc-700 bg-zinc-900 text-amber-400 focus:ring-amber-400/20"
              />
              <span className="text-sm font-medium text-zinc-300">
                {diasSemana[hour.dia_semana]}
              </span>
            </label>
          </div>
          {hour.aberto && (
            <div className="flex flex-1 items-center gap-4">
              <div className="flex-1">
                <label className="mb-1 block text-xs text-zinc-400">Abertura</label>
                <input
                  type="time"
                  value={hour.hora_abertura}
                  onChange={(e) => updateHour(idx, "hora_abertura", e.target.value)}
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-50 focus:border-amber-400/50 focus:outline-none"
                />
              </div>
              <div className="flex-1">
                <label className="mb-1 block text-xs text-zinc-400">Fecho</label>
                <input
                  type="time"
                  value={hour.hora_fecho}
                  onChange={(e) => updateHour(idx, "hora_fecho", e.target.value)}
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-50 focus:border-amber-400/50 focus:outline-none"
                />
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

