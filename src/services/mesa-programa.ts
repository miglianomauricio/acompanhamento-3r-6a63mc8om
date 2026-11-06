/**
 * Serviço de dados para a Mesa de Trabalho do Programa (Mesa 3).
 * Rota: /mesa/programa/:id
 *
 * Perspectiva coletiva:
 * É ESSENCIAL distinguir claramente:
 * Programa → Turma/Ciclo (cohorts) → Encontro/Experiência (sessions)
 *
 * - Visão do programa: identidade e finalidade, turmas/ciclos, participantes inscritos,
 *   empresas representadas, educadores vinculados, encontros planejados e realizados,
 *   registros e descobertas coletivas, compromissos e planejamentos associados.
 * - Turmas e encontros (cohorts, sessions, session_attendance):
 *   - Criar e consultar turmas/ciclos
 *   - Criar encontros com data, modalidade e status
 *   - Vincular participantes e registrar presenças
 *   - RECONHECER REPOSIÇÕES em encontros de outras turmas (is_reposicao)
 * - Planejamento de encontros:
 *   - "Preparar encontro" gravando em interaction_plans vinculado ao encontro, turma e programa
 *
 * Regras:
 * - Não duplicar coleções.
 * - Respeitar vínculos e permissões (educador/admin apenas).
 */

import pb from '@/lib/pocketbase/client'
import {
  type CohortRecord,
  type SessionRecord,
  type SessionAttendanceRecord,
  type InteractionPlanRecord,
  type EducationalArtifactRecord,
  createCohort,
  createSession,
  setParticipantAttendance,
  createInteractionPlan,
  createArtifactVersion,
} from './educator-workplace'

export interface MesaProgramIdentity {
  id: string
  name: string
  description?: string
  totalParticipants: number
  totalCompanies: number
  totalCohorts: number
  totalSessions: number
  activeCohortsCount: number
}

export interface MesaProgramParticipantItem {
  participantId: string
  name: string
  role?: string
  companyId?: string
  companyName?: string
  avatar?: string
  status?: string
  cohortId?: string
  cohortName?: string
  attendanceCount: number
  reposicaoCount: number
}

export interface MesaProgramCompanyItem {
  id?: string
  name: string
  participantsCount: number
  participants: Array<{ id: string; name: string }>
}

export interface MesaProgramEducatorItem {
  id: string
  name: string
  email?: string
}

export interface MesaCohortWithSessions extends CohortRecord {
  sessions: SessionRecord[]
}

export interface MesaProgramData {
  program: MesaProgramIdentity
  cohorts: MesaCohortWithSessions[]
  sessions: SessionRecord[]
  participants: MesaProgramParticipantItem[]
  companies: MesaProgramCompanyItem[]
  educators: MesaProgramEducatorItem[]
  artifacts: EducationalArtifactRecord[]
  plans: InteractionPlanRecord[]
  commitments: any[]
}

/**
 * Carrega a visão agregada do Programa, Turmas e Encontros para o Educador.
 */
