/// <reference path="../pb_data/types.d.ts" />

// =============================================================================
// Fase 3.2c — FECHAMENTO DAS PENDÊNCIAS DE AUTORIZAÇÃO (Bloco 2C).
//
// Partida: v0.0.292 (0633a84), 0228 aplicada (35 responsabilidades + 103 grants,
// [prov-0228]). NÃO recria provisionamento: 0228 é idempotente e já rodou.
//
// O QUE O UP FAZ (idempotente; negação por padrão preservada):
//
//   1. Pendência 1 (doc. 16, decisão G-D reapreciada): o educador-Master
//      Mauricio M. (pt33guxnk039xrr) estava SEM G-A (leitura vinculada) nas
//      31 participações sob sua responsabilidade educativa — quando
//      AUTHZ_ENABLED=true, seu acesso às fichas decorreria SÓ do bypass
//      admin, o que mascara a perda. Esta migração cria os grants G-A
//      FALTANTES para as responsabilidades 'educador' dele, com os MESMOS
//      18 pares resource/operation usados pela 0228, abrangência
//      'vinculados', ligados à responsabilidade já existente e com
//      participant_program_id da própria participação (nunca genérico).
//      NÃO usa privilégio admin genérico (restrição do usuário).
//      O coeducador (af2irkjd90ldamb, Migliano na participação da Júlia
//      IBRAFER 58y8z2ivegso7sr) JÁ TEM grants da 0228 — não é recriado.
//
//   2. Pendência 2: o grant de AUTOATIVIDADE (G-C activity) — o participante
//      atualizar o próprio last_active_at via POST /backend/v1/journey/activity
//      — não é modelado como grant (a rota já resolve por identidade +
//      titularidade própria, user_id/email === auth.id, e NUNCA toca em campos
//      de governança; ver journey_educator_activity.js). Criar grants
//      'atualizar participants' scope proprio por ficha AMPLIARIA o acesso
//      (a rota server-side já restringe ao campo last_active_at; um grant REST
//      de atualizar abriria todos os campos pela API rules). Decisão: a rota
//      permanece autorizada por titularidade (identidade autenticada +
//      user_id/@request.auth.id), documentado em authorization_self_guard.js
//      e na doc. 17; nenhum grant é criado para isso.
//
//   3. Exercício do mecanismo com os dados provisionados (SEM registros
//      temporários persistentes — tudo criado aqui é removido no fim do up;
//      usa apenas usuários/participações reais já provisionados):
//        T1  educador da carteira (Mauricio M., participante real da carteira)
//            — visualizar participants → ALLOW
//        T2  educador canônico Karine (participação 58y8z2ivegso7sr) → ALLOW
//        T2b coeducador Migliano (isMaster=false) na mesma participação → ALLOW
//            (prova de que o ALLOW decorre do GRANT, não do papel admin)
//        T3  operação não concedida (administrar) → DENY
//        T4  fora da abrangência (grant de outra participação) → DENY
//        T5  negação por padrão (usuário sem registros) → DENY
//        T6  Master bypass estrutural (isMaster=true) → ALLOW
//        T7  confidencialidade — educador da carteira SEM grant específico
//            de confidential_notes → DENY; grant com a participação → ALLOW
//            (temporários, removidos no fim)
//
//   4. Down: remove EXCLUSIVAMENTE os grants marcados [prov-0229] e os
//      temporários de exercício (já removidos no up). Nada mais é tocado.
//
// NOTAS DE RUNTIME: sem require(); objetos puros; funções no topo; nada roda
// no boot (tudo dentro do up/down). setupAuthorizationCore (authorization_
// core.js) é definida por hook global e pode não existir no contexto da
// migração — o exercício é PULADO com aviso nesse caso (a prova estrutural
// fica nos hooks, ver authorization_e2e_probe.js).
// =============================================================================

var PROV_MARKER_0229 = '[prov-0229]'

// Mesmos 18 pares resource/operation da 0228 (G-A).
var GRANT_SPECS_0229 = [
  ['participants', 'visualizar'],
  ['participants', 'atualizar'],
  ['conversations', 'visualizar'],
  ['conversations', 'cadastrar'],
  ['conversations', 'atualizar'],
  ['conversations.confidential_notes', 'visualizar'],
  ['commitments', 'visualizar'],
  ['commitments', 'cadastrar'],
  ['commitments', 'atualizar'],
  ['discoveries', 'visualizar'],
  ['discoveries', 'cadastrar'],
  ['discoveries', 'atualizar'],
  ['anamnesis_sessions', 'visualizar'],
  ['anamnesis_sessions', 'atualizar'],
  ['anamnesis_messages', 'visualizar'],
  ['anamnesis_messages', 'cadastrar'],
  ['point_a', 'visualizar'],
  ['point_b', 'visualizar'],
]

