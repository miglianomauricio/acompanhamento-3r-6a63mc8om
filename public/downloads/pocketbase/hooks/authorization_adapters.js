/**
 * authorization_adapters.js — Adapters de autorização por rota (Fase 3.2).
 *
 * Interliga o mecanismo central (authorization_core.js) às rotas backend/v1.
 * PADRÃO DE USO (a chamar no TOPO do handler):
 *
 *   const authz = setupAuthorizationCore()
 *   requireAuthorization(e, authz, { territory, resource, operation,
 *     requiredScope, requireResp, targetType, targetId, participantProgramId })
 *
 * Em caso de negação lança ForbiddenError → HTTP 403 com motivo legível.
 *
 * FLAG DE ATIVAÇÃO — AUTHZ_ENABLED (Fase 3.2+):
 *   • false (estado atual, COMITADO): mecanismo INERTE — o gate devolve true
 *     imediatamente, SEM consultar as coleções de autorização; o comportamento
 *     das rotas é IDÊNTICO ao pré-integração (guardas de identidade legadas
 *     continuam valendo). Existe APENAS para permitir reversão segura.
 *   • true: só na ATIVAÇÃO (Fase 3.2c.3), por decisão explícita do usuário,
 *     com prova HTTP ponta a ponta prévia.
 *
 * RESTRIÇÃO DE RUNTIME (JSVM/PocketBase): hooks não podem usar require();
 * este arquivo define apenas funções, chamadas dentro dos handlers.
 */

var AUTHZ_ENABLED = false // inerte até a aprovação da ativação (Fase 3.2+)

function authzAdaptersEnabled() {
  return AUTHZ_ENABLED === true
}

class ForbiddenError extends Error {
  constructor(msg) {
    super(msg)
    this.name = 'ForbiddenError'
  }
}

/**
 * Gate de autorização para um handler. Negação por padrão quando a flag
 * está ativa; INERTE (retorna true) quando AUTHZ_ENABLED=false.
 * params: { territory, resource, operation, requiredScope, requireResp,
 *           targetType, targetId, participantProgramId, confidential }
 */
function requireAuthorization(e, authz, params) {
  if (!authzAdaptersEnabled()) {
    return true // mecanismo inerte: comportamento pré-integração
  }
  if (!e || !e.auth || !e.auth.id) {
    throw new ForbiddenError('autenticação obrigatória')
  }
  const result = authz.check({
    userId: e.auth.id,
    isMaster: e.auth.role === 'admin',
    territory: params.territory,
    resource: params.resource,
    operation: params.operation,
    requiredScope: params.requiredScope,
    requireResp: params.requireResp === true,
    targetType: params.targetType || '',
    targetId: params.targetId || '',
    participantProgramId: params.participantProgramId || '',
    confidential: params.confidential === true,
  })
  if (!result.allowed) {
    throw new ForbiddenError('Acesso negado: ' + result.reason)
  }
  return true
}

/**
 * Resolve o contexto de alvo (ficha, participação, educador) para checagens
 * dirigidas — leituras via $app, sem depender do corpo da requisição.
 * Retorna { participantId, programId, educatorId } (strings, '' quando nulo).
 */
function resolveTargetContext(participantId, programId, educatorId) {
  return {
    participantId: participantId || '',
    programId: programId || '',
    educatorId: educatorId || '',
  }
}

/**
 * Autoriza ACESSO a um alvo específico (visualizar). Concentra a checagem
 * dirigida (alvo + participação) para uso nas rotas de detalhe.
 */
function authorizeTargetAccess(e, authz, opts) {
  return requireAuthorization(e, authz, {
    territory: opts.territory,
    resource: opts.resource,
    operation: 'visualizar',
    requiredScope: opts.requiredScope || 'vinculados',
    requireResp: opts.requireResp === true,
    targetType: opts.targetType,
    targetId: opts.targetId || '',
    participantProgramId: opts.participantProgramId || '',
    confidential: opts.confidential === true,
  })
}
