import pb from '@/lib/pocketbase/client'
import { ContentRecord, getContents } from './contents'
import { getParticipantRecommendedContents } from './participant-deepen'

export interface ParticipantJourneyData {
  participant: any
  conversations: any[]
  commitments: any[]
  program: any
  recommendedContents: ContentRecord[]
  recentContents: ContentRecord[]
}

/**
 * Resolve os dados públicos do educador do participante via rota server-side
 * /backend/v1/journey/my-educator (a viewRule de users não abre leitura de
 * terceiros para participantes). Injeta o resultado em participant.expand
 * preservando o id real da relação.
 */
export async function attachEducatorFromRoute(participant: any): Promise<void> {
  try {
    const res = await pb.send('/backend/v1/journey/my-educator', { method: 'GET' })
    const educator = res?.educator
    if (!educator) return

    participant.expand = {
      ...(participant.expand || {}),
      educador_id: {
        ...(participant.expand?.educador_id || {}),
        ...educator,
        id: participant.educador_id || educator.id,
      },
    }
  } catch {
    // Sem educador resolvível a jornada segue sem o nome — nunca bloqueia a tela
  }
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

    // Se o educador não veio completo no expand, resolve via rota server-side
    // (participante não pode ler registros de terceiros em users)
    if (participant && !participant.expand?.educador_id?.celular) {
      await attachEducatorFromRoute(participant)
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

    // Participante não pode ler registros de terceiros em users: quando o
    // expand do educador não veio completo, resolve via rota server-side
    if (participant && !participant.expand?.educador_id?.celular) {
      await attachEducatorFromRoute(participant)
    }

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

    // Carregar conteúdos recomendados individualmente pelo educador para este cliente
    const personalizedContents = await getParticipantRecommendedContents(participantId)
    const allContents = personalizedContents

    return {
      participant,
      conversations,
      commitments,
      program: participant.expand?.program_id,
      recommendedContents: personalizedContents,
      recentContents: allContents,
    }
  } catch (error) {
    console.error('Erro ao carregar dados da jornada:', error)
    return null
  }
}
