import pb from '@/lib/pocketbase/client'

export const getParticipants = (filter?: string) =>
  pb.collection('participants').getFullList({
    sort: '-created',
    filter: filter || '',
    expand: 'program_id,educador_id',
  })

export const getParticipant = (id: string) =>
  pb.collection('participants').getOne(id, { expand: 'program_id,educador_id' })

export const createParticipant = (data: Record<string, any>) =>
  pb.collection('participants').create(data)

export const updateParticipant = (id: string, data: Record<string, any>) =>
  pb.collection('participants').update(id, data)

/**
 * Chamada silenciosa tolerante a falhas para registrar a última atividade do cliente na área /jornada
 *
 * Passa pela rota server-side /backend/v1/journey/activity: o próprio
 * participante não tem permissão de PATCH em participants (regra de update
 * v0.0.183), então o toque de atividade é feito pelo servidor.
 */
export async function trackClientActivitySilently(participantId: string): Promise<void> {
  if (!participantId) return
  try {
    await pb.send('/backend/v1/journey/activity', {
      method: 'POST',
      body: JSON.stringify({ participant_id: participantId }),
    })
  } catch {
    // Silencioso por design — sem feedback visual, tolerante a falha
  }
}

export const deleteParticipant = (id: string) => pb.collection('participants').delete(id)
