import {
  getActiveAnamnesisSession,
  getVigentePointA,
  AnamnesisSession,
  PointARecord,
} from '@/services/anamnesis'
import { getParticipantPrograms } from '@/services/participant-programs'
import { findActiveAltaPotenciaLink } from '@/services/alta-potencia-gate'

/**
 * Caminho B — "Só Raio-X" (onboarding do participante)
 *
 * Participante recém-cadastrado com vínculo ATIVO no Alta Potência e sem
 * Raio-X concluído/validado vê APENAS o Raio-X na jornada: sem Planner,
 * Caderno, histórico, compromissos, pesquisas ou qualquer outro módulo.
 * Depois que o Raio-X é concluído e validado (Ponto A vigente), a jornada
 * completa é liberada.
 *
 * Fonte canônica: participant_programs (vínculos ativos) — a mesma usada pelo
 * gate de elegibilidade do Raio-X (v0.0.170). A condição é por participante e
 * por vínculo de programa, nunca global.
 *
 * Regras:
 * - Vínculo AP ativo + Ponto A vigente ⇒ jornada normal (nunca enxuta).
 * - Vínculo AP ativo sem Ponto A vigente ⇒ estado enxuto "só Raio-X".
 * - Participante SEM vínculo AP ativo ⇒ jornada normal como antes (a condição
 *   é específica do caminho B; nada muda para quem não está no Alta Potência).
 * - Educadores/administradores nunca entram no modo enxuto (checagem só para
 *   papéis de cliente — decidida no JourneyLayout).
 */

export interface RaioxGateState {
  /** true enquanto a checagem do Raio-X no backend está em andamento */
  loading: boolean
  /**
   * true ⇒ jornada enxuta: apenas o Raio-X (via AltaPotenciaEntryGate).
   * false ⇒ jornada normal (módulos existentes liberados como hoje).
   */
  raioxOnly: boolean
  /** Ponto A vigente no programa AP, quando existir (Raio-X concluído/validado) */
  pointA: PointARecord | null
  /** Sessão de anamnese ativa (em andamento ou aguardando validação) */
  activeSession: AnamnesisSession | null
  /** Elegibilidade Alta Potência carregada pela checagem (evita reconsulta) */
  activeLink: import('@/services/alta-potencia-gate').AltaPotenciaLinkInfo | null
  /** Programa AP do vínculo ativo (null quando não elegível) */
  programId: string | null
  /** Nome do programa AP (para o cabeçalho da conversa) */
  programName: string | null
}

const INITIAL_STATE: RaioxGateState = {
  loading: true,
  raioxOnly: false,
  pointA: null,
  activeSession: null,
  activeLink: null,
  programId: null,
  programName: null,
}

/**
 * Decide o modo enxuto a partir do vínculo AP ativo e do Ponto A vigente.
 * Função PURA — testável isoladamente. Somente participantes com vínculo
 * ativo no Alta Potência entram no modo enxuto; Ponto A vigente é o único
 * estado que libera a jornada normal.
 */
export function evaluateRaioxOnlyMode(params: {
  hasParticipant: boolean
  apEligible: boolean
  pointA: PointARecord | null
}): boolean {
  if (!params.hasParticipant) return false
  if (!params.apEligible) return false
  return !params.pointA
}

/**
 * Carrega do backend o estado que comanda o modo enxuto, preferindo a fonte já
 * usada pelo gate existente (participant_programs ativos + point_a vigente).
 */
export async function checkRaioxOnlyMode(participant?: any | null): Promise<RaioxGateState> {
  if (!participant?.id) return { ...INITIAL_STATE, loading: false, raioxOnly: false }

  try {
    // 1. Vínculos ativos (fonte canônica — mesma do gate de elegibilidade)
    const programs = await getParticipantPrograms(participant.id)

    // Prioriza o vínculo Alta Potência (mesma prioridade do JourneyHome)
    const apLink = findActiveAltaPotenciaLink(programs)
    const apEligible = Boolean(apLink.isEligible && apLink.programId)
    const programId = apEligible ? apLink.programId : null

    // 2. Ponto A vigente no programa AP (Raio-X concluído/validado)
    let pointA: PointARecord | null = null
    if (programId) {
      pointA = await getVigentePointA(participant.id, programId)
    }

    // 3. Sessão de anamnese ativa (para retomada do Raio-X no estado enxuto)
    let activeSession: AnamnesisSession | null = null
    if (programId && !pointA) {
      activeSession = await getActiveAnamnesisSession(participant.id, programId)
    }

    const raioxOnly = evaluateRaioxOnlyMode({
      hasParticipant: true,
      apEligible,
      pointA,
    })

    return {
      loading: false,
      raioxOnly,
      pointA,
      activeSession,
      activeLink: apLink,
      programId,
      programName: apEligible ? apLink.programName : null,
    }
  } catch (err) {
    // Falha na checagem do layout NUNCA esconde a jornada (fail-open): o
    // próprio Raio-X continua aplicado na home pelo AltaPotenciaEntryGate,
    // que faz sua própria consulta.
    console.error('[checkRaioxOnlyMode]', err)
    return { ...INITIAL_STATE, loading: false, raioxOnly: false }
  }
}
