import pb from '@/lib/pocketbase/client'
import type { InteractionPlanRecord, InteractionPlanStatus } from '@/services/educator-workplace'

export interface CadernoRevision {
  timestamp: string
  authorName?: string
  authorId?: string
  status?: InteractionPlanStatus
  summary?: string
  snapshot: {
    title: string
    educational_intention?: string
    planned_questions?: string
    planned_experiences?: string
    resources_materials?: string
    free_notes?: string
    what_happened?: string
    interaction_reactions?: string
    interaction_unexpected?: string
    interaction_changes?: string
    recognitions_learnings?: string
    recognitions_hypotheses?: string
    cultivate_next_questions?: string
    next_movements?: string
  }
}

export interface CadernoContextData {
  plan: InteractionPlanRecord
  company?: { id: string; name: string }
  primaryParticipant?: { id: string; name: string; role?: string }
  primaryProgram?: { id: string; name: string }
  primarySession?: { id: string; title: string; date?: string }
  educator?: { id: string; name: string }
  // Dados contextuais de consulta rápida
  companyDetails?: {
    id: string
    name: string
    desafioAtual?: string
    artifactsCount: number
    artifacts: Array<{ id: string; title: string; artifact_type: string; version: number }>
    conversationsCount: number
    discoveriesCount: number
    commitmentsCount: number
    balancosCount: number
  }
  participantDetails?: {
    id: string
    name: string
    currentChallenge?: string
    vitalPriorities?: string
    pontoASynthesis?: string
    pontoBExpectations?: string
    conversationsCount: number
    discoveriesCount: number
    commitmentsCount: number
  }
  programDetails?: {
    id: string
    name: string
    cohortsCount: number
    sessionsCount: number
    participantsCount: number
    sessions: Array<{ id: string; title: string; date?: string; status?: string }>
  }
  previousPlans: InteractionPlanRecord[]
  createdDiscoveries: Array<{
    id: string
    discovery_date?: string
    company_challenge?: string
    personal_challenge?: string
    created: string
  }>
  createdCommitments: Array<{
    id: string
    description: string
    deadline?: string
    status: string
    created: string
  }>
}

/**
 * Busca plano completo com expand de todos os relacionamentos
 */
export async function getCadernoPlan(id: string): Promise<InteractionPlanRecord> {
  return pb.collection('interaction_plans').getOne<InteractionPlanRecord>(id, {
    expand:
      'company_id,primary_participant_id,primary_program_id,primary_session_id,educator_id,companies_ids,participants_ids,programs_ids,cohorts_ids,sessions_ids',
  })
}

/**
 * Carrega o plano e todos os dados contextuais para a barra lateral do Caderno
 */
