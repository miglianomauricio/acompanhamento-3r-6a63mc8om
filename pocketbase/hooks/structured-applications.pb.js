/// <reference path="../pb_data/types.d.ts" />
/**
 * Hooks do Bloco 2 — Aplicações por Obra (Pesquisas Estruturadas).
 *
 * Página pública (sem login): o navegador nunca cria/altera participações ou
 * respostas por API direta — tudo passa por rotas server-side aqui, que validam
 * a aplicação (coleta aberta + token) e isolam cada sessão de respondente pelo
 * session_token gerado no servidor.
 *
 * NOTA DE AMBIENTE (JSVM/PocketBase): NÃO usar require() e NÃO declarar
 * funções/variáveis no nível de topo referenciadas dentro dos handlers — todo
 * utilitário é EMBUTIDO (duplicado) dentro de cada callback. Campos json são
 * lidos com getString() + JSON.parse (nunca record.get()). Nenhuma IA nesta
 * experiência; áudio nunca é transcrito/interpretado aqui.
 * Dentro de handlers usar $app (o identificador global do runtime) e terminar
 * com return e.json(...)/write direto — e.nextHandlerCopy() não existe aqui.
 *
 * Perguntas referenciadas por ORDEM GLOBAL 1-based dentro da versão congelada
 * (mesma numeração exibida na página pública) — não por id de registro.
 */

// ------------------------------------------------------- GET /apply/:token
// Estado público da aplicação (acolhimento + estrutura congelada). Sem auth.
routerAdd('GET', '/backend/v1/structured/apply/{token}', (e) => {
  var app = $app
  var token = e.request.pathValue('token')
  if (!token) {
    return e.json(400, JSON.stringify({ error: 'Link inválido.' }))
  }

  var application = null
  try {
    application = app.findFirstRecordByFilter(
      'structured_applications',
      'access_token = "' + token + '"',
    )
  } catch (_) {
    application = null
  }
  if (!application) {
    return e.json(
      404,
      JSON.stringify({ error: 'Aplicação não encontrada. Confirme o link recebido.' }),
    )
  }
  var status = application.getString('status')
  if (status !== 'coleta_aberta') {
    return e.json(
      410,
      JSON.stringify({
        error:
          status === 'encerrada'
            ? 'Esta coleta já foi encerrada. Agradecemos a compreensão.'
            : 'Esta pesquisa ainda não está aberta para respostas.',
      }),
    )
  }

  var instrumentId = application.getString('instrument_id')
  var version = application.getInt('instrument_version')
  var snapshot = null
  try {
    var verRec = app.findFirstRecordByFilter(
      'structured_instrument_versions',
      'instrument_id = "' + instrumentId + '" && version = ' + version,
    )
    if (verRec) {
      try {
        snapshot = JSON.parse(verRec.getString('snapshot'))
      } catch (_) {
        snapshot = null
      }
    }
  } catch (_) {
    snapshot = null
  }
  if (!snapshot) {
    return e.json(500, JSON.stringify({ error: 'Versão do instrumento indisponível.' }))
  }

  var companyName = ''
  try {
    var company = app.findRecordById('companies', application.getString('company_id'))
    companyName = company.getString('name')
  } catch (_) {
    companyName = ''
  }

  return e.json(
    200,
    JSON.stringify({
      application_id: application.id,
      title: application.getString('title'),
      ciclo_periodo: application.getString('ciclo_periodo'),
      company_name: companyName,
      instrument_title: snapshot.title || '',
      welcome_text: snapshot.welcome_text || '',
      sections: snapshot.sections || [],
    }),
  )
})

// -------------------------------------------------- POST /apply/:token/start
// Cria (ou retoma) uma participação independente para o respondente.
routerAdd('POST', '/backend/v1/structured/apply/{token}/start', (e) => {
  var app = $app
  var token = e.request.pathValue('token')

  var application = null
  try {
    application = app.findFirstRecordByFilter(
      'structured_applications',
      'access_token = "' + token + '"',
    )
  } catch (_) {
    application = null
  }
  if (!application || application.getString('status') !== 'coleta_aberta') {
    return e.json(410, JSON.stringify({ error: 'Esta coleta não está aberta para respostas.' }))
  }

  var payload = e.requestInfo().body
  var existingToken = ''
  try {
    existingToken = String(payload.session_token || '')
  } catch (_) {
    existingToken = ''
  }

  // Retomada segura: o navegador guarda o session_token localmente.
  if (existingToken) {
    var existing = null
    try {
      existing = app.findFirstRecordByFilter(
        'structured_participations',
        'application_id = "' + application.id + '" && session_token = "' + existingToken + '"',
      )
    } catch (_) {
      existing = null
    }
    if (existing) {
      return e.json(
        200,
        JSON.stringify({
          participation_id: existing.id,
          session_token: existing.getString('session_token'),
          completed: existing.getBool('completed'),
          resumed: true,
        }),
      )
    }
    // Token local desconhecido: gera uma sessão nova (nunca vaza dados de terceiros).
  }

  var newToken = 'sp_' + $security.randomString(32)

  var part = new Record(app.findCollectionByNameOrId('structured_participations'))
  part.set('application_id', application.id)
  part.set('session_token', newToken)
  part.set('completed', false)
  app.save(part)

  return e.json(
    201,
    JSON.stringify({
      participation_id: part.id,
      session_token: part.getString('session_token'),
      completed: false,
      resumed: false,
    }),
  )
})

