/**
 * authorization_adapters.js — INTEGRAÇÃO DO MECANISMO COM AS ROTAS LEGADAS
 * (Fase 3.1, estratégia apenas — NÃO ATIVADO nesta rodada).
 *
 * Universo de Relações — Metanoia.
 *
 * PONTO DE PARTIDA: as rotas /backend/v1/* (pb_hooks) NÃO passam pelas API
 * rules do PocketBase: elas usam $app.findRecordById/findRecordsByFilter
 * diretamente (ver journey_educator_activity.js). São, por isso, caminhos
 * alternativos em relação às API rules vigentes — e é nelas que o mecanismo
 * central pode ser aplicado por CHAMADA DIRETA de função, sem tocar nas
 * API rules.
 *
 * RESTRIÇÃO DESTA RODADA: NÃO ATIVAR o mecanismo nos fluxos existentes.
 * Por isso o módulo é INERTE por padrão (AUTHZ_ENABLED = false) e nenhum
 * hook legado é alterado nesta entrega. Quando o usuário aprovar a ativação
 * (após a transição de dados), basta:
 *   1. mudar AUTHZ_ENABLED para true aqui;
 *   2. no handler da rota, chamar setupAuthorizationCore() e depois
 *      requireAuthorization(e, {...parâmetros de contexto...}) ou
 *      authorizeTargetAccess(e, {...}) ANTES de qualquer $app.findRecord*.
 * O mecanismo nega por padrão: se a transição de dados não populou as
 * coleções de autorização, TODOS os não-Master passam a receber 403 —
 * efeito intencional, evitado só porque a flag fica false até a aprovação.
 *
 * Mapa autorização↔operação (rótulos Metanoia → parâmetros do mecanismo):
 *   visualizar  — leitura; require_resp=false; scope 'vinculados' (educador)
 *                 ou 'proprio' (participante no próprio registro)
 *   cadastrar   — criação; require_resp=true; scope 'vinculados'
 *   atualizar   — alteração; require_resp=true; scope 'vinculados'
 *   administrar — gestão de estrutura/terceiros; require_resp=true; scope 'todos'
 *   importar    — carga; require_resp=true; scope 'todos'
 *   exportar    — extração; require_resp=true; scope 'vinculados' (ou 'todos'
 *                 quando extrai a base inteira)
 */

var AUTHZ_ENABLED = false // inerte até a aprovação da ativação (Fase 3.2+)

function authzAdaptersEnabled() {
  return AUTHZ_ENABLED
}

/**
 * Uso dentro de handlers de rota customizada:
 *   const authz = setupAuthorizationCore()
 *   ... requireAuthorization(e, authz, {territory, resource, operation, ...})
 * Lança ForbiddenError quando negado (não altera nada quando inert).
 */
function requireAuthorization(e, authz, params) {
  if (!authzAdaptersEnabled()) return // inerte: fluxos legados seguem intactos

  const auth = e.auth
  if (!auth) {
    throw new ForbiddenError('Autenticação necessária')
  }

  const r = authz.check({
    userId: auth.id,
    isMaster: authz.isMasterRole(auth.getString('role') || ''),
    territory: params.territory,
    resource: params.resource,
    operation: params.operation,
    requiredScope: params.requiredScope || 'vinculados',
    requireResp: params.requireResp !== false,
    targetType: params.targetType || '',
    targetId: params.targetId || '',
    participantProgramId: params.participantProgramId || '',
    confidential: params.confidential === true,
  })

  if (!r.allowed) {
    throw new ForbiddenError('Acesso não autorizado')
  }
}

/**
 * Resolvedor de contexto para checagens dirigidas a um alvo
 * (pessoa/participação), no formato usado pelas rotas legadas. Centraliza a
 * exigência de que "filtro de educador e status ativo correspondam à mesma
 * participação educativa": a participação só é aceita como contexto quando
 * está ATIVA e tem EXATAMENTE o educador-alvo — jamais por educador_id da
 * ficha (participants.educador_id é legado, v0.0.282).
 */
function resolveTargetContext(participantId, programId, educatorId) {
  // 1) Participação específica: só quando ativa E do próprio educador.
  if (programId) {
    var pp = null
    try {
      pp = $app.findRecordById('participant_programs', programId)
    } catch (err) {
      pp = null
    }
    if (!pp) {
      throw new ForbiddenError('Participação não encontrada')
    }
    if (
      pp.getString('status') !== 'ativo' ||
      (educatorId && pp.getString('educador_id') !== educatorId)
    ) {
      throw new ForbiddenError('Participação não está ativa sob este educador')
    }
    return { participant_id: participantId, participant_program_id: programId }
  }

  // 2) Sem participação específica: alvo é a PESSOA (pela ficha).
  return { participant_id: participantId, participant_program_id: '' }
}

/**
 * Protege o acesso a um alvo (pessoa/participação) para o chamador da rota.
 * Traduz o alvo para os parâmetros do mecanismo e delega a
 * requireAuthorization. Uso: authorizeTargetAccess(e, authz, 'visualizar',
 * 'participants', participantId, programId, educatorId).
 */
function authorizeTargetAccess(
  e,
  authz,
  operation,
  resource,
  participantId,
  programId,
  educatorId,
) {
  var ctx = resolveTargetContext(participantId, programId, educatorId)
  requireAuthorization(e, authz, {
    territory: 'consolidacao', // território padrão das rotas legadas educativas
    resource: resource,
    operation: operation,
    requiredScope: 'vinculados',
    requireResp: operation !== 'visualizar',
    targetType: 'participant',
    targetId: ctx.participant_id,
    participantProgramId: ctx.participant_program_id,
    confidential: false,
  })
}
