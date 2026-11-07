/**
 * Serviço de dados para a Mesa de Trabalho da Empresa (Mesa 1).
 *
 * Reúne o contexto educativo sistêmico da empresa:
 * A. Identidade e contexto (nome, contato, desafio atual, educador responsável, programas)
 * B. Pessoas e programas (líderes e colaboradores, programas ativos/históricos)
 * C. Construções educativas (educational_artifacts: Trama, Código de Nobreza, etc.)
 * D. Histórico de acompanhamento (conversas, descobertas, pesquisas, balanços, compromissos, interações)
 * E. Próximos movimentos (compromissos em aberto e planejamentos interaction_plans)
 *
 * Regras:
 * - Não expor informações financeiras sensíveis (contratos, parcelas).
 * - Não duplicar coleções.
 * - Respeitar confidencialidade e regras de acesso do educador/admin.
 */

import pb from '@/lib/pocketbase/client'
import {
  type EducationalArtifactRecord,
  type InteractionPlanRecord,
  createArtifactVersion,
  createInteractionPlan,
} from './educator-workplace'
import { type BalancoRecord } from './balanco'

export type OfficialChallengeStatus = 'em_construcao' | 'validado' | 'historico'

export interface MesaOfficialChallenge {
  id?: string
  groupId?: string
  version?: number
  text: string
  ciclo?: string
  status: OfficialChallengeStatus
  registeredAt?: string
  validatedAt?: string
  validatorName?: string
  validatorId?: string
  authorName?: string
  authorId?: string
  linkedBalancoId?: string
}

export interface MesaCompanyIdentity {
  id: string
  name: string
  contact?: string
  notes?: string
  razao_social?: string
  responsibleEducator?: {
    id: string
    name: string
    email?: string
  } | null
  currentChallenge?: {
    text: string
    source: 'oficial'
    date?: string
    author?: string
    status?: OfficialChallengeStatus
    version?: number
    groupId?: string
    ciclo?: string
    validatedAt?: string
    validatorName?: string
    linkedBalancoId?: string
  } | null
  activePrograms: Array<{
    id: string
    name: string
  }>
}

export interface MesaPersonItem {
  participantId: string
  name: string
  role?: string
  email?: string
  avatar?: string
  status?: string
  userId?: string
  programs: Array<{
    id: string
    name: string
    status: string
  }>
  educatorName?: string
  conversationsCount: number
  discoveriesCount: number
  lastActivity?: string
}

export interface MesaHistoryTimelineItem {
  id: string
  kind: 'conversa' | 'descoberta' | 'balanco' | 'construcao' | 'interacao' | 'compromisso'
  title: string
  subtitle?: string
  date: string
  authorOrPerson?: string
  programName?: string
  status?: string
  tags?: string[]
  contentPreview?: string
  raw?: unknown
}

export interface MesaCompanyData {
  company: MesaCompanyIdentity
  people: MesaPersonItem[]
  artifacts: EducationalArtifactRecord[]
  timeline: MesaHistoryTimelineItem[]
  openCommitments: Array<{
    id: string
    description: string
    deadline?: string
    participantName?: string
    programName?: string
    status: string
  }>
  plans: InteractionPlanRecord[]
  balancos: BalancoRecord[]
}

/**
 * Carrega todos os dados sistêmicos da Mesa da Empresa para o educador.
 */
