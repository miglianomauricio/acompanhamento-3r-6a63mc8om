/**
 * Utilitários de nomenclatura composta e organização histórica
 * para o Ambiente de Trabalho do Educador Metanoia.
 *
 * Separação estrita dos dados:
 * - Programa (Alta Potência, Riquezas da Vida, Maestria, etc.)
 * - Turma / Ciclo (nome original da turma, ex.: "01", "Turma 1", "Ciclo 2026")
 * - Encontro (ordem / índice ou título)
 * - Ano (extraído de start_date / end_date / data_inicio da turma ou do vínculo)
 *
 * Gera a nomenclatura composta dinamicamente na UI sem poluir o banco de dados.
 */

export function getProgramCode(programName?: string): string {
  if (!programName) return 'Prog'
  const norm = programName.trim().toLowerCase()
  if (norm.includes('riqueza')) return 'Riq'
  if (norm.includes('alta pot') || norm.includes('alta-pot') || norm === 'ap') return 'AP'
  if (norm.includes('maestria')) return 'Mae'
  if (norm.includes('sing')) return 'Sing'

  // Para outros programas, gerar código curto de até 4 letras
  const parts = programName.trim().split(/\s+/)
  if (parts.length === 1) {
    return parts[0].slice(0, 4)
  }
  return parts
    .map((p) => p[0].toUpperCase())
    .join('')
    .slice(0, 4)
}

/**
 * Normaliza o sufixo da turma, ex: "Turma 01" -> "01", "01" -> "01", "Alpha" -> "Alpha"
 */
export function getCohortCode(cohortName?: string): string {
  if (!cohortName) return '01'
  const trimmed = cohortName.trim()
  const numMatch = trimmed.match(/\b\d+\b/)
  if (numMatch) {
    const num = parseInt(numMatch[0], 10)
    return num < 10 ? `0${num}` : `${num}`
  }
  return trimmed.replace(/^turma\s*/i, '').replace(/^ciclo\s*/i, '') || '01'
}

/**
 * Gera o nome composto da turma.
 * Exemplo: Programa "Riquezas da Vida", Turma "01" => "Riq.01"
 * Exemplo: Programa "Alta Potência", Turma "Turma 2" => "AP.02"
 */
export function formatCompositeCohortName(programName?: string, cohortName?: string): string {
  if (!cohortName) return ''
  const pCode = getProgramCode(programName)
  const cCode = getCohortCode(cohortName)
  return `${pCode}.${cCode}`
}

/**
 * Gera o nome composto do encontro.
 * Exemplo: 1º encontro de Riq.01 => "1ºRiq.01"
 */
export function formatCompositeSessionName(params: {
  programName?: string
  cohortName?: string
  sessionIndex?: number
  sessionTitle?: string
}): string {
  const { programName, cohortName, sessionIndex, sessionTitle } = params
  const baseCohort = formatCompositeCohortName(programName, cohortName)

  let prefix = ''
  if (sessionIndex !== undefined && sessionIndex !== null && sessionIndex >= 0) {
    prefix = `${sessionIndex + 1}º`
  } else if (sessionTitle) {
    const numMatch =
      sessionTitle.match(/(\d+)[ºªo°]/i) || sessionTitle.match(/\b(?:encontro|sess[aã]o)\s*(\d+)/i)
    if (numMatch) {
      prefix = `${numMatch[1]}º`
    }
  }

  if (baseCohort) {
    return prefix ? `${prefix}${baseCohort}` : baseCohort
  }
  return sessionTitle || 'Encontro'
}

/**
 * Extrai o ano de uma experiência ou turma sem inventar anos a partir da criação técnica do sistema.
 */
export function extractEducationYear(dateString?: string | null): string {
  if (!dateString) return 'Ano não informado'
  try {
    const d = new Date(dateString)
    if (isNaN(d.getTime())) return 'Ano não informado'
    const y = d.getFullYear()
    if (y < 2000 || y > 2100) return 'Ano não informado'
    return `${y}`
  } catch {
    return 'Ano não informado'
  }
}
