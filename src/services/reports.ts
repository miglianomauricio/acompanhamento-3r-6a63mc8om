import pb from '@/lib/pocketbase/client'

export interface ReportParticipant {
  id: string
  name: string
  role: string
  company: string
  team: string
  status: string
  stage: string
  goals: string
  periodicity_days: number | null
  next_date: string
  celular?: string
  email?: string
  birth_date?: string
  avatar?: string
  avatar_url?: string
  program_id?: string
  program_name: string
  educador_name: string
  educador_recommendations?: string
  last_active_at?: string | null
}

export interface ReportConversation {
  id: string
  date: string
  duration: number | null
  format: string
  synthesis: string
  consciencia: string
  escolha: string
  realizacao: string
  impacto: string
  continuidade: string
  self_perception_index: number | null
  realizacoes: string
  resultados: string
  regiao_de_lucro: string
  is_draft: boolean
  is_authorized: boolean
}

export interface ReportDiscovery {
  id: string
  discovery_date?: string
  created?: string
  personal_history?: string
  company_name?: string
  company_business?: string
  company_challenge?: string
  personal_challenge?: string
  indispensable?: string
  desires?: string
  health_restrictions?: string
  attachment?: string
  attachment_url?: string
}

export interface ReportCommitment {
  id: string
  description: string
  deadline: string
  status: string
  result_expected: string
  completion_date: string
}

export interface MonthlySynthesis {
  frase_sintese: string
  revelacao: string
  significado: string
  experimentacao: string
  incorporacao: string
  realizacoes: string[]
  resultados: string[]
  regiao_de_lucro: string[]
}

export interface ReportMonth {
  key: string // YYYY-MM ou 'sem-data'
  conversations_count: number
  average_score: number | null
  evidences: ReportDiscovery[]
  synthesis: MonthlySynthesis
}

export interface ReportIndicators {
  conversations_count: number
  discoveries_count: number
  active_commitments_count: number
  total_commitments_count: number
  evidences_count: number
  journey_average_score: number | null
}

export interface ReportData {
  participant: ReportParticipant
  conversations: ReportConversation[]
  discoveries?: ReportDiscovery[]
  commitments: ReportCommitment[]
  months?: ReportMonth[]
  indicators?: ReportIndicators
  synthesis?: string
}

export const getParticipantReport = (id: string) =>
  pb.send(`/backend/v1/participants/${id}/report`, { method: 'GET' }) as Promise<ReportData>
