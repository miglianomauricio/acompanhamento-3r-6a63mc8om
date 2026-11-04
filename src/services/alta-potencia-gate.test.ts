import { findActiveAltaPotenciaLink, evaluateAltaPotenciaGate } from './alta-potencia-gate'
import { ParticipantProgramRecord } from './participant-programs'
import { PointARecord, AnamnesisSession } from './anamnesis'

export interface TestCaseResult {
  id: number
  description: string
  expected: {
    gateVisible?: boolean
    resumesConversation?: boolean
    reason: string
  }
  actual: {
    gateVisible: boolean
    resumesConversation: boolean
    isEligible: boolean
    reason: string
  }
  passed: boolean
}

/**
 * Suite dos 8 testes obrigatórios definidos pelo usuário:
 * 1. Apenas Alta Potência → gate aparece.
 * 2. Alta Potência como primeiro de vários programas → gate aparece.
 * 3. Alta Potência como segundo de vários programas → gate aparece.
 * 4. Riquezas + Alta Potência, com Riquezas primeiro/principal → gate aparece.
 * 5. Apenas Riquezas → gate NÃO aparece.
 * 6. Alta Potência + Ponto A vigente → gate NÃO aparece.
 * 7. Alta Potência + sessão em andamento → retoma conversa.
 * 8. Vínculo AP inativo (pausado ou concluido) → gate NÃO aparece.
 */
