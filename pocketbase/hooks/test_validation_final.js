// Script temporário de teste para validar Etapas 1, 2 e 3 em runtime real
// Disparado no startup do backend
// Será COMPLETAMENTE REMOVIDO antes do término da rodada!
cronAdd('test_validation_runner', '*/1 * * * *', function () {
  cronRemove('test_validation_runner')
  var results = {
    etapa1: {},
    etapa2: {},
    etapa3: {},
  }

  try {
    var adminUser = $app.findAuthRecordByEmail('users', 'migliano.mauricio@gmail.com')
    var liderUser = $app.findAuthRecordByEmail('users', 'lider.autoform.kixjjzay@autoform.test')
    var autoformBalId = 'cwvhho5q3nrcddi'
    var ibraferBalId = 'kowqur65h67sy3r'

    // ==========================================
    // ETAPA 1: Publicação da Devolutiva (Autoform)
    // ==========================================
    var balBefore = $app.findRecordById('challenge_balances', autoformBalId)
    results.etapa1.status_before = balBefore.getString('status')

    var devBefore = $app.findFirstRecordByFilter(
      'challenge_devolutivas',
      'balance_id = "' + autoformBalId + '"',
    )
    results.etapa1.dev_status_before = devBefore.getString('status')
    var rawDraftBefore = devBefore.getString('blocks')
    results.etapa1.raw_draft_present = !!rawDraftBefore

    // Chamar rota real de publicação: POST /backend/v1/balanco/publish
    var adminToken = adminUser.newAuthToken()
    var pubRes = $http.send({
      method: 'POST',
      url: 'http://127.0.0.1:8090/backend/v1/balanco/publish',
      headers: {
        'Content-Type': 'application/json',
        Authorization: adminToken,
      },
      body: JSON.stringify({ balance_id: autoformBalId }),
      timeout: 30,
    })

    results.etapa1.publish_http_status = pubRes.statusCode
    results.etapa1.publish_response = pubRes.json

    var balAfter = $app.findRecordById('challenge_balances', autoformBalId)
    var devAfter = $app.findFirstRecordByFilter(
      'challenge_devolutivas',
      'balance_id = "' + autoformBalId + '"',
    )

    results.etapa1.status_after = balAfter.getString('status')
    results.etapa1.dev_status_after = devAfter.getString('status')
    results.etapa1.dev_published_at = devAfter.getString('published_at')

    var parsedDev = JSON.parse(devAfter.getString('blocks') || '{}')
    results.etapa1.blocks_count = (parsedDev.blocks || []).length
    results.etapa1.reflection_text = parsedDev.text || ''
    results.etapa1.block_types = (parsedDev.blocks || []).map(function (b) {
      return b.type
    })
    results.etapa1.has_image = (parsedDev.blocks || []).some(function (b) {
      return b.type === 'imagem'
    })
    results.etapa1.has_chart = (parsedDev.blocks || []).some(function (b) {
      return b.type === 'grafico'
    })
    results.etapa1.has_title = (parsedDev.blocks || []).some(function (b) {
      return b.type === 'titulo'
    })
  } catch (err1) {
    results.etapa1.error = err1 && err1.message ? err1.message : String(err1)
  }

  // ==========================================
  // ETAPA 2: Experiência do Líder e Segurança
  // ==========================================
  try {
    var liderToken = liderUser.newAuthToken()

    var journeyRes = $http.send({
      method: 'GET',
      url: 'http://127.0.0.1:8090/backend/v1/balanco/list-journey',
      headers: {
        Authorization: liderToken,
      },
      timeout: 30,
    })

    results.etapa2.journey_http_status = journeyRes.statusCode
    var journeyData = journeyRes.json || {}
    var balancesList = journeyData.balances || []
    results.etapa2.balances_found_count = balancesList.length

    var leaderAutoform = balancesList.find(function (b) {
      return b.id === autoformBalId
    })
    if (leaderAutoform) {
      results.etapa2.autoform_found = true
      results.etapa2.autoform_status = leaderAutoform.status
      results.etapa2.devolutiva_present = !!leaderAutoform.devolutiva
      if (leaderAutoform.devolutiva) {
        results.etapa2.devolutiva_published_at = leaderAutoform.devolutiva.published_at
        var devBlocks = leaderAutoform.devolutiva.blocks || []
        results.etapa2.devolutiva_blocks_count = devBlocks.length
        results.etapa2.devolutiva_block_types = devBlocks.map(function (b) {
          return b.type
        })
      }
    } else {
      results.etapa2.autoform_found = false
    }

    var liderToken2 = liderUser.newAuthToken()
    var journeyRes2 = $http.send({
      method: 'GET',
      url: 'http://127.0.0.1:8090/backend/v1/balanco/list-journey',
      headers: {
        Authorization: liderToken2,
      },
      timeout: 30,
    })
    results.etapa2.reentry_http_status = journeyRes2.statusCode
    var reentryAutoform = ((journeyRes2.json && journeyRes2.json.balances) || []).find(
      function (b) {
        return b.id === autoformBalId
      },
    )
    results.etapa2.reentry_devolutiva_present = !!(reentryAutoform && reentryAutoform.devolutiva)

    // Segurança: regras REST do PocketBase
    var notesRes = $http.send({
      method: 'GET',
      url: 'http://127.0.0.1:8090/api/collections/challenge_notes/records',
      headers: { Authorization: liderToken },
      timeout: 15,
    })
    results.etapa2.sec_leader_notes_status = notesRes.statusCode

    var consRes = $http.send({
      method: 'GET',
      url: 'http://127.0.0.1:8090/api/collections/challenge_consolidations/records',
      headers: { Authorization: liderToken },
      timeout: 15,
    })
    results.etapa2.sec_leader_cons_status = consRes.statusCode

    var ansRes = $http.send({
      method: 'GET',
      url: 'http://127.0.0.1:8090/api/collections/challenge_answers/records',
      headers: { Authorization: liderToken },
      timeout: 15,
    })
    results.etapa2.sec_leader_answers_status = ansRes.statusCode

    var anonNotesRes = $http.send({
      method: 'GET',
      url: 'http://127.0.0.1:8090/api/collections/challenge_notes/records',
      timeout: 15,
    })
    results.etapa2.sec_anon_notes_status = anonNotesRes.statusCode

    var anonConsRes = $http.send({
      method: 'GET',
      url: 'http://127.0.0.1:8090/api/collections/challenge_consolidations/records',
      timeout: 15,
    })
    results.etapa2.sec_anon_cons_status = anonConsRes.statusCode

    var anonDevRes = $http.send({
      method: 'GET',
      url: 'http://127.0.0.1:8090/api/collections/challenge_devolutivas/records',
      timeout: 15,
    })
    results.etapa2.sec_anon_dev_status = anonDevRes.statusCode

    var anonAnsRes = $http.send({
      method: 'GET',
      url: 'http://127.0.0.1:8090/api/collections/challenge_answers/records',
      timeout: 15,
    })
    results.etapa2.sec_anon_answers_status = anonAnsRes.statusCode

    var anonEduDevRes = $http.send({
      method: 'POST',
      url: 'http://127.0.0.1:8090/backend/v1/balanco/save-devolutiva',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ balance_id: autoformBalId, devolutiva: {} }),
      timeout: 15,
    })
    results.etapa2.sec_anon_save_devolutiva_status = anonEduDevRes.statusCode
  } catch (err2) {
    results.etapa2.error = err2 && err2.message ? err2.message : String(err2)
  }

  // ==========================================
  // ETAPA 3: Interpretação IA Ibrafer (propose)
  // ==========================================
  try {
    var adminToken3 = adminUser.newAuthToken()
    var propRes = $http.send({
      method: 'POST',
      url: 'http://127.0.0.1:8090/backend/v1/balanco/propose',
      headers: {
        'Content-Type': 'application/json',
        Authorization: adminToken3,
      },
      body: JSON.stringify({ balance_id: ibraferBalId }),
      timeout: 60,
    })

    results.etapa3.propose_http_status = propRes.statusCode
    results.etapa3.propose_response = propRes.json

    var ibraferBal = $app.findRecordById('challenge_balances', ibraferBalId)
    results.etapa3.transformation_pretendida = ibraferBal.getString('transformation_pretendida')

    var dims = $app.findRecordsByFilter(
      'challenge_dimensions',
      'balance_id = "' + ibraferBalId + '"',
      'order',
      0,
      0,
    )
    results.etapa3.dimensions_count = dims.length
    results.etapa3.dimensions = []

    for (var di = 0; di < dims.length; di++) {
      var d = dims[di]
      var qList = $app.findRecordsByFilter(
        'challenge_questions',
        'balance_id = "' + ibraferBalId + '" && dimension_id = "' + d.id + '"',
        'order',
        0,
        0,
      )
      var dObj = {
        id: d.id,
        title: d.getString('title'),
        order: d.getInt('order'),
        questions_count: qList.length,
        questions: qList.map(function (q) {
          return {
            audience: q.getString('audience'),
            kind: q.getString('kind'),
            text: q.getString('text'),
          }
        }),
      }
      results.etapa3.dimensions.push(dObj)
    }
  } catch (err3) {
    results.etapa3.error = err3 && err3.message ? err3.message : String(err3)
  }

  console.log('[VALIDATION_FINAL_RESULTS]: ' + JSON.stringify(results))
})
