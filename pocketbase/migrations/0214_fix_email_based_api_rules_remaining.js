/// <reference path="../pb_data/types.d.ts" />

// Bloco 0B (parte 2) — Correção das API rules das 10 coleções restantes
//
// CONTEXTO: a migração 0213 corrigiu SOMENTE `participants` (a tentativa de trocar
// regras por replace de substring nas outras 10 falhou no JSVM: `typeof rule ===
// 'string'` devolveu falso, as regras ficaram intactas). Esta migração NÃO usa
// replace: lê cada coleção e atribui a STRING COMPLETA da regra nova em cada
// operação, preservando as cláusulas admin/educador e as particularidades de cada
// operação, SEM ampliar privilégios.
//
// SUBSTITUIÇÃO ÚNICA APLICADA (as 10 coleções tinham exatamente esta cláusula):
//   ANTES: (participant_id.user_id = @request.auth.id || participant_id.email = @request.auth.email)
//   DEPOIS: (@request.auth.id != '' && participant_id.user_id = @request.auth.id)
// Nenhuma autorização por igualdade de e-mail sobrevive; nenhuma conta é associada
// automaticamente (caso "participante com e-mail e sem user_id" fica documentado
// para conciliação no Bloco 2 — doc 07).
//
// REGRAS ANTES (live, lidas por db_describe_object em 2026-11-27 — rastreabilidade;
// NÃO reverter em produção):
//   conversations — list/view: admin||educador||(link com e-mail); create/update/delete: admin||educador
//   commitments   — list/view/update: admin||educador||(link com e-mail); create/delete: admin||educador
//   discoveries   — list/view: admin||educador||(link com e-mail); create/update/delete: admin||educador
//   participant_programs          — idem discoveries
//   participant_deepen_contents   — idem discoveries
//   content_access      — list/view/create/update: admin||educador||(link com e-mail); delete: admin||educador
//   anamnesis_sessions  — idem content_access
//   anamnesis_messages  — idem content_access
//   point_a — list/view/create: admin||educador||(link com e-mail); update/delete: admin||educador
//   point_b — idem point_a
//   (texto completo da cláusula antiga em todas elas:
//    "@request.auth.role = 'admin' || @request.auth.role = 'educador' || (participant_id.user_id = @request.auth.id || participant_id.email = @request.auth.email)")

const RULE_ADMIN_EDUCADOR = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
const LINK_OLD =
  '(participant_id.user_id = @request.auth.id || participant_id.email = @request.auth.email)'
const LINK_NEW = "(@request.auth.id != '' && participant_id.user_id = @request.auth.id)"

const RULE_READ_NEW = RULE_ADMIN_EDUCADOR + ' || ' + LINK_NEW
const RULE_WRITE_NEW = RULE_ADMIN_EDUCADOR

migrate(
  (app) => {
    // { coleção: [operações que continham a cláusula de e-mail] }
    const plan = {
      conversations: ['listRule', 'viewRule'],
      commitments: ['listRule', 'viewRule', 'updateRule'],
      discoveries: ['listRule', 'viewRule'],
      participant_programs: ['listRule', 'viewRule'],
      participant_deepen_contents: ['listRule', 'viewRule'],
      content_access: ['listRule', 'viewRule', 'createRule', 'updateRule'],
      anamnesis_sessions: ['listRule', 'viewRule', 'createRule', 'updateRule'],
      anamnesis_messages: ['listRule', 'viewRule', 'createRule', 'updateRule'],
      point_a: ['listRule', 'viewRule', 'createRule'],
      point_b: ['listRule', 'viewRule', 'createRule'],
    }

    for (const name in plan) {
      const col = app.findCollectionByNameOrId(name)
      const ops = plan[name]
      if (ops.indexOf('listRule') !== -1) col.listRule = RULE_READ_NEW
      if (ops.indexOf('viewRule') !== -1) col.viewRule = RULE_READ_NEW
      if (ops.indexOf('createRule') !== -1) col.createRule = RULE_READ_NEW
      if (ops.indexOf('updateRule') !== -1) col.updateRule = RULE_READ_NEW
      if (ops.indexOf('deleteRule') !== -1) col.deleteRule = RULE_READ_NEW
      // Operações fora da lista permanecem como estão (admin||educador puro nas 10).
      // Sanidade: a regra nova não pode conter a cláusula de e-mail antiga.
      for (const rn of ['listRule', 'viewRule', 'createRule', 'updateRule', 'deleteRule']) {
        if (typeof col[rn] === 'string' && col[rn].indexOf('@request.auth.email') !== -1) {
          throw new Error('regra com e-mail sobreviveu em ' + name + '.' + rn)
        }
      }
      app.save(col)
    }
  },
  (app) => {
    // Down: reintroduz as regras vulneráveis — usar SOMENTE sob responsabilidade
    // explícita (ver cabeçalho). Mantido apenas para rastreabilidade do ciclo.
    const RULE_READ_OLD = RULE_ADMIN_EDUCADOR + ' || ' + LINK_OLD

    const plan = {
      conversations: ['listRule', 'viewRule'],
      commitments: ['listRule', 'viewRule', 'updateRule'],
      discoveries: ['listRule', 'viewRule'],
      participant_programs: ['listRule', 'viewRule'],
      participant_deepen_contents: ['listRule', 'viewRule'],
      content_access: ['listRule', 'viewRule', 'createRule', 'updateRule'],
      anamnesis_sessions: ['listRule', 'viewRule', 'createRule', 'updateRule'],
      anamnesis_messages: ['listRule', 'viewRule', 'createRule', 'updateRule'],
      point_a: ['listRule', 'viewRule', 'createRule'],
      point_b: ['listRule', 'viewRule', 'createRule'],
    }

    for (const name in plan) {
      const col = app.findCollectionByNameOrId(name)
      const ops = plan[name]
      if (ops.indexOf('listRule') !== -1) col.listRule = RULE_READ_OLD
      if (ops.indexOf('viewRule') !== -1) col.viewRule = RULE_READ_OLD
      if (ops.indexOf('createRule') !== -1) col.createRule = RULE_READ_OLD
      if (ops.indexOf('updateRule') !== -1) col.updateRule = RULE_READ_OLD
      if (ops.indexOf('deleteRule') !== -1) col.deleteRule = RULE_READ_OLD
      app.save(col)
    }
  },
)
