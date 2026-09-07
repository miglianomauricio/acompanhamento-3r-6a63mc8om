import pb from '@/lib/pocketbase/client'
import { ContentRecord, getContents } from './contents'

export interface ParticipantJourneyData {
  participant: any
  conversations: any[]
  commitments: any[]
  program: any
  recommendedContents: ContentRecord[]
  recentContents: ContentRecord[]
}

/**
 * Busca o participante vinculado ao usuário logado ou pelo e-mail,
 * garantindo também a resolução do educador responsável e seus dados (incluindo celular)
 */
export async function getCurrentParticipant(userId?: string, userEmail?: string) {
  if (!userId && !userEmail) return null

  try {
    let participant: any = null

    // 1. Tentar por user_id
    if (userId) {
      const records = await pb.collection('participants').getList(1, 1, {
        filter: `user_id = "${userId}"`,
        expand: 'program_id,educador_id',
      })
      if (records.items.length > 0) {
        participant = records.items[0]
      }
    }

    // 2. Tentar por email
    if (!participant && userEmail) {
      const records = await pb.collection('participants').getList(1, 1, {
        filter: `email = "${userEmail}"`,
        expand: 'program_id,educador_id',
      })
      if (records.items.length > 0) {
        participant = records.items[0]
      }
    }

    if (!participant) return null

    // Se o educador expandido não veio com todos os campos ou precisamos checar participant_programs
    if (participant && !participant.expand?.educador_id?.celular) {
      // Se tiver educador_id direto no participante, tentar buscar o educador
      if (participant.educador_id) {
        try {
          const eduUser = await pb.collection('users').getOne(participant.educador_id)
          if (eduUser) {
            participant.expand = {
              ...(participant.expand || {}),
              educador_id: eduUser,
            }
          }
        } catch {
          /* intentionally ignored */
        }
      }

      // Se ainda não tiver educador ou celular, tentar via participant_programs
      if (!participant.expand?.educador_id?.celular && participant.id) {
        try {
          const pps = await pb.collection('participant_programs').getList(1, 10, {
            filter: `participant_id = "${participant.id}" && educador_id != ""`,
            expand: 'educador_id',
          })
          const foundWithEducator = pps.items.find(
            (item: any) => item.expand?.educador_id || item.educador_id,
          )
          if (foundWithEducator) {
            const eduObj =
              foundWithEducator.expand?.educador_id ||
              (await pb
                .collection('users')
                .getOne(foundWithEducator.educador_id)
                .catch(() => null))
            if (eduObj) {
              participant.expand = {
                ...(participant.expand || {}),
                educador_id: eduObj,
              }
            }
          }
        } catch {
          /* intentionally ignored */
        }
      }
    }

    return participant
  } catch (err) {
    console.error('Erro ao buscar participante logado:', err)
  }

  return null
}

/**
 * Carrega todos os dados da jornada do participante atual
 */
export async function getParticipantJourneyData(
  participantId: string,
): Promise<ParticipantJourneyData | null> {
  if (!participantId) return null

  try {
    const participant = await pb.collection('participants').getOne(participantId, {
      expand: 'program_id,educador_id',
    })

    // Conversas ordenadas por data (mais recente primeiro)
    const conversations = await pb.collection('conversations').getFullList({
      filter: `participant_id = "${participantId}"`,
      sort: '-date,-created',
      expand: 'participant_id,participant_id.educador_id',
    })

    // Compromissos do participante
    const commitments = await pb.collection('commitments').getFullList({
      filter: `participant_id = "${participantId}"`,
      sort: 'deadline,-created',
      expand: 'participant_id,conversation_id',
    })

    // Carregar conteúdos
    const allContents = await getContents('', '-created')

    // Algoritmo de recomendação simples e inteligente:
    // 1. Prioriza conteúdos do mesmo programa e/ou etapa atual do participante ou marcados como featured
    // 2. Fallback para conteúdos destacados ou gerais
    const programId = participant.program_id
    const stage = participant.stage || 'todos'

    const recommended = allContents
      .filter((c) => {
        const matchesProg = !c.program_id || c.program_id === programId
        const matchesStage = !c.stage || c.stage === 'todos' || c.stage === stage
        return matchesProg || matchesStage || c.is_featured
      })
      .slice(0, 4)

    return {
      participant,
      conversations,
      commitments,
      program: participant.expand?.program_id,
      recommendedContents: recommended.length > 0 ? recommended : allContents.slice(0, 4),
      recentContents: allContents,
    }
  } catch (error) {
    console.error('Erro ao carregar dados da jornada:', error)
    return null
  }
}
