import pb from '@/lib/pocketbase/client'

export const getConversations = (filter?: string) =>
  pb.collection('conversations').getFullList({
    sort: '-date',
    filter: filter || '',
    expand: 'participant_id,program_id',
  })

export const getConversation = (id: string) =>
  pb.collection('conversations').getOne(id, { expand: 'participant_id,program_id' })

export const createConversation = (data: Record<string, any>) =>
  pb.collection('conversations').create(data)

export const updateConversation = (id: string, data: Record<string, any>) =>
  pb.collection('conversations').update(id, data)

export const deleteConversation = (id: string) => pb.collection('conversations').delete(id)

export interface ProcessTranscriptionResult {
  consciencia?: string
  escolha?: string
  realizacao?: string
  impacto?: string
  realizacoes?: string
  resultados?: string
  regiao_de_lucro?: string
  self_perception_index?: number
  continuidade?: string
  synthesis?: string
}

export const processTranscription = async (
  text: string,
  filename?: string,
  participantId?: string,
): Promise<ProcessTranscriptionResult> => {
  return await pb.send('/backend/v1/process-transcription', {
    method: 'POST',
    body: JSON.stringify({
      text,
      filename: filename || '',
      participant_id: participantId || '',
    }),
  })
}

export const synthesizeNotes = async (
  notes: string,
  participantId?: string,
): Promise<ProcessTranscriptionResult> => {
  return await pb.send('/backend/v1/synthesize', {
    method: 'POST',
    body: JSON.stringify({
      notes,
      participant_id: participantId || '',
    }),
  })
}

export interface PerceptionStatsResponse {
  conversations: Array<{
    id: string
    participant_id: string
    program_id?: string
    date?: string
    self_perception_index: number
    expand?: {
      participant_id?: {
        id: string
        name: string
        company?: string
      }
    }
  }>
}

export const getPerceptionStats = async (): Promise<PerceptionStatsResponse> => {
  return await pb.send('/backend/v1/dashboard/perception-stats', {
    method: 'GET',
  })
}
