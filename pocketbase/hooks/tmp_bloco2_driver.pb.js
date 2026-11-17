/// <reference path="../pb_data/types.d.ts" />
// TEMPORÁRIO (apagar após a validação) — driver do ciclo Bloco 2. Dispara cada
// fase por app_settings (gatilho: update do registro-chave), executa tudo via
// ROTAS HTTP REAIS do módulo ($http.send loopback) e grava o resultado em
// app_settings (mesmo mecanismo da validação E2E do Balanço). NÃO é parte do
// app; arquivo deletado após a validação.
cronAdd('tmp_bloco2_validation', '0 0 1 1 *', () => {
  var out = { phase: 'idle', steps: [] }
  try {
    var key = null
    try {
      key = $app.findFirstRecordByFilter('app_settings', 'key = "run_bloco2_e2e"')
    } catch (_) {
      key = null
    }
    if (!key) return
    var cmd = ''
    try {
      cmd = String(JSON.parse(key.getString('value')).cmd || '')
    } catch (_) {
      cmd = ''
    }
    if (!cmd) return

    // reset imediato (idempotência): evita reprocesso no próximo tick
    key.set('value', JSON.stringify({ cmd: 'consumed', at: new Date().toISOString() }))
    $app.save(key)

    function logStep(name, data) {
      out.steps.push({ name: name, data: data })
      console.log('[tmp-bloco2] step=' + name + ' ' + JSON.stringify(data))
    }

    var base = ($os.getenv('PB_INSTANCE_URL') || 'http://127.0.0.1:8090')
    var gate = 'blc2-w9xT4kR7'

    function findAppByTitle(t) {
      try {
        return $app.findFirstRecordByFilter('structured_applications', 'title ~ "' + t + '"')
      } catch (_) {
        return null
      }
    }

    function makeWav() {
      var sampleRate = 8000
      var numSamples = 40
      var dataSize = numSamples * 2
      var bytes = []
      function wstr(s) {
        for (var i = 0; i < s.length; i++) bytes.push(s.charCodeAt(i))
      }
      function u32(v) {
        bytes.push(v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >> 24) & 255)
      }
      function u16(v) {
        bytes.push(v & 255, (v >> 8) & 255)
      }
      wstr('RIFF')
      u32(36 + dataSize)
      wstr('WAVE')
      wstr('fmt ')
      u32(16)
      u16(1)
      u16(1)
      u32(sampleRate)
      u32(sampleRate * 2)
      u16(2)
      u16(16)
      wstr('data')
      u32(dataSize)
      for (var i = 0; i < numSamples; i++) {
        var v = Math.round(Math.abs(Math.sin((i / sampleRate) * 440 * 2 * Math.PI)) * 100)
        u16(v)
      }
      var s = ''
      for (var k = 0; k < bytes.length; k++) s += String.fromCharCode(bytes[k])
      return s
    }

    function multipart(fields, files) {
      var b = '----tmpbloco2b' + Math.floor(Math.random() * 1000000)
      var body = ''
      for (var i = 0; i < fields.length; i++) {
        body += '--' + b + '\r\n'
        body += 'Content-Disposition: form-data; name="' + fields[i].name + '"\r\n\r\n'
        body += fields[i].value + '\r\n'
      }
      for (var j = 0; j < files.length; j++) {
        body += '--' + b + '\r\n'
        body += 'Content-Disposition: form-data; name="' + files[j].name + '"; filename="' + files[j].filename + '"\r\n'
        body += 'Content-Type: ' + files[j].type + '\r\n\r\n'
        body += files[j].data + '\r\n'
      }
      body += '\r\n--' + b + '--\r\n'
      return { ct: 'multipart/form-data; boundary=' + b, body: body }
    }

    var answerSpecs = [
      { order: 1, value: 'Gestor da Area X', audio: false },
      { order: 2, value: 'Sim', audio: false },
      { order: 3, value: 'Fato evidencia: entregamos os 3 entregaveis do trimestre.', audio: true },
      { order: 4, value: 'Parcialmente', audio: false },
      { order: 5, value: 'Parcialmente', audio: false },
      { order: 6, value: 'Processos evidenciados: compras e producao organizados.', audio: false },
      { order: 7, value: 'Aumentou', audio: false },
      { order: 8, value: 'Fato de autonomia: squad decidiu o roteiro sozinha.', audio: false },
      { order: 9, value: 'Riquezas: saude da equipe e caixa positivo.', audio: false },
    ]

    out.phase = 'run'
    logStep('start', { cmd: cmd, base: base })

    // ---------- FASE 1: educador cria e ativa a aplicação (API de records) ----------
    if (cmd === 'all') {
      out.phase = 'fase1'
      var ed = $app.findAuthRecordByEmail('users', 'migliano.mauricio@gmail.com')
      var instr = $app.findFirstRecordByFilter(
        'structured_instruments',
        'status = "publicado"',
      )
      var mkHeaders = { Authorization: ed.newAuthToken(), 'Content-Type': 'application/json' }
      var createBody = JSON.stringify({
        instrument_id: instr.id,
        company_id: 'a4u49o3n5td3emg',
        title: 'Validação runtime Bloco 2 (a apagar)',
        ciclo_periodo: 'Validação runtime Bloco 2',
        status: 'rascunho',
        instrument_version: 0,
        created_by: ed.id,
      })
      var created = $http.send({
        url: base + '/api/collections/structured_applications/records',
        method: 'POST',
        headers: mkHeaders,
        body: createBody,
      })
      if (created.statusCode >= 400) {
        throw new Error('fase1 create: HTTP ' + created.statusCode + ' ' + JSON.stringify(created).slice(0, 400))
      }
      var appId = created.json.id
      logStep('fase1_criada', { id: appId, status: created.json.status, instrumento: instr.getString('title') })

      var actBody = JSON.stringify({
        status: 'coleta_aberta',
        instrument_version: instr.getInt('current_version'),
        access_token: 'sap_' + (function () {
          var chars = 'abcdefghijklmnopqrstuvwxyz0123456789'
          var s = ''
          for (var i = 0; i < 24; i++) s += chars.charAt(Math.floor(Math.random() * chars.length))
          return s
        })(),
        opened_at: new Date().toISOString(),
      })
      var act = $http.send({
        url: base + '/api/collections/structured_applications/records/' + appId,
        method: 'PATCH',
        headers: mkHeaders,
        body: actBody,
      })
      if (act.statusCode >= 400) {
        throw new Error('fase1 patch: HTTP ' + act.statusCode + ' ' + JSON.stringify(act).slice(0, 400))
      }
      var appToken = act.json.access_token
      logStep('fase1_ativada', { id: appId, token: appToken, version: act.json.instrument_version })
    }

    var appId2 = findAppByTitle('Validação runtime Bloco 2').id
    var appToken2 = findAppByTitle('Validação runtime Bloco 2').getString('access_token')

    // ---------- FASE 2: duas participações via rotas públicas reais ----------
    if (cmd === 'all' || cmd === 'participate') {
      out.phase = 'fase2'
      for (var n = 0; n < 2; n++) {
        var sInfo = {}
        var startRes = $http.send({
          url: base + '/backend/v1/structured/apply/' + appToken2 + '/start',
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ session_token: '' }),
        })
        if (startRes.statusCode >= 400) {
          throw new Error('fase2 sessao ' + (n + 1) + ' start: HTTP ' + startRes.statusCode + ' ' + JSON.stringify(startRes).slice(0, 300))
        }
        var sTok = startRes.json.session_token
        sInfo.participation_id = startRes.json.participation_id
        sInfo.session_token = sTok
        sInfo.respostas = 0
        sInfo.audios = 0

        for (var ai = 0; ai < answerSpecs.length; ai++) {
          var spec = answerSpecs[ai]
          var fields = [
            { name: 'session_token', value: sTok },
            { name: 'question_order', value: String(spec.order) },
            { name: 'value_text', value: spec.value },
          ]
          var files = []
          if (spec.audio) {
            files.push({ name: 'audio_file', filename: 'resposta-participacao-' + (n + 1) + '.wav', type: 'audio/wav', data: makeWav() })
          }
          var mp = multipart(fields, files)
          var ansRes = $http.send({
            url: base + '/backend/v1/structured/apply/' + appToken2 + '/answers',
            method: 'POST',
            headers: { 'Content-Type': mp.ct },
            body: mp.body,
          })
          if (ansRes.statusCode >= 400) {
            throw new Error('fase2 sessao ' + (n + 1) + ' q' + spec.order + ': HTTP ' + ansRes.statusCode + ' ' + JSON.stringify(ansRes).slice(0, 300))
          }
          sInfo.respostas++
          if (spec.audio) sInfo.audios = 1
        }

        var compRes = $http.send({
          url: base + '/backend/v1/structured/apply/' + appToken2 + '/complete',
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ session_token: sTok }),
        })
        if (compRes.statusCode >= 400) {
          throw new Error('fase2 sessao ' + (n + 1) + ' complete: HTTP ' + compRes.statusCode + ' ' + JSON.stringify(compRes).slice(0, 300))
        }
        sInfo.complete = compRes.json

        var stRes = $http.send({
          url: base + '/backend/v1/structured/apply/' + appToken2 + '/state?session_token=' + sTok,
          method: 'GET',
        })
        var stList = stRes.json.answers || []
        sInfo.state_answers = stList.length
        sInfo.state_has_audio = false
        sInfo.state_audio_urls = []
        for (var li = 0; li < stList.length; li++) {
          if (stList[li].has_audio) sInfo.state_has_audio = true
          if (stList[li].audio_url) sInfo.state_audio_urls.push(stList[li].audio_url)
        }
        out.steps.push({ name: 'fase2_sessao_' + (n + 1), data: sInfo })
      }

      // isolamento cruzado: token da sessão 1 não traz respostas da sessão 2
      if (out.steps.length >= 2) {
        var tok1 = ''
        for (var si = 0; si < out.steps.length; si++) {
          if (out.steps[si].name === 'fase2_sessao_1') tok1 = out.steps[si].data.session_token
        }
        var st1 = $http.send({
          url: base + '/backend/v1/structured/apply/' + appToken2 + '/state?session_token=' + tok1,
          method: 'GET',
        })
        var a1 = st1.json.answers || []
        logStep('isolamento', {
          sessao1_respostas: a1.length,
          primeiro_valor: a1.length > 0 ? a1[0].value_text : null,
          primeira_ordem: a1.length > 0 ? a1[0].question_order : null,
        })
      }
    }

    // ---------- FASE 3: educador encerra a coleta; hook real confirma bloqueio ----------
    if (cmd === 'all' || cmd === 'close') {
      out.phase = 'fase3'
      var ed2 = $app.findAuthRecordByEmail('users', 'migliano.mauricio@gmail.com')
      var closeH = { Authorization: ed2.newAuthToken(), 'Content-Type': 'application/json' }
      var appRec = findAppByTitle('Validação runtime Bloco 2')
      var closeRes = $http.send({
        url: base + '/api/collections/structured_applications/records/' + appRec.id,
        method: 'PATCH',
        headers: closeH,
        application_id: appRec.id,
        body: JSON.stringify({ status: 'encerrada', closed_at: new Date().toISOString() }),
      })
      if (closeRes.statusCode >= 400) {
        throw new Error('fase3 close: HTTP ' + closeRes.statusCode + ' ' + JSON.stringify(closeRes).slice(0, 300))
      }
      logStep('fase3_encerrada', { id: appRec.id, status: closeRes.json.status, closed_at: closeRes.json.closed_at })

      var stPub = $http.send({
        url: base + '/backend/v1/structured/apply/' + appToken2,
        method: 'GET',
      })
      logStep('fase3_estado_publico', { status: stPub.statusCode, body: stPub.json })

      var stStart = $http.send({
        url: base + '/backend/v1/structured/apply/' + appToken2 + '/start',
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_token: '' }),
      })
      logStep('fase3_start_pos_encerramento', { status: stStart.statusCode })

      var stAns = $http.send({
        url: base + '/backend/v1/structured/apply/' + appToken2 + '/answers',
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_token: 'x', question_order: 1 }),
      })
      logStep('fase3_answers_pos_encerramento', { status: stAns.statusCode })
    }

    // ---------- FASE 4: remove o registro órfão "TESTE RUNTIME 0213" ----------
    if (cmd === 'all' || cmd === 'remove_orphan') {
      out.phase = 'fase4'
      var orphans = $app.findRecordsByFilter(
        'structured_applications',
        'title ~ "TESTE RUNTIME 0213"',
        'created',
        10,
        0,
      )
      var removedOrphans = []
      for (var ri = 0; ri < orphans.length; ri++) {
        removedOrphans.push({ id: orphans[ri].id, title: orphans[ri].getString('title') })
        $app.delete(orphans[ri])
      }
      logStep('fase4_orfaos_removidos', removedOrphans)
    }

    // ---------- FASE 5: limpeza de TODA a massa de teste desta validação ----------
    if (cmd === 'all' || cmd === 'cleanup') {
      out.phase = 'fase5'
      var testApps = $app.findRecordsByFilter(
        'structured_applications',
        'title ~ "Validação runtime Bloco 2"',
        'created',
        10,
        0,
      )
      var removedAll = { applications: [], participations: 0, answers: 0 }
      for (var ti = 0; ti < testApps.length; ti++) {
        var a = testApps[ti]
        removedAll.applications.push({ id: a.id, title: a.getString('title') })
        var parts = $app.findRecordsByFilter(
          'structured_participations',
          'application_id = "' + a.id + '"',
          'created',
          100,
          0,
        )
        for (var pj = 0; pj < parts.length; pj++) {
          var ans = $app.findRecordsByFilter(
            'structured_answers',
            'participation_id = "' + parts[pj].id + '"',
            'created',
            200,
            0,
          )
          for (var ak = 0; ak < ans.length; ak++) {
            $app.delete(ans[ak])
            removedAll.answers++
          }
          $app.delete(parts[pj])
          removedAll.participations++
        }
        $app.delete(a)
      }
      logStep('fase5_limpeza', removedAll)
    }

    out.phase = 'done'
    var setting = null
    try {
      setting = $app.findFirstRecordByFilter('app_settings', 'key = "bloco2_e2e_result"')
    } catch (_) {
      setting = null
    }
    if (!setting) {
      setting = new Record($app.findCollectionByNameOrId('app_settings'))
      setting.set('key', 'bloco2_e2e_result')
    }
    setting.set('value', JSON.stringify(out))
    $app.save(setting)
    console.log('[tmp-bloco2] DONE ' + JSON.stringify(out).slice(0, 3000))
  } catch (err) {
    out.phase = 'error'
    out.error = String(err)
    console.log('[tmp-bloco2] ERROR ' + String(err) + ' out=' + JSON.stringify(out).slice(0, 2000))
    var setting2 = null
    try {
      setting2 = $app.findFirstRecordByFilter('app_settings', 'key = "bloco2_e2e_result"')
    } catch (_) {
      setting2 = null
    }
    if (!setting2) {
      setting2 = new Record($app.findCollectionByNameOrId('app_settings'))
      setting2.set('key', 'bloco2_e2e_result')
    }
    setting2.set('value', JSON.stringify(out))
    $app.save(setting2)
  }
})
