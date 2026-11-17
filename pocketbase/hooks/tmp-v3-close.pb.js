/// <reference path="../pb_data/types.d.ts" />
// TEMPORÁRIO (apagar após validação) — Fase 3: educador encerra a coleta
// (mesma ação do painel, via API de records) e o hook real confirma o bloqueio.
//   GET /backend/v1/structured/tmp-v3-close?gate=blc2-w9xT4kR7&token=...
// NÃO faz parte do app; arquivo deletado após a validação.

routerAdd('GET', '/backend/v1/structured/tmp-v3-close', (e) => {
  var url = e.request.url
  if (url.indexOf('gate=blc2-w9xT4kR7') === -1) {
    return e.json(403, JSON.stringify({ error: 'gate invalido' }))
  }
  var out = {}
  try {
    var tokenIdx = url.indexOf('token=')
    if (tokenIdx === -1) return e.json(400, JSON.stringify({ error: 'token ausente' }))
    var appToken = url.substring(tokenIdx + 6)
    var amp = appToken.indexOf('&')
    if (amp !== -1) appToken = appToken.substring(0, amp)

    var ed = $app.findAuthRecordByEmail('users', 'migliano.mauricio@gmail.com')
    var edH = { Authorization: ed.newAuthToken(), 'Content-Type': 'application/json' }

    var base = url.substring(0, url.indexOf('/backend/'))

    // PATCH do educador no registro (mesma ação do ApplicationsManager: encerrar)
    var app = $app.findFirstRecordByFilter(
      'structured_applications',
      'access_token = "' + appToken + '"',
    )
    var closeBody = JSON.stringify({ status: 'encerrada', closed_at: new Date().toISOString() })
    var closeRes = $http.send({
      url: base + '/api/collections/structured_applications/records/' + app.id,
      method: 'PATCH',
      headers: edH,
      body: closeBody,
    })
    if (closeRes.status_code >= 400) {
      throw new Error(
        'close: HTTP ' + closeRes.status_code + ' ' + JSON.stringify(closeRes).slice(0, 300),
      )
    }
    out.encerrada = { id: app.id, status: closeRes.json.status, closed_at: closeRes.json.closed_at }

    // Verificação pelo hook REAL: estado público deve dar 410
    var st = $http.send({
      url: base + '/backend/v1/structured/apply/' + appToken,
      method: 'GET',
    })
    out.public_state_status = st.status_code
    out.public_state_body = st.json

    // start após encerramento deve dar 410
    var stStart = $http.send({
      url: base + '/backend/v1/structured/apply/' + appToken + '/start',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ session_token: '' }),
    })
    out.start_after_close_status = stStart.status_code

    // answers após encerramento deve dar 410
    var stAns = $http.send({
      url: base + '/backend/v1/structured/apply/' + appToken + '/answers',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ session_token: 'x', question_order: 1 }),
    })
    out.answers_after_close_status = stAns.status_code

    console.log('[tmp-v3] ' + JSON.stringify(out))
    return e.json(200, JSON.stringify(out))
  } catch (err) {
    console.log('[tmp-v3][erro] ' + String(err) + ' out=' + JSON.stringify(out))
    return e.json(500, JSON.stringify({ error: String(err), out: out }))
  }
})