// ------------------------------------------------------ GET /apply/:token/state
// Retomada: devolve as respostas já gravadas DESTA sessão (nenhuma de terceiros).
routerAdd('GET', '/backend/v1/structured/apply/{token}/state', (e) => {
  var app = $app
  var token = e.request.pathValue('token')
  var sessionToken = e.request.url().query().get('session_token') || ''

  var application = null
  try {
    application = app.findFirstRecordByFilter(
      'structured_applications',
      'access_token = "' + token + '"',
    )
  } catch (_) {
    application = null
  }
  if (!application) {
    return e.json(404, JSON.stringify({ error: 'Aplicação não encontrada.' }))
  }

  var part = null
  try {
    part = app.findFirstRecordByFilter(
      'structured_participations',
      'application_id = "' + application.id + '" && session_token = "' + sessionToken + '"',
    )
  } catch (_) {
    part = null
  }
  if (!part) {
    return e.json(200, JSON.stringify({ exists: false, answers: [] }))
  }

  var answers = []
  try {
    var list = app.findRecordsByFilter(
      'structured_answers',
      'participation_id = "' + part.id + '"',
      'created',
      500,
      0,
    )
    for (var i = 0; i < list.length; i++) {
      var a = list[i]
      var valueJson = null
      try {
        var raw = a.getString('value_json')
        valueJson = raw ? JSON.parse(raw) : null
      } catch (_) {
        valueJson = null
      }
      var view = {
        id: a.id,
        question_id: a.getString('question_id'),
        value_text: a.getString('value_text'),
        value_json: valueJson,
        has_audio: a.getString('audio_file') !== '',
        audio_url:
          a.getString('audio_file') !== '' ? '/backend/v1/structured/answer-audio/' + a.id : '',
        question_order: 0,
      }
      // Pergunta referenciada pela ordem global 1-based (mesma da página pública).
      try {
        var qRec = app.findRecordById('structured_questions', view.question_id)
        view.question_order = qRec.getInt('order')
      } catch (_) {
        view.question_order = 0
      }
      answers.push(view)
    }
  } catch (_) {
    answers = []
  }

  return e.json(
    200,
    JSON.stringify({
      exists: true,
      completed: part.getBool('completed'),
      session_token: part.getString('session_token'),
      answers: answers,
    }),
  )
})

// ------------------------------------------------ POST /apply/:token/answers
// Grava/atualiza UMA resposta (texto, escolha/ordenação ou áudio) da sessão.
routerAdd('POST', '/backend/v1/structured/apply/{token}/answers', (e) => {
  var app = $app
  var token = e.request.pathValue('token')

  var application = null
  try {
    application = app.findFirstRecordByFilter(
      'structured_applications',
      'access_token = "' + token + '"',
    )
  } catch (_) {
    application = null
  }
  if (!application || application.getString('status') !== 'coleta_aberta') {
    return e.json(410, JSON.stringify({ error: 'Esta coleta não está aberta para respostas.' }))
  }

  var form = e.requestInfo().body
  var sessionToken = ''
  var questionOrder = 0
  var valueText = ''
  var valueJsonRaw = ''
  var audioFile = null
  try {
    sessionToken = String(form.session_token || '')
    questionOrder = parseInt(String(form.question_order || '0'), 10)
    valueText = String(form.value_text || '')
    valueJsonRaw = String(form.value_json || '')
    if (form.audio_file) audioFile = form.audio_file
  } catch (_) {
    return e.json(400, JSON.stringify({ error: 'Dados inválidos.' }))
  }
  if (!sessionToken || !questionOrder || questionOrder < 1) {
    return e.json(400, JSON.stringify({ error: 'Sessão ou pergunta inválida.' }))
  }

  var part = null
  try {
    part = app.findFirstRecordByFilter(
      'structured_participations',
      'application_id = "' + application.id + '" && session_token = "' + sessionToken + '"',
    )
  } catch (_) {
    part = null
  }
  if (!part) {
    return e.json(
      404,
      JSON.stringify({ error: 'Sessão não encontrada. Recomece pelo link da pesquisa.' }),
    )
  }

  // A pergunta deve pertencer ao instrumento da aplicação, localizada pela
  // ordem global — a mesma usada na página pública.
  var question = null
  try {
    question = app.findFirstRecordByFilter(
      'structured_questions',
      'instrument_id = "' +
        application.getString('instrument_id') +
        '" && order = ' +
        questionOrder,
    )
  } catch (_) {
    question = null
  }
  if (!question) {
    return e.json(400, JSON.stringify({ error: 'Pergunta não pertence a esta pesquisa.' }))
  }

  var answer = null
  try {
    answer = app.findFirstRecordByFilter(
      'structured_answers',
      'participation_id = "' + part.id + '" && question_id = "' + question.id + '"',
    )
  } catch (_) {
    answer = null
  }
  if (!answer) {
    answer = new Record(app.findCollectionByNameOrId('structured_answers'))
    answer.set('participation_id', part.id)
    answer.set('question_id', question.id)
  }
  answer.set('session_token', sessionToken)
  answer.set('value_text', valueText)
  if (valueJsonRaw) {
    answer.set('value_json', valueJsonRaw)
  } else {
    answer.set('value_json', null)
  }
  if (audioFile) {
    answer.set('audio_file', audioFile)
  }
  app.save(answer)

  return e.json(200, JSON.stringify({ ok: true, answer_id: answer.id }))
})

