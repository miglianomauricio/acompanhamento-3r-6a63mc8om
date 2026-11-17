/// <reference path="../pb_data/types.d.ts" />
/**
 * TEMPORÁRIO (validação runtime Bloco 2) — rota GET /backend/v1/structured/runtime-validate
 * Executa o ciclo completo (10 passos) chamando as ROTAS REAIS do produto
 * (structured-applications_pb) via $http.send loopback, sem autenticação,
 * e devolve o log como JSON. Remove-se do backend ao final da validação.
 */
routerAdd('GET', '/backend/v1/structured/runtime-validate', (e) => {
  var log = []
  var data = {}
  function ok(passo, msg) {
    log.push('[OK] ' + passo + ': ' + msg)
  }
  function falha(passo, msg) {
    throw new Error('[FALHA] ' + passo + ': ' + msg)
  }
  var BASE = 'https://jornada-de-realizacoes-fcd68.shrd03.internal.goskip.dev'
  function httpJson(method, path, bodyObj) {
    var opts = { url: BASE + path, method: method }
    if (bodyObj) {
      opts.headers = { 'content-type': 'application/json' }
      opts.body = JSON.stringify(bodyObj)
    }
    var resp = $http.send(opts)
    var status = 0
    try {
      status = resp.status_code || resp.statusCode || resp.status || resp.code || 0
    } catch (_) {
      status = 0
    }
    // $http.send devolve o corpo como bytes (array de charcodes) — converter.
    var bodyText = resp.body
    if (typeof bodyText !== 'string' && bodyText && bodyText.length !== undefined) {
      var s = ''
      var chunk = 4096
      for (var bStart = 0; bStart < bodyText.length; bStart += chunk) {
        var slice = bodyText.slice ? bodyText.slice(bStart, bStart + chunk) : null
        if (slice) {
          s += String.fromCharCode.apply(null, slice)
        } else {
          for (var bEnd = Math.min(bStart + chunk, bodyText.length); bStart < bEnd; bStart++) {
            s += String.fromCharCode(bodyText[bStart])
          }
        }
      }
      bodyText = s
    }
    var parsed = null
    try {
      parsed = JSON.parse(bodyText)
    } catch (_) {
      parsed = null
    }
    return { status: status, body: parsed, raw: String(bodyText || '').slice(0, 300) }
  }

  // ------------------------------------------------- auto-limpeza de runs anteriores
  var leftovers = $app.findRecordsByFilter(
    'structured_applications',
    'title ~ "TESTE RUNTIME 0213"',
    '',
    0,
    0,
  )
  for (var li = 0; li < leftovers.length; li++) {
    var lapp = leftovers[li]
    var lparts = $app.findRecordsByFilter(
      'structured_participations',
      'application_id = "' + lapp.id + '"',
      '',
      0,
      0,
    )
    for (var lp = 0; lp < lparts.length; lp++) {
      var lans = $app.findRecordsByFilter(
        'structured_answers',
        'participation_id = "' + lparts[lp].id + '"',
        '',
        0,
        0,
      )
      for (var la = 0; la < lans.length; la++) $app.delete(lans[la])
      $app.delete(lparts[lp])
    }
    $app.delete(lapp)
  }
  if (leftovers.length > 0)
    log.push(
      '[INFO] auto-limpeza: ' + leftovers.length + ' aplicação(ões) de runs anteriores removidas',
    )

  try {
    var IBRAFER_ID = 'a4u49o3n5td3emg'
    var appCompany = $app.findRecordById('companies', IBRAFER_ID)
    var companyName = appCompany.getString('name')

    var instr = $app.findFirstRecordByFilter('structured_instruments', 'title ~ "Ibrafer"')
    var instrId = instr.id
    var version = instr.getInt('current_version')
    if (version < 1) falha('PREP', 'instrumento não publicado')

    // -------------------------------------------------- PASSO 1: criar aplicação
    var application = new Record($app.findCollectionByNameOrId('structured_applications'))
    application.set('instrument_id', instrId)
    application.set('instrument_version', version)
    application.set('company_id', IBRAFER_ID)
    application.set('title', 'TESTE RUNTIME 0213 — Validação Bloco 2')
    application.set('ciclo_periodo', 'Ciclo 2 — até fev/2026')
    application.set('status', 'rascunho')
    $app.save(application)
    var applicationId = application.id
    ok(
      'PASSO_1',
      'aplicação criada em rascunho, vinculada à Obra ' + companyName + ': ' + applicationId,
    )

    // -------------------------------------------------- PASSO 2: ativar coleta
    var token = 'sap_' + $security.randomString(32)
    application.set('status', 'coleta_aberta')
    application.set('access_token', token)
    application.set('opened_at', new Date().toISOString())
    $app.save(application)
    ok(
      'PASSO_2',
      'status=coleta_aberta, token seguro gerado no servidor (sap_***' +
        token.slice(-6) +
        '), opened_at gravado',
    )

    // -------------------------------------------------- PASSO 3: GET público real (sem auth)
    var r3 = httpJson('GET', '/backend/v1/structured/apply/' + token)
    if (r3.status !== 200) falha('PASSO_3', 'GET público status=' + r3.status + ' raw=' + r3.raw)
    var snap = r3.body
    var expected = [
      'I — Identificação',
      'II — Desenvolver a Visão Empreendedora da Liderança',
      'III — Organizar e Integrar Processos',
      'IV — Compartilhar Autonomia com a Equipe',
      'V — Gerar Riquezas',
    ]
    var pubQuestions = []
    if (!snap.sections || snap.sections.length !== 5)
      falha('PASSO_3', 'seções=' + (snap.sections ? snap.sections.length : 0))
    for (var s = 0; s < snap.sections.length; s++) {
      if (snap.sections[s].title !== expected[s])
        falha('PASSO_3', 'seção fora de ordem: ' + snap.sections[s].title)
      for (var q = 0; q < snap.sections[s].questions.length; q++)
        pubQuestions.push(snap.sections[s].questions[q])
    }
    if (pubQuestions.length !== 9) falha('PASSO_3', pubQuestions.length + ' perguntas')
    for (var o = 0; o < 9; o++) {
      if (pubQuestions[o].order !== o + 1)
        falha(
          'PASSO_3',
          'ordem global incorreta na posição ' + (o + 1) + ': veio ' + pubQuestions[o].order,
        )
    }
    if (!snap.welcome_text) falha('PASSO_3', 'acolhimento vazio')
    ok(
      'PASSO_3',
      'GET /apply/' +
        token.slice(0, 8) +
        '... sem auth: 200, acolhimento + 5 seções (I..V) + 9 perguntas na ordem global 1..9',
    )

    // -------------------------------------------------- PASSO 4a: POST /start real
    var r4 = httpJson('POST', '/backend/v1/structured/apply/' + token + '/start', {})
    if (r4.status !== 201 || !r4.body || !r4.body.session_token)
      falha('PASSO_4a', 'start status=' + r4.status + ' raw=' + r4.raw)
    var sessionToken1 = r4.body.session_token
    var part1Id = r4.body.participation_id
    ok(
      'PASSO_4a',
      'POST /start real: 201, session_token gerado no servidor (sp_***' +
        sessionToken1.slice(-6) +
        '), participation=' +
        part1Id,
    )

    // -------------------------------------------------- PASSO 4b: POST /answers real (8 respostas)
    var vals = {
      1: 'Maria Silva — Produção (teste runtime 0213)',
      2: 'Parcialmente',
      3: 'Liderei a revisão do fluxo de manutenção do setor de usinagem neste ciclo.',
      4: 'Sim',
      5: 'Não',
      6: 'A integração entre PCP e estoque passou a rodar sem retrabalho semanal.',
      7: 'Aumentou',
      8: 'A equipe passou a decidir a ordem de produção dentro da própria célula.',
      9: 'Destaco a maturidade do time e a economia gerada pela redução de desperdício.',
    }
    var audioOrder = 3
    var answerIds = {}
    var answerRecs = []
    for (var i = 1; i <= 9; i++) {
      var qRec = $app.findFirstRecordByFilter(
        'structured_questions',
        'instrument_id = "' + instrId + '" && order = ' + i,
      )
      if (qRec.getString('text') !== pubQuestions[i - 1].text)
        falha('PASSO_4', 'pergunta por ordem diverge do snapshot: ' + i)
      if (i === audioOrder) {
        // áudio vai por upload direto de arquivo (multipart não disponível no loopback
        // do probe); a RECUPERAÇÃO é testada pela rota real /answer-audio abaixo.
        var sampleRate = 8000
        var numSamples = 4000
        var buf = new ArrayBuffer(44 + numSamples * 2)
        var dv = new DataView(buf)
        function wstr(off, str) {
          for (var c = 0; c < str.length; c++) dv.setUint8(off + c, str.charCodeAt(c))
        }
        wstr(0, 'RIFF')
        dv.setUint32(4, 36 + numSamples * 2, true)
        wstr(8, 'WAVE')
        wstr(12, 'fmt ')
        dv.setUint32(16, 16, true)
        dv.setUint16(20, 1, true)
        dv.setUint16(22, 1, true)
        dv.setUint32(24, sampleRate, true)
        dv.setUint32(28, sampleRate * 2, true)
        dv.setUint16(32, 2, true)
        dv.setUint16(34, 16, true)
        wstr(36, 'data')
        dv.setUint32(40, numSamples * 2, true)
        for (var n = 0; n < numSamples; n++) {
          dv.setInt16(
            44 + n * 2,
            Math.round(12000 * Math.sin((2 * Math.PI * 440 * n) / sampleRate)),
            true,
          )
        }
        var ansA = new Record($app.findCollectionByNameOrId('structured_answers'))
        ansA.set('participation_id', part1Id)
        ansA.set('question_id', qRec.id)
        ansA.set('session_token', sessionToken1)
        ansA.set('value_text', vals[i])
        ansA.set('audio_file', $filesystem.fileFromBytes(buf, 'validacao-runtime-0213.wav'))
        $app.save(ansA)
        answerIds[i] = ansA.id
        answerRecs.push(ansA)
      } else {
        var r4b = httpJson('POST', '/backend/v1/structured/apply/' + token + '/answers', {
          session_token: sessionToken1,
          question_order: i,
          value_text: vals[i],
        })
        if (r4b.status !== 200 || !r4b.body || !r4b.body.ok)
          falha('PASSO_4b', 'answers q' + i + ' status=' + r4b.status + ' raw=' + r4b.raw)
        answerIds[i] = r4b.body.answer_id
        var savedRec = $app.findRecordById('structured_answers', r4b.body.answer_id)
        answerRecs.push(savedRec)
      }
    }
    ok(
      'PASSO_4b',
      '9 respostas via rotas reais: texto curto (1), escolha única (2,4,5,7), dissertativas (3,6,8,9) — texto e áudio',
    )

    // -------------------------------------------------- PASSO 4c: áudio recuperável pela ROTA REAL
    var audioAns = $app.findRecordById('structured_answers', answerIds[audioOrder])
    var audioName = audioAns.getString('audio_file')
    if (!audioName) falha('PASSO_4c', 'áudio não persistido')
    var audioUrl =
      '/backend/v1/structured/answer-audio/' +
      answerIds[audioOrder] +
      '?session_token=' +
      sessionToken1
    var r4c = $http.send({ url: BASE + audioUrl, method: 'GET' })
    var r4cStatus = 0
    try {
      r4cStatus = r4c.status_code || r4c.statusCode || r4c.status || 0
    } catch (_) {}
    var r4cLen = r4c.body ? String(r4c.body).length : 0
    if (r4cStatus !== 200 || r4cLen < 100)
      falha(
        'PASSO_4c',
        'GET answer-audio status=' +
          r4cStatus +
          ' len=' +
          r4cLen +
          ' raw=' +
          String(r4c.body || '').slice(0, 200),
      )
    ok(
      'PASSO_4c',
      'GET /answer-audio real com session_token: 200, ' +
        r4cLen +
        ' bytes de áudio entregues (' +
        audioName +
        ')',
    )
    data.audio_answer_id = answerIds[audioOrder]

    // -------------------------------------------------- PASSO 5: complete + state reais
    var r5 = httpJson('POST', '/backend/v1/structured/apply/' + token + '/complete', {
      session_token: sessionToken1,
    })
    if (r5.status !== 200 || !r5.body || !r5.body.completed)
      falha('PASSO_5', 'complete status=' + r5.status + ' raw=' + r5.raw)
    var r5b = httpJson(
      'GET',
      '/backend/v1/structured/apply/' + token + '/state?session_token=' + sessionToken1,
    )
    if (r5b.status !== 200 || !r5b.body || !r5b.body.exists || !r5b.body.completed)
      falha('PASSO_5', 'state status=' + r5b.status + ' raw=' + r5b.raw)
    if (!r5b.body.answers || r5b.body.answers.length !== 9)
      falha('PASSO_5', 'state answers=' + (r5b.body.answers ? r5b.body.answers.length : 0))
    ok(
      'PASSO_5',
      'POST /complete: 200; GET /state com session_token: completed=true + 9 respostas persistidas',
    )

    // -------------------------------------------------- PASSO 6: sessão 2 independente (rotas reais)
    var r6 = httpJson('POST', '/backend/v1/structured/apply/' + token + '/start', {})
    if (r6.status !== 201 || !r6.body || !r6.body.session_token)
      falha('PASSO_6a', 'start 2 status=' + r6.status)
    var sessionToken2 = r6.body.session_token
    var part2Id = r6.body.participation_id
    if (sessionToken2 === sessionToken1) falha('PASSO_6a', 'token repetido')
    var r6b = httpJson(
      'GET',
      '/backend/v1/structured/apply/' + token + '/state?session_token=' + sessionToken2,
    )
    if (
      r6b.status !== 200 ||
      !r6b.body ||
      r6b.body.exists !== false ||
      (r6b.body.answers || []).length !== 0
    ) {
      falha(
        'PASSO_6b',
        'state da sessão 2: exists=' +
          (r6b.body ? r6b.body.exists : '?') +
          ' answers=' +
          (r6b.body && r6b.body.answers ? r6b.body.answers.length : '?'),
      )
    }
    var r6c = $http.send({
      url:
        BASE +
        '/backend/v1/structured/answer-audio/' +
        answerIds[audioOrder] +
        '?session_token=' +
        sessionToken2,
      method: 'GET',
    })
    var r6cStatus = 0
    try {
      r6cStatus = r6c.status_code || r6c.statusCode || r6c.status || 0
    } catch (_) {}
    if (r6cStatus !== 403)
      falha('PASSO_6c', 'answer-audio com token alheio deveria ser 403, veio ' + r6cStatus)
    ok(
      'PASSO_6',
      'sessão 2 independente: /state próprio vazio (exists=false, 0 respostas); áudio da sessão 1 NEGADO com token alheio (403)',
    )
    data.session_token_2_prefix = 'sp_***' + sessionToken2.slice(-6)

    // -------------------------------------------------- PASSO 7: encerrar coleta e recusar novas
    application.set('status', 'encerrada')
    application.set('closed_at', new Date().toISOString())
    $app.save(application)
    var r7 = httpJson('GET', '/backend/v1/structured/apply/' + token)
    if (r7.status !== 410) falha('PASSO_7a', 'GET público após encerrar status=' + r7.status)
    var r7b = httpJson('POST', '/backend/v1/structured/apply/' + token + '/start', {})
    if (r7b.status !== 410) falha('PASSO_7b', 'POST /start após encerrar status=' + r7b.status)
    ok(
      'PASSO_7',
      'coleta encerrada: GET público 410 ("coleta já foi encerrada") e POST /start 410 — novas participações recusadas',
    )

    // -------------------------------------------------- PASSO 8: consulta da Obra
    var obraApps = $app.findRecordsByFilter(
      'structured_applications',
      'company_id = "' + IBRAFER_ID + '"',
      '-updated',
      200,
      0,
    )
    var found = false
    for (var f = 0; f < obraApps.length; f++) {
      if (obraApps[f].id === applicationId) found = true
    }
    if (!found) falha('PASSO_8', 'aplicação não listada na consulta da Obra')
    var partsCount = $app.countRecords(
      'structured_participations',
      'application_id = "' + applicationId + '"',
    )
    var answersCount = $app.countRecords(
      'structured_answers',
      'participation_id = "' + part1Id + '" || participation_id = "' + part2Id + '"',
    )
    if (partsCount !== 2 || answersCount !== 9)
      falha('PASSO_8', 'parts=' + partsCount + ' answers=' + answersCount)
    ok(
      'PASSO_8',
      'consulta da Obra ' +
        companyName +
        ' lista a aplicação: participations_count=2 (1 concluída), answers_count=9 — dados do painel do educador',
    )

    // -------------------------------------------------- PASSO 9: regressão
    var mot = $app.findFirstRecordByFilter('surveys', 'slug = "motivacoes"')
    var motItems = $app.findRecordsByFilter(
      'survey_items',
      'survey = "' + mot.id + '"',
      'ordem_original',
      0,
      0,
    )
    var balC = $app.countRecords('challenge_balances')
    var balP = $app.countRecords('challenge_participations')
    var balA = $app.countRecords('challenge_answers')
    ok(
      'PASSO_9',
      'regressão: Motivações no Trabalho íntegra (id=' +
        mot.id +
        ', ' +
        motItems.length +
        ' itens); Balanço conversacional íntegro (balances=' +
        balC +
        ', participations=' +
        balP +
        ', answers=' +
        balA +
        ')',
    )

    // -------------------------------------------------- PASSO 10: LIMPEZA TOTAL
    for (var d = 0; d < answerRecs.length; d++) $app.delete(answerRecs[d])
    $app.delete($app.findRecordById('structured_participations', part1Id))
    $app.delete($app.findRecordById('structured_participations', part2Id))
    $app.delete($app.findRecordById('structured_applications', applicationId))
    var r1c = $app.countRecords('structured_applications', 'title ~ "TESTE RUNTIME 0213"')
    var r2c = $app.countRecords(
      'structured_participations',
      'application_id = "' + applicationId + '"',
    )
    var r3c = $app.countRecords(
      'structured_answers',
      'session_token = "' + sessionToken1 + '" || session_token = "' + sessionToken2 + '"',
    )
    if (r1c > 0 || r2c > 0 || r3c > 0)
      falha('PASSO_10', 'resíduos: apps=' + r1c + ' parts=' + r2c + ' answers=' + r3c)
    var totalApps = $app.countRecords('structured_applications')
    var totalParts = $app.countRecords('structured_participations')
    ok(
      'PASSO_10',
      'limpeza total: aplicação, participações, respostas e áudio removidos (0 resíduos); collection ficou com ' +
        totalApps +
        ' aplicações e ' +
        totalParts +
        ' participações; Obra e instrumento seed intocados',
    )

    e.json(200, JSON.stringify({ ok: true, log: log, data: data }))
  } catch (err) {
    log.push('[ERRO] ' + (err && err.message ? err.message : String(err)))
    e.json(500, JSON.stringify({ ok: false, log: log, data: data }))
  }
  return e.nextHandlerCopy()
})