export async function getMesaCompanyData(companyId: string): Promise<MesaCompanyData> {
  // 1. Carrega empresa
  const companyRecord = await pb.collection('companies').getOne(companyId)

  // 2. Busca participantes vinculados (por company_id ou fallback no campo company)
  const [participantsById, participantsByName] = await Promise.all([
    pb.collection('participants').getFullList({
      filter: `company_id = "${companyId}"`,
      sort: 'name',
      expand: 'program_id,educador_id',
    }),
    companyRecord.name
      ? pb
          .collection('participants')
          .getFullList({
            filter: `company = "${companyRecord.name.replace(/"/g, '\\"')}" && company_id = ""`,
            sort: 'name',
            expand: 'program_id,educador_id',
          })
          .catch(() => [])
      : Promise.resolve([]),
  ])

  // Unifica participantes únicos
  const participantMap = new Map<string, any>()
  for (const p of [...participantsById, ...participantsByName]) {
    participantMap.set(p.id, p)
  }
  const participants = Array.from(participantMap.values())
  const participantIds = participants.map((p) => p.id)

  // 3. Busca programas dos participantes via participant_programs
  const participantProgramLinks =
    participantIds.length > 0
      ? await pb
          .collection('participant_programs')
          .getFullList({
            filter: participantIds.map((id) => `participant_id = "${id}"`).join(' || '),
            expand: 'program_id,educador_id',
          })
          .catch(() => [])
      : []

  // 4. Busca programas mestres cadastrados para exibir nomes corretos
  const allPrograms = await pb
    .collection('programs')
    .getFullList({ sort: 'name' })
    .catch(() => [])
  const programMap = new Map<string, string>()
  for (const pr of allPrograms) {
    programMap.set(pr.id, pr.name)
  }

  // 5. Busca balanços do desafio da empresa
  const balancos = await pb
    .collection('challenge_balances')
    .getFullList<BalancoRecord>({
      filter: `company_id = "${companyId}"`,
      sort: '-created',
    })
    .catch(() => [] as BalancoRecord[])

  // 6. Busca construções educativas vinculadas à empresa (apenas is_current = true)
  const artifacts = await pb
    .collection('educational_artifacts')
    .getFullList<EducationalArtifactRecord>({
      filter: `company_id = "${companyId}" && is_current = true`,
      sort: '-created',
      expand: 'author_id,program_id,cohort_id,session_id',
    })
    .catch(() => [] as EducationalArtifactRecord[])

  // 7. Busca planos de interação vinculados à empresa
  const plans = await pb
    .collection('interaction_plans')
    .getFullList<InteractionPlanRecord>({
      filter: `company_id = "${companyId}" || companies_ids ?~ "${companyId}"`,
      sort: '-planned_date,-created',
      expand: 'primary_participant_id,primary_program_id,educator_id',
    })
    .catch(() => [] as InteractionPlanRecord[])

  // 8. Busca conversas e descobertas dos participantes
  const [conversations, discoveries, commitments] = await Promise.all([
    participantIds.length > 0
      ? pb
          .collection('conversations')
          .getFullList({
            filter: participantIds.map((id) => `participant_id = "${id}"`).join(' || '),
            sort: '-date,-created',
            expand: 'participant_id,program_id',
          })
          .catch(() => [])
      : Promise.resolve([]),
    participantIds.length > 0
      ? pb
          .collection('discoveries')
          .getFullList({
            filter: participantIds.map((id) => `participant_id = "${id}"`).join(' || '),
            sort: '-discovery_date,-created',
            expand: 'participant_id,program_id',
          })
          .catch(() => [])
      : Promise.resolve([]),
    participantIds.length > 0
      ? pb
          .collection('commitments')
          .getFullList({
            filter: participantIds.map((id) => `participant_id = "${id}"`).join(' || '),
            sort: 'deadline,-created',
            expand: 'participant_id,program_id',
          })
          .catch(() => [])
      : Promise.resolve([]),
  ])

  // Contadores por participante
  const convCountMap = new Map<string, number>()
  for (const c of conversations) {
    if (c.participant_id) {
      convCountMap.set(c.participant_id, (convCountMap.get(c.participant_id) || 0) + 1)
    }
  }

  const discCountMap = new Map<string, number>()
  for (const d of discoveries) {
    if (d.participant_id) {
      discCountMap.set(d.participant_id, (discCountMap.get(d.participant_id) || 0) + 1)
    }
  }

  // Agrupa programas e educadores de cada pessoa
  const companyActivePrograms = new Map<string, string>()
  const people: MesaPersonItem[] = participants.map((p) => {
    const pLinks = participantProgramLinks.filter((link) => link.participant_id === p.id)
    const progList: Array<{ id: string; name: string; status: string }> = []

    for (const link of pLinks) {
      const progName =
        link.expand?.program_id?.name || programMap.get(link.program_id) || 'Programa'
      progList.push({
        id: link.program_id,
        name: progName,
        status: link.status || 'ativo',
      })
      if (link.status === 'ativo') {
        companyActivePrograms.set(link.program_id, progName)
      }
    }

    // Se não tem links específicos em participant_programs mas tem p.program_id
    if (progList.length === 0 && p.program_id) {
      const progName = p.expand?.program_id?.name || programMap.get(p.program_id) || 'Programa'
      progList.push({
        id: p.program_id,
        name: progName,
        status: p.status || 'ativo',
      })
      if (p.status === 'ativo') {
        companyActivePrograms.set(p.program_id, progName)
      }
    }

    const educName = p.expand?.educador_id?.name || undefined

    return {
      participantId: p.id,
      name: p.name || 'Sem nome',
      role: p.role || 'Líder / Colaborador',
      email: p.email,
      avatar: p.avatar,
      status: p.status,
      userId: p.user_id,
      programs: progList,
      educatorName: educName,
      conversationsCount: convCountMap.get(p.id) || 0,
      discoveriesCount: discCountMap.get(p.id) || 0,
      lastActivity: p.last_active_at || p.updated,
    }
  })

  // Educador responsável preferencial (primeiro educador vinculado a um participante ou plano)
  let responsibleEducator: MesaCompanyIdentity['responsibleEducator'] = null
  for (const p of participants) {
    if (p.expand?.educador_id) {
      responsibleEducator = {
        id: p.expand.educador_id.id,
        name: p.expand.educador_id.name,
        email: p.expand.educador_id.email,
      }
      break
    }
  }
  if (!responsibleEducator && plans.length > 0 && plans[0].expand?.educator_id) {
    responsibleEducator = {
      id: plans[0].expand.educator_id.id,
      name: plans[0].expand.educator_id.name,
      email: (plans[0].expand.educator_id as any).email,
    }
  }

  // FRENTE A: Desafio Oficial da Empresa
  // REGRA: Desafio oficial da empresa = construção institucional validada pelo educador.
  // Descobertas individuais de participantes NUNCA viram desafio institucional automaticamente.
  // Balanços históricos NÃO são promovidos automaticamente a desafio oficial.
  // Apenas artefatos do tipo 'desafio_empresa' validados e vigentes são destacados como oficiais.
  let currentChallenge: MesaCompanyIdentity['currentChallenge'] = null

  const officialChallengeArtifact = artifacts.find(
    (a) =>
      a.type === 'desafio_empresa' && a.is_current && (a.metadata as any)?.status === 'validado',
  )

  if (officialChallengeArtifact) {
    const meta = (officialChallengeArtifact.metadata || {}) as any
    currentChallenge = {
      text: officialChallengeArtifact.content || officialChallengeArtifact.title,
      source: 'oficial',
      date: officialChallengeArtifact.created,
      author: officialChallengeArtifact.expand?.author_id?.name,
      status: meta.status || 'validado',
      version: officialChallengeArtifact.version,
      groupId: officialChallengeArtifact.group_id,
      ciclo: meta.ciclo,
      validatedAt: meta.validated_at,
      validatorName: meta.validator_name,
    }
  }

  // Identidade da Empresa
  const companyIdentity: MesaCompanyIdentity = {
    id: companyRecord.id,
    name: companyRecord.name,
    contact: companyRecord.contact,
    notes: companyRecord.notes,
    razao_social: companyRecord.razao_social,
    responsibleEducator,
    currentChallenge,
    activePrograms: Array.from(companyActivePrograms.entries()).map(([id, name]) => ({ id, name })),
  }

  // Compromissos em aberto
  const openCommitments = commitments
    .filter((c) => c.status === 'agendado' || c.status === 'em_andamento')
    .map((c) => ({
      id: c.id,
      description: c.description,
      deadline: c.deadline,
      participantName: c.expand?.participant_id?.name,
      programName: c.expand?.program_id?.name || programMap.get(c.program_id),
      status: c.status,
    }))

  // Montar Timeline Unificada Cronológica (Histórico de Acompanhamento)
  const timeline: MesaHistoryTimelineItem[] = []

  // Conversas
  for (const conv of conversations) {
    timeline.push({
      id: conv.id,
      kind: 'conversa',
      title: `Conversa com ${conv.expand?.participant_id?.name || 'participante'}`,
      subtitle: conv.format ? `Formato: ${conv.format}` : undefined,
      date: conv.date || conv.created,
      authorOrPerson: conv.expand?.participant_id?.name,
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
      title: `Descoberta: ${disc.expand?.participant_id?.name || 'Registro inicial'}`,
      subtitle: disc.company_challenge ? `Desafio: ${disc.company_challenge}` : undefined,
      date: disc.discovery_date || disc.created,
      authorOrPerson: disc.expand?.participant_id?.name,
      programName: disc.expand?.program_id?.name || programMap.get(disc.program_id),
      contentPreview: disc.company_challenge || disc.personal_challenge || disc.company_business,
      raw: disc,
    })
  }

  // Balanços
  for (const bal of balancos) {
    timeline.push({
      id: bal.id,
      kind: 'balanco',
      title: `Balanço do Desafio: ${bal.status.replace(/_/g, ' ')}`,
      subtitle: bal.challenge_text ? `Foco: ${bal.challenge_text}` : undefined,
      date: bal.created,
      status: bal.status,
      contentPreview: bal.transformation_pretendida || bal.challenge_text,
      raw: bal,
    })
  }

  // Construções Educativas (artefatos)
  for (const art of artifacts) {
    timeline.push({
      id: art.id,
      kind: 'construcao',
      title: `Construção: ${art.title} (v${art.version})`,
      subtitle: `Tipo: ${art.type}`,
      date: art.created,
      authorOrPerson: art.expand?.author_id?.name,
      contentPreview: art.content ? art.content.substring(0, 160) : undefined,
      raw: art,
    })
  }

  // Interações e Planos realizados ou planejados
  for (const pl of plans) {
    timeline.push({
      id: pl.id,
      kind: 'interacao',
      title: `Planejamento: ${pl.title}`,
      subtitle: pl.educational_intention ? `Intenção: ${pl.educational_intention}` : undefined,
      date: pl.planned_date || pl.created,
      authorOrPerson: pl.expand?.educator_id?.name,
      status: pl.status,
      contentPreview: pl.free_notes || pl.educational_intention,
      raw: pl,
    })
  }

  // Ordena timeline da mais recente para a mais antiga
  timeline.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())

  return {
    company: companyIdentity,
    people,
    artifacts,
    timeline,
    openCommitments,
    plans,
    balancos,
  }
}