export async function getMesaProgramData(programId: string): Promise<MesaProgramData> {
  // 1. Programa mestre
  const prog = await pb.collection('programs').getOne(programId)

  // 2. Participantes vinculados ao programa
  // A. Via participant_programs
  // B. Via p.program_id (legado)
  const [ppLinks, legacyParts] = await Promise.all([
    pb
      .collection('participant_programs')
      .getFullList({
        filter: `program_id = "${programId}"`,
        expand: 'participant_id,participant_id.company_id,educador_id',
      })
      .catch(() => []),
    pb
      .collection('participants')
      .getFullList({
        filter: `program_id = "${programId}"`,
        expand: 'company_id,educador_id',
      })
      .catch(() => []),
  ])

  // Coleta IDs únicos de participantes
  const participantMap = new Map<string, any>()
  for (const link of ppLinks) {
    if (link.expand?.participant_id) {
      participantMap.set(link.participant_id, link.expand.participant_id)
    }
  }
  for (const p of legacyParts) {
    if (!participantMap.has(p.id)) {
      participantMap.set(p.id, p)
    }
  }

  // Se algum participante do participant_programs não veio expandido, busca
  const missingIds = ppLinks
    .map((l) => l.participant_id)
    .filter((id) => id && !participantMap.has(id))
  if (missingIds.length > 0) {
    try {
      const extraParts = await pb.collection('participants').getFullList({
        filter: missingIds.map((id) => `id = "${id}"`).join(' || '),
        expand: 'company_id,educador_id',
      })
      for (const p of extraParts) {
        participantMap.set(p.id, p)
      }
    } catch {
      /* intentionally ignored */
    }
  }

  const participantsList = Array.from(participantMap.values())
  const participantIds = participantsList.map((p) => p.id)

  // 3. Turmas (cohorts) do programa
  const cohortsList = await pb
    .collection('cohorts')
    .getFullList<CohortRecord>({
      filter: `program_id = "${programId}"`,
      sort: '-created',
      expand: 'company_id',
    })
    .catch(() => [] as CohortRecord[])

  // 4. Encontros (sessions) do programa
  const sessionsList = await pb
    .collection('sessions')
    .getFullList<SessionRecord>({
      filter: `program_id = "${programId}"`,
      sort: 'date',
      expand: 'cohort_id',
    })
    .catch(() => [] as SessionRecord[])

  // 5. Presenças e Reposições em todos os encontros do programa
  const sessionIds = sessionsList.map((s) => s.id)
  const attendances =
    sessionIds.length > 0
      ? await pb
          .collection('session_attendance')
          .getFullList<SessionAttendanceRecord>({
            filter: sessionIds.map((sid) => `session_id = "${sid}"`).join(' || '),
            expand: 'participant_id,session_id,origin_cohort_id',
          })
          .catch(() => [] as SessionAttendanceRecord[])
      : []

  // Contagem de presenças e reposições por participante
  const attendanceCountMap = new Map<string, number>()
  const reposicaoCountMap = new Map<string, number>()
  for (const att of attendances) {
    if (att.status === 'presente') {
      attendanceCountMap.set(
        att.participant_id,
        (attendanceCountMap.get(att.participant_id) || 0) + 1,
      )
    }
    if (att.is_reposicao || att.status === 'reposicao') {
      reposicaoCountMap.set(
        att.participant_id,
        (reposicaoCountMap.get(att.participant_id) || 0) + 1,
      )
    }
  }

  // 6. Construções educativas do programa (is_current = true)
  const artifacts = await pb
    .collection('educational_artifacts')
    .getFullList<EducationalArtifactRecord>({
      filter: `program_id = "${programId}" && is_current = true`,
      sort: '-created',
      expand: 'author_id,cohort_id,session_id,company_id',
    })
    .catch(() => [] as EducationalArtifactRecord[])

  // 7. Planos de interação do programa
  const plans = await pb
    .collection('interaction_plans')
    .getFullList<InteractionPlanRecord>({
      filter: `primary_program_id = "${programId}" || programs_ids ?~ "${programId}"`,
      sort: '-planned_date,-created',
      expand: 'educator_id,primary_session_id,primary_participant_id,company_id',
    })
    .catch(() => [] as InteractionPlanRecord[])

  // 8. Compromissos vinculados ao programa
  const commitments = await pb
    .collection('commitments')
    .getFullList({
      filter: `program_id = "${programId}"`,
      sort: 'deadline,-created',
      expand: 'participant_id',
    })
    .catch(() => [])

  // 9. Agrupamento de Empresas representadas
  const companyMap = new Map<string, MesaProgramCompanyItem>()
  for (const p of participantsList) {
    const compName = p.expand?.company_id?.name || p.company || 'Empresa não informada'
    const compId = p.company_id || p.expand?.company_id?.id
    const key = compId || compName

    let compItem = companyMap.get(key)
    if (!compItem) {
      compItem = {
        id: compId,
        name: compName,
        participantsCount: 0,
        participants: [],
      }
      companyMap.set(key, compItem)
    }
    compItem.participantsCount += 1
    compItem.participants.push({ id: p.id, name: p.name })
  }

  // 10. Educadores vinculados (via participant_programs ou p.educador_id)
  const educatorMap = new Map<string, MesaProgramEducatorItem>()
  for (const l of ppLinks) {
    if (l.expand?.educador_id) {
      educatorMap.set(l.expand.educador_id.id, {
        id: l.expand.educador_id.id,
        name: l.expand.educador_id.name,
        email: l.expand.educador_id.email,
      })
    }
  }
  for (const p of participantsList) {
    if (p.expand?.educador_id) {
      educatorMap.set(p.expand.educador_id.id, {
        id: p.expand.educador_id.id,
        name: p.expand.educador_id.name,
        email: p.expand.educador_id.email,
      })
    }
  }

  // Montagem das turmas com suas sessões
  const cohortsWithSessions: MesaCohortWithSessions[] = cohortsList.map((cohort) => {
    const cohortSessions = sessionsList.filter((s) => s.cohort_id === cohort.id)
    return {
      ...cohort,
      sessions: cohortSessions,
    }
  })

  // Participantes modelados para a visão coletiva
  const programParticipants: MesaProgramParticipantItem[] = participantsList.map((p) => {
    return {
      participantId: p.id,
      name: p.name || 'Sem nome',
      role: p.role,
      companyId: p.company_id || p.expand?.company_id?.id,
      companyName: p.expand?.company_id?.name || p.company,
      avatar: p.avatar,
      status: p.status,
      attendanceCount: attendanceCountMap.get(p.id) || 0,
      reposicaoCount: reposicaoCountMap.get(p.id) || 0,
    }
  })

  const identity: MesaProgramIdentity = {
    id: prog.id,
    name: prog.name,
    description: (prog as any).description,
    totalParticipants: programParticipants.length,
    totalCompanies: companyMap.size,
    totalCohorts: cohortsList.length,
    totalSessions: sessionsList.length,
    activeCohortsCount: cohortsList.filter((c) => c.status === 'ativa').length,
  }

  return {
    program: identity,
    cohorts: cohortsWithSessions,
    sessions: sessionsList,
    participants: programParticipants,
    companies: Array.from(companyMap.values()),
    educators: Array.from(educatorMap.values()),
    artifacts,
    plans,
    commitments,
  }
}

