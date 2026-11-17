/// <reference path="../pb_data/types.d.ts" />
// TEMPORÁRIO (apagar após validação) — Fase 1 do ciclo Bloco 2: cria a aplicação
// como educador e ativa a coleta (mesmas ações do painel, via API de records).
//   GET /backend/v1/structured/tmp-v1-setup?gate=blc2-w9xT4kR7
// NÃO faz parte do app; arquivo deletado após a validação.

routerAdd('GET', '/backend/v1/structured/tmp-v1-setup', (e) => {
  var url = e.request.url
  if (url.indexOf('gate=blc2-w9xT4kR7') === -1) {
    return e.json(403, JSON.stringify({ error: 'gate invalido' }))
  }
  var out = {}
  try {
    var ed = $app.findAuthRecordByEmail('users', 'migliano.mauricio@gmail.com')
    var instr = $app.findFirstRecordByFilter('structured_instruments', 'status = "publicado"')
    var edH = { Authorization: ed.newAuthToken() }
    var mkHeaders = { Authorization: ed.newAuthToken(), 'Content-Type': 'application/json' }

    var base = url.substring(0, url.indexOf('/backend/'))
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
    if (created.status_code >= 400) {
      throw new Error(
        'create: HTTP ' + created.status_code + ' ' + JSON.stringify(created).slice(0, 400),
      )
    }
    var appId = created.json.id
    out.criada = { id: appId, status: created.json.status, instrumento: instr.getString('title') }

    var actBody = JSON.stringify({
      status: 'coleta_aberta',
      instrument_version: instr.getInt('current_version'),
      access_token:
        'sap_' +
        (function () {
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
    if (act.status_code >= 400) {
      throw new Error('patch: HTTP ' + act.status_code + ' ' + JSON.stringify(act).slice(0, 400))
    }
    var appToken = act.json.access_token
    out.ativada = { id: appId, token: appToken, version: act.json.instrument_version }
    console.log('[tmp-v1] ' + JSON.stringify(out))
    return e.json(200, JSON.stringify(out))
  } catch (err) {
    console.log('[tmp-v1][erro] ' + String(err) + ' out=' + JSON.stringify(out))
    return e.json(500, JSON.stringify({ error: String(err), out: out }))
  }
})
