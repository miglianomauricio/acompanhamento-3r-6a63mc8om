import pb from '@/lib/pocketbase/client'
import { ContentRecord } from './contents'

export interface ContentAccessRecord {
  id: string
  participant_id: string
  content_id: string
  accessed_at?: string
  created?: string
  updated?: string
  expand?: {
    content_id?: ContentRecord
  }
}

export interface MergulhoCategoryMetric {
  key: 'podcast' | 'filme' | 'audiobook' | 'livrete'
  label: string // 'Podcast' | 'Filmes' | 'Audiobooks' | 'Livretes'
  totalAvailable: number
  accessedCount: number
  percentage: number | null // null when totalAvailable === 0
}

export interface MergulhosReportData {
  metrics: MergulhoCategoryMetric[]
  totalAvailable: number
  totalAccessed: number
}

/**
 * Registra o acesso de um participante a um conteúdo.
 * Se não houver participantId ou contentId, ignora silenciosamente.
 * Não registra duplicado no mesmo dia (atualiza accessed_at caso já exista registro hoje).
 */
export async function trackContentAccess(
  participantId?: string | null,
  contentId?: string | null,
): Promise<ContentAccessRecord | null> {
  if (!participantId || !contentId) {
    return null
  }

  try {
    const now = new Date()
    // Início do dia em UTC para comparação no mesmo dia
    const startOfDay = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      0,
      0,
      0,
    ).toISOString()
    const nowIso = now.toISOString()

    // Verificar se já existe acesso hoje para o mesmo participante e conteúdo
    const existing = await pb.collection('content_access').getList<ContentAccessRecord>(1, 1, {
      filter: `participant_id = "${participantId}" && content_id = "${contentId}" && accessed_at >= "${startOfDay}"`,
    })

    if (existing.items.length > 0) {
      // Atualizar accessed_at do registro existente hoje
      const record = existing.items[0]
      const updated = await pb.collection('content_access').update<ContentAccessRecord>(record.id, {
        accessed_at: nowIso,
      })
      return updated
    }

    // Criar novo registro
    const created = await pb.collection('content_access').create<ContentAccessRecord>({
      participant_id: participantId,
      content_id: contentId,
      accessed_at: nowIso,
    })
    return created
  } catch (err) {
    console.warn('Erro silencioso ao registrar acesso ao conteúdo:', err)
    return null
  }
}

/**
 * Obtém todos os acessos do participante com conteúdo expandido
 */
export async function getParticipantContentAccess(
  participantId: string,
): Promise<ContentAccessRecord[]> {
  if (!participantId) return []

  try {
    return await pb.collection('content_access').getFullList<ContentAccessRecord>({
      filter: `participant_id = "${participantId}"`,
      sort: '-accessed_at,-created',
      expand: 'content_id',
    })
  } catch (err) {
    console.error('Erro ao buscar acessos do participante:', err)
    return []
  }
}

/**
 * Calcula as métricas do bloco "Mergulhos" para o participante.
 * As 4 etiquetas EXATAS pedidas: Podcast, Filmes, Audiobooks, Livretes (ignora vídeos e outras categorias).
 *
 * Acervo disponível: conteúdos associados ao programa do participante (ou gerais do programa se program_id vazio/compatível).
 * % de aproveitamento = (acessados da categoria ÷ disponíveis naquela categoria no acervo do programa do cliente) * 100
 */
export async function getMergulhosData(
  participantId: string,
  programId?: string | null,
): Promise<MergulhosReportData> {
  try {
    // 1. Carregar conteúdos disponíveis para o programa
    // Conteúdos vinculados ao programa específico ou globais (sem program_id ou program_id igual)
    const contentsFilter = programId ? `program_id = "" || program_id = "${programId}"` : ''

    const [allContents, accesses] = await Promise.all([
      pb.collection('contents').getFullList<ContentRecord>({
        filter: contentsFilter,
      }),
      pb.collection('content_access').getFullList<ContentAccessRecord>({
        filter: `participant_id = "${participantId}"`,
        expand: 'content_id',
      }),
    ])

    // Conjunto de content_ids únicos que o participante já acessou
    const accessedContentIds = new Set<string>()
    accesses.forEach((acc) => {
      if (acc.content_id) {
        accessedContentIds.add(acc.content_id)
      }
    })

    // Mapeamento das 4 categorias solicitadas: Podcast, Filmes, Audiobooks, Livretes
    const targetCategories: Array<{
      key: 'podcast' | 'filme' | 'audiobook' | 'livrete'
      dbCategory: string
      label: string
    }> = [
      { key: 'podcast', dbCategory: 'podcast', label: 'Podcast' },
      { key: 'filme', dbCategory: 'filme', label: 'Filmes' },
      { key: 'audiobook', dbCategory: 'audiobook', label: 'Audiobooks' },
      { key: 'livrete', dbCategory: 'livrete', label: 'Livretes' },
    ]

    const metrics: MergulhoCategoryMetric[] = targetCategories.map((cat) => {
      // Conteúdos da categoria disponíveis no acervo do programa
      const categoryContents = allContents.filter((c) => c.category === cat.dbCategory)
      const totalAvailable = categoryContents.length

      // Quantos desses disponíveis foram acessados
      // Se um conteúdo acessado estiver no categoryContents (ou se foi acessado e sua categoria é esta)
      const categoryContentIds = new Set(categoryContents.map((c) => c.id))
      let accessedCount = 0
      categoryContentIds.forEach((id) => {
        if (accessedContentIds.has(id)) {
          accessedCount++
        }
      })

      const percentage =
        totalAvailable > 0 ? Math.round((accessedCount / totalAvailable) * 100) : null

      return {
        key: cat.key,
        label: cat.label,
        totalAvailable,
        accessedCount,
        percentage,
      }
    })

    const totalAvailable = metrics.reduce((acc, m) => acc + m.totalAvailable, 0)
    const totalAccessed = metrics.reduce((acc, m) => acc + m.accessedCount, 0)

    return {
      metrics,
      totalAvailable,
      totalAccessed,
    }
  } catch (err) {
    console.error('Erro ao calcular métricas de Mergulhos:', err)
    return {
      metrics: [
        { key: 'podcast', label: 'Podcast', totalAvailable: 0, accessedCount: 0, percentage: null },
        { key: 'filme', label: 'Filmes', totalAvailable: 0, accessedCount: 0, percentage: null },
        {
          key: 'audiobook',
          label: 'Audiobooks',
          totalAvailable: 0,
          accessedCount: 0,
          percentage: null,
        },
        {
          key: 'livrete',
          label: 'Livretes',
          totalAvailable: 0,
          accessedCount: 0,
          percentage: null,
        },
      ],
      totalAvailable: 0,
      totalAccessed: 0,
    }
  }
}
