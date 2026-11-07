/**
 * Serviço de acesso aos Fundamentos de Dados do Ambiente de Trabalho do Educador Metanoia.
 *
 * Abrange:
 * 1. cohorts (turmas/ciclos)
 * 2. sessions (encontros/experiências)
 * 3. session_attendance (presenças N:N)
 * 4. educational_artifacts (construções educativas — versionadas e preservadas)
 * 5. interaction_plans (planejamento educativo com vínculos contextuais e N:N)
 */
import pb from '@/lib/pocketbase/client'

// ============================================================================
// 1. Cohorts (Turmas / Ciclos)
// ============================================================================
export type CohortStatus = 'ativa' | 'encerrada' | 'planejada'

export interface CohortRecord {
  id: string
  name: string
  program_id: string
  company_id?: string
  status?: CohortStatus
  start_date?: string
  end_date?: string
  notes?: string
  created: string
  updated: string
  expand?: {
    program_id?: { id: string; name: string }
    company_id?: { id: string; name: string }
  }
}

export async function getCohorts(filter?: string): Promise<CohortRecord[]> {
  return pb.collection('cohorts').getFullList<CohortRecord>({
    filter: filter || '',
    sort: '-created',
    expand: 'program_id,company_id',
  })
}

export async function getCohort(id: string): Promise<CohortRecord> {
  return pb.collection('cohorts').getOne<CohortRecord>(id, {
    expand: 'program_id,company_id',
  })
}

export async function createCohort(data: Partial<CohortRecord>): Promise<CohortRecord> {
  return pb.collection('cohorts').create<CohortRecord>(data)
}

export async function updateCohort(id: string, data: Partial<CohortRecord>): Promise<CohortRecord> {
  return pb.collection('cohorts').update<CohortRecord>(id, data)
}

export async function deleteCohort(id: string): Promise<boolean> {
  return pb.collection('cohorts').delete(id)
}

// ============================================================================
// 2. Sessions (Encontros / Experiências)
// ============================================================================
export type SessionStatus = 'planejado' | 'realizado' | 'cancelado'
export type SessionModality = 'presencial' | 'online' | 'hibrido'

export interface SessionRecord {
  id: string
  title: string
  theme?: string
  date?: string
  status?: SessionStatus
  cohort_id?: string
  program_id?: string
  location?: string
  modality?: SessionModality
  notes?: string
  created: string
  updated: string
  expand?: {
    cohort_id?: CohortRecord
    program_id?: { id: string; name: string }
  }
}

export async function getSessions(filter?: string): Promise<SessionRecord[]> {
  return pb.collection('sessions').getFullList<SessionRecord>({
    filter: filter || '',
    sort: 'date,-created',
    expand: 'cohort_id,program_id',
  })
}

export async function getSession(id: string): Promise<SessionRecord> {
  return pb.collection('sessions').getOne<SessionRecord>(id, {
    expand: 'cohort_id,program_id',
  })
}

export async function createSession(data: Partial<SessionRecord>): Promise<SessionRecord> {
  return pb.collection('sessions').create<SessionRecord>(data)
}

export async function updateSession(
  id: string,
  data: Partial<SessionRecord>,
): Promise<SessionRecord> {
  return pb.collection('sessions').update<SessionRecord>(id, data)
}

export async function deleteSession(id: string): Promise<boolean> {
  return pb.collection('sessions').delete(id)
}

// ============================================================================
// 3. Session Attendance (Presença N:N com suporte a reposição em outra turma)
// ============================================================================
export type AttendanceStatus = 'confirmado' | 'presente' | 'ausente' | 'reposicao'

export interface SessionAttendanceRecord {
  id: string
  session_id: string
  participant_id: string
  status?: AttendanceStatus
  is_reposicao?: boolean
  origin_cohort_id?: string
  notes?: string
  created: string
  updated: string
  expand?: {
    session_id?: SessionRecord
    participant_id?: { id: string; name: string; email?: string }
    origin_cohort_id?: CohortRecord
  }
}

export async function getSessionAttendance(sessionId: string): Promise<SessionAttendanceRecord[]> {
  return pb.collection('session_attendance').getFullList<SessionAttendanceRecord>({
    filter: `session_id = "${sessionId}"`,
    sort: 'created',
    expand: 'participant_id,origin_cohort_id',
  })
}

export async function setParticipantAttendance(data: {
  session_id: string
  participant_id: string
  status: AttendanceStatus
  is_reposicao?: boolean
  origin_cohort_id?: string
  notes?: string
}): Promise<SessionAttendanceRecord> {
  // Busca registro prévio para update ou cria novo (idempotente)
  const existing = await pb.collection('session_attendance').getFullList<SessionAttendanceRecord>({
    filter: `session_id = "${data.session_id}" && participant_id = "${data.participant_id}"`,
    limit: 1,
  })

  if (existing.length > 0) {
    return pb.collection('session_attendance').update<SessionAttendanceRecord>(existing[0].id, data)
  }
  return pb.collection('session_attendance').create<SessionAttendanceRecord>(data)
}

export async function deleteSessionAttendance(id: string): Promise<boolean> {
  return pb.collection('session_attendance').delete(id)
}

// ============================================================================
// 4. Educational Artifacts (Construções Educativas Versionadas)
// ============================================================================
export type ArtifactType =
  | 'trama'
  | 'codigo_nobreza'
  | 'sintese_encontro'
  | 'acordo_coletivo'
  | 'mapa_desafios'
  | 'desafio_empresa'
  | 'outro'

