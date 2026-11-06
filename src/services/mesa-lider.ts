/**
 * Serviço de dados para a Mesa de Trabalho do Líder (Mesa 2).
 * Rota: /mesa/pessoa/:id
 *
 * Visão do participante e seus desdobramentos individuais:
 * - Identidade e contexto (nome, email, telefone, cargo, empresa(s), programas, etapa 3R, educador responsável)
 * - Trajetória educativa:
 *   - Programas e ciclos (participant_programs)
 *   - Raio-X / Anamnese / Ponto A e Ponto B
 *   - Conversas realizadas (conversations)
 *   - Descobertas registradas (discoveries)
 *   - Pesquisas e experiências (survey_assignments / survey_responses)
 *   - Participações em Balanços do Desafio (challenge_participations / challenge_balances)
 *   - Compromissos e próximos movimentos (commitments)
 *   - Planejamentos de interações (interaction_plans)
 *
 * Regras:
 * - Consulta agregada SEM duplicar registros nem criar cópias em coleções paralelas.
 * - Confidencialidade no backend: educador/admin apenas.
 */

import pb from '@/lib/pocketbase/client'
import { type InteractionPlanRecord, createInteractionPlan } from './educator-workplace'

export interface MesaLeaderIdentity {
  id: string
  name: string
  email?: string
  phone?: string
  role?: string
  avatar?: string
  status?: string
  userId?: string
  etapa3R?: string
  lastActiveAt?: string
  responsibleEducator?: {
    id: string
    name: string
    email?: string
  } | null
  companies: Array<{
    id?: string
    name: string
  }>
  programs: Array<{
    id: string
    name: string
    status: string
    startDate?: string
  }>
}

export interface MesaLeaderRaioX {
  hasSession: boolean
  sessionId?: string
  status?: string
  completedGuided?: boolean
  pointA?: {
    id: string
    currentChallenge?: string
    vitalPriorities?: string[]
    synthesis?: string
    created?: string
  } | null
  pointB?: {
    id: string
    aspirations?: string
    conquestsExpected?: string
    created?: string
  } | null
}

export interface MesaLeaderTrajectoryItem {
  id: string
  kind: 'conversa' | 'descoberta' | 'balanco' | 'pesquisa' | 'compromisso' | 'interacao' | 'raiox'
  title: string
  subtitle?: string
  date: string
  programName?: string
  status?: string
  tags?: string[]
  contentPreview?: string
  raw?: unknown
}

export interface MesaLeaderData {
  leader: MesaLeaderIdentity
  raiox: MesaLeaderRaioX
  timeline: MesaLeaderTrajectoryItem[]
  conversations: any[]
  discoveries: any[]
  commitments: any[]
  openCommitments: any[]
  plans: InteractionPlanRecord[]
  balancoParticipations: any[]
  surveys: any[]
}

/**
 * Carrega a visão agregada e integrada do Líder para a Mesa 2.
 */
