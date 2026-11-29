/**
 * authorization_check_route.js — SONDAGEM DO MECANISMO (Fase 3.1, Master-only).
 *
 * Universo de Relações — Metanoia.
 *
 * GET /backend/v1/authz/check — avalia o mecanismo central de autorização
 * (authorization_core.js) para os parâmetros recebidos na query string e
 * devolve { allowed, reason }. Não lê nenhum outro registro, não escreve
 * nada, não consulta identidade de terceiros.
 *
 * FUNÇÃO: instrumento de TESTE E DIAGNÓSTICO (TP/TN) do mecanismo em si,
 * e referência de integração para as próximas fases (3.2+). NÃO é usado
 * pelos fluxos existentes (restrição: "não ativar o mecanismo nos fluxos
 * existentes" — nenhum handler legado chama setupAuthorizationCore nesta
 * rodada).
 *
 * ACESSO: somente Master (papel 'admin'). Qualquer outro chamador recebe
 * 403 ANTES de qualquer avaliação (o resultado `allowed` nunca chega a
 * refletir a identidade de um não-Master).
 *
 * Parâmetros (query string, todos opcionais exceto territory/resource/
 * operation/required_scope):
 *   user_id, territory, resource, operation, required_scope,
 *   require_resp ('true'|'false'), target_type, target_id,
 *   participant_program_id, confidential ('true'|'false'), is_master ('true'|'false')
 *
 * `is_master` simula ou força a avaliação como Master — só aceito de um
 * chamador já Master.
 */
routerAdd(
  'GET',
  '/backend/v1/authz/check',
  (e) => {
    const authz = setupAuthorizationCore()

    const auth = e.auth
    if (!auth) return e.json(401, { error: 'Autenticação necessária' })

    const role = auth.getString('role') || ''
    if (!authz.isMasterRole(role)) {
      return e.json(403, { error: 'Somente Master pode sondar o mecanismo de autorização' })
    }

    const q = e.requestInfo().query || {}

    function boolParam(name) {
      return q[name] === 'true'
    }

    const result = authz.check({
      userId: q.user_id || '',
      isMaster: boolParam('is_master'),
      territory: q.territory || '',
      resource: q.resource || '',
      operation: q.operation || '',
      requiredScope: q.required_scope || '',
      requireResp: boolParam('require_resp'),
      targetType: q.target_type || '',
      targetId: q.target_id || '',
      participantProgramId: q.participant_program_id || '',
      confidential: boolParam('confidential'),
    })

    console.log(
      '[authz-check] ' +
        (result.allowed ? 'ALLOW' : 'DENY') +
        ' op=' +
        q.operation +
        ' rec=' +
        q.resource +
        ' terr=' +
        q.territory +
        ' scope=' +
        q.required_scope +
        ' by=master:' +
        auth.id,
    )

    return e.json(200, result)
  },
  $apis.requireAuth(),
)
