/**
 * Utilitários para exportação de dados financeiros
 * Suporta CSV e XLSX com formatos regionais
 */

import { RegionalConfig, formatCurrency, formatDate } from "./regional-config"

export interface ExportData {
  headers: string[]
  rows: (string | number)[][]
}

/**
 * Exporta dados para CSV
 */
export function exportToCSV(
  data: ExportData,
  filename: string,
  config: RegionalConfig
): void {
  const csvContent = [
    data.headers.join(","),
    ...data.rows.map((row) =>
      row
        .map((cell) => {
          if (typeof cell === "number") {
            return formatCurrency(cell, config.formato)
          }
          // Escapar vírgulas e aspas
          const str = String(cell)
          if (str.includes(",") || str.includes('"') || str.includes("\n")) {
            return `"${str.replace(/"/g, '""')}"`
          }
          return str
        })
        .join(",")
    ),
  ].join("\n")

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" })
  const link = document.createElement("a")
  const url = URL.createObjectURL(blob)
  link.setAttribute("href", url)
  link.setAttribute("download", `${filename}.csv`)
  link.style.visibility = "hidden"
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}

/**
 * Exporta dados para XLSX (requer biblioteca xlsx)
 */
export async function exportToXLSX(
  data: ExportData,
  filename: string,
  config: RegionalConfig
): Promise<void> {
  try {
    // Importação dinâmica para reduzir bundle size
    const XLSX = await import("xlsx")

    // Preparar dados formatados
    const formattedRows = data.rows.map((row) =>
      row.map((cell) => {
        if (typeof cell === "number") {
          // Para XLSX, manter como número mas formatar na célula
          return cell
        }
        return String(cell)
      })
    )

    const worksheet = XLSX.utils.aoa_to_sheet([data.headers, ...formattedRows])

    // Ajustar largura das colunas
    const colWidths = data.headers.map((header, idx) => {
      const maxLength = Math.max(
        header.length,
        ...formattedRows.map((row) => String(row[idx] || "").length)
      )
      return { wch: Math.min(maxLength + 2, 50) }
    })
    worksheet["!cols"] = colWidths

    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, "Dados")

    XLSX.writeFile(workbook, `${filename}.xlsx`)
  } catch (error) {
    console.error("Erro ao exportar para XLSX:", error)
    throw new Error("Não foi possível exportar para XLSX. Verifique se a biblioteca está instalada.")
  }
}

/**
 * Gera dados de exportação para despesas
 */
export function prepareExpensesExport(
  expenses: Array<{
    descricao: string
    categoria: string
    valor: number
    data_despesa: string
    status: string
    fornecedor?: string
    taxa_iva?: number
    valor_iva?: number
  }>,
  config: RegionalConfig
): ExportData {
  return {
    headers: [
      "Data",
      "Descrição",
      "Categoria",
      "Fornecedor",
      "Valor Sem IVA",
      "Taxa IVA (%)",
      "Valor IVA",
      "Valor Total",
      "Status",
    ],
    rows: expenses.map((expense) => [
      formatDate(new Date(expense.data_despesa), config.formato),
      expense.descricao,
      expense.categoria,
      expense.fornecedor || "",
      expense.valor_sem_iva || expense.valor,
      expense.taxa_iva || 0,
      expense.valor_iva || 0,
      expense.valor,
      expense.status,
    ]),
  }
}

/**
 * Gera dados de exportação para folha de pagamento
 */
export function preparePayrollExport(
  payroll: Array<{
    mes: number
    ano: number
    barber?: { nome: string }
    user?: { nome: string }
    salario_base: number
    comissoes: number
    bonus: number
    total_bruto: number
    total_descontos: number
    total_liquido: number
  }>,
  config: RegionalConfig
): ExportData {
  return {
    headers: [
      "Mês/Ano",
      "Funcionário",
      "Salário Base",
      "Comissões",
      "Bônus",
      "Total Bruto",
      "Descontos",
      "Total Líquido",
    ],
    rows: payroll.map((item) => [
      `${item.mes}/${item.ano}`,
      item.barber?.nome || item.user?.nome || "N/A",
      item.salario_base,
      item.comissoes,
      item.bonus,
      item.total_bruto,
      item.total_descontos,
      item.total_liquido,
    ]),
  }
}

/**
 * Gera dados de exportação para impostos
 */
export function prepareTaxesExport(
  taxes: Array<{
    tipo: string
    nome: string
    base_calculo: number
    taxa_percentual: number
    valor_imposto: number
    mes: number
    ano: number
    data_vencimento: string
    status: string
  }>,
  config: RegionalConfig
): ExportData {
  return {
    headers: [
      "Tipo",
      "Nome",
      "Mês/Ano",
      "Base de Cálculo",
      "Taxa (%)",
      "Valor Imposto",
      "Data Vencimento",
      "Status",
    ],
    rows: taxes.map((tax) => [
      tax.tipo,
      tax.nome,
      `${tax.mes}/${tax.ano}`,
      tax.base_calculo,
      tax.taxa_percentual,
      tax.valor_imposto,
      formatDate(new Date(tax.data_vencimento), config.formato),
      tax.status,
    ]),
  }
}

/**
 * Gera dados de exportação para relatório financeiro
 */
export function prepareFinancialReportExport(
  report: {
    receitas: number
    despesas: number
    lucro_bruto: number
    lucro_liquido: number
    periodo: { inicio: string; fim: string }
  },
  config: RegionalConfig
): ExportData {
  return {
    headers: ["Item", "Valor"],
    rows: [
      ["Receitas", report.receitas],
      ["Despesas", report.despesas],
      ["Lucro Bruto", report.lucro_bruto],
      ["Lucro Líquido", report.lucro_liquido],
      ["", ""],
      ["Período", `${formatDate(new Date(report.periodo.inicio), config.formato)} - ${formatDate(new Date(report.periodo.fim), config.formato)}`],
    ],
  }
}