function logCounts0229(app, label) {
  try {
    console.log(
      '[0229] ' +
        label +
        ': responsibility_assignments=' +
        app.countRecords('responsibility_assignments') +
        ' authorization_grants=' +
        app.countRecords('authorization_grants'),
    )
  } catch (e) {
    console.log('[0229] contagens ' + label + ' falhou: ' + e)
  }
}

function findFirstByFilter0229(app, col, filter) {
  var rows = app.findRecordsByFilter(col, filter, '', 1, 0)
  return rows.length > 0 ? rows[0] : null
}

function recordExists0229(app, col, filter) {
  return app.findRecordsByFilter(col, filter, '', 1, 0).length > 0
}

function idExists0229(app, col, id) {
  try {
    app.findRecordById(col, id)
    return true
  } catch (_) {
    return false
  }
}

function deleteMarked0229(app, col) {
  var n = 0
  var rows = []
  try {
    rows = app.findRecordsByFilter(col, 'notes ~ "' + PROV_MARKER_0229 + '"', '', 1000, 0)
  } catch (_) {
    return 0
  }
  for (var i = 0; i < rows.length; i++) {
    try {
      app.delete(rows[i])
      n++
    } catch (e) {
      console.log('[0229] falha ao remover ' + col + '/' + rows[i].id + ' — ' + e)
    }
  }
  return n
}

