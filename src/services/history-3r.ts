import pb from '@/lib/pocketbase/client'

export interface Monthly3RSummary {
  key: string // 'YYYY-MM'
  conversations_count: number
  realizacoes: string[]
  resultados: string[]
  regiao_de_lucro: string[]
}

export interface Participant3RMonthly {
  id: string
  name: string
  company?: string
  role?: string
  avatar?: string
  status?: string
  months: Monthly3RSummary[]
}

export interface Monthly3RResponse {
  participants?: Participant3RMonthly[]
  months?: Monthly3RSummary[]
}

/**
 * Busca a consolidação mensal dos 3Rs (Realizações, Resultados e Região de Lucro)
 * agrupada por participante e cronologicamente (mais antigo -> mais recente).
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