/**
 * Salva um novo planejamento de interação associado à empresa.
 */
export async function saveMesaInteractionPlan(data: {
  companyId: string
  title: string
  educationalIntention: string
  freeNotes?: string
  plannedDate?: string
  primaryParticipantId?: string
  primaryProgramId?: string
  educatorId?: string
}): Promise<InteractionPlanRecord> {
  return createInteractionPlan({
    company_id: data.companyId,
    title: data.title,
    educational_intention: data.educationalIntention,
    free_notes: data.freeNotes || '',
    planned_date: data.plannedDate || new Date().toISOString().substring(0, 10),
    primary_participant_id: data.primaryParticipantId || undefined,
    primary_program_id: data.primaryProgramId || undefined,
    educator_id: data.educatorId || undefined,
    status: 'planejamento',
  })
}

/**
 * Salva uma nova construção educativa associada à empresa.
 */
export async function saveMesaArtifact(data: {
  companyId: string
  type:
    | 'trama'
    | 'codigo_nobreza'
    | 'sintese_encontro'
    | 'acordo_coletivo'
    | 'mapa_desafios'
    | 'desafio_empresa'
    | 'outro'
  title: string
  content: string
  groupId?: string
  changelog?: string
  authorId?: string
  programId?: string
  metadata?: Record<string, unknown>
}): Promise<EducationalArtifactRecord> {
  return createArtifactVersion({
    companyId: data.companyId,
    type: data.type,
    title: data.title,
    content: data.content,
    groupId: data.groupId,
    changelog: data.changelog,
    authorId: data.authorId,
    programId: data.programId,
    metadata: data.metadata,
  })
}

