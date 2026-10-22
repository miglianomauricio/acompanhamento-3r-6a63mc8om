import pb from '@/lib/pocketbase/client'

export interface SurveyRecord {
  id: string
  titulo: string
  slug: string
  orientacoes?: string
  status: 'ativo' | 'rascunho' | 'arquivado'
  created: string
  updated: string
}

export interface SurveyItemRecord {
  id: string
  survey: string
  stable_id: string
  ordem_original: number
  texto: string
  created: string
  updated: string
}

export interface SurveyAssignmentRecord {
  id: string
  survey: string
  participant: string
  assigned_by?: string
  created: string
  updated: string
  expand?: {
    survey?: SurveyRecord
    participant?: {
      id: string
      name: string
      company?: string
      role?: string
      email?: string
      educador_id?: string
      user_id?: string
    }
    assigned_by?: {
      id: string
      name: string
      email?: string
    }
  }
}

export interface SurveyResponseRecord {
  id: string
  survey: string
  participant: string
  user?: string
  status: 'em_andamento' | 'concluida'
  ordenacao?: string[] // stable_ids ordenados: posição 1 = índice 0
  concluded_at?: string
  created: string
  updated: string
  expand?: {
    survey?: SurveyRecord
    participant?: {
      id: string
      name: string
      company?: string
      role?: string
      email?: string
      educador_id?: string
    }
    user?: {
      id: string
      name: string
      email?: string
    }
  }
}

/**
 * Busca todas as pesquisas
 */
export async function getSurveys(): Promise<SurveyRecord[]> {
  return pb.collection('surveys').getFullList<SurveyRecord>({
    sort: 'titulo',
  })
}

/**
 * Busca pesquisa por slug
 */
export async function getSurveyBySlug(slug: string): Promise<SurveyRecord | null> {
  try {
    return await pb.collection('surveys').getFirstListItem<SurveyRecord>(`slug = "${slug}"`)
  } catch {
    return null
  }
}

/**
 * Busca pesquisa por id
 */
export async function getSurvey(id: string): Promise<SurveyRecord | null> {
  try {
    return await pb.collection('surveys').getOne<SurveyRecord>(id)
  } catch {
    return null
  }
}

/**
 * Busca itens de uma pesquisa ordenados pela ordem original
 */
export async function getSurveyItems(surveyId: string): Promise<SurveyItemRecord[]> {
  return pb.collection('survey_items').getFullList<SurveyItemRecord>({
    filter: `survey = "${surveyId}"`,
    sort: 'ordem_original',
  })
}

/**
 * Busca todas as atribuições de uma pesquisa (para educadores/admin)
 */
export async function getSurveyAssignments(surveyId: string): Promise<SurveyAssignmentRecord[]> {
  return pb.collection('survey_assignments').getFullList<SurveyAssignmentRecord>({
    filter: `survey = "${surveyId}"`,
    expand: 'participant,assigned_by',
    sort: '-created',
  })
}

/**
 * Busca as atribuições de um participante específico
 */
export async function getParticipantSurveyAssignments(
  participantId: string,
): Promise<SurveyAssignmentRecord[]> {
  return pb.collection('survey_assignments').getFullList<SurveyAssignmentRecord>({
    filter: `participant = "${participantId}"`,
    expand: 'survey',
    sort: '-created',
  })
}

/**
 * Verifica se um participante tem atribuição para uma pesquisa específica
 */
export async function checkParticipantAssignment(
  surveyId: string,
  participantId: string,
): Promise<boolean> {
  try {
    await pb
      .collection('survey_assignments')
      .getFirstListItem(`survey = "${surveyId}" && participant = "${participantId}"`)
    return true
  } catch {
    return false
  }
}

/**
 * Atribui uma pesquisa a um participante
 */
export async function assignSurveyToParticipant(
  surveyId: string,
  participantId: string,
  assignedById?: string,
): Promise<SurveyAssignmentRecord> {
  return pb.collection('survey_assignments').create<SurveyAssignmentRecord>({
    survey: surveyId,
    participant: participantId,
    assigned_by: assignedById || null,
  })
}

/**
 * Remove atribuição de pesquisa para um participante
 */
export async function removeSurveyAssignment(assignmentId: string): Promise<boolean> {
  return pb.collection('survey_assignments').delete(assignmentId)
}

/**
 * Busca todas as respostas de uma pesquisa (para educadores/admin)
 */
export async function getSurveyResponses(surveyId: string): Promise<SurveyResponseRecord[]> {
  return pb.collection('survey_responses').getFullList<SurveyResponseRecord>({
    filter: `survey = "${surveyId}"`,
    expand: 'participant,user',
    sort: '-updated',
  })
}

/**
 * Busca resposta existente do participante para a pesquisa
 */
export async function getParticipantResponse(
  surveyId: string,
  participantId: string,
): Promise<SurveyResponseRecord | null> {
  try {
    return await pb
      .collection('survey_responses')
      .getFirstListItem<SurveyResponseRecord>(
        `survey = "${surveyId}" && participant = "${participantId}"`,
        { expand: 'survey' },
      )
  } catch {
    return null
  }
}

/**
 * Salva rascunho de ordenação (auto-save em andamento)
 */
export async function saveDraftResponse(params: {
  surveyId: string
  participantId: string
  userId?: string
  ordenacao: string[]
  existingResponseId?: string
}): Promise<SurveyResponseRecord> {
  const { surveyId, participantId, userId, ordenacao, existingResponseId } = params

  if (existingResponseId) {
    return pb.collection('survey_responses').update<SurveyResponseRecord>(existingResponseId, {
      ordenacao,
      status: 'em_andamento',
    })
  }

  // Tenta localizar antes de criar
  const existing = await getParticipantResponse(surveyId, participantId)
  if (existing) {
    if (existing.status === 'concluida') {
      return existing
    }
    return pb.collection('survey_responses').update<SurveyResponseRecord>(existing.id, {
      ordenacao,
      status: 'em_andamento',
    })
  }

  return pb.collection('survey_responses').create<SurveyResponseRecord>({
    survey: surveyId,
    participant: participantId,
    user: userId || null,
    ordenacao,
    status: 'em_andamento',
  })
}

/**
 * Conclui a resposta com a ordenação final
 */
export async function completeSurveyResponse(params: {
  responseId?: string
  surveyId: string
  participantId: string
  userId?: string
  ordenacao: string[]
}): Promise<SurveyResponseRecord> {
  const { responseId, surveyId, participantId, userId, ordenacao } = params
  const concludedAt = new Date().toISOString()

  let targetId = responseId
  if (!targetId) {
    const existing = await getParticipantResponse(surveyId, participantId)
    if (existing) {
      targetId = existing.id
    }
  }

  if (targetId) {
    return pb.collection('survey_responses').update<SurveyResponseRecord>(targetId, {
      ordenacao,
      status: 'concluida',
      concluded_at: concludedAt,
    })
  }

  return pb.collection('survey_responses').create<SurveyResponseRecord>({
    survey: surveyId,
    participant: participantId,
    user: userId || null,
    ordenacao,
    status: 'concluida',
    concluded_at: concludedAt,
  })
}
