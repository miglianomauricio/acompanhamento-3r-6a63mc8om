/// <reference path="../pb_data/types.d.ts" />

// =============================================================================
// Fase 3.2c.1 — ENCERRAMENTO: G-C PRÓPRIO DO PARTICIPANTE PARA
// journey/activity (Bloco 2C, projeto Acompanhamento 3R).
//
// Partida: v0.0.297, commit 438a17c. Cadeia corretiva 0229–0232 APOSENTADA
// (decisão institucional 2026-11-30; registros em _migrations preservados;
// arquivos em pocketbase/migrations_disabled/ com a 0232 intocada). A premissa
// dos 540 G-A foi refutada — nada aqui recria grants G-A.
//
// O QUE O UP FAZ (estratégia de pós-condições da Doc. 18):
//   Cria, PARA CADA FICHA DE PARTICIPANTE COM CONTA (user_id != '' e usuário
//   existente), EXATAMENTE UM grant de contexto:
//     territory = 'construcao', resource = 'participants',
//     operation = 'atualizar', scope = 'proprio',
//     participant_program_id = a PRÓPRIA participação ativa única da ficha
//     (vazio quando 0 ou >1 participações ativas — o mecanismo de menor
//     privilégio da rota já restringe por construção).
//   Este grant autoriza ESPECIFICAMENTE o registro de atividade do próprio
//   participante em last_active_at pela rota server-side
//   POST /backend/v1/journey/activity — NÃO é atualização cadastral genérica:
//   a rota só toca esse campo por construção (hook journey_educator_activity.js),
//   e o grant de contexto registra exatamente esse escopo.
//
// SEGURANÇA (Doc. 18):
//   - PRÉ-CONDIÇÃO: contagem de grants [prov-0233] existentes deve ser 0;
//     qualquer resíduo → throw → transação abortada, live intocado.
//   - PÓS-CONDIÇÃO: contagem final deve ser exatamente a esperada (fichas
//     válidas); divergência → throw → rollback completo.
//   - SELO: app_settings key 'mig_0233_selo_execucao' com data e contagens.
//   - NÃO toca API rules, users, participants, participações, responsabili-
//     dades, G-A existentes, gates, hooks ou AUTHZ_ENABLED (permanece false).
// =============================================================================

var PROV_MARKER_0233 = '[prov-0233]'
var SELO_KEY_0233 = 'mig_0233_selo_execucao'

function count0233(app, col, filter) {
  return app.findRecordsByFilter(col, filter, '', 1000, 0).length
}

function userExists0233(app, id) {
  try {
    app.findRecordById('users', id)
    return true
  } catch (_) {
    return false
  }
}

function uniqueOwnParticipation0233(app, fichaId) {
  var own = app.findRecordsByFilter(
    'participant_programs',
    "status = 'ativo' && participant_id = '" + fichaId + "'",
    'created',
    2,
    0,
  )
  return own.length === 1 ? own[0].id : ''
}

migrate(
  (app) => {
    // ---------- PRÉ-CONDIÇÃO: nenhum resíduo [prov-0233] ----------
    var pre = count0233(app, 'authorization_grants', 'notes ~ "' + PROV_MARKER_0233 + '"')
    if (pre !== 0) {
      throw new Error(
        '[0233] PRÉ-CONDIÇÃO FALHOU: esperado 0 grants "' +
          PROV_MARKER_0233 +
          '", encontrado ' +
          pre +
          ' — transação abortada, live intocado.',
      )
    }

    // ---------- fichas elegíveis: participantes com conta ----------
    var fichas = app.findRecordsByFilter('participants', "user_id != ''", 'created', 1000, 0)
    var elegiveis = []
    for (var f = 0; f < fichas.length; f++) {
      var ficha = fichas[f]
      var uid = ficha.getString('user_id') || ''
      if (uid === '' || !userExists0233(app, uid)) {
        console.log('[0233] ficha ' + ficha.id + ': user_id vazio/inexistente — SEM G-C (H2)')
        continue
      }
      elegiveis.push({ fichaId: ficha.id, userId: uid })
    }
    var esperado = elegiveis.length

    // ---------- criação (idempotente por dedup; índice único da 0228 protege) ----------
    var agCol = app.findCollectionByNameOrId('authorization_grants')
    var master = null
    try {
      master = app.findRecordsByFilter('users', "role = 'admin'", '', 1, 0)[0] || null
    } catch (_) {}
    var masterId = master ? master.id : ''

    var criados = 0
    for (var i = 0; i < elegiveis.length; i++) {
      var el = elegiveis[i]
      var ownPpid = uniqueOwnParticipation0233(app, el.fichaId)
      var dedup =
        'user_id = "' +
        el.userId +
        '" && territory = "construcao" && resource = "participants" && operation = "atualizar" && scope = "proprio" && participant_program_id = "' +
        ownPpid +
        '" && status = "ativa"'
      if (app.findRecordsByFilter('authorization_grants', dedup, '', 1, 0).length > 0) continue
      var g = new Record(agCol)
      g.set('user_id', el.userId)
      g.set('territory', 'construcao')
      g.set('resource', 'participants')
      g.set('operation', 'atualizar')
      g.set('scope', 'proprio')
      if (ownPpid !== '') g.set('participant_program_id', ownPpid)
      g.set('status', 'ativa')
      if (masterId !== '' && masterId !== el.userId) g.set('granted_by', masterId)
      g.set(
        'notes',
        PROV_MARKER_0233 +
          ' mig 0233 — G-C próprio participante: last_active_at via POST /backend/v1/journey/activity (ficha ' +
          el.fichaId +
          ')',
      )
      app.save(g)
      criados++
    }

    // ---------- PÓS-CONDIÇÃO ----------
    var pos = count0233(app, 'authorization_grants', 'notes ~ "' + PROV_MARKER_0233 + '"')
    if (pos !== esperado) {
      throw new Error(
        '[0233] PÓS-CONDIÇÃO FALHOU: esperado ' +
          esperado +
          ' grants [prov-0233], encontrado ' +
          pos +
          ' (criados nesta execução: ' +
          criados +
          ') — transação abortada, live intocado.',
      )
    }

    // ---------- SELO em app_settings ----------
    var seloCol = app.findCollectionByNameOrId('app_settings')
    var selo = new Record(seloCol)
    selo.set('key', SELO_KEY_0233)
    selo.set(
      'value',
      'up executado; fichas elegíveis=' +
        esperado +
        '; grants [prov-0233] criados=' +
        criados +
        '; pós-contagem=' +
        pos,
    )
    app.save(selo)

    console.log('[0233] OK: fichas elegíveis=' + esperado + ' criados=' + criados)
  },
  (app) => {
    // Down: remove EXCLUSIVAMENTE os grants marcados [prov-0233] e o selo.
    var rows = app.findRecordsByFilter(
      'authorization_grants',
      'notes ~ "' + PROV_MARKER_0233 + '"',
      '',
      1000,
      0,
    )
    var n = 0
    for (var i = 0; i < rows.length; i++) {
      try {
        app.delete(rows[i])
        n++
      } catch (e) {
        console.log('[0233] down: falha ao remover grant ' + rows[i].id + ' — ' + e)
      }
    }
    try {
      var selos = app.findRecordsByFilter('app_settings', 'key = "' + SELO_KEY_0233 + '"', '', 1, 0)
      for (var s = 0; s < selos.length; s++) app.delete(selos[s])
    } catch (e) {
      console.log('[0233] down: selo — ' + e)
    }
    console.log('[0233] down concluído: grants removidos=' + n)
  },
)