/**
 * Registra ou revisa o Desafio Oficial da Empresa.
 * Preserva histórico append-only através de novas versões em educational_artifacts.
 */
export async function saveCompanyOfficialChallenge(params: {
  companyId: string
  text: string
  ciclo?: string
  status: OfficialChallengeStatus
  educatorId?: string
  educatorName?: string
  groupId?: string
  changelog?: string
  linkedBalancoId?: string
}): Promise<EducationalArtifactRecord> {
  const isValidation = params.status === 'validado'
  const nowIso = new Date().toISOString()

  const metadata: Record<string, unknown> = {
    ciclo: params.ciclo || 'Ciclo Vigente',
    status: params.status,
    registered_at: nowIso,
    author_id: params.educatorId,
    author_name: params.educatorName,
  }

  if (isValidation) {
    metadata.validated_at = nowIso
    metadata.validator_id = params.educatorId
    metadata.validator_name = params.educatorName
  }

  if (params.linkedBalancoId) {
    metadata.linked_balanco_id = params.linkedBalancoId
  }

  return createArtifactVersion({
    companyId: params.companyId,
    type: 'desafio_empresa',
    title: `Desafio da Empresa (${params.ciclo || 'Institucional'})`,
    content: params.text.trim(),
    groupId: params.groupId,
    authorId: params.educatorId,
    changelog:
      params.changelog ||
      (params.groupId
        ? isValidation
          ? 'Validação de nova versão do Desafio Oficial'
          : 'Revisão do Desafio da Empresa em construção'
        : isValidation
          ? 'Registro e validação inicial do Desafio Oficial'
          : 'Registro inicial do Desafio da Empresa (em construção)'),
    metadata,
  })
}
