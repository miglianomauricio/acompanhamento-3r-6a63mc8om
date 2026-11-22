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
 * Enquanto o participante não tiver um Raio-X concluído/validado (Ponto A vigente),
 * a jornada dele mostra APENAS o Raio-X: sem Planner, Caderno, histórico,
 * compromissos, pesquisas ou qualquer outro módulo do ambiente.
 *
 * Fonte canônica: participant_programs (vínculos ativos) — a mesma usada pelo
 * gate de elegibilidade do Raio-X (v0.0.170). A condição é por participante e
 * por vínculo de programa, nunca global.
 *
 * Regras:
 * - Ponto A vigente ⇒ Raio-X concluído e validado ⇒ jornada normal (nunca enxuta).
 * - Sessão em andamento (sem Ponto A vigente) ⇒ volta ao estado enxuto "só Raio-X".
 * - Participante sem ficha/vínculo ⇒ enxuto (nada do ambiente é divulgado).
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
  /** Ponto A vigente, quando existir (Raio-X concluído/validado) */
  pointA: PointARecord | null
  /** Sessão de anamnese ativa (em andamento ou aguardando validação) */
  activeSession: AnamnesisSession | null
  /** Elegibilidade Alta Potência carregada pela checagem (evita reconsulta) */
  activeLink: import('@/services/alta-potencia-gate').AltaPotenciaLinkInfo | null
  /** Programa do vínculo que comanda o Raio-X (AP prioritário; fallback legado) */
  programId: string | null
  /** Nome do programa que comanda o Raio-X (para o cabeçalho da conversa) */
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
 * Decide o modo enxuto a partir do Ponto A vigente. Função PURA — testável
 * isoladamente. Ponto A vigente é o único estado que libera a jornada normal.
 */
export function evaluateRaioxOnlyMode(params: {
  hasParticipant: boolean
  pointA: PointARecord | null
}): boolean {
  if (!params.hasParticipant) return true
  return !params.pointA
}

/**
 * Carrega do backend o estado que comanda o modo enxuto, preferindo a fonte já
 * usada pelo gate existente (participant_programs ativos + point_a vigente).
 */
export async function checkRaioxOnlyMode(participant?: any | null): Promise<RaioxGateState> {
  if (!participant?.id) return { ...INITIAL_STATE, loading: false, raioxOnly: true }

  try {
    // 1. Vínculos ativos (fonte canônica — mesma do gate de elegibilidade)
    const programs = await getParticipantPrograms(participant.id)

    // Prioriza o vínculo Alta Potência (mesma prioridade do JourneyHome)
    const apLink = findActiveAltaPotenciaLink(programs)

    // Programas candidatos na ordem: AP → demais vínculos ativos → fallback
    // legado (programa da ficha, apenas se houver) — nunca um estado global
    const candidateIds: string[] = []
    if (apLink.isEligible && apLink.programId) candidateIds.push(apLink.programId)
    for (const p of programs || []) {
      if (p.status !== 'ativo') continue
      const pid = p.program_id || p.expand?.program_id?.id
      if (pid && !candidateIds.includes(pid)) candidateIds.push(pid)
    }
    const legacyId = participant.program_id || participant.expand?.program_id?.id || null
    if (legacyId && !candidateIds.includes(legacyId)) candidateIds.push(legacyId)

    // 2. Ponto A vigente em algum vínculo candidato (Raio-X concluído/validado)
    let pointA: PointARecord | null = null
    let programId: string | null = null
    for (const pid of candidateIds) {
      const ptA = await getVigentePointA(participant.id, pid)
      if (ptA) {
        pointA = ptA
        programId = pid
        break
      }
    }

    // 3. Sessão de anamnese ativa (para retomada do Raio-X no estado enxuto)
    let activeSession: AnamnesisSession | null = null
    for (const pid of candidateIds) {
      if (programId && pid !== programId) continue
      const s = await getActiveAnamnesisSession(participant.id, pid)
      if (s) {
        activeSession = s
        if (!programId) programId = pid
        break
      }
    }

    // Nome do programa que comanda o Raio-X
    let programName: string | null = null
    if (apLink.isEligible && apLink.programId === programId) {
      programName = apLink.programName
    } else {
      const link = (programs || []).find(
        (p) => (p.program_id || p.expand?.program_id?.id) === programId,
      )
      programName = link?.expand?.program_id?.name || participant.expand?.program_id?.name || null
    }

    const raioxOnly = evaluateRaioxOnlyMode({ hasParticipant: true, pointA })

    return {
      loading: false,
      raioxOnly,
      pointA,
      activeSession,
      activeLink: apLink,
      programId,
      programName,
    }
  } catch (err) {
    // Em caso de erro na checagem: fail-closed — jornada enxuta, nada do
    // ambiente é divulgado
    console.error('[checkRaioxOnlyMode]', err)
    return { ...INITIAL_STATE, loading: false, raioxOnly: true }
  }
}
