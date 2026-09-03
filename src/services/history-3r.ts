import pb from '@/lib/pocketbase/client'

export interface Monthly3RSummary {
  key: string // 'YYYY-MM'
  conversations_count: number
  realizacoes: string[]
  resultados: string[]
  regiao_de_lucro: string[]
}

export interface Monthly3RResponse {
  months: Monthly3RSummary[]
}

/**
 * Busca a consolidação mensal dos 3Rs (Realizações, Resultados e Região de Lucro)
 * filtrando por programa e/ou participante, ou para o próprio participante logado.
 */
export async function getMonthly3RHistory(params?: {
  program_id?: string
  participant_id?: string
}): Promise<Monthly3RResponse> {
  const query = new URLSearchParams()
  if (params?.program_id) query.set('program_id', params.program_id)
  if (params?.participant_id) query.set('participant_id', params.participant_id)

  const queryString = query.toString() ? `?${query.toString()}` : ''
  return pb.send(`/backend/v1/history/3r-monthly${queryString}`, {
    method: 'GET',
  }) as Promise<Monthly3RResponse>
}