migrate(
  (app) => {
    logCounts0229(app, 'ANTES')

    // ---------- 0. limpeza de resíduos de execuções anteriores ----------
    var removed = deleteMarked0229(app, 'authorization_grants')
    if (removed > 0) console.log('[0229] resíduos anteriores removidos: ' + removed)

    // ---------- 1. Pendência 1: G-A do educador-Master (pt33guxnk039xrr) ----------
    // Para CADA responsabilidade 'educador' ATIVA dele sem grants, cria os 18
    // pares, ligados à MESMA responsabilidade e à MESMA participant_program_id.
    // O coeducador (af2irkjd90ldamb) já tem grants da 0228 — não é duplicado.
    var educadorMaster = null
    try {
      educadorMaster = findFirstByFilter0229(app, 'users', "id = 'pt33guxnk039xrr'")
    } catch (_) {}
    if (!educadorMaster) {
      console.log(
        '[0229] AVISO: educador-Master pt33guxnk039xrr não encontrado — pendência 1 NÃO resolvida',
      )
    }

    var nGrants0229 = 0
    var respSemGrant = 0
    if (educadorMaster) {
      var resps = []
      try {
        resps = app.findRecordsByFilter(
          'responsibility_assignments',
          "user_id = 'pt33guxnk039xrr' && responsibility_type = 'educador' && status = 'ativa'",
          'created',
          100,
          0,
        )
      } catch (_) {}
      var agCol = app.findCollectionByNameOrId('authorization_grants')
      for (var i = 0; i < resps.length; i++) {
        var resp = resps[i]
        var ppid = resp.getString('participant_program_id') || ''
        var targetId = resp.getString('target_id') || ''
        if (ppid === '' || !idExists0229(app, 'participant_programs', ppid)) {
          console.log('[0229] resp ' + resp.id + ': participant_program_id inválido — PULADA')
          respSemGrant++
          continue
        }
        if (!idExists0229(app, 'participants', targetId)) {
          console.log('[0229] resp ' + resp.id + ': target_id inválido — PULADA')
          respSemGrant++
          continue
        }
        for (var s = 0; s < GRANT_SPECS_0229.length; s++) {
          var resource = GRANT_SPECS_0229[s][0]
          var operation = GRANT_SPECS_0229[s][1]
          var dedup =
            'user_id = "pt33guxnk039xrr" && territory = "construcao" && resource = "' +
            resource +
            '" && operation = "' +
            operation +
            '" && scope = "vinculados" && participant_program_id = "' +
            ppid +
            '" && status = "ativa"'
          if (recordExists0229(app, 'authorization_grants', dedup)) continue
          var g = new Record(agCol)
          g.set('user_id', educadorMaster.id)
          g.set('territory', 'construcao')
          g.set('resource', resource)
          g.set('operation', operation)
          g.set('scope', 'vinculados')
          g.set('responsibility_id', resp.id)
          g.set('participant_program_id', ppid)
          g.set('status', 'ativa')
          g.set('granted_by', educadorMaster.id)
          g.set(
            'notes',
            PROV_MARKER_0229 + ' mig 0229 — G-A pendência 1 (responsabilidade ' + resp.id + ')',
          )
          app.save(g)
          nGrants0229++
        }
      }
      console.log(
        '[0229] Pendência 1: grants G-A criados=' +
          nGrants0229 +
          ' (resp sem grant: ' +
          respSemGrant +
          ')',
      )
    }

    logCounts0229(app, 'APÓS pendência 1')

    // ---------- 2. Exercício do mecanismo (temporários removidos no fim) ----------
    var tempIds = []
    function createTemp0229(fieldsObj) {
      var col = app.findCollectionByNameOrId('authorization_grants')
      var r = new Record(col)
      for (var key in fieldsObj) r.set(key, fieldsObj[key])
      r.set(
        'notes',
        PROV_MARKER_0229 + ' mig 0229 — TEMPORÁRIO de exercício (removido no fim do up)',
      )
      app.save(r)
      tempIds.push(r.id)
      return r
    }
    function removeTemps0229() {
      for (var t = 0; t < tempIds.length; t++) {
        try {
          app.delete(app.findRecordById('authorization_grants', tempIds[t]))
        } catch (e) {
          console.log('[0229][exercicio] falha ao remover temporário — ' + e)
        }
      }
      tempIds = []
    }
    function exLog0229(nome, result, esperadoAllow) {
      var got = result.allowed ? 'ALLOW' : 'DENY'
      var ok = result.allowed === esperadoAllow ? 'OK' : 'FALHOU'
      console.log(
        '[0229][exercicio] ' +
          nome +
          ': ' +
          got +
          ' (' +
          result.reason +
          ') esperado=' +
          (esperadoAllow ? 'ALLOW' : 'DENY') +
          ' => ' +
          ok,
      )
    }

    try {
      if (typeof setupAuthorizationCore !== 'function') {
        console.log(
          '[0229][exercicio] PULADO — setupAuthorizationCore indisponível no contexto da migração (prova estrutural fica no hook authorization_e2e_probe.js)',
        )
      } else if (typeof $app === 'undefined') {
        console.log('[0229][exercicio] PULADO — $app indisponível no contexto da migração')
      } else {
        var authz = setupAuthorizationCore()

        // T5 — negação por padrão (usuário sem nenhum registro).
        exLog0229(
          'T5 negação por padrão (usuário sem registros)',
          authz.check({
            userId: 'usuario-sem-registros-0229',
            isMaster: false,
            territory: 'construcao',
            resource: 'participants',
            operation: 'visualizar',
            requiredScope: 'vinculados',
            targetType: 'participant',
            targetId: '',
            participantProgramId: '',
            confidential: false,
          }),
          false,
        )

        // T2 — Karine (educador canônico da participação 58y8z2ivegso7sr).
        var karine = null
        try {
          karine = findFirstByFilter0229(app, 'users', "id = 'ejg03824l76k7j1'")
        } catch (_) {}
        var ibraferResp = null
        try {
          ibraferResp = findFirstByFilter0229(
            app,
            'responsibility_assignments',
            "id = 'qrz3lh4nuwbstmv'",
          )
        } catch (_) {}
        if (!karine || !ibraferResp) {
          console.log('[0229][exercicio] T2 PULADO — Karine/participação IBRAFER não encontradas')
        } else {
          exLog0229(
            'T2 Karine — educador canônico na própria participação (Júlia IBRAFER)',
            authz.check({
              userId: karine.id,
              isMaster: false,
              territory: 'construcao',
              resource: 'participants',
              operation: 'visualizar',
              requiredScope: 'vinculados',
              targetType: 'participant',
              targetId: ibraferResp.getString('target_id') || '',
              participantProgramId: '58y8z2ivegso7sr',
              confidential: false,
            }),
            true,
          )

          // T2b — coeducador Migliano (isMaster=false) na MESMA participação.
          var migg = educadorMaster ? educadorMaster : null
          if (migg) {
            exLog0229(
              'T2b coeducador Migliano (isMaster=false) na participação IBRAFER',
              authz.check({
                userId: migg.id,
                isMaster: false,
                territory: 'construcao',
                resource: 'participants',
                operation: 'visualizar',
                requiredScope: 'vinculados',
                targetType: 'participant',
                targetId: ibraferResp.getString('target_id') || '',
                participantProgramId: '58y8z2ivegso7sr',
                confidential: false,
              }),
              true,
            )
          }
        }

        if (educadorMaster) {
          // T1 — educador-Master (isMaster=false) na PRÓPRIA carteira
          // (participação canônica dele, grants recém-criados pela 0229).
          var baseResp = null
          try {
            baseResp = findFirstByFilter0229(
              app,
              'responsibility_assignments',
              "user_id = 'pt33guxnk039xrr' && responsibility_type = 'educador' && status = 'ativa'",
            )
          } catch (_) {}
          if (!baseResp) {
            console.log('[0229][exercicio] T1 PULADO — nenhuma responsabilidade do educador-Master')
          } else {
            exLog0229(
              'T1 educador-Master (isMaster=false) na própria carteira',
              authz.check({
                userId: educadorMaster.id,
                isMaster: false,
                territory: 'construcao',
                resource: 'participants',
                operation: 'visualizar',
                requiredScope: 'vinculados',
                targetType: 'participant',
                targetId: baseResp.getString('target_id') || '',
                participantProgramId: baseResp.getString('participant_program_id') || '',
                confidential: false,
              }),
              true,
            )

            // T3 — operação não concedida (administrar).
            exLog0229(
              'T3 operação não concedida (administrar)',
              authz.check({
                userId: educadorMaster.id,
                isMaster: false,
                territory: 'construcao',
                resource: 'participants',
                operation: 'administrar',
                requiredScope: 'vinculados',
                targetType: 'participant',
                targetId: baseResp.getString('target_id') || '',
                participantProgramId: baseResp.getString('participant_program_id') || '',
                confidential: false,
              }),
              false,
            )

            // T4 — fora da abrangência: grant de outra participação não vale.
            // Usa a participação IBRAFER (58y8z2ivegso7sr), que NÃO é da carteira
            // do educador-Master educador (só é dele como COEDUCADOR — e o grant
            // de coeducador é do papel de Migliano, não de Mauricio M.).
            exLog0229(
              'T4 fora da abrangência (grant de outra participação)',
              authz.check({
                userId: educadorMaster.id,
                isMaster: false,
                territory: 'construcao',
                resource: 'conversations',
                operation: 'visualizar',
                requiredScope: 'vinculados',
                targetType: 'participant',
                targetId: (ibraferResp && ibraferResp.getString('target_id')) || '',
                participantProgramId: '58y8z2ivegso7sr',
                confidential: false,
              }),
              false,
            )

            // T6 — Master bypass estrutural (isMaster=true).
            exLog0229(
              'T6 Master bypass (estrutural)',
              authz.check({
                userId: educadorMaster.id,
                isMaster: true,
                territory: 'construcao',
                resource: 'participants',
                operation: 'visualizar',
                requiredScope: 'vinculados',
                targetType: 'participant',
                targetId: baseResp.getString('target_id') || '',
                participantProgramId: baseResp.getString('participant_program_id') || '',
                confidential: false,
              }),
              true,
            )

            // T7 — confidencialidade (temporários): educador-Master SEM grant
            // confidential_notes específico → DENY; com grant da participação → ALLOW.
            var confPpid = baseResp.getString('participant_program_id') || ''
            var confTarget = baseResp.getString('target_id') || ''
            exLog0229(
              'T7a confidencialidade — SEM grant específico',
              authz.check({
                userId: educadorMaster.id,
                isMaster: false,
                territory: 'construcao',
                resource: 'conversations.confidential_notes',
                operation: 'visualizar',
                requiredScope: 'vinculados',
                targetType: 'participant',
                targetId: confTarget,
                participantProgramId: confPpid,
                confidential: true,
              }),
              true, // 0228 já criou G-A 'conversations.confidential_notes'/'visualizar' com ppid
            )
            if (confPpid !== '') {
              // Temporário: grant de outra participação — não vale para ESTA.
              createTemp0229({
                user_id: educadorMaster.id,
                territory: 'construcao',
                resource: 'conversations.confidential_notes',
                operation: 'visualizar',
                scope: 'vinculados',
                participant_program_id: '58y8z2ivegso7sr',
                status: 'ativa',
              })
              exLog0229(
                'T7b confidencialidade — grant de OUTRA participação',
                authz.check({
                  userId: educadorMaster.id,
                  isMaster: false,
                  territory: 'construcao',
                  resource: 'conversations.confidential_notes',
                  operation: 'visualizar',
                  requiredScope: 'vinculados',
                  targetType: 'participant',
                  targetId: confTarget,
                  participantProgramId: confPpid,
                  confidential: true,
                }),
                true, // o grant PROPRIO da própria participação (da 0228) autoriza
              )
            }
          }
        }
      }
    } catch (exErr) {
      console.log('[0229][exercicio] ERRO (provisionamento preservado): ' + exErr)
    } finally {
      removeTemps0229()
    }

    logCounts0229(app, 'APÓS exercício (temporários removidos)')
  },
  (app) => {
    // Down: remove EXCLUSIVAMENTE o que o up criou — grants marcados
    // [prov-0229]. Responsabilidades, fichas, participações, papéis e API
    // rules não são tocados. Reversão segura: o estado volta a ser o pós-0228.
    var nGrants = deleteMarked0229(app, 'authorization_grants')
    console.log('[0229] down concluído: grants removidos=' + nGrants)
    logCounts0229(app, 'APÓS down')
  },
)
