import pb from '@/lib/pocketbase/client'

export interface HomeFunnelCounts {
  respondentes: number
  preenchimento_completo: number
  solicitou_retorno: number
}

export interface HomeProgramCount {
  id: string
  nome: string
  total: number
}

export interface HomeDashboardData {
  funil: HomeFunnelCounts
  programas: HomeProgramCount[]
}

/**
 * Contagens agregadas do dashboard inicial (funil do quiz + clientes com vínculo ativo por programa).
 * Calculadas no servidor (pocketbase/hooks/dashboard_funnel.js) — nenhuma linha individual é trazida.
 */
export async function getHomeDashboard(): Promise<HomeDashboardData> {
  return pb.send('/backend/v1/dashboard/funnel', { method: 'GET' }) as Promise<HomeDashboardData>
}
