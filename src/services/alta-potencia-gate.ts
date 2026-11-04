import { isAltaPotenciaProgram } from '@/lib/program-utils'
import { getParticipantPrograms, ParticipantProgramRecord } from '@/services/participant-programs'
import {
  getVigentePointA,
  PointARecord,
  getActiveAnamnesisSession,
  AnamnesisSession,
} from '@/services/anamnesis'

export interface AltaPotenciaLinkInfo {
  isEligible: boolean
  programId: string | null
  programName: string | null
  linkRecord: ParticipantProgramRecord | null
}

export interface AltaPotenciaGateDecision {
  isEligible: boolean
  programId: string | null
  programName: string | null
  pointA: PointARecord | null
  activeSession: AnamnesisSession | null
  showInitialExperience: boolean
  shouldResumeConversation: boolean
}

/**
 * Função PURA de elegibilidade:
 * Avalia a lista de vínculos do participante (participant_programs).
 * A ordem NÃO importa.
 * Considera APENAS vínculos com status === 'ativo'.
 * Verifica se algum vínculo ativo corresponde a "METANOIA ALTA POTÊNCIA" (ou "alta potência" com/sem acento).
 */
export function findActiveAltaPotenciaLink(
  programs: ParticipantProgramRecord[] | null | undefined,
): AltaPotenciaLinkInfo {
  if (!Array.isArray(programs) || programs.length === 0) {
    return {
      isEligible: false,
      programId: null,
      programName: null,
      linkRecord: null,
    }
  }

  for (const item of programs) {
    // Vínculo precisa ter status explicitamente 'ativo' (ou vazio considerado não ativo segundo a regra restrita do usuário)
    const isActive = item.status === 'ativo'
    if (!isActive) continue

    const name = item.expand?.program_id?.name || ''
    if (isAltaPotenciaProgram(name)) {
      return {
        isEligible: true,
        programId: item.program_id || item.expand?.program_id?.id || null,
        programName: name,
        linkRecord: item,
      }
    }
  }

  return {
    isEligible: false,
    programId: null,
    programName: null,
    linkRecord: null,
  }
}

/**
 * Função PURA de decisão do Gate:
 * Combina elegibilidade + Ponto A vigente + estado da sessão de anamnese + mensagens
 * Retorna as decisões que guiam o componente visual:
 * - showInitialExperience: gate de entrada ou conversa inicial Alta Potência deve ser exibido?
 * - shouldResumeConversation: conversa já iniciada (>1 mensagem ou status 'aguardando_validacao')?
 */
export function evaluateAltaPotenciaGate(params: {
  hasValidParticipant: boolean
  activeAltaPotenciaLink: AltaPotenciaLinkInfo
  pointA: PointARecord | null
  activeSession: AnamnesisSession | null
  messageCount?: number
}): AltaPotenciaGateDecision {
  const {
    hasValidParticipant,
    activeAltaPotenciaLink,
    pointA,
    activeSession,
    messageCount = 0,
  } = params

  if (
    !hasValidParticipant ||
    !activeAltaPotenciaLink.isEligible ||
    !activeAltaPotenciaLink.programId
  ) {
    return {
      isEligible: false,
      programId: activeAltaPotenciaLink.programId,
      programName: activeAltaPotenciaLink.programName,
      pointA: null,
      activeSession: null,
      showInitialExperience: false,
      shouldResumeConversation: false,
    }
  }

  // Se já possui Ponto A vigente para este programa, NÃO mostra a experiência de entrada
  const hasVigentePointA = Boolean(pointA && pointA.vigente)
  if (hasVigentePointA) {
    return {
      isEligible: true,
      programId: activeAltaPotenciaLink.programId,
      programName: activeAltaPotenciaLink.programName,
      pointA,
      activeSession,
      showInitialExperience: false,
      shouldResumeConversation: false,
    }
  }

  // Se o participante já completou o Raio-X guiado (completed_guided === true),
  // a experiência inicial obrigatória foi cumprida e ele pode acessar a estrada normal
  // mesmo antes de ter uma síntese/Ponto A validado.
  const hasCompletedGuided = Boolean(activeSession && (activeSession as any).completed_guided)
  if (hasCompletedGuided) {
    return {
      isEligible: true,
      programId: activeAltaPotenciaLink.programId,
      programName: activeAltaPotenciaLink.programName,
      pointA: null,
      activeSession,
      showInitialExperience: false,
      shouldResumeConversation: false,
    }
  }

  // Se não possui Ponto A vigente e não completou o modo guiado, o participante entra na experiência inicial Alta Potência
  // Se já existe sessão e ela está aguardando validação OU possui >1 mensagem, retoma a conversa diretamente
  const shouldResumeConversation = Boolean(
    activeSession && (activeSession.status === 'aguardando_validacao' || messageCount > 1),
  )

  return {
    isEligible: true,
    programId: activeAltaPotenciaLink.programId,
    programName: activeAltaPotenciaLink.programName,
    pointA: null,
    activeSession,
    showInitialExperience: true,
    shouldResumeConversation,
  }
}

/**
 * Consulta assíncrona dos vínculos e estado completo no PocketBase
 */
export async function checkAltaPotenciaEligibility(participantId: string): Promise<{
  activeLink: AltaPotenciaLinkInfo
  pointA: PointARecord | null
  activeSession: AnamnesisSession | null
}> {
  if (!participantId) {
    return {
      activeLink: { isEligible: false, programId: null, programName: null, linkRecord: null },
      pointA: null,
      activeSession: null,
    }
  }

  const programs = await getParticipantPrograms(participantId)
  const activeLink = findActiveAltaPotenciaLink(programs)

  if (!activeLink.isEligible || !activeLink.programId) {
    return {
      activeLink,
      pointA: null,
      activeSession: null,
    }
  }

  const [pointA, activeSession] = await Promise.all([
    getVigentePointA(participantId, activeLink.programId),
    getActiveAnamnesisSession(participantId, activeLink.programId),
  ])

  return {
    activeLink,
    pointA,
    activeSession,
  }
}