export async function getMesaLeaderData(participantId: string): Promise<MesaLeaderData> {
  // 1. Carrega o registro do participante
  const p = await pb.collection('participants').getOne(participantId, {
    expand: 'program_id,educador_id,company_id',
  })

  // 2. Busca catálogo de programas para resolução confiável de nomes
  const allPrograms = await pb
    .collection('programs')
    .getFullList({ sort: 'name' })
    .catch(() => [])
  const programMap = new Map<string, string>()
  for (const prog of allPrograms) {
    programMap.set(prog.id, prog.name)
  }

  // 3. Vínculos a programas (participant_programs)
  const participantProgramLinks = await pb
    .collection('participant_programs')
    .getFullList({
      filter: `participant_id = "${participantId}"`,
      expand: 'program_id,educador_id',
      sort: '-created',
    })
    .catch(() => [])

  const programList: MesaLeaderIdentity['programs'] = []
  for (const link of participantProgramLinks) {
    const pName = link.expand?.program_id?.name || programMap.get(link.program_id) || 'Programa'
    programList.push({
      id: link.program_id,
      name: pName,
      status: link.status || 'ativo',
      startDate: link.start_date || link.created,
    })
  }

  // Fallback para p.program_id se não estiver em participant_programs
  if (p.program_id && !programList.some((pr) => pr.id === p.program_id)) {
    const pName = p.expand?.program_id?.name || programMap.get(p.program_id) || 'Programa'
    programList.push({
      id: p.program_id,
      name: pName,
      status: p.status || 'ativo',
      startDate: p.created,
    })
  }

  // 4. Empresa(s) vinculada(s)
  const companiesList: MesaLeaderIdentity['companies'] = []
  if (p.company_id && p.expand?.company_id) {
    companiesList.push({
      id: p.expand.company_id.id,
      name: p.expand.company_id.name,
    })
  } else if (p.company_id) {
    try {
      const comp = await pb.collection('companies').getOne(p.company_id)
      companiesList.push({ id: comp.id, name: comp.name })
    } catch (_) {
      if (p.company) companiesList.push({ name: p.company })
    }
  } else if (p.company) {
    // Busca empresa pelo nome se não tiver company_id
    try {
      const matchComp = await pb
        .collection('companies')
        .getFirstListItem(`name = "${p.company.replace(/"/g, '\\"')}"`)
      companiesList.push({ id: matchComp.id, name: matchComp.name })
    } catch (_) {
      companiesList.push({ name: p.company })
    }
  }

  // 5. Educador responsável
  let responsibleEducator: MesaLeaderIdentity['responsibleEducator'] = null
  if (p.expand?.educador_id) {
    responsibleEducator = {
      id: p.expand.educador_id.id,
      name: p.expand.educador_id.name,
      email: p.expand.educador_id.email,
    }
  } else {
    for (const link of participantProgramLinks) {
      if (link.expand?.educador_id) {
        responsibleEducator = {
          id: link.expand.educador_id.id,
          name: link.expand.educador_id.name,
          email: link.expand.educador_id.email,
        }
        break
      }
    }
  }

  // 6. Consultas paralelas: conversas, descobertas, compromissos, planos, balanços, pesquisas e anamnese
  const [
    conversations,
    discoveries,
    commitments,
    plans,
    balancoParts,
    surveyAssignments,
    anamnesisSessions,
    pointARecords,
    pointBRecords,
  ] = await Promise.all([
    pb
      .collection('conversations')
      .getFullList({
        filter: `participant_id = "${participantId}"`,
        sort: '-date,-created',
        expand: 'program_id,user_id',
      })
      .catch(() => []),
    pb
      .collection('discoveries')
      .getFullList({
        filter: `participant_id = "${participantId}"`,
        sort: '-discovery_date,-created',
        expand: 'program_id',
      })
      .catch(() => []),
    pb
      .collection('commitments')
      .getFullList({
        filter: `participant_id = "${participantId}"`,
        sort: 'deadline,-created',
        expand: 'program_id,conversation_id',
      })
      .catch(() => []),
    pb
      .collection('interaction_plans')
      .getFullList<InteractionPlanRecord>({
        filter: `primary_participant_id = "${participantId}" || participants_ids ?~ "${participantId}"`,
        sort: '-planned_date,-created',
        expand: 'company_id,primary_program_id,educator_id',
      })
      .catch(() => [] as InteractionPlanRecord[]),
    pb
      .collection('challenge_participations')
      .getFullList({
        filter: `leader_participant_id = "${participantId}"`,
        sort: '-created',
        expand: 'challenge_balance_id',
      })
      .catch(() => []),
    pb
      .collection('survey_assignments')
      .getFullList({
        filter: `participant_id = "${participantId}"`,
        sort: '-assigned_at,-created',
        expand: 'survey_id',
      })
      .catch(() => []),
    pb
      .collection('anamnesis_sessions')
      .getFullList({
        filter: `participant_id = "${participantId}"`,
        sort: '-created',
      })
      .catch(() => []),
    pb
      .collection('point_a')
      .getFullList({
        filter: `participant_id = "${participantId}"`,
        sort: '-created',
      })
      .catch(() => []),
    pb
      .collection('point_b')
      .getFullList({
        filter: `participant_id = "${participantId}"`,
        sort: '-created',
      })
      .catch(() => []),
  ])

  // Identidade do Líder montada
  const leaderIdentity: MesaLeaderIdentity = {
    id: p.id,
    name: p.name || 'Sem nome',
    email: p.email,
    phone: p.celular || p.telefone,
    role: p.role,
    avatar: p.avatar,
    status: p.status,
    userId: p.user_id,
    etapa3R: p.etapa_3r || p.stage_3r,
    lastActiveAt: p.last_active_at || p.updated,
    responsibleEducator,
    companies: companiesList,
    programs: programList,
  }

  // Raio-X / Ponto A e B
  const activeSession = anamnesisSessions.length > 0 ? anamnesisSessions[0] : null
  const currentPointA = pointARecords.length > 0 ? pointARecords[0] : null
  const currentPointB = pointBRecords.length > 0 ? pointBRecords[0] : null

  let pointAData = null
  if (currentPointA) {
    let parsedContent: any = {}
    try {
      parsedContent =
        typeof currentPointA.content === 'string'
          ? JSON.parse(currentPointA.content)
          : currentPointA.content || {}
    } catch {
      /* intentionally ignored */
    }
    pointAData = {
      id: currentPointA.id,
      currentChallenge: currentPointA.current_challenge || parsedContent?.desafio_atual,
      vitalPriorities: currentPointA.vital_priorities || parsedContent?.prioridades_vitais,
      synthesis: currentPointA.synthesis || parsedContent?.sintese,
      created: currentPointA.created,
    }
  }

  let pointBData = null
  if (currentPointB) {
    let parsedContent: any = {}
    try {
      parsedContent =
        typeof currentPointB.content === 'string'
          ? JSON.parse(currentPointB.content)
          : currentPointB.content || {}
    } catch {
      /* intentionally ignored */
    }
    pointBData = {
      id: currentPointB.id,
      aspirations: currentPointB.aspirations || parsedContent?.aspiracoes,
      conquestsExpected: currentPointB.conquests_expected || parsedContent?.conquistas,
      created: currentPointB.created,
    }
  }

  const raiox: MesaLeaderRaioX = {
    hasSession: !!activeSession,
    sessionId: activeSession?.id,
    status: activeSession?.status,
    completedGuided: !!activeSession?.completed_guided,
    pointA: pointAData,
    pointB: pointBData,
  }

  // Compromissos em aberto
  const openCommitments = commitments.filter(
    (c) => c.status === 'agendado' || c.status === 'em_andamento',
  )

  // Timeline Unificada da Trajetória do Líder
  const timeline: MesaLeaderTrajectoryItem[] = []

  // Raio-X na timeline se existir
  if (activeSession) {
    timeline.push({
      id: activeSession.id,
      kind: 'raiox',
      title: 'Raio-X Metanoia / Anamnese',
      subtitle: activeSession.status === 'completed' ? 'Concluído' : 'Em andamento',
      date: activeSession.updated || activeSession.created,
      status: activeSession.status,
      contentPreview: pointAData?.currentChallenge || 'Diagnóstico de Ponto A e expectativas',
      raw: activeSession,
    })
  }

  // Conversas
  for (const conv of conversations) {
    timeline.push({
      id: conv.id,
      kind: 'conversa',
      title: `Conversa individual: ${conv.format || 'Acompanhamento'}`,
      subtitle: conv.theme ? `Tema: ${conv.theme}` : undefined,
      date: conv.date || conv.created,
      programName: conv.expand?.program_id?.name || programMap.get(conv.program_id),
      status: conv.status,
      contentPreview: conv.synthesis || conv.realizacoes || conv.consciencia,
      raw: conv,
    })
  }

  // Descobertas
  for (const disc of discoveries) {
    timeline.push({
      id: disc.id,
      kind: 'descoberta',
      title: 'Descoberta registrada',
      subtitle: disc.personal_challenge
        ? `Desafio pessoal: ${disc.personal_challenge}`
        : disc.company_challenge
          ? `Desafio da empresa: ${disc.company_challenge}`
          : undefined,
      date: disc.discovery_date || disc.created,
      programName: disc.expand?.program_id?.name || programMap.get(disc.program_id),
      contentPreview:
        disc.personal_challenge ||
        disc.company_challenge ||
        disc.company_business ||
        disc.health_restrictions ||
        (disc.attachment ? `Anexo: ${disc.attachment}` : undefined),
      raw: disc,
    })
  }

  // Compromissos
  for (const com of commitments) {
    timeline.push({
      id: com.id,
      kind: 'compromisso',
      title: `Compromisso: ${com.status === 'realizado' ? 'Realizado' : com.status.replace(/_/g, ' ')}`,
      subtitle: com.deadline ? `Prazo: ${com.deadline.substring(0, 10)}` : undefined,
      date: com.created,
      programName: com.expand?.program_id?.name || programMap.get(com.program_id),
      status: com.status,
      contentPreview: com.description,
      raw: com,
    })
  }

  // Balanços
  for (const bp of balancoParts) {
    timeline.push({
      id: bp.id,
      kind: 'balanco',
      title: 'Participação no Balanço do Desafio',
      subtitle: bp.tipo ? `Tipo: ${bp.tipo}` : undefined,
      date: bp.created,
      status: bp.status,
      contentPreview: bp.expand?.challenge_balance_id?.challenge_text,
      raw: bp,
    })
  }

  // Pesquisas
  for (const sa of surveyAssignments) {
    timeline.push({
      id: sa.id,
      kind: 'pesquisa',
      title: `Pesquisa: ${sa.expand?.survey_id?.title || 'Pesquisa Metanoia'}`,
      subtitle: `Status: ${sa.status}`,
      date: sa.completed_at || sa.assigned_at || sa.created,
      status: sa.status,
      raw: sa,
    })
  }

  // Interações e Planos
  for (const pl of plans) {
    timeline.push({
      id: pl.id,
      kind: 'interacao',
      title: `Planejamento: ${pl.title}`,
      subtitle: pl.educational_intention ? `Intenção: ${pl.educational_intention}` : undefined,
      date: pl.planned_date || pl.created,
      status: pl.status,
      contentPreview: pl.free_notes || pl.educational_intention,
      raw: pl,
    })
  }

  // Ordena timeline cronologicamente decrescente
  timeline.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())

  return {
    leader: leaderIdentity,
    raiox,
    timeline,
    conversations,
    discoveries,
    commitments,
    openCommitments,
    plans,
    balancoParticipations: balancoParts,
    surveys: surveyAssignments,
  }
}

/**
 * Salva um planejamento de interação focado no líder.
 */
export async function saveMesaLeaderInteractionPlan(data: {
  participantId: string
  title: string
  educationalIntention: string
  freeNotes?: string
  plannedDate?: string
  companyId?: string
  primaryProgramId?: string
  educatorId?: string
}): Promise<InteractionPlanRecord> {
  return createInteractionPlan({
    primary_participant_id: data.participantId,
    company_id: data.companyId || undefined,
    title: data.title,
    educational_intention: data.educationalIntention,
    free_notes: data.freeNotes || '',
    planned_date: data.plannedDate || new Date().toISOString().substring(0, 10),
    primary_program_id: data.primaryProgramId || undefined,
    educator_id: data.educatorId || undefined,
    status: 'planejamento',
  })
}
