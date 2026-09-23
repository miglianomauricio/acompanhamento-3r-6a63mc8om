import { formatDistanceToNow, isValid, parseISO } from 'date-fns'
import { ptBR } from 'date-fns/locale'

/**
 * Retorna uma data/hora relativa em português (ex.: "há 3 dias", "há menos de um minuto").
 * Retorna null se a data for inválida ou inexistente.
 */
export function formatRelativeActivity(dateValue?: string | Date | null): string | null {
  if (!dateValue) return null

  try {
    const date = typeof dateValue === 'string' ? parseISO(dateValue) : dateValue
    if (!isValid(date)) return null

    return formatDistanceToNow(date, {
      addSuffix: true,
      locale: ptBR,
    })
  } catch {
    return null
  }
}
