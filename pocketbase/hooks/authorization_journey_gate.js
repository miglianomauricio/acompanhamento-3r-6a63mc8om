/**
 * authorization_journey_gate.js — INTEGRAÇÃO DO MECANISMO CENTRAL ÀS ROTAS
 * CUSTOMIZADAS DA JORNADA (Fase 3.2c.2 — preparada atrás de gate, INERTE).
 *
 * Universo de Relações — Metanoia.
 *
 * ROTAS COBERTAS (integradas aqui pela primeira vez):
 *   • POST /backend/v1/journey/activity     (recurso 'participants', operação
 *     'atualizar', abrangência 'proprio', alvo = a própria ficha);
 *   • GET  /backend/v1/journey/my-educator  (recurso 'users', operação
 *     'visualizar', abrangência 'proprio', alvo = o próprio usuário).
 *
 * COMPORTAMENTO COM AUTHZ_ENABLED = false (estado ATUAL, mantido nesta
 * rodada): o gate é INERTE — as rotas seguem funcionando EXATAMENTE como
 * hoje, com suas próprias guardas de identidade (user_id/e-mail em activity;
 * resolução do próprio participante em my-educator). Nada é consultado do
 * mecanismo central e nada muda na resposta das rotas.
 *
 * COMPORTAMENTO FUTURO COM AUTHZ_ENABLED = true (só na Fase 3.2c.3, após
 * autorização explícita): além das guardas de identidade já existentes, a
 * rota EXIGE autorização do mecanismo central (negação por padrão):
 *   • journey/activity: grant participants/atualizar/proprio vigente ligado à
 *     participação específica (padrão [prov-0233]) — ou Master;
 *   • journey/my-educator: grant users/visualizar/proprio vigente — ou Master.
 * Falha de integração ⇒ negar (sem caminho alternativo de acesso): qualquer
 * erro de avaliação devolve 403 e o handler NÃO executa o toque/leitura.
 *
 * RESTRIÇÃO SEMÂNTICA DO G-C PRÓPRIO (0233): o grant
 * participants/atualizar/scope=proprio autoriza EXCLUSIVAMENTE o registro de
 * atividade em last_active_at via esta rota server-side — JAMAIS atualização
 * genérica de cadastro. Duas proteções combinadas:
 *   1. allowlist de campo: journey/activity só toca last_active_at (o handler
 *      legado já era assim; a allowlist aqui é verificada e documentada);
 *   2. checagem dedicada: o gate da rota activity exige o PARÂMETRO EXPLICIT
 *      authzCheckJourneyActivity — rota é o único caminho que pode consumir
 *      esse grant; o mecanismo central não trata "participants/atualizar/
 *      proprio" como permissão de PATCH genérico em participants.
 *
 * RESTRIÇÕES DE RUNTIME (JSVM): sem require(); nada roda no boot do arquivo;
 * apenas funções chamadas dentro dos handlers. Variáveis de ambiente NÃO são
 * visíveis via $os.getenv em pb_hooks — o gate é literal no código.
 *
 * REVERSÃO SEGURA: basta manter/repor AUTHZ_ENABLED = false — o comportamento
 * das rotas volta a ser exatamente o atual (ver docs/relatorio-3-2c-2-cobertura.md).
 */

// Fonte única do gate: AUTHZ_ENABLED vive em authorization_adapters.js
// (Fase 3.1) — declarada UMA vez por causa do escopo compartilhado da JSVM.
// Allowlist de campo da rota journey/activity (restrição semântica do G-C
// próprio da 0233): ÚNICO campo que a rota pode tocar na ficha.
var AUTHZ_JOURNEY_ACTIVITY_ALLOWED_FIELDS = ['last_active_at']

function authzJourneyGateEnabled() {
  return AUTHZ_ENABLED
}

/**
 * Gate da rota POST /backend/v1/journey/activity.
 * Parâmetros: auth (e.auth), participantId (ficha alvo), participantUserId,
 * participantEmail, participantProgramId (participação ativa única da ficha
 * quando resolvida), ownByUser/ownByEmail (guardas de identidade já avaliadas
 * pelo handler legado).
 * Com gate inerte: retorna true sempre (comportamento atual preservado).
 */
function authzCheckJourneyActivity(auth, params) {
  if (!authzJourneyGateEnabled()) return true

  if (!auth) return false
  var p = params || {}

  // 1) Identidade: o alvo tem de ser o PRÓPRIO usuário (user_id ou e-mail).
  var own = p.ownByUser === true || p.ownByEmail === true
  if (!own) return false

  // 2) Master: bypass do mecanismo.
  var authz = setupAuthorizationCore()
  if (authz.isMasterRole(auth.getString('role') || '')) return true

  // 3) Grant G-C próprio vigente para participants/atualizar na participação
  //    específica (padrão provisionado pela 0233). Negação por padrão.
  var r = authz.check({
    userId: auth.id,
    isMaster: false,
    territory: 'construcao',
    resource: 'participants',
    operation: 'atualizar',
    requiredScope: 'proprio',
    requireResp: false,
    targetType: 'participant',
    targetId: p.participantId || '',
    participantProgramId: p.participantProgramId || '',
    confidential: false,
  })
  return r.allowed === true
}

/**
 * Gate da rota GET /backend/v1/journey/my-educator.
 * Parâmetros: auth (e.auth), participantId (ficha do próprio participante
 * resolvida pelo handler), participantProgramId (participação específica
 * quando conhecida).
 * Com gate inerte: retorna true sempre (comportamento atual preservado).
 */
function authzCheckJourneyMyEducator(auth, params) {
  if (!authzJourneyGateEnabled()) return true

  if (!auth) return false
  var p = params || {}
  if (!p.participantId) return false

  var authz = setupAuthorizationCore()
  if (authz.isMasterRole(auth.getString('role') || '')) return true

  var r = authz.check({
    userId: auth.id,
    isMaster: false,
    territory: 'construcao',
    resource: 'users',
    operation: 'visualizar',
    requiredScope: 'proprio',
    requireResp: false,
    targetType: 'participant',
    targetId: p.participantId || '',
    participantProgramId: p.participantProgramId || '',
    confidential: false,
  })
  return r.allowed === true
}

/**
 * Allowlist: pode a rota journey/activity tocar este campo da ficha?
 * (Restrição semântica do G-C próprio — jamais atualização cadastral.)
 */
function authzJourneyActivityFieldAllowed(fieldName) {
  return AUTHZ_JOURNEY_ACTIVITY_ALLOWED_FIELDS.indexOf(fieldName) !== -1
}
