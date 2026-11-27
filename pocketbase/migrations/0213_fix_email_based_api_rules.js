/// <reference path="../pb_data/types.d.ts" />

// Bloco 0B — Correção de segurança das API rules (autorização por igualdade de e-mail)
//
// VULNERABILIDADE
// Em PocketBase, requisições anônimas fazem @request.auth.id e @request.auth.email
// serem strings vazias, e comparações campo = '' casam com registros de campo vazio.
// Assim, as regras antigas expunham via API pública (sem login):
//   - participants: os registros sem user_id e sem email (a cláusula
//     `user_id = @request.auth.id` casava com user_id vazio) — evidência live:
//     GET anônimo em /api/collections/participants/records retornava 200 com 2 registros;
//   - participants sem user_id mas COM e-mail (via `email = @request.auth.email`);
//   - todas as coleções com participant_id cujo participante não tinha user_id
//     (via `participant_id.email = @request.auth.email`), incluindo o updateRule de
//     commitments, que permitiria a um anônimo ALTERAR compromissos.
//
// CORREÇÃO (Bloco 0B — autorizada pelo usuário; não executa o Bloco 1)
//   - Toda cláusula de vínculo por e-mail é REMOVIDA (não há dependência legítima
//     não resolvida: os fluxos públicos — quiz Donodependência, Balanço do Desafio,
//     pesquisas estruturadas — usam rotas server-side em pb_hooks, não API rules;
//     rotas de jornada também são server-side).
//   - Toda cláusula de vínculo por user_id passa a exigir sessão autenticada:
//     `@request.auth.id != '' && ...` (guarda que neutraliza o casamento com vazio).
//   - Nenhum privilégio ampliado; regras dos Padrões B/C/D e de users não são tocadas.
//
// REGRAS ANTES (registradas para rastreabilidade; NÃO reverter em produção):
//   participants (list/view/update):
//     "@request.auth.role = 'admin' || @request.auth.role = 'educador' || user_id = @request.auth.id || email = @request.auth.email"
//   conversations (list/view), commitments (list/view/update), discoveries (list/view),
//   participant_programs (list/view), participant_deepen_contents (list/view),
//   content_access (list/view/create/update), anamnesis_sessions (list/view/create/update),
//   anamnesis_messages (list/view/create/update), point_a (list/view/create),
//   point_b (list/view/create):
//     "@request.auth.role = 'admin' || @request.auth.role = 'educador' || (participant_id.user_id = @request.auth.id || participant_id.email = @request.auth.email)"
//
// PENDÊNCIA DE CONCILIAÇÃO PARA O BLOCO 2 (documentada no doc 07):
//   participante com e-mail mas sem user_id perde o autovínculo por e-mail — precisa
//   de conta vinculada (user_id) para voltar a se ver pela API. Nenhuma conta é
//   associada automaticamente por e-mail nesta migração.

migrate(
  (app) => {
    const participantSelfRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'educador' || (@request.auth.id != '' && user_id = @request.auth.id)"
    const participantLinkRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'educador' || (@request.auth.id != '' && participant_id.user_id = @request.auth.id)"

    // --- participants: list, view e update (o update também carregava a cláusula de e-mail)
    const participants = app.findCollectionByNameOrId('participants')
    participants.listRule = participantSelfRule
    participants.viewRule = participantSelfRule
    participants.updateRule = participantSelfRule
    app.save(participants)

    // --- coleções com participant_id: trocar a cláusula de e-mail em TODAS as
    // --- operações que a continham (regras sem a cláusula permanecem intactas)
    const collectionsWithEmailClause = [
      'conversations',
      'commitments',
      'discoveries',
      'participant_programs',
      'participant_deepen_contents',
      'content_access',
      'anamnesis_sessions',
      'anamnesis_messages',
      'point_a',
      'point_b',
    ]

    for (const name of collectionsWithEmailClause) {
      const col = app.findCollectionByNameOrId(name)
      const oldEmailClause =
        '(participant_id.user_id = @request.auth.id || participant_id.email = @request.auth.email)'
      const newClause = "(@request.auth.id != '' && participant_id.user_id = @request.auth.id)"

      let touched = false
      for (const ruleName of ['listRule', 'viewRule', 'createRule', 'updateRule', 'deleteRule']) {
        const rule = col[ruleName]
        if (typeof rule === 'string' && rule.includes(oldEmailClause)) {
          col[ruleName] = rule.split(oldEmailClause).join(newClause)
          touched = true
        }
      }
      if (touched) {
        app.save(col)
      }
    }
  },
  (app) => {
    // Down: reintroduz as regras vulneráveis — usar SOMENTE sob responsabilidade
    // explícita (ver cabeçalho). Mantido apenas para rastreabilidade do ciclo de migrações.
    const oldParticipantRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'educador' || user_id = @request.auth.id || email = @request.auth.email"
    const oldLinkRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'educador' || (participant_id.user_id = @request.auth.id || participant_id.email = @request.auth.email)"

    const participants = app.findCollectionByNameOrId('participants')
    participants.listRule = oldParticipantRule
    participants.viewRule = oldParticipantRule
    participants.updateRule = oldParticipantRule
    app.save(participants)

    const collectionsWithEmailClause = [
      'conversations',
      'commitments',
      'discoveries',
      'participant_programs',
      'participant_deepen_contents',
      'content_access',
      'anamnesis_sessions',
      'anamnesis_messages',
      'point_a',
      'point_b',
    ]

    for (const name of collectionsWithEmailClause) {
      const col = app.findCollectionByNameOrId(name)
      const newClause = "(@request.auth.id != '' && participant_id.user_id = @request.auth.id)"
      const oldEmailClause =
        '(participant_id.user_id = @request.auth.id || participant_id.email = @request.auth.email)'

      let touched = false
      for (const ruleName of ['listRule', 'viewRule', 'createRule', 'updateRule', 'deleteRule']) {
        const rule = col[ruleName]
        if (typeof rule === 'string' && rule.includes(newClause)) {
          col[ruleName] = rule.split(newClause).join(oldEmailClause)
          touched = true
        }
      }
      if (touched) {
        app.save(col)
      }
    }
  },
)
