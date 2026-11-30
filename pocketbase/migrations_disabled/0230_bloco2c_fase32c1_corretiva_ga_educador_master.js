/// <reference path="../pb_data/types.d.ts" />

// =============================================================================
// [APOSENTADA — NÃO EXECUTAR] Fase 3.2c.1 — CORRETIVA da pendência 1 (Bloco 2C).
//
// Movida verbatim de pocketbase/migrations/ nesta rodada (decisão institucional
// do usuário, 2026-11-30): a cadeia corretiva 0229–0232 foi APOSENTADA porque a
// premissa que motivou a intervenção (540 G-A faltantes do educador-Master
// Mauricio M.) foi REFUTADA pela reconciliação integral do live — Mauricio M.
// JÁ TEM grants G-A [prov-0228] em todas as suas participações. Os registros
// das migrações já aplicadas (0229, 0230, 0231 na tabela _migrations) são
// preservados: nada foi editado, apagado ou reexecutado.
// =============================================================================

var PROV_MARKER_0230 = '[prov-0230]'
var EDUCADOR_MASTER_ID = 'pt33guxnk039xrr' // Mauricio M. (reconfirmado no live)

// Mesmos 18 pares resource/operation da 0228 (G-A).
var GRANT_SPECS_0230 = [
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

function logCounts0230(app, label) {
  try {
    console.log(
      '[0230] ' +
        label +
        ': responsibility_assignments=' +
        app.countRecords('responsibility_assignments') +
        ' authorization_grants=' +
        app.countRecords('authorization_grants'),
    )
  } catch (e) {
    console.log('[0230] contagens ' + label + ' falhou: ' + e)
  }
}

function findFirst0230(app, col, filter) {
  var rows = app.findRecordsByFilter(col, filter, '', 1, 0)
  return rows.length > 0 ? rows[0] : null
}

function recordExists0230(app, col, filter) {
  return app.findRecordsByFilter(col, filter, '', 1, 0).length > 0
}

function idExists0230(app, col, id) {
  try {
    app.findRecordById(col, id)
    return true
  } catch (_) {
    return false
  }
}

function deleteMarked0230(app, col) {
  var n = 0
  var rows = []
  try {
    rows = app.findRecordsByFilter(col, 'notes ~ "' + PROV_MARKER_0230 + '"', '', 1000, 0)
  } catch (_) {
    return 0
  }
  for (var i = 0; i < rows.length; i++) {
    try {
      app.delete(rows[i])
      n++
    } catch (e) {
      console.log('[0230] falha ao remover ' + col + '/' + rows[i].id + ' — ' + e)
    }
  }
  return n
}

migrate(
  (app) => {
    logCounts0230(app, 'ANTES')

    // ---------- 0. limpeza de resíduos de execuções anteriores ----------
    var removed = deleteMarked0230(app, 'authorization_grants')
    if (removed > 0) console.log('[0230] resíduos anteriores removidos: ' + removed)

    // ---------- 1. identidade real (nenhum id presumido) ----------
    var educadorMaster = null
    try {
      educadorMaster = findFirst0230(app, 'users', "id = '" + EDUCADOR_MASTER_ID + "'")
    } catch (_) {}
    if (!educadorMaster) {
      console.log(
        '[0230] AVISO: educador-Master ' +
          EDUCADOR_MASTER_ID +
          ' não encontrado — pendência 1 NÃO resolvida',
      )
      logCounts0230(app, 'APÓS (sem alvo)')
      return
    }

    // grantor = o usuário role=admin (Master Migliano), mesmo padrão da 0228
    var grantorId = ''
    try {
      var grantor = findFirst0230(app, 'users', "role = 'admin'")
      if (grantor) grantorId = grantor.id
    } catch (_) {}
    if (grantorId === '') grantorId = educadorMaster.id

    // ---------- 2. pendência 1: G-A faltantes da carteira do educador-Master ----------
    var resps = []
    try {
      resps = app.findRecordsByFilter(
        'responsibility_assignments',
        "user_id = '" +
          EDUCADOR_MASTER_ID +
          "' && responsibility_type = 'educador' && status = 'ativa'",
        'created',
        100,
        0,
      )
    } catch (e) {
      console.log('[0230] falha ao listar responsabilidades — ' + e)
    }
    console.log(
      '[0230] responsabilidades educador ativas de ' + EDUCADOR_MASTER_ID + ': ' + resps.length,
    )

    var agCol = app.findCollectionByNameOrId('authorization_grants')
    var nCriados = 0
    var nJaTinham = 0
    var nPuladas = 0
    for (var i = 0; i < resps.length; i++) {
      var resp = resps[i]
      var ppid = resp.getString('participant_program_id') || ''
      var targetId = resp.getString('target_id') || ''
      if (ppid === '' || !idExists0230(app, 'participant_programs', ppid)) {
        console.log('[0230] resp ' + resp.id + ': participant_program_id inválido — PULADA')
        nPuladas++
        continue
      }
      if (!idExists0230(app, 'participants', targetId)) {
        console.log('[0230] resp ' + resp.id + ': target_id inválido — PULADA')
        nPuladas++
        continue
      }
      for (var s = 0; s < GRANT_SPECS_0230.length; s++) {
        var resource = GRANT_SPECS_0230[s][0]
        var operation = GRANT_SPECS_0230[s][1]
        var dedup =
          'user_id = "' +
          EDUCADOR_MASTER_ID +
          '" && territory = "construcao" && resource = "' +
          resource +
          '" && operation = "' +
          operation +
          '" && scope = "vinculados" && participant_program_id = "' +
          ppid +
          '" && status = "ativa"'
        if (recordExists0230(app, 'authorization_grants', dedup)) {
          nJaTinham++
          continue
        }
        var g = new Record(agCol)
        g.set('user_id', EDUCADOR_MASTER_ID)
        g.set('territory', 'construcao')
        g.set('resource', resource)
        g.set('operation', operation)
        g.set('scope', 'vinculados')
        g.set('responsibility_id', resp.id)
        g.set('participant_program_id', ppid)
        g.set('status', 'ativa')
        if (grantorId !== '') g.set('granted_by', grantorId)
        g.set(
          'notes',
          PROV_MARKER_0230 + ' mig 0230 — G-A pendência 1 (responsabilidade ' + resp.id + ')',
        )
        app.save(g)
        nCriados++
      }
    }
    console.log(
      '[0230] Pendência 1: G-A criados=' +
        nCriados +
        ' já existentes (dedupe)=' +
        nJaTinham +
        ' resp puladas=' +
        nPuladas +
        ' de ' +
        resps.length,
    )

    logCounts0230(app, 'APÓS pendência 1')

    // ---------- 3. exercício leve do mecanismo (temporários removidos no fim) ----------
    var tempIds = []
    function createTemp0230(fieldsObj) {
      var col = app.findCollectionByNameOrId('authorization_grants')
      var r = new Record(col)
      for (var key in fieldsObj) r.set(key, fieldsObj[key])
      r.set(
        'notes',
        PROV_MARKER_0230 + ' mig 0230 — TEMPORÁRIO de exercício (removido no fim do up)',
      )
      app.save(r)
      tempIds.push(r.id)
      return r
    }
    function removeTemps0230() {
      for (var t = 0; t < tempIds.length; t++) {
        try {
          app.delete(app.findRecordById('authorization_grants', tempIds[t]))
        } catch (e) {
          console.log('[0230][exercicio] falha ao remover temporário — ' + e)
        }
      }
      tempIds = []
    }
    function exLog0230(nome, result, esperadoAllow) {
      var got = result.allowed ? 'ALLOW' : 'DENY'
      var ok = result.allowed === esperadoAllow ? 'OK' : 'FALHOU'
      console.log(
        '[0230][exercicio] ' +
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
          '[0230][exercicio] PULADO — setupAuthorizationCore indisponível no contexto da migração (prova estrutural fica nos hooks)',
        )
      } else if (typeof $app === 'undefined') {
        console.log('[0230][exercicio] PULADO — $app indisponível no contexto da migração')
      } else {
        var authz = setupAuthorizationCore()

        // T5 — negação por padrão (usuário sem nenhum registro).
        exLog0230(
          'T5 negação por padrão (usuário sem registros)',
          authz.check({
            userId: 'usuario-sem-registros-0230',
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

        if (resps.length > 0) {
          var base = resps[0]
          var basePpid = base.getString('participant_program_id') || ''
          var baseTarget = base.getString('target_id') || ''

          // T1 — educador-Master (isMaster=false) na própria carteira.
          exLog0230(
            'T1 educador-Master (isMaster=false) na própria carteira',
            authz.check({
              userId: EDUCADOR_MASTER_ID,
              isMaster: false,
              territory: 'construcao',
              resource: 'participants',
              operation: 'visualizar',
              requiredScope: 'vinculados',
              targetType: 'participant',
              targetId: baseTarget,
              participantProgramId: basePpid,
              confidential: false,
            }),
            true,
          )

          // T3 — operação não concedida (administrar).
          exLog0230(
            'T3 operação não concedida (administrar)',
            authz.check({
              userId: EDUCADOR_MASTER_ID,
              isMaster: false,
              territory: 'construcao',
              resource: 'participants',
              operation: 'administrar',
              requiredScope: 'vinculados',
              targetType: 'participant',
              targetId: baseTarget,
              participantProgramId: basePpid,
              confidential: false,
            }),
            false,
          )
        }

        // T2b — coeducador Migliano (isMaster=false) na participação IBRAFER.
        var coResp = null
        try {
          coResp = findFirst0230(
            app,
            'responsibility_assignments',
            "user_id = 'ur6iutdvifla85g' && responsibility_type = 'coeducador' && status = 'ativa'",
          )
        } catch (_) {}
        if (coResp) {
          exLog0230(
            'T2b coeducador Migliano (isMaster=false) na participação IBRAFER',
            authz.check({
              userId: 'ur6iutdvifla85g',
              isMaster: false,
              territory: 'construcao',
              resource: 'participants',
              operation: 'visualizar',
              requiredScope: 'vinculados',
              targetType: 'participant',
              targetId: coResp.getString('target_id') || '',
              participantProgramId: coResp.getString('participant_program_id') || '',
              confidential: false,
            }),
            true,
          )
        } else {
          console.log('[0230][exercicio] T2b PULADO — coeducador não encontrado')
        }
      }
    } catch (exErr) {
      console.log('[0230][exercicio] ERRO (provisionamento preservado): ' + exErr)
    } finally {
      removeTemps0230()
    }

    logCounts0230(app, 'APÓS exercício (temporários removidos)')
  },
  (app) => {
    // Down: remove EXCLUSIVAMENTE os grants marcados [prov-0230]. Responsabilidades,
    // grants [prov-0228], fichas, participações, papéis e API rules não são tocados.
    // Reversão segura: o estado volta a ser o pós-0228/0229.
    var nGrants = deleteMarked0230(app, 'authorization_grants')
    console.log('[0230] down concluído: grants removidos=' + nGrants)
    logCounts0230(app, 'APÓS down')
  },
)
