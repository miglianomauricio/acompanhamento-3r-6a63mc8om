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
 */
export async function trackClientActivitySilently(participantId: string): Promise<void> {
  if (!participantId) return
  try {
    const nowIso = new Date().toISOString()
    await pb.collection('participants').update(participantId, {
      last_active_at: nowIso,
    })
  } catch {
    // Silencioso por design — sem feedback visual, tolerante a falha
  }
}

export const deleteParticipant = (id: string) => pb.collection('participants').delete(id)