export async function getCadernoContextData(planId: string): Promise<CadernoContextData> {
  const plan = await getCadernoPlan(planId)

  const companyId = plan.company_id || (plan.companies_ids && plan.companies_ids[0])
  const participantId =
    plan.primary_participant_id || (plan.participants_ids && plan.participants_ids[0])
  const programId = plan.primary_program_id || (plan.programs_ids && plan.programs_ids[0])

  // Consultas paralelas leves sem duplicar dados
  const [
    companyDetails,
    participantDetails,
    programDetails,
    previousPlans,
    createdDiscoveries,
    createdCommitments,
  ] = await Promise.all([
    // Empresa
    companyId
      ? (async () => {
          try {
            const comp = await pb.collection('companies').getOne(companyId)
            const [artRes, convRes, discRes, commRes, balRes] = await Promise.all([
              pb
                .collection('educational_artifacts')
                .getFullList({
                  filter: `company_id = "${companyId}" && is_current = true`,
                  sort: '-updated',
                  fields: 'id,title,artifact_type,version',
                })
                .catch(() => []),
              pb
                .collection('conversations')
                .getList(1, 1, { filter: `participant_id.company_id = "${companyId}"` })
                .catch(() => ({ totalItems: 0 })),
              pb
                .collection('discoveries')
                .getList(1, 1, { filter: `participant_id.company_id = "${companyId}"` })
                .catch(() => ({ totalItems: 0 })),
              pb
                .collection('commitments')
                .getList(1, 1, { filter: `participant_id.company_id = "${companyId}"` })
                .catch(() => ({ totalItems: 0 })),
              pb
                .collection('challenge_balances')
                .getList(1, 1, { filter: `company_id = "${companyId}"` })
                .catch(() => ({ totalItems: 0 })),
            ])

            return {
              id: comp.id,
              name: comp.name,
              desafioAtual: comp.notes || undefined,
              artifactsCount: artRes.length,
              artifacts: artRes.map((a: any) => ({
                id: a.id,
                title: a.title,
                artifact_type: a.artifact_type,
                version: a.version || 1,
              })),
              conversationsCount: convRes.totalItems,
              discoveriesCount: discRes.totalItems,
              commitmentsCount: commRes.totalItems,
              balancosCount: balRes.totalItems,
            }
          } catch {
            return undefined
          }
        })()
      : Promise.resolve(undefined),

    // Líder
    participantId
      ? (async () => {
          try {
            const part = await pb.collection('participants').getOne(participantId)
            const [pointA, pointB, convRes, discRes, commRes] = await Promise.all([
              pb
                .collection('point_a')
                .getFullList({
                  filter: `participant_id = "${participantId}"`,
                  sort: '-created',
                  limit: 1,
                })
                .catch(() => []),
              pb
                .collection('point_b')
                .getFullList({
                  filter: `participant_id = "${participantId}"`,
                  sort: '-created',
                  limit: 1,
                })
                .catch(() => []),
              pb
                .collection('conversations')
                .getList(1, 1, { filter: `participant_id = "${participantId}"` })
                .catch(() => ({ totalItems: 0 })),
              pb
                .collection('discoveries')
                .getList(1, 1, { filter: `participant_id = "${participantId}"` })
                .catch(() => ({ totalItems: 0 })),
              pb
                .collection('commitments')
                .getList(1, 1, { filter: `participant_id = "${participantId}"` })
                .catch(() => ({ totalItems: 0 })),
            ])

            let paChallenge: string | undefined = undefined
            let paVitals: string | undefined = undefined
            let paSynth: string | undefined = undefined
            if (pointA.length > 0) {
              const pa = pointA[0] as any
              paChallenge = pa.current_challenge
              paVitals = pa.vital_priorities
              paSynth = pa.synthesis
            }

            let pbExp: string | undefined = undefined
            if (pointB.length > 0) {
              const pbRec = pointB[0] as any
              pbExp = pbRec.expectations || pbRec.conquests
            }

            return {
              id: part.id,
              name: part.name,
              currentChallenge: paChallenge || part.goals,
              vitalPriorities: paVitals,
              pontoASynthesis: paSynth,
              pontoBExpectations: pbExp,
              conversationsCount: convRes.totalItems,
              discoveriesCount: discRes.totalItems,
              commitmentsCount: commRes.totalItems,
            }
          } catch {
            return undefined
          }
        })()
      : Promise.resolve(undefined),

    // Programa
    programId
      ? (async () => {
          try {
            const prog = await pb.collection('programs').getOne(programId)
            const [cohorts, sessions, partRes] = await Promise.all([
              pb
                .collection('cohorts')
                .getList(1, 1, { filter: `program_id = "${programId}"` })
                .catch(() => ({ totalItems: 0 })),
              pb
                .collection('sessions')
                .getFullList({
                  filter: `program_id = "${programId}"`,
                  sort: 'date',
                  fields: 'id,title,date,status',
                  limit: 10,
                })
                .catch(() => []),
              pb
                .collection('participant_programs')
                .getList(1, 1, { filter: `program_id = "${programId}"` })
                .catch(() => ({ totalItems: 0 })),
            ])

            return {
              id: prog.id,
              name: prog.name,
              cohortsCount: cohorts.totalItems,
              sessionsCount: sessions.length,
              participantsCount: partRes.totalItems,
              sessions: sessions.map((s: any) => ({
                id: s.id,
                title: s.title,
                date: s.date,
                status: s.status,
              })),
            }
          } catch {
            return undefined
          }
        })()
      : Promise.resolve(undefined),

    // Planos anteriores do mesmo contexto
    (async () => {
      try {
        const filters: string[] = []
        if (companyId) filters.push(`company_id = "${companyId}"`)
        if (participantId) filters.push(`primary_participant_id = "${participantId}"`)
        if (programId) filters.push(`primary_program_id = "${programId}"`)

        if (filters.length === 0) return []

        const rawPlans = await pb
          .collection('interaction_plans')
          .getFullList<InteractionPlanRecord>({
            filter: `(${filters.join(' || ')}) && id != "${planId}"`,
            sort: '-planned_date,-created',
            limit: 10,
          })
        return rawPlans
      } catch {
        return []
      }
    })(),

    // Descobertas originadas neste plano
    pb
      .collection('discoveries')
      .getFullList({
        filter: `origin_plan_id = "${planId}"`,
        sort: '-created',
      })
      .then((records) =>
        records.map((r: any) => ({
          id: r.id,
          discovery_date: r.discovery_date,
          company_challenge: r.company_challenge,
          personal_challenge: r.personal_challenge,
          created: r.created,
        })),
      )
      .catch(() => []),

    // Compromissos originados neste plano
    pb
      .collection('commitments')
      .getFullList({
        filter: `origin_plan_id = "${planId}"`,
        sort: '-created',
      })
      .then((records) =>
        records.map((r: any) => ({
          id: r.id,
          description: r.description,
          deadline: r.deadline,
          status: r.status,
          created: r.created,
        })),
      )
      .catch(() => []),
  ])

  return {
    plan,
    company: plan.expand?.company_id,
    primaryParticipant: plan.expand?.primary_participant_id,
    primaryProgram: plan.expand?.primary_program_id,
    primarySession: plan.expand?.primary_session_id,
    educator: plan.expand?.educator_id,
    companyDetails,
    participantDetails,
    programDetails,
    previousPlans,
    createdDiscoveries,
    createdCommitments,
  }
}

