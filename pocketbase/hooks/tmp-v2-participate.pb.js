/// <reference path="../pb_data/types.d.ts" />
// TEMPORÁRIO (apagar após validação) — Fase 2: duas participações independentes
// via rotas HTTP públicas REAIS do módulo ($http.send loopback), com respostas
// de texto, escolha única e áudio (multipart manual, WAV válido).
//   GET /backend/v1/structured/tmp-v2-participate?gate=blc2-w9xT4kR7&token=...
// NÃO faz parte do app; arquivo deletado após a validação.

routerAdd('GET', '/backend/v1/structured/tmp-v2-participate', (e) => {
  var url = e.request.url
  if (url.indexOf('gate=blc2-w9xT4kR7') === -1) {
    return e.json(403, JSON.stringify({ error: 'gate invalido' }))
  }
  var out = { sessions: [] }
  try {
    var tokenIdx = url.indexOf('token=')
    if (tokenIdx === -1) {
      return e.json(400, JSON.stringify({ error: 'token ausente' }))
    }
    var appToken = url.substring(tokenIdx + 6)
    var amp = appToken.indexOf('&')
    if (amp !== -1) appToken = appToken.substring(0, amp)
    if (!appToken) {
      return e.json(400, JSON.stringify({ error: 'token vazio' }))
    }
    var base = url.substring(0, url.indexOf('/backend/'))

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
        body +=
          'Content-Disposition: form-data; name="' +
          files[j].name +
          '"; filename="' +
          files[j].filename +
          '"\r\n'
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

    for (var n = 0; n < 2; n++) {
      var sInfo = {}
      var startRes = $http.send({
        url: base + '/backend/v1/structured/apply/' + appToken + '/start',
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_token: '' }),
      })
      if (startRes.status_code >= 400) {
        throw new Error(
          'sessao ' +
            (n + 1) +
            ' start: HTTP ' +
            startRes.status_code +
            ' ' +
            JSON.stringify(startRes).slice(0, 300),
        )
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
          files.push({
            name: 'audio_file',
            filename: 'resposta-participacao-' + (n + 1) + '.wav',
            type: 'audio/wav',
            data: makeWav(),
          })
        }
        var mp = multipart(fields, files)
        var ansRes = $http.send({
          url: base + '/backend/v1/structured/apply/' + appToken + '/answers',
          method: 'POST',
          headers: { 'Content-Type': mp.ct },
          body: mp.body,
        })
        if (ansRes.status_code >= 400) {
          throw new Error(
            'sessao ' +
              (n + 1) +
              ' q' +
              spec.order +
              ': HTTP ' +
              ansRes.status_code +
              ' ' +
              JSON.stringify(ansRes).slice(0, 300),
          )
        }
        sInfo.respostas++
        if (spec.audio) sInfo.audios = 1
      }

      var compRes = $http.send({
        url: base + '/backend/v1/structured/apply/' + appToken + '/complete',
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_token: sTok }),
      })
      if (compRes.status_code >= 400) {
        throw new Error(
          'sessao ' +
            (n + 1) +
            ' complete: HTTP ' +
            compRes.status_code +
            ' ' +
            JSON.stringify(compRes).slice(0, 300),
        )
      }
      sInfo.complete = compRes.json

      // isolamento: state desta sessao so ve as proprias respostas
      var stRes = $http.send({
        url: base + '/backend/v1/structured/apply/' + appToken + '/state?session_token=' + sTok,
        method: 'GET',
      })
      sInfo.state_answers = (stRes.json.answers || []).length
      sInfo.state_has_audio = false
      var stList = stRes.json.answers || []
      for (var li = 0; li < stList.length; li++) {
        if (stList[li].has_audio) sInfo.state_has_audio = true
      }
      sInfo.state_audio_urls = []
      for (var li2 = 0; li2 < stList.length; li2++) {
        if (stList[li2].audio_url) sInfo.state_audio_urls.push(stList[li2].audio_url)
      }
      out.sessions.push(sInfo)
    }

    // isolamento cruzado: token da sessao 1 nao traz respostas da sessao 2
    if (out.sessions.length === 2) {
      var tok1 = out.sessions[0].session_token
      var st1 = $http.send({
        url: base + '/backend/v1/structured/apply/' + appToken + '/state?session_token=' + tok1,
        method: 'GET',
      })
      var a1 = st1.json.answers || []
      out.isolamento = {
        sessao1_respostas: a1.length,
        primeiro_valor: a1.length > 0 ? a1[0].value_text : null,
        primeira_ordem: a1.length > 0 ? a1[0].question_order : null,
      }
    }

    console.log('[tmp-v2] ' + JSON.stringify(out))
    return e.json(200, JSON.stringify(out))
  } catch (err) {
    console.log('[tmp-v2][erro] ' + String(err) + ' out=' + JSON.stringify(out))
    return e.json(500, JSON.stringify({ error: String(err), out: out }))
  }
})