export interface EducationalArtifactRecord {
  id: string
  type: ArtifactType
  title: string
  content?: string
  group_id: string
  version: number
  is_current?: boolean
  author_id?: string
  company_id?: string
  program_id?: string
  cohort_id?: string
  session_id?: string
  participant_id?: string
  changelog?: string
  metadata?: Record<string, unknown>
  created: string
  updated: string
  expand?: {
    author_id?: { id: string; name: string }
    company_id?: { id: string; name: string }
    program_id?: { id: string; name: string }
    cohort_id?: { id: string; name: string }
    session_id?: { id: string; title: string }
    participant_id?: { id: string; name: string }
  }
}

export async function getArtifactVersions(groupId: string): Promise<EducationalArtifactRecord[]> {
  return pb.collection('educational_artifacts').getFullList<EducationalArtifactRecord>({
    filter: `group_id = "${groupId}"`,
    sort: '-version',
    expand: 'author_id,company_id,program_id',
  })
}

export async function getCurrentArtifact(
  groupId: string,
): Promise<EducationalArtifactRecord | null> {
  const records = await pb
    .collection('educational_artifacts')
    .getFullList<EducationalArtifactRecord>({
      filter: `group_id = "${groupId}" && is_current = true`,
      limit: 1,
      expand: 'author_id,company_id,program_id,cohort_id,session_id,participant_id',
    })
  return records[0] || null
}

export async function createArtifactVersion(params: {
  groupId?: string
  type: ArtifactType
  title: string
  content: string
  authorId?: string
  companyId?: string
  programId?: string
  cohortId?: string
  sessionId?: string
  participantId?: string
  changelog?: string
  metadata?: Record<string, unknown>
}): Promise<EducationalArtifactRecord> {
  const groupId =
    params.groupId || `art_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`

  // Descobre última versão
  const existing = await pb
    .collection('educational_artifacts')
    .getFullList<EducationalArtifactRecord>({
      filter: `group_id = "${groupId}"`,
      sort: '-version',
      limit: 1,
    })

  const nextVersion = existing.length > 0 ? (existing[0].version || 1) + 1 : 1

  // Marca anteriores como is_current = false
  for (const prev of existing) {
    if (prev.is_current) {
      await pb.collection('educational_artifacts').update(prev.id, { is_current: false })
    }
  }

  return pb.collection('educational_artifacts').create<EducationalArtifactRecord>({
    group_id: groupId,
    version: nextVersion,
    is_current: true,
    type: params.type,
    title: params.title,
    content: params.content,
    author_id: params.authorId,
    company_id: params.companyId,
    program_id: params.programId,
    cohort_id: params.cohortId,
    session_id: params.sessionId,
    participant_id: params.participantId,
    changelog: params.changelog,
    metadata: params.metadata || {},
  })
}

// ============================================================================
// 5. Interaction Plans (Planejamento Educativo Multivínculos)
// ============================================================================
export type InteractionPlanStatus =
  | 'planejamento'
  | 'em_preparacao'
  | 'planejado'
  | 'realizado'
  | 'em_acompanhamento'
  | 'concluido'
  | 'cancelado'

export interface InteractionPlanRecord {
  id: string
  title: string
  company_id?: string
  primary_participant_id?: string
  primary_program_id?: string
  primary_session_id?: string
  companies_ids?: string[]
  participants_ids?: string[]
  programs_ids?: string[]
  cohorts_ids?: string[]
  sessions_ids?: string[]
  context?: string
  people_involved?: string
  educational_intention?: string
  planned_questions_experiences?: string
  planned_questions?: string
  planned_experiences?: string
  resources_materials?: string
  free_notes?: string
  what_happened?: string
  unexpected_discoveries?: string
  interaction_reactions?: string
  interaction_unexpected?: string
  interaction_changes?: string
  recognitions_learnings?: string
  recognitions_hypotheses?: string
  cultivate_next_questions?: string
  next_movements?: string
  status?: InteractionPlanStatus
  revisions?: any[]
  planned_date?: string
  conducted_date?: string
  educator_id?: string
  created: string
  updated: string
  expand?: {
    company_id?: { id: string; name: string }
    primary_participant_id?: { id: string; name: string }
    primary_program_id?: { id: string; name: string }
    primary_session_id?: { id: string; title: string }
    educator_id?: { id: string; name: string }
  }
}

export async function getInteractionPlans(filter?: string): Promise<InteractionPlanRecord[]> {
  return pb.collection('interaction_plans').getFullList<InteractionPlanRecord>({
    filter: filter || '',
    sort: '-planned_date,-created',
    expand: 'company_id,primary_participant_id,primary_program_id,primary_session_id,educator_id',
  })
}

export async function getInteractionPlan(id: string): Promise<InteractionPlanRecord> {
  return pb.collection('interaction_plans').getOne<InteractionPlanRecord>(id, {
    expand: 'company_id,primary_participant_id,primary_program_id,primary_session_id,educator_id',
  })
}

export async function createInteractionPlan(
  data: Partial<InteractionPlanRecord>,
): Promise<InteractionPlanRecord> {
  return pb.collection('interaction_plans').create<InteractionPlanRecord>(data)
}

export async function updateInteractionPlan(
  id: string,
  data: Partial<InteractionPlanRecord>,
): Promise<InteractionPlanRecord> {
  return pb.collection('interaction_plans').update<InteractionPlanRecord>(id, data)
}

export async function deleteInteractionPlan(id: string): Promise<boolean> {
  return pb.collection('interaction_plans').delete(id)
}