// ------------------------------------------- POST /apply/:token/complete
// Encerra a participação do respondente (revisão confirmada).
routerAdd('POST', '/backend/v1/structured/apply/{token}/complete', (e) => {
  var app = $app
  var token = e.request.pathValue('token')

  var application = null
  try {
    application = app.findFirstRecordByFilter(
      'structured_applications',
      'access_token = "' + token + '"',
    )
  } catch (_) {
    application = null
  }
  if (!application) {
    return e.json(404, JSON.stringify({ error: 'Aplicação não encontrada.' }))
  }

  var form = e.requestInfo().body
  var sessionToken = ''
  try {
    sessionToken = String(form.session_token || '')
  } catch (_) {
    sessionToken = ''
  }

  var part = null
  try {
    part = app.findFirstRecordByFilter(
      'structured_participations',
      'application_id = "' + application.id + '" && session_token = "' + sessionToken + '"',
    )
  } catch (_) {
    part = null
  }
  if (!part) {
    return e.json(404, JSON.stringify({ error: 'Sessão não encontrada.' }))
  }
  if (!part.getBool('completed')) {
    part.set('completed', true)
    part.set('completed_at', new Date().toISOString())
    app.save(part)
  }
  return e.json(200, JSON.stringify({ ok: true, completed: true }))
})

// ---------------------------------------------- GET /answer-audio/:answerId
// Player de áudio do próprio respondente (sem login): só com o session_token
// da participação dona da resposta. Educadores acessam pelo painel (Bloco 3).
routerAdd('GET', '/backend/v1/structured/answer-audio/{answerId}', (e) => {
  var app = $app
  var answerId = e.request.pathValue('answerId')
  var sessionToken = e.request.url().query().get('session_token') || ''

  var answer = null
  try {
    answer = app.findRecordById('structured_answers', answerId)
  } catch (_) {
    answer = null
  }
  if (!answer || answer.getString('session_token') !== sessionToken) {
    return e.json(403, JSON.stringify({ error: 'Acesso restrito ao autor da resposta.' }))
  }
  var file = answer.getString('audio_file')
  if (!file) {
    return e.json(404, JSON.stringify({ error: 'Nenhum áudio nesta resposta.' }))
  }
  // $filesystem é a instância direta do storage; a chave do blob segue o
  // caminho base dos arquivos do registro (collectionId/recordId/filename).
  var blobKey = answer.baseFilesPath() + '/' + file
  var fileBytes = null
  try {
    var reader = $filesystem.getReader(blobKey)
    try {
      fileBytes = toBytes(reader)
    } catch (_) {
      fileBytes = null
    }
    if (!fileBytes) {
      try {
        fileBytes = toString(reader)
      } catch (_) {
        fileBytes = null
      }
    }
    try {
      reader.close()
    } catch (_) {}
  } catch (_) {
    fileBytes = null
  }
  if (!fileBytes || (fileBytes.length && fileBytes.length === 0)) {
    return e.json(404, JSON.stringify({ error: 'Arquivo indisponível.' }))
  }
  var contentType = 'audio/webm'
  if (file.indexOf('.mp4') >= 0 || file.indexOf('.m4a') >= 0) contentType = 'audio/mp4'
  else if (file.indexOf('.mp3') >= 0) contentType = 'audio/mpeg'
  else if (file.indexOf('.ogg') >= 0) contentType = 'audio/ogg'
  else if (file.indexOf('.wav') >= 0) contentType = 'audio/wav'
  e.response.header().set('Content-Type', contentType)
  e.response.header().set('Content-Disposition', 'inline; filename="' + file + '"')
  e.response.write(fileBytes)
})