export function runGateDecisionTests(): TestCaseResult[] {
  const AP_PROGRAM_ID = 'prog_ap_id'
  const RIQUEZAS_PROGRAM_ID = 'prog_riquezas_id'
  const DEVIR_PROGRAM_ID = 'prog_devir_id'

  const makeLink = (
    programId: string,
    name: string,
    status: 'ativo' | 'pausado' | 'concluido' = 'ativo',
  ): ParticipantProgramRecord => ({
    id: `link_${programId}_${status}`,
    participant_id: 'part_test',
    program_id: programId,
    status,
    expand: {
      program_id: {
        id: programId,
        name,
      },
    },
  })

  const results: TestCaseResult[] = []

  // 1. Apenas Alta Potência → gate aparece.
  {
    const links = [makeLink(AP_PROGRAM_ID, 'METANOIA ALTA POTÊNCIA', 'ativo')]
    const activeLink = findActiveAltaPotenciaLink(links)
    const decision = evaluateAltaPotenciaGate({
      hasValidParticipant: true,
      activeAltaPotenciaLink: activeLink,
      pointA: null,
      activeSession: null,
    })
    const passed =
      decision.showInitialExperience === true && decision.shouldResumeConversation === false
    results.push({
      id: 1,
      description: 'Apenas Alta Potência → gate aparece',
      expected: {
        gateVisible: true,
        resumesConversation: false,
        reason: 'Vínculo ativo único AP sem Ponto A',
      },
      actual: {
        gateVisible: decision.showInitialExperience,
        resumesConversation: decision.shouldResumeConversation,
        isEligible: decision.isEligible,
        reason: 'Elegível, exibe tela de entrada',
      },
      passed,
    })
  }

  // 2. Alta Potência como primeiro de vários programas → gate aparece.
  {
    const links = [
      makeLink(AP_PROGRAM_ID, 'METANOIA ALTA POTÊNCIA', 'ativo'),
      makeLink(RIQUEZAS_PROGRAM_ID, 'METANOIA RIQUEZAS', 'ativo'),
      makeLink(DEVIR_PROGRAM_ID, 'METANOIA DEVIR', 'ativo'),
    ]
    const activeLink = findActiveAltaPotenciaLink(links)
    const decision = evaluateAltaPotenciaGate({
      hasValidParticipant: true,
      activeAltaPotenciaLink: activeLink,
      pointA: null,
      activeSession: null,
    })
    const passed = decision.showInitialExperience === true
    results.push({
      id: 2,
      description: 'Alta Potência como primeiro de vários programas → gate aparece',
      expected: {
        gateVisible: true,
        resumesConversation: false,
        reason: 'AP é o 1º de 3 programas',
      },
      actual: {
        gateVisible: decision.showInitialExperience,
        resumesConversation: decision.shouldResumeConversation,
        isEligible: decision.isEligible,
        reason: 'Elegível, exibe tela de entrada',
      },
      passed,
    })
  }

  // 3. Alta Potência como segundo de vários programas → gate aparece.
  {
    const links = [
      makeLink(DEVIR_PROGRAM_ID, 'METANOIA DEVIR', 'ativo'),
      makeLink(AP_PROGRAM_ID, 'METANOIA ALTA POTÊNCIA', 'ativo'),
      makeLink(RIQUEZAS_PROGRAM_ID, 'METANOIA RIQUEZAS', 'ativo'),
    ]
    const activeLink = findActiveAltaPotenciaLink(links)
    const decision = evaluateAltaPotenciaGate({
      hasValidParticipant: true,
      activeAltaPotenciaLink: activeLink,
      pointA: null,
      activeSession: null,
    })
    const passed = decision.showInitialExperience === true
    results.push({
      id: 3,
      description: 'Alta Potência como segundo de vários programas → gate aparece',
      expected: {
        gateVisible: true,
        resumesConversation: false,
        reason: 'AP é o 2º vínculo (ordem não afeta)',
      },
      actual: {
        gateVisible: decision.showInitialExperience,
        resumesConversation: decision.shouldResumeConversation,
        isEligible: decision.isEligible,
        reason: 'Elegível independente da posição',
      },
      passed,
    })
  }

  // 4. Riquezas + Alta Potência, com Riquezas primeiro/principal → gate aparece.
  {
    const links = [
      makeLink(RIQUEZAS_PROGRAM_ID, 'METANOIA RIQUEZAS', 'ativo'),
      makeLink(AP_PROGRAM_ID, 'METANOIA ALTA POTÊNCIA', 'ativo'),
    ]
    const activeLink = findActiveAltaPotenciaLink(links)
    const decision = evaluateAltaPotenciaGate({
      hasValidParticipant: true,
      activeAltaPotenciaLink: activeLink,
      pointA: null,
      activeSession: null,
    })
    const passed = decision.showInitialExperience === true
    results.push({
      id: 4,
      description: 'Riquezas + Alta Potência, com Riquezas primeiro/principal → gate aparece',
      expected: {
        gateVisible: true,
        resumesConversation: false,
        reason: 'Riquezas 1º, AP 2º ativo',
      },
      actual: {
        gateVisible: decision.showInitialExperience,
        resumesConversation: decision.shouldResumeConversation,
        isEligible: decision.isEligible,
        reason: 'Encontra vínculo ativo AP mesmo sendo o 2º',
      },
      passed,
    })
  }

  // 5. Apenas Riquezas → gate NÃO aparece.
  {
    const links = [makeLink(RIQUEZAS_PROGRAM_ID, 'METANOIA RIQUEZAS', 'ativo')]
    const activeLink = findActiveAltaPotenciaLink(links)
    const decision = evaluateAltaPotenciaGate({
      hasValidParticipant: true,
      activeAltaPotenciaLink: activeLink,
      pointA: null,
      activeSession: null,
    })
    const passed = decision.showInitialExperience === false && decision.isEligible === false
    results.push({
      id: 5,
      description: 'Apenas Riquezas → gate NÃO aparece',
      expected: { gateVisible: false, resumesConversation: false, reason: 'Sem vínculo AP' },
      actual: {
        gateVisible: decision.showInitialExperience,
        resumesConversation: decision.shouldResumeConversation,
        isEligible: decision.isEligible,
        reason: 'Não elegível, segue estrada normal',
      },
      passed,
    })
  }

  // 6. Alta Potência + Ponto A vigente → gate NÃO aparece.
  {
    const links = [makeLink(AP_PROGRAM_ID, 'METANOIA ALTA POTÊNCIA', 'ativo')]
    const activeLink = findActiveAltaPotenciaLink(links)
    const fakePointA: PointARecord = {
      id: 'pt_a_123',
      participant_id: 'part_test',
      program_id: AP_PROGRAM_ID,
      versao: 1,
      vigente: true,
      origem: 'inicial',
      registrado_em: new Date().toISOString(),
      created: new Date().toISOString(),
      updated: new Date().toISOString(),
      content: {
        sections: {
          meu_momento: { title: '', texto: 'Momento', source_refs: [] },
          atencao: { title: '', texto: 'Atenção', source_refs: [] },
          quero_construir: { title: '', texto: 'Construir', source_refs: [] },
          valeu_a_pena: { title: '', texto: 'Valeu a pena', source_refs: [] },
        },
      },
    }
    const decision = evaluateAltaPotenciaGate({
      hasValidParticipant: true,
      activeAltaPotenciaLink: activeLink,
      pointA: fakePointA,
      activeSession: null,
    })
    const passed =
      decision.showInitialExperience === false &&
      decision.isEligible === true &&
      decision.pointA !== null
    results.push({
      id: 6,
      description: 'Alta Potência + Ponto A vigente → gate NÃO aparece',
      expected: {
        gateVisible: false,
        resumesConversation: false,
        reason: 'Ponto A vigente concluiu a fase inicial',
      },
      actual: {
        gateVisible: decision.showInitialExperience,
        resumesConversation: decision.shouldResumeConversation,
        isEligible: decision.isEligible,
        reason: 'Ponto A vigente encontrado, entra na estrada normalmente',
      },
      passed,
    })
  }

  // 7. Alta Potência + sessão em andamento → retoma conversa.
  {
    const links = [makeLink(AP_PROGRAM_ID, 'METANOIA ALTA POTÊNCIA', 'ativo')]
    const activeLink = findActiveAltaPotenciaLink(links)
    const fakeSession: AnamnesisSession = {
      id: 'session_123',
      participant_id: 'part_test',
      program_id: AP_PROGRAM_ID,
      status: 'em_andamento',
      created: new Date().toISOString(),
      updated: new Date().toISOString(),
    }
    // Caso com 3 mensagens (> 1)
    const decisionWithMessages = evaluateAltaPotenciaGate({
      hasValidParticipant: true,
      activeAltaPotenciaLink: activeLink,
      pointA: null,
      activeSession: fakeSession,
      messageCount: 3,
    })
    // Caso com status 'aguardando_validacao'
    const fakeSessionAguardando: AnamnesisSession = {
      ...fakeSession,
      status: 'aguardando_validacao',
    }
    const decisionAguardando = evaluateAltaPotenciaGate({
      hasValidParticipant: true,
      activeAltaPotenciaLink: activeLink,
      pointA: null,
      activeSession: fakeSessionAguardando,
      messageCount: 1,
    })

    const passed =
      decisionWithMessages.showInitialExperience === true &&
      decisionWithMessages.shouldResumeConversation === true &&
      decisionAguardando.shouldResumeConversation === true

    results.push({
      id: 7,
      description:
        'Alta Potência + sessão em andamento (>1 msg ou aguardando_validacao) → retoma conversa',
      expected: {
        gateVisible: true,
        resumesConversation: true,
        reason: 'Sessão em andamento retoma o conversador',
      },
      actual: {
        gateVisible: decisionWithMessages.showInitialExperience,
        resumesConversation: decisionWithMessages.shouldResumeConversation,
        isEligible: decisionWithMessages.isEligible,
        reason: 'Retoma conversa diretamente (inConversationMode)',
      },
      passed,
    })
  }

  // 8. Vínculo AP inativo (pausado ou concluido) → gate NÃO aparece.
  {
    const linksPausado = [makeLink(AP_PROGRAM_ID, 'METANOIA ALTA POTÊNCIA', 'pausado')]
    const activeLinkPausado = findActiveAltaPotenciaLink(linksPausado)
    const decisionPausado = evaluateAltaPotenciaGate({
      hasValidParticipant: true,
      activeAltaPotenciaLink: activeLinkPausado,
      pointA: null,
      activeSession: null,
    })

    const linksConcluido = [makeLink(AP_PROGRAM_ID, 'METANOIA ALTA POTÊNCIA', 'concluido')]
    const activeLinkConcluido = findActiveAltaPotenciaLink(linksConcluido)
    const decisionConcluido = evaluateAltaPotenciaGate({
      hasValidParticipant: true,
      activeAltaPotenciaLink: activeLinkConcluido,
      pointA: null,
      activeSession: null,
    })

    const passed =
      activeLinkPausado.isEligible === false &&
      decisionPausado.showInitialExperience === false &&
      activeLinkConcluido.isEligible === false &&
      decisionConcluido.showInitialExperience === false

    results.push({
      id: 8,
      description: 'Vínculo AP inativo (pausado ou concluido) → gate NÃO aparece',
      expected: {
        gateVisible: false,
        resumesConversation: false,
        reason: 'Apenas status "ativo" é considerado',
      },
      actual: {
        gateVisible:
          decisionPausado.showInitialExperience || decisionConcluido.showInitialExperience,
        resumesConversation: false,
        isEligible: activeLinkPausado.isEligible || activeLinkConcluido.isEligible,
        reason: 'Vínculos pausado/concluido ignorados com sucesso',
      },
      passed,
    })
  }

  // 9. Raio-X guiado concluído (completed_guided = true) → gate NÃO bloqueia a jornada normal
  {
    const links = [makeLink(AP_PROGRAM_ID, 'METANOIA ALTA POTÊNCIA', 'ativo')]
    const activeLink = findActiveAltaPotenciaLink(links)
    const fakeSessionCompleted: AnamnesisSession = {
      id: 'session_completed',
      participant_id: 'part_test',
      program_id: AP_PROGRAM_ID,
      status: 'em_andamento',
      completed_guided: true,
      created: new Date().toISOString(),
      updated: new Date().toISOString(),
    }
    const decisionCompleted = evaluateAltaPotenciaGate({
      hasValidParticipant: true,
      activeAltaPotenciaLink: activeLink,
      pointA: null,
      activeSession: fakeSessionCompleted,
      messageCount: 14,
    })

    const passed =
      decisionCompleted.showInitialExperience === false &&
      decisionCompleted.shouldResumeConversation === false &&
      decisionCompleted.isEligible === true

    results.push({
      id: 9,
      description:
        'Raio-X guiado concluído (completed_guided = true) → libera jornada sem exigir Ponto A',
      expected: {
        gateVisible: false,
        resumesConversation: false,
        reason: 'completed_guided dispensa síntese obrigatória imediata',
      },
      actual: {
        gateVisible: decisionCompleted.showInitialExperience,
        resumesConversation: decisionCompleted.shouldResumeConversation,
        isEligible: decisionCompleted.isEligible,
        reason: 'Acesso direto à jornada concedido',
      },
      passed,
    })
  }

  return results
}
