/**
 * Configurações regionais para contabilidade e impostos
 * Suporta: África, Europa, Ásia
 */

export type Region = "africa" | "europa" | "asia" | "americas" | "oceania"

export interface RegionalTaxConfig {
  iva_padrao: number // Taxa de IVA/VAT padrão (%)
  iva_reduzida?: number // Taxa de IVA reduzida (%)
  irs_padrao: number // Taxa de IRS/Income Tax padrão (%)
  ss_empresa: number // Taxa de Segurança Social empresa (%)
  ss_funcionario: number // Taxa de Segurança Social funcionário (%)
}

export interface RegionalFormatConfig {
  formato_data: string // Ex: "DD/MM/YYYY", "MM/DD/YYYY"
  formato_moeda: string // Ex: "EUR", "USD", "AOA"
  separador_decimal: string // Ex: ",", "."
  separador_milhar: string // Ex: ".", ","
  simbolo_moeda_posicao: "before" | "after" // Antes ou depois do valor
}

export interface RegionalAccountingConfig {
  plano_contas: string // Ex: "POC", "SNC", "IFRS"
  formato_relatorio: "standard" | "detailed" | "simplified"
  incluir_iva_relatorios: boolean
  categorias_despesas: string[]
  categorias_receitas: string[]
}

export interface RegionalConfig {
  regiao: Region
  pais: string
  codigo_pais: string
  taxas: RegionalTaxConfig
  formato: RegionalFormatConfig
  contabilidade: RegionalAccountingConfig
}

// Configurações por região
export const regionalConfigs: Record<Region, Partial<RegionalConfig>> = {
  // EUROPA
  europa: {
    regiao: "europa",
    taxas: {
      iva_padrao: 23, // Portugal
      iva_reduzida: 13,
      irs_padrao: 14.5,
      ss_empresa: 23.75,
      ss_funcionario: 11,
    },
    formato: {
      formato_data: "DD/MM/YYYY",
      formato_moeda: "EUR",
      separador_decimal: ",",
      separador_milhar: ".",
      simbolo_moeda_posicao: "after",
    },
    contabilidade: {
      plano_contas: "POC", // Plano Oficial de Contas (Portugal)
      formato_relatorio: "standard",
      incluir_iva_relatorios: true,
      categorias_despesas: [
        "aluguel",
        "utilities",
        "equipamentos",
        "produtos",
        "marketing",
        "manutencao",
        "seguranca",
        "seguros",
        "impostos",
        "outros",
      ],
      categorias_receitas: ["servicos", "produtos", "outros"],
    },
  },

  // ÁFRICA
  africa: {
    regiao: "africa",
    taxas: {
      iva_padrao: 14, // Angola (IVA)
      iva_reduzida: 5,
      irs_padrao: 10,
      ss_empresa: 8,
      ss_funcionario: 3,
    },
    formato: {
      formato_data: "DD/MM/YYYY",
      formato_moeda: "AOA", // Kwanza Angolano
      separador_decimal: ",",
      separador_milhar: ".",
      simbolo_moeda_posicao: "after",
    },
    contabilidade: {
      plano_contas: "SNC", // Sistema de Normalização Contabilística
      formato_relatorio: "standard",
      incluir_iva_relatorios: true,
      categorias_despesas: [
        "aluguel",
        "utilities",
        "equipamentos",
        "produtos",
        "marketing",
        "manutencao",
        "seguranca",
        "seguros",
        "impostos",
        "outros",
      ],
      categorias_receitas: ["servicos", "produtos", "outros"],
    },
  },

  // ÁSIA
  asia: {
    regiao: "asia",
    taxas: {
      iva_padrao: 10, // Média regional
      iva_reduzida: 5,
      irs_padrao: 15,
      ss_empresa: 12,
      ss_funcionario: 5,
    },
    formato: {
      formato_data: "DD/MM/YYYY",
      formato_moeda: "USD", // Dólar como padrão
      separador_decimal: ".",
      separador_milhar: ",",
      simbolo_moeda_posicao: "before",
    },
    contabilidade: {
      plano_contas: "IFRS", // International Financial Reporting Standards
      formato_relatorio: "detailed",
      incluir_iva_relatorios: true,
      categorias_despesas: [
        "aluguel",
        "utilities",
        "equipamentos",
        "produtos",
        "marketing",
        "manutencao",
        "seguranca",
        "seguros",
        "impostos",
        "outros",
      ],
      categorias_receitas: ["servicos", "produtos", "outros"],
    },
  },

  // AMÉRICAS
  americas: {
    regiao: "americas",
    taxas: {
      iva_padrao: 0, // Sales Tax varia por estado
      irs_padrao: 22,
      ss_empresa: 6.2,
      ss_funcionario: 6.2,
    },
    formato: {
      formato_data: "MM/DD/YYYY",
      formato_moeda: "USD",
      separador_decimal: ".",
      separador_milhar: ",",
      simbolo_moeda_posicao: "before",
    },
    contabilidade: {
      plano_contas: "GAAP", // Generally Accepted Accounting Principles
      formato_relatorio: "standard",
      incluir_iva_relatorios: false,
      categorias_despesas: [
        "aluguel",
        "utilities",
        "equipamentos",
        "produtos",
        "marketing",
        "manutencao",
        "seguranca",
        "seguros",
        "impostos",
        "outros",
      ],
      categorias_receitas: ["servicos", "produtos", "outros"],
    },
  },

  // OCEANIA
  oceania: {
    regiao: "oceania",
    taxas: {
      iva_padrao: 10, // GST (Australia/New Zealand)
      irs_padrao: 19,
      ss_empresa: 0,
      ss_funcionario: 0,
    },
    formato: {
      formato_data: "DD/MM/YYYY",
      formato_moeda: "AUD",
      separador_decimal: ".",
      separador_milhar: ",",
      simbolo_moeda_posicao: "before",
    },
    contabilidade: {
      plano_contas: "IFRS",
      formato_relatorio: "standard",
      incluir_iva_relatorios: true,
      categorias_despesas: [
        "aluguel",
        "utilities",
        "equipamentos",
        "produtos",
        "marketing",
        "manutencao",
        "seguranca",
        "seguros",
        "impostos",
        "outros",
      ],
      categorias_receitas: ["servicos", "produtos", "outros"],
    },
  },
}

/**
 * Obtém configuração regional padrão
 */
export function getRegionalConfig(region: Region): RegionalConfig {
  const config = regionalConfigs[region]
  if (!config) {
    throw new Error(`Configuração regional não encontrada: ${region}`)
  }
  return config as RegionalConfig
}

/**
 * Formata valor monetário conforme configuração regional
 */
export function formatCurrency(
  value: number,
  config: RegionalFormatConfig
): string {
  const formatted = new Intl.NumberFormat("pt-PT", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)

  const parts = formatted.split(",")
  const integer = parts[0].replace(/\./g, config.separador_milhar)
  const decimal = parts[1] || "00"

  const valueStr = `${integer}${config.separador_decimal}${decimal}`

  if (config.simbolo_moeda_posicao === "before") {
    return `${config.formato_moeda} ${valueStr}`
  }
  return `${valueStr} ${config.formato_moeda}`
}

/**
 * Formata data conforme configuração regional
 */
export function formatDate(date: Date, config: RegionalFormatConfig): string {
  const day = date.getDate().toString().padStart(2, "0")
  const month = (date.getMonth() + 1).toString().padStart(2, "0")
  const year = date.getFullYear()

  if (config.formato_data.includes("MM/DD/YYYY")) {
    return `${month}/${day}/${year}`
  }
  return `${day}/${month}/${year}`
}

