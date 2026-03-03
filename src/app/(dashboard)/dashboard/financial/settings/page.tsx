"use client"

import { useEffect, useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useToast } from "@/components/ui/toast"
import {
  Save,
  Loader2,
  Globe,
  DollarSign,
  FileText,
  Settings as SettingsIcon,
  CheckCircle2,
} from "lucide-react"
import { getRegionalConfig, type Region, regionalConfigs } from "@/lib/financial/regional-config"

interface RegionalSettings {
  regiao: Region
  pais?: string
  codigo_pais?: string
  taxa_iva_padrao: number
  taxa_iva_reduzida?: number
  taxa_irs_padrao: number
  taxa_seguranca_social_empresa: number
  taxa_seguranca_social_funcionario: number
  plano_contas?: string
  formato_data: string
  formato_moeda: string
  separador_decimal: string
  separador_milhar: string
  formato_relatorio: string
  incluir_iva_relatorios: boolean
}

export default function FinancialSettingsPage() {
  const router = useRouter()
  const { addToast } = useToast()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [settings, setSettings] = useState<RegionalSettings | null>(null)
  const [tenantId, setTenantId] = useState<string | null>(null)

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

      if (!tenantUser) {
        router.push("/onboarding")
        return
      }

      setTenantId(tenantUser.tenant_id)

      // Buscar configurações existentes
      const { data: existing } = await supabase
        .from("regional_settings")
        .select("*")
        .eq("tenant_id", tenantUser.tenant_id)
        .maybeSingle()

      if (existing) {
        setSettings(existing as RegionalSettings)
      } else {
        // Usar padrão Europa
        const defaultConfig = getRegionalConfig("europa")
        setSettings({
          regiao: "europa",
          taxa_iva_padrao: defaultConfig.taxas.iva_padrao,
          taxa_iva_reduzida: defaultConfig.taxas.iva_reduzida,
          taxa_irs_padrao: defaultConfig.taxas.irs_padrao,
          taxa_seguranca_social_empresa: defaultConfig.taxas.ss_empresa,
          taxa_seguranca_social_funcionario: defaultConfig.taxas.ss_funcionario,
          plano_contas: defaultConfig.contabilidade.plano_contas,
          formato_data: defaultConfig.formato.formato_data,
          formato_moeda: defaultConfig.formato.formato_moeda,
          separador_decimal: defaultConfig.formato.separador_decimal,
          separador_milhar: defaultConfig.formato.separador_milhar,
          formato_relatorio: defaultConfig.contabilidade.formato_relatorio,
          incluir_iva_relatorios: defaultConfig.contabilidade.incluir_iva_relatorios,
        })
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

  const handleRegionChange = (regiao: Region) => {
    const config = getRegionalConfig(regiao)
    setSettings({
      regiao,
      taxa_iva_padrao: config.taxas.iva_padrao,
      taxa_iva_reduzida: config.taxas.iva_reduzida,
      taxa_irs_padrao: config.taxas.irs_padrao,
      taxa_seguranca_social_empresa: config.taxas.ss_empresa,
      taxa_seguranca_social_funcionario: config.taxas.ss_funcionario,
      plano_contas: config.contabilidade.plano_contas,
      formato_data: config.formato.formato_data,
      formato_moeda: config.formato.formato_moeda,
      separador_decimal: config.formato.separador_decimal,
      separador_milhar: config.formato.separador_milhar,
      formato_relatorio: config.contabilidade.formato_relatorio,
      incluir_iva_relatorios: config.contabilidade.incluir_iva_relatorios,
    })
  }

  const handleSave = async () => {
    if (!settings || !tenantId) return

    setSaving(true)
    try {
      const supabase = createClient()

      const { error } = await supabase
        .from("regional_settings")
        .upsert(
          {
            tenant_id: tenantId,
            ...settings,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "tenant_id" }
        )

      if (error) throw error

      addToast({
        type: "success",
        title: "Sucesso",
        message: "Configurações salvas com sucesso.",
      })
    } catch (error) {
      console.error("Erro ao salvar configurações:", error)
      addToast({
        type: "error",
        title: "Erro",
        message: "Não foi possível salvar as configurações.",
      })
    } finally {
      setSaving(false)
    }
  }

  if (loading || !settings) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-amber-400" />
      </div>
    )
  }

  const regioes = [
    { value: "europa", label: "Europa", flag: "🇪🇺" },
    { value: "africa", label: "África", flag: "🇦🇴" },
    { value: "asia", label: "Ásia", flag: "🇦🇸" },
    { value: "americas", label: "Américas", flag: "🇺🇸" },
    { value: "oceania", label: "Oceania", flag: "🇦🇺" },
  ]

  return (
    <div className="mx-auto max-w-4xl">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-zinc-50">Configurações Financeiras</h1>
        <p className="mt-2 text-sm text-zinc-400">
          Configure as definições regionais e contabilísticas da tua barbearia
        </p>
      </div>

      <div className="space-y-6">
        {/* Região */}
        <div className="rounded-xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6">
          <div className="mb-4 flex items-center gap-3">
            <Globe className="h-5 w-5 text-amber-400" />
            <h2 className="text-xl font-semibold text-zinc-50">Região e Localização</h2>
          </div>
          <div className="space-y-4">
            <div>
              <label className="mb-2 block text-sm font-semibold text-zinc-300">Região *</label>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {regioes.map((regiao) => (
                  <button
                    key={regiao.value}
                    type="button"
                    onClick={() => handleRegionChange(regiao.value as Region)}
                    className={`rounded-xl border p-4 text-left transition-all ${
                      settings.regiao === regiao.value
                        ? "border-amber-400 bg-amber-400/10 text-amber-400"
                        : "border-zinc-700 bg-zinc-800/50 text-zinc-300 hover:border-amber-400/50"
                    }`}
                  >
                    <div className="mb-2 text-2xl">{regiao.flag}</div>
                    <div className="text-sm font-semibold">{regiao.label}</div>
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-semibold text-zinc-300">País</label>
                <Input
                  value={settings.pais || ""}
                  onChange={(e) => setSettings({ ...settings, pais: e.target.value })}
                  className="bg-zinc-800/50 border-zinc-700"
                  placeholder="Ex: Portugal"
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-zinc-300">Código do País (ISO)</label>
                <Input
                  value={settings.codigo_pais || ""}
                  onChange={(e) => setSettings({ ...settings, codigo_pais: e.target.value.toUpperCase() })}
                  className="bg-zinc-800/50 border-zinc-700"
                  placeholder="Ex: PT"
                  maxLength={2}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Impostos */}
        <div className="rounded-xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6">
          <div className="mb-4 flex items-center gap-3">
            <DollarSign className="h-5 w-5 text-amber-400" />
            <h2 className="text-xl font-semibold text-zinc-50">Impostos e Taxas</h2>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-semibold text-zinc-300">Taxa IVA Padrão (%)</label>
              <Input
                type="number"
                step="0.01"
                value={settings.taxa_iva_padrao}
                onChange={(e) => setSettings({ ...settings, taxa_iva_padrao: parseFloat(e.target.value) || 0 })}
                className="bg-zinc-800/50 border-zinc-700"
              />
            </div>
            <div>
              <label className="mb-2 block text-sm font-semibold text-zinc-300">Taxa IVA Reduzida (%)</label>
              <Input
                type="number"
                step="0.01"
                value={settings.taxa_iva_reduzida || ""}
                onChange={(e) => setSettings({ ...settings, taxa_iva_reduzida: parseFloat(e.target.value) || undefined })}
                className="bg-zinc-800/50 border-zinc-700"
              />
            </div>
            <div>
              <label className="mb-2 block text-sm font-semibold text-zinc-300">Taxa IRS Padrão (%)</label>
              <Input
                type="number"
                step="0.01"
                value={settings.taxa_irs_padrao}
                onChange={(e) => setSettings({ ...settings, taxa_irs_padrao: parseFloat(e.target.value) || 0 })}
                className="bg-zinc-800/50 border-zinc-700"
              />
            </div>
            <div>
              <label className="mb-2 block text-sm font-semibold text-zinc-300">SS Empresa (%)</label>
              <Input
                type="number"
                step="0.01"
                value={settings.taxa_seguranca_social_empresa}
                onChange={(e) => setSettings({ ...settings, taxa_seguranca_social_empresa: parseFloat(e.target.value) || 0 })}
                className="bg-zinc-800/50 border-zinc-700"
              />
            </div>
            <div>
              <label className="mb-2 block text-sm font-semibold text-zinc-300">SS Funcionário (%)</label>
              <Input
                type="number"
                step="0.01"
                value={settings.taxa_seguranca_social_funcionario}
                onChange={(e) => setSettings({ ...settings, taxa_seguranca_social_funcionario: parseFloat(e.target.value) || 0 })}
                className="bg-zinc-800/50 border-zinc-700"
              />
            </div>
          </div>
        </div>

        {/* Formato e Contabilidade */}
        <div className="rounded-xl border border-zinc-800 bg-gradient-to-br from-zinc-900/90 to-zinc-800/70 p-6">
          <div className="mb-4 flex items-center gap-3">
            <FileText className="h-5 w-5 text-amber-400" />
            <h2 className="text-xl font-semibold text-zinc-50">Formato e Contabilidade</h2>
          </div>
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-semibold text-zinc-300">Plano de Contas</label>
                <select
                  value={settings.plano_contas || ""}
                  onChange={(e) => setSettings({ ...settings, plano_contas: e.target.value })}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-800/50 px-4 py-2 text-sm text-zinc-50"
                >
                  <option value="POC">POC (Portugal)</option>
                  <option value="SNC">SNC (Sistema Normalizado)</option>
                  <option value="IFRS">IFRS (Internacional)</option>
                  <option value="GAAP">GAAP (EUA)</option>
                </select>
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-zinc-300">Formato de Relatório</label>
                <select
                  value={settings.formato_relatorio}
                  onChange={(e) => setSettings({ ...settings, formato_relatorio: e.target.value })}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-800/50 px-4 py-2 text-sm text-zinc-50"
                >
                  <option value="standard">Standard</option>
                  <option value="detailed">Detalhado</option>
                  <option value="simplified">Simplificado</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-semibold text-zinc-300">Formato de Data</label>
                <select
                  value={settings.formato_data}
                  onChange={(e) => setSettings({ ...settings, formato_data: e.target.value })}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-800/50 px-4 py-2 text-sm text-zinc-50"
                >
                  <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                  <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                  <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                </select>
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-zinc-300">Moeda</label>
                <Input
                  value={settings.formato_moeda}
                  onChange={(e) => setSettings({ ...settings, formato_moeda: e.target.value.toUpperCase() })}
                  className="bg-zinc-800/50 border-zinc-700"
                  placeholder="EUR"
                  maxLength={3}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-semibold text-zinc-300">Separador Decimal</label>
                <Input
                  value={settings.separador_decimal}
                  onChange={(e) => setSettings({ ...settings, separador_decimal: e.target.value })}
                  className="bg-zinc-800/50 border-zinc-700"
                  maxLength={1}
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-zinc-300">Separador de Milhar</label>
                <Input
                  value={settings.separador_milhar}
                  onChange={(e) => setSettings({ ...settings, separador_milhar: e.target.value })}
                  className="bg-zinc-800/50 border-zinc-700"
                  maxLength={1}
                />
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-950/50 p-4">
              <input
                type="checkbox"
                id="incluir_iva"
                checked={settings.incluir_iva_relatorios}
                onChange={(e) => setSettings({ ...settings, incluir_iva_relatorios: e.target.checked })}
                className="h-5 w-5 rounded border-zinc-700 bg-zinc-800 text-amber-400 focus:ring-amber-400"
              />
              <label htmlFor="incluir_iva" className="text-sm font-semibold text-zinc-300">
                Incluir IVA nos relatórios
              </label>
            </div>
          </div>
        </div>

        {/* Botão Salvar */}
        <div className="flex justify-end">
          <Button
            onClick={handleSave}
            disabled={saving}
            className="rounded-full bg-amber-400 text-zinc-950 px-8"
          >
            {saving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                A guardar...
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                Guardar Configurações
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  )
}