/**
 * Salva rascunho / atualização do Caderno com adição ao histórico de revisões
 */
export async function saveCadernoDraft(
  planId: string,
  patch: Partial<InteractionPlanRecord>,
  revisionNote?: { authorName?: string; authorId?: string; summary?: string },
): Promise<InteractionPlanRecord> {
  // Carrega plano atual para recuperar revisões existentes
  const current = await pb.collection('interaction_plans').getOne<InteractionPlanRecord>(planId)

  let revisions: CadernoRevision[] = []
  if (current.revisions) {
    if (Array.isArray(current.revisions)) {
      revisions = current.revisions
    } else if (typeof current.revisions === 'string') {
      try {
        revisions = JSON.parse(current.revisions)
      } catch {
        revisions = []
      }
    }
  }

  // Cria uma nova revisão para o histórico
  const newRevision: CadernoRevision = {
    timestamp: new Date().toISOString(),
    authorName: revisionNote?.authorName,
    authorId: revisionNote?.authorId,
    status: patch.status || current.status,
    summary: revisionNote?.summary || 'Edição no Caderno de Trabalho',
    snapshot: {
      title: patch.title !== undefined ? patch.title : current.title,
      educational_intention:
        patch.educational_intention !== undefined
          ? patch.educational_intention
          : current.educational_intention,
      planned_questions:
        patch.planned_questions !== undefined
          ? patch.planned_questions
          : (current as any).planned_questions,
      planned_experiences:
        patch.planned_experiences !== undefined
          ? patch.planned_experiences
          : (current as any).planned_experiences,
      resources_materials:
        patch.resources_materials !== undefined
          ? patch.resources_materials
          : (current as any).resources_materials,
      free_notes: patch.free_notes !== undefined ? patch.free_notes : current.free_notes,
      what_happened:
        patch.what_happened !== undefined ? patch.what_happened : current.what_happened,
      interaction_reactions:
        patch.interaction_reactions !== undefined
          ? patch.interaction_reactions
          : (current as any).interaction_reactions,
      interaction_unexpected:
        patch.interaction_unexpected !== undefined
          ? patch.interaction_unexpected
          : (current as any).interaction_unexpected,
      interaction_changes:
        patch.interaction_changes !== undefined
          ? patch.interaction_changes
          : (current as any).interaction_changes,
      recognitions_learnings:
        patch.recognitions_learnings !== undefined
          ? patch.recognitions_learnings
          : (current as any).recognitions_learnings,
      recognitions_hypotheses:
        patch.recognitions_hypotheses !== undefined
          ? patch.recognitions_hypotheses
          : (current as any).recognitions_hypotheses,
      cultivate_next_questions:
        patch.cultivate_next_questions !== undefined
          ? patch.cultivate_next_questions
          : (current as any).cultivate_next_questions,
      next_movements:
        patch.next_movements !== undefined ? patch.next_movements : current.next_movements,
    },
  }

  // Mantém no máximo 50 revisões mais recentes
  const updatedRevisions = [newRevision, ...revisions].slice(0, 50)

  return pb.collection('interaction_plans').update<InteractionPlanRecord>(planId, {
    ...patch,
    revisions: updatedRevisions,
  })
}

