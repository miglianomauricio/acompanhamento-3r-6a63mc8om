import pb from '@/lib/pocketbase/client'
import { ContentRecord } from './contents'

export interface ParticipantDeepenContentRecord {
  id: string
  participant_id: string
  content_id: string
  selected_by?: string
  created: string
  updated: string
  expand?: {
    content_id?: ContentRecord
    selected_by?: any
    participant_id?: any
  }
}

/**
 * Busca todos os vínculos de "Para aprofundar" de um participante específico
 */
export async function getParticipantDeepenContents(
  participantId: string,
): Promise<ParticipantDeepenContentRecord[]> {
  if (!participantId) return []
  try {
    return await pb
      .collection('participant_deepen_contents')
      .getFullList<ParticipantDeepenContentRecord>({
        filter: `participant_id = "${participantId}"`,
        sort: '-created',
        expand: 'content_id,content_id.program_id',
      })
  } catch (err) {
    console.error('Erro ao buscar conteúdos de aprofundar do participante:', err)
    return []
  }
}

/**
 * Retorna diretamente a lista de ContentRecord recomendados pelo educador para o participante
 */
export async function getParticipantRecommendedContents(
  participantId: string,
): Promise<ContentRecord[]> {
  if (!participantId) return []
  try {
    const list = await getParticipantDeepenContents(participantId)
    const contents: ContentRecord[] = []
    for (const item of list) {
      if (item.expand?.content_id) {
        contents.push(item.expand.content_id)
      }
    }
    return contents
  } catch (err) {
    console.error('Erro ao carregar conteúdos recomendados do participante:', err)
    return []
  }
}

/**
 * Sincroniza a seleção múltipla de conteúdos para um participante:
 * Remove os desmarcados e insere os novos selecionados.
 */
/**
 * Adiciona conteúdos à lista de "Para aprofundar" do participante sem remover os existentes (soma/append).
 */
export async function appendParticipantDeepenContents(
  participantId: string,
  contentIdsToAdd: string[],
  selectedByUserId?: string,
): Promise<void> {
  if (!participantId || !contentIdsToAdd || contentIdsToAdd.length === 0) return

  const targetIds = Array.from(new Set(contentIdsToAdd.filter(Boolean)))
  if (targetIds.length === 0) return

  // 1. Obter vínculos atuais para não duplicar
  const currentList = await pb
    .collection('participant_deepen_contents')
    .getFullList<ParticipantDeepenContentRecord>({
      filter: `participant_id = "${participantId}"`,
    })

  const existingSet = new Set(currentList.map((item) => item.content_id))

  // 2. Criar somente os que ainda não foram vinculados
  for (const contentId of targetIds) {
    if (!existingSet.has(contentId)) {
      try {
        await pb.collection('participant_deepen_contents').create({
          participant_id: participantId,
          content_id: contentId,
          selected_by: selectedByUserId || pb.authStore.record?.id || '',
        })
      } catch (err) {
        console.warn(`Erro ao vincular conteúdo ${contentId} ao participante:`, err)
      }
    }
  }
}

export async function syncParticipantDeepenContents(
  participantId: string,
  selectedContentIds: string[],
  selectedByUserId?: string,
): Promise<void> {
  if (!participantId) return

  const targetIds = Array.from(new Set(selectedContentIds.filter(Boolean)))

  // 1. Obter vínculos atuais
  const currentList = await pb
    .collection('participant_deepen_contents')
    .getFullList<ParticipantDeepenContentRecord>({
      filter: `participant_id = "${participantId}"`,
    })

  const currentMap = new Map<string, string>() // content_id -> record.id
  currentList.forEach((item) => {
    currentMap.set(item.content_id, item.id)
  })

  // 2. Deletar os que não estão mais na lista selecionada
  for (const [contentId, recordId] of currentMap.entries()) {
    if (!targetIds.includes(contentId)) {
      try {
        await pb.collection('participant_deepen_contents').delete(recordId)
      } catch (err) {
        console.warn(`Erro ao desvincular conteúdo ${contentId} do participante:`, err)
      }
    }
  }

  // 3. Criar os novos
  for (const contentId of targetIds) {
    if (!currentMap.has(contentId)) {
      try {
        await pb.collection('participant_deepen_contents').create({
          participant_id: participantId,
          content_id: contentId,
          selected_by: selectedByUserId || pb.authStore.record?.id || '',
        })
      } catch (err) {
        console.warn(`Erro ao vincular conteúdo ${contentId} ao participante:`, err)
      }
    }
  }
}