/**
 * Criação de uma turma/ciclo vinculada ao programa.
 */
export async function createProgramCohort(data: {
  programId: string
  name: string
  companyId?: string
  status?: 'ativa' | 'encerrada' | 'planejada'
  startDate?: string
  endDate?: string
  notes?: string
}): Promise<CohortRecord> {
  return createCohort({
    program_id: data.programId,
    name: data.name,
    company_id: data.companyId,
    status: data.status || 'ativa',
    start_date: data.startDate,
    end_date: data.endDate,
    notes: data.notes,
  })
}

/**
 * Criação de um encontro vinculado à turma e programa.
 */
export async function createProgramSession(data: {
  programId: string
  cohortId?: string
  title: string
  theme?: string
  date?: string
  modality?: 'presencial' | 'online' | 'hibrido'
  location?: string
  status?: 'planejado' | 'realizado' | 'cancelado'
  notes?: string
}): Promise<SessionRecord> {
  return createSession({
    program_id: data.programId,
    cohort_id: data.cohortId,
    title: data.title,
    theme: data.theme,
    date: data.date,
    modality: data.modality || 'presencial',
    location: data.location,
    status: data.status || 'planejado',
    notes: data.notes,
  })
}

/**
 * Registrar presença ou reposição em um encontro.
 */
export async function recordSessionAttendance(data: {
  sessionId: string
  participantId: string
  status: 'confirmado' | 'presente' | 'ausente' | 'reposicao'
  isReposicao?: boolean
  originCohortId?: string
  notes?: string
}): Promise<SessionAttendanceRecord> {
  return setParticipantAttendance({
    session_id: data.sessionId,
    participant_id: data.participantId,
    status: data.status,
    is_reposicao: data.isReposicao ?? data.status === 'reposicao',
    origin_cohort_id: data.originCohortId,
    notes: data.notes,
  })
}

/**
 * Salvar planejamento simplificado de um encontro (Preparar Encontro).
 */
export async function saveMesaSessionInteractionPlan(data: {
  programId: string
  sessionId?: string
  cohortId?: string
  title: string
  educationalIntention: string
  plannedQuestionsExperiences?: string
  freeNotes?: string
  plannedDate?: string
  educatorId?: string
  participantsIds?: string[]
}): Promise<InteractionPlanRecord> {
  return createInteractionPlan({
    primary_program_id: data.programId,
    primary_session_id: data.sessionId,
    cohorts_ids: data.cohortId ? [data.cohortId] : undefined,
    sessions_ids: data.sessionId ? [data.sessionId] : undefined,
    participants_ids: data.participantsIds,
    title: data.title,
    educational_intention: data.educationalIntention,
    planned_questions_experiences: data.plannedQuestionsExperiences,
    free_notes: data.freeNotes || '',
    planned_date: data.plannedDate || new Date().toISOString().substring(0, 10),
    educator_id: data.educatorId,
    status: 'planejamento',
  })
}

/**
 * Carrega a lista de presenças de um encontro com participantes expandidos.
 */
export async function getSessionAttendancesList(
  sessionId: string,
): Promise<SessionAttendanceRecord[]> {
  return pb.collection('session_attendance').getFullList<SessionAttendanceRecord>({
    filter: `session_id = "${sessionId}"`,
    expand: 'participant_id,origin_cohort_id',
    sort: 'created',
  })
}
