/**
 * authorization_self_guard.js — GUARDA DE AUTOATRIBUIÇÃO (Fase 3.1).
 *
 * Universo de Relações — Metanoia.
 *
 * IMPEDIMENTO: nenhum usuário (inclusive Master autenticado via API REST)
 * pode criar ou alterar um grant em que `user_id` aponte para si mesmo
 * (autoatribuição de autorização), nem um responsibility_assignment em que
 * `user_id` aponte para si mesmo. A única forma legítima de atribuir
 * responsabilidade/autorização é um Master conceder a OUTREM, nunca a si.
 *
 * Alcance: hooks de REQUISIÇÃO (create/update) nas duas coleções. Escritas
 * internas via $app.save NÃO disparam esses hooks, e não há nenhum fluxo
 * interno nesta rodada que as produza (coleções vazias; a transição —
 * Fase 3.2 — usará $app.save com granted_by ≠ self, também sujeito à
 * regra de não-autoatribuição).
 *
 * Importante: ISSO NÃO ALTERA as API rules vigentes (continuam Master-only
 * em todas as operações, sem tocar nelas); apenas adiciona uma guarda de
 * conteúdo, no estilo das guardas já existentes (guarda_fundacao.js,
 * validate_participant_access.js).
 *
 * NOTA: quando a Fase 3.2 popular as coleções via migração/hook interno
 * (não via requisição), essa guarda não interfere — hooks de requisição
 * não disparam para $app.save.
 */

onRecordCreateRequest((e) => {
  var auth = e.auth
  if (!auth) throw new BadRequestError('Autenticação necessária')
  var targetUser = e.record.getString('user_id') || ''
  if (targetUser === auth.id) {
    throw new BadRequestError(
      'Autoatribuição de autorização não é permitida — responsabilidades e autorizações são concedidas por outro Master, nunca a si mesmo.',
    )
  }
  e.next()
}, 'responsibility_assignments')

onRecordUpdateRequest((e) => {
  var auth = e.auth
  if (!auth) throw new BadRequestError('Autenticação necessária')
  var targetUser = e.record.getString('user_id') || ''
  if (targetUser === auth.id) {
    throw new BadRequestError(
      'Autoatribuição de autorização não é permitida — responsabilidades e autorizações são concedidas por outro Master, nunca a si mesmo.',
    )
  }
  e.next()
}, 'responsibility_assignments')

onRecordCreateRequest((e) => {
  var auth = e.auth
  if (!auth) throw new BadRequestError('Autenticação necessária')
  var targetUser = e.record.getString('user_id') || ''
  if (targetUser === auth.id) {
    throw new BadRequestError(
      'Autoatribuição de autorização não é permitida — autorizações são concedidas por outro Master, nunca a si mesmo.',
    )
  }
  e.next()
}, 'authorization_grants')

onRecordUpdateRequest((e) => {
  var auth = e.auth
  if (!auth) throw new BadRequestError('Autenticação necessária')
  var targetUser = e.record.getString('user_id') || ''
  if (targetUser === auth.id) {
    throw new BadRequestError(
      'Autoatribuição de autorização não é permitida — autorizações são concedidas por outro Master, nunca a si mesmo.',
    )
  }
  e.next()
}, 'authorization_grants')