/**
 * Cria Descoberta a partir de um trecho do Reconhecer com vínculo e idempotência
 */
export async function createDiscoveryFromPlan(params: {
  planId: string
  participantId: string
  textSnippet: string
  discoveryType?: 'pessoal' | 'empresa' | 'ambos'
  programId?: string
}): Promise<any> {
  const { planId, participantId, textSnippet, discoveryType = 'ambos', programId } = params

  // Idempotência: verifica se já existe descoberta idêntica vinculada a este plano
  const existing = await pb.collection('discoveries').getFullList({
    filter: `origin_plan_id = "${planId}" && participant_id = "${participantId}"`,
    sort: '-created',
    limit: 10,
  })

  // Checa se o texto já está presente
  const cleanSnippet = textSnippet.trim()
  const duplicate = existing.find(
    (d: any) =>
      (d.personal_challenge && d.personal_challenge.trim() === cleanSnippet) ||
      (d.company_challenge && d.company_challenge.trim() === cleanSnippet) ||
      (d.personal_history && d.personal_history.trim() === cleanSnippet),
  )

  if (duplicate) {
    return duplicate
  }

  const payload: any = {
    participant_id: participantId,
    origin_plan_id: planId,
    discovery_date: new Date().toISOString().substring(0, 10),
    program_id: programId || undefined,
  }

  if (discoveryType === 'pessoal') {
    payload.personal_challenge = cleanSnippet
  } else if (discoveryType === 'empresa') {
    payload.company_challenge = cleanSnippet
  } else {
    payload.personal_challenge = cleanSnippet
    payload.company_challenge = cleanSnippet
  }

  return pb.collection('discoveries').create(payload)
}

/**
 * Cria Compromisso a partir de um trecho do Cultivar com vínculo e idempotência
 */
export async function createCommitmentFromPlan(params: {
  planId: string
  participantId: string
  description: string
  deadline?: string
  resultExpected?: string
  programId?: string
}): Promise<any> {
  const { planId, participantId, description, deadline, resultExpected, programId } = params

  const cleanDesc = description.trim()

  // Idempotência: checa se já existe compromisso idêntico vinculado a este plano
  const existing = await pb.collection('commitments').getFullList({
    filter: `origin_plan_id = "${planId}" && participant_id = "${participantId}"`,
    sort: '-created',
    limit: 10,
  })

  const duplicate = existing.find((c: any) => c.description && c.description.trim() === cleanDesc)

  if (duplicate) {
    return duplicate
  }

  return pb.collection('commitments').create({
    participant_id: participantId,
    origin_plan_id: planId,
    description: cleanDesc,
    deadline: deadline || undefined,
    result_expected: resultExpected || undefined,
    program_id: programId || undefined,
    status: 'agendado',
    origin_type: 'encontro',
  })
}
