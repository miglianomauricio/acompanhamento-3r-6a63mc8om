/**
 * authorization_journey_gate.js — Gates de autorização das rotas da jornada
 * (Fase 3.2c.2): journey/activity e journey/my-educator.
 *
 * PADRÃO: cada handler chama seu gate NO TOPO, ANTES de qualquer leitura ou
 * escrita. Com AUTHZ_ENABLED=false os gates são INERTES (devolvem true sem
 * tocar no mecanismo) — comportamento idêntico ao pré-integração. Com
 * AUTHZ_ENABLED=true, negação por padrão via mecanismo central.
 *
 * RESTRIÇÃO DE RUNTIME (JSVM): apenas funções, nada no boot do arquivo.
 */

// Campos que o G-C próprio do participante pode tocar na própria ficha.
var AUTHZ_JOURNEY_ACTIVITY_ALLOWED_FIELDS = ['last_active_at']

function authzJourneyGateEnabled() {
  return typeof AUTHZ_ENABLED !== 'undefined' && AUTHZ_ENABLED === true
}

/**
 * Gate da rota POST /backend/v1/journey/activity.
 * params: { participantId, ownByUser, participantProgramId }
 *  • participantId — ficha alvo do registro de atividade.
 *  • ownByUser     — resultado da guarda de identidade legada (a ficha é do
 *                    próprio autenticado, pelo user_id/email da ficha).
 *  • participantProgramId — participação específica do próprio na ficha.
 * Com flag ativa: permite somente o PRÓPRIO, via G-C próprio
 * (participants/atualizar/scope=proprio, participação específica).
 */
function authzCheckJourneyActivity(auth, params) {
  if (!authzJourneyGateEnabled()) return true // inerte
  if (!auth || !auth.id) return false
  var authz = setupAuthorizationCore()
  var r = authz.check({
    userId: auth.id,
    isMaster: auth.role === 'admin',
    territory: 'construcao',
    resource: 'participants',
    operation: 'atualizar',
    requiredScope: 'proprio',
    requireResp: false, // G-C próprio não exige responsabilidade educativa
    targetType: 'participant',
    targetId: params.participantId || '',
    participantProgramId: params.participantProgramId || '',
  })
  if (r.allowed) return true
  // Fallback estrito (defesa em profundidade): a guarda de identidade legada
  // confirmou que a ficha é do próprio autenticado — permite apenas o toque
  // de last_active_at (allowlist), nunca campos de governança.
  return params.ownByUser === true && authzJourneyActivityFieldAllowed('last_active_at')
}

/**
 * Gate da rota GET /backend/v1/journey/my-educator.
 * params: { participantId }
 * Com flag ativa: permite o PRÓPRIO participante consultar os dados públicos
 * do SEU educador via G-A específico (users/visualizar/scope=proprio).
 */
function authzCheckJourneyMyEducator(auth, params) {
  if (!authzJourneyGateEnabled()) return true // inerte
  if (!auth || !auth.id) return false
  var authz = setupAuthorizationCore()
  return authz.check({
    userId: auth.id,
    isMaster: auth.role === 'admin',
    territory: 'construcao',
    resource: 'users',
    operation: 'visualizar',
    requiredScope: 'proprio',
    requireResp: false,
    targetType: 'participant',
    targetId: params.participantId || '',
    participantProgramId: '',
  }).allowed
}

/**
 * Allowlist de campos para o toque do próprio na ficha (G-C próprio).
 */
function authzJourneyActivityFieldAllowed(fieldName) {
  return AUTHZ_JOURNEY_ACTIVITY_ALLOWED_FIELDS.indexOf(fieldName) !== -1
}
