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

export interface ReportCommitment {
  id: string
  description: string
  deadline: string
  status: string
  result_expected: string
  completion_date: string
}

export interface ReportData {
  participant: ReportParticipant
  conversations: ReportConversation[]
  commitments: ReportCommitment[]
  synthesis: string
}

export const getParticipantReport = (id: string) =>
  pb.send(`/backend/v1/participants/${id}/report`, { method: 'GET' }) as Promise<ReportData>
