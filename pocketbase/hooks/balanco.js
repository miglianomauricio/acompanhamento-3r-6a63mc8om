/**
 * Balanço do Desafio — rotas do MVP do ciclo educativo completo.
 *
 * PÚBLICAS (sem auth — colaborador por link, com session_token no dispositivo):
 *   POST /backend/v1/balanco/start    → cria/reusa a participação do colaborador (idempotente por session_token)
 *   POST /backend/v1/balanco/interact → conversa guiada (pergunta central + aprofundamento dinâmico via IA)
 *   POST /backend/v1/balanco/finish   → encerra a participação do colaborador
 *   POST /backend/v1/balanco/state    → estado do balanço + SOMENTE a própria conversa do chamador
 *
 * AUTENTICADAS:
 *   Líder (participante da jornada): mesmas rotas acima, resolvidas por e.auth
 *   (participação perspectiva 'lider', vinculada à pessoa; vê apenas contagens).
 *
 * EDUCADOR (admin/educador):
 *   POST /backend/v1/balanco/draft       → IA propõe transformação + dimensões + perguntas
 *   POST /backend/v1/balanco/activate    → ativa a coleta, gera link_token, fixa versão do instrumento
 *   POST /backend/v1/balanco/consolidate → IA gera consolidação com rastreabilidade (refs = ids de respostas)
 *   POST /backend/v1/balanco/chat        → diálogo do educador com a IA na curadoria
 *   POST /backend/v1/balanco/publish     → publicação EXPLÍCITA da devolutiva (a IA nunca publica)
 *
 * Princípio: "A IA investiga, organiza e amplia as possibilidades de compreensão.
 * O educador interpreta, atribui sentido e orienta os próximos passos."
 *
 * NOTA JSVM: cada callback roda em pool próprio — helpers declarados DENTRO de cada rota.
 */

// ---------------------------------------------------------------------------
// PÚBLICO/LÍDER: start
// ---------------------------------------------------------------------------
routerAdd('POST', '/backend/v1/balanco/start', function (e) {
  const body = e.requestInfo().body || {}
  const sessionToken = typeof body.session_token === 'string' ? body.session_token.trim() : ''
  const linkToken = typeof body.token === 'string' ? body.token.trim() : ''
  const displayName =
    typeof body.display_name === 'string' ? body.display_name.trim().substring(0, 200) : ''
  const celular = typeof body.celular === 'string' ? body.celular.trim().substring(0, 50) : ''
  const auth = e.auth

  var balance = null
  var perspective = 'colaborador'
  var participantId = ''
  var userId = ''

  if (auth) {
    // Líder autenticado: participa pelo balance_id informado
    const balanceId = typeof body.balance_id === 'string' ? body.balance_id.trim() : ''
    if (!balanceId) return e.badRequestError('balance_id é obrigatório')
    const role = auth.getString('role')
    if (role !== 'participante' && role !== 'cliente') {
      return e.forbiddenError('Somente participantes respondem pelo líder')
    }
    try {
      balance = $app.findRecordById('challenge_balances', balanceId)
    } catch (_) {
      return e.notFoundError('Balanço não encontrado')
    }
    if (balance.getString('status') !== 'coleta_em_andamento') {
      return e.badRequestError('A coleta deste balanço não está aberta')
    }
    perspective = 'lider'
    // participante vinculado ao usuário (por user_id, depois e-mail)
    var part = null
    try {
      part = $app.findFirstRecordByFilter('participants', 'user_id = "' + auth.id + '"')
    } catch (_) {
      try {
        part = $app.findFirstRecordByFilter(
          'participants',
          'email = "' + auth.getString('email') + '"',
        )
      } catch (_2) {}
    }
    if (!part) return e.badRequestError('Nenhum participante vinculado ao seu usuário')
    participantId = part.id
    userId = auth.id
    if (balance.getString('company_id') && part.getString('company_id')) {
      if (part.getString('company_id') !== balance.getString('company_id')) {
        return e.forbiddenError('Este balanço pertence a outra empresa')
      }
    }
  } else {
    // Colaborador anônimo por link público
    if (!linkToken) return e.badRequestError('Link inválido')
    if (!sessionToken || sessionToken.length < 8 || sessionToken.length > 64) {
      return e.badRequestError('session_token inválido')
    }
    if (!displayName) {
      return e.badRequestError('O nome completo é obrigatório para iniciar o balanço')
    }
    try {
      balance = $app.findFirstRecordByFilter(
        'challenge_balances',
        'link_token = "' + linkToken + '"',
      )
    } catch (_) {
      return e.notFoundError('Balanço não encontrado para este link')
    }
    if (balance.getString('status') !== 'coleta_em_andamento') {
      return e.json(200, { closed: true, company_name: '', challenge_text: '' })
    }
  }

  const balanceId = balance.id
  const instrumentVersion = balance.getInt('instrument_version') || 1

  // Idempotência: reusa a participação existente da mesma sessão/pessoa
  var existingFilter = ''
  if (perspective === 'colaborador') {
    existingFilter = 'balance_id = "' + balanceId + '" && session_token = "' + sessionToken + '"'
  } else {
    existingFilter =
      'balance_id = "' +
      balanceId +
      '" && perspective = "lider" && leader_participant_id = "' +
      participantId +
      '"'
  }
  try {
    var existing = $app.findFirstRecordByFilter('challenge_participations', existingFilter)
    return e.json(200, {
      id: existing.id,
      status: existing.getString('status'),
      instrument_version: existing.getInt('instrument_version'),
      progress: JSON.parse(existing.getString('progress') || 'null'),
    })
  } catch (_) {
    // não existe ainda — cria abaixo
  }

  try {
    const col = $app.findCollectionByNameOrId('challenge_participations')
    const rec = new Record(col)
    rec.set('balance_id', balanceId)
    rec.set('perspective', perspective)
    rec.set('session_token', perspective === 'colaborador' ? sessionToken : '')
    rec.set('display_name', displayName)
    rec.set('celular', celular)
    rec.set('status', 'em_andamento')
    rec.set('instrument_version', instrumentVersion)
    if (perspective === 'lider') {
      rec.set('leader_participant_id', participantId)
      rec.set('display_name', '')
      rec.set('celular', '')
    }
    $app.save(rec)

    // Tentar correspondência automática estrita se for colaborador com lista de convidados
    if (perspective === 'colaborador' && displayName) {
      try {
        var cleanInput = displayName
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .trim()
          .replace(/\s+/g, ' ')
        var invites = $app.findRecordsByFilter(
          'challenge_invites',
          'balance_id = "' + balanceId + '"',
          'created',
          0,
          0,
        )
        var exactMatches = []
        for (var invIdx = 0; invIdx < invites.length; invIdx++) {
          var inv = invites[invIdx]
          var cleanInv = inv
            .getString('name')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .trim()
            .replace(/\s+/g, ' ')
          if (cleanInput === cleanInv) {
            exactMatches.push(inv)
          }
        }
        // Se houver exatamente UMA correspondência exata e sem ambiguidade
        if (exactMatches.length === 1) {
          var matchedInv = exactMatches[0]
          // Só associa se não estiver já associado a outra participação ou se estiver livre
          if (
            !matchedInv.getString('matched_participation_id') ||
            matchedInv.getString('matched_participation_id') === rec.id
          ) {
            matchedInv.set('matched_participation_id', rec.id)
            matchedInv.set('status', 'em_andamento')
            $app.save(matchedInv)
          }
        }
      } catch (_) {}
    }

    return e.json(200, {
      id: rec.id,
      status: rec.getString('status'),
      instrument_version: rec.getInt('instrument_version'),
      progress: null,
    })
  } catch (err) {
    // corrida com o mesmo token: devolve o existente
    try {
      var dup = $app.findFirstRecordByFilter('challenge_participations', existingFilter)
      return e.json(200, {
        id: dup.id,
        status: dup.getString('status'),
        instrument_version: dup.getInt('instrument_version'),
      })
    } catch (_2) {
      return e.json(500, {
        error: 'Falha ao iniciar: ' + (err && err.message ? err.message : String(err)),
      })
    }
  }
})

// ---------------------------------------------------------------------------
// PÚBLICO/LÍDER: state — cada chamador vê só a própria conversa
// ---------------------------------------------------------------------------
function handleBalancoState(e) {
  const body = e.requestInfo().body || {}
  const sessionToken = typeof body.session_token === 'string' ? body.session_token.trim() : ''
  const linkToken = typeof body.token === 'string' ? body.token.trim() : ''
  const auth = e.auth

  function ownAnswers(participationId, balanceId) {
    var out = []
    var answers = $app.findRecordsByFilter(
      'challenge_answers',
      'participation_id = "' + participationId + '"',
      'created',
      0,
      0,
    )
    var answeredQIds = {}
    for (var i = 0; i < answers.length; i++) {
      var a = answers[i]
      var qId = a.getString('question_id')
      answeredQIds[qId] = true
      var qText = ''
      var qDim = ''
      var qOrder = 0
      try {
        var q = $app.findRecordById('challenge_questions', qId)
        qText = q.getString('text')
        qOrder = q.getInt('order')
        try {
          var d = $app.findRecordById('challenge_dimensions', q.getString('dimension_id'))
          qDim = d.getString('title')
        } catch (_) {}
      } catch (_) {}
      out.push({
        id: a.id,
        question_id: qId,
        question_text: qText,
        dimension: qDim,
        text: a.getString('text'),
        origin: a.getString('origin'),
        skipped: a.getBool('skipped'),
        followups: JSON.parse(a.getString('followups') || '[]'),
        order: qOrder,
      })
    }

    // Se a participação já tem itens no progress que foram pulados sem criar registro em challenge_answers,
    // ou se há perguntas do balanço puladas na finalização, incluir para que o colaborador veja todas
    if (balanceId) {
      try {
        var part = $app.findRecordById('challenge_participations', participationId)
        var prog = JSON.parse(part.getString('progress') || 'null')
        if (prog && Array.isArray(prog.items)) {
          for (var pi = 0; pi < prog.items.length; pi++) {
            var item = prog.items[pi]
            if (
              item &&
              (item.status === 'pulada' || item.status === 'nao_iniciada') &&
              !answeredQIds[item.question_id]
            ) {
              var pQText = ''
              var pQDim = ''
              var pQOrder = pi
              try {
                var pq = $app.findRecordById('challenge_questions', item.question_id)
                pQText = pq.getString('text')
                pQOrder = pq.getInt('order')
                try {
                  var pd = $app.findRecordById('challenge_dimensions', pq.getString('dimension_id'))
                  pQDim = pd.getString('title')
                } catch (_) {}
              } catch (_) {}
              out.push({
                id: 'skipped-' + item.question_id,
                question_id: item.question_id,
                question_text: pQText,
                dimension: pQDim,
                text: '',
                origin: 'digitado',
                skipped: true,
                followups: [],
                order: pQOrder,
              })
              answeredQIds[item.question_id] = true
            }
          }
        }
      } catch (_) {}
    }

    // Ordenar pelas perguntas
    out.sort(function (x, y) {
      return (x.order || 0) - (y.order || 0)
    })
    return out
  }

  // ---- Colaborador por link ----
  if (!auth) {
    if (!linkToken || !sessionToken) return e.badRequestError('Link inválido')
    var bal = null
    try {
      bal = $app.findFirstRecordByFilter('challenge_balances', 'link_token = "' + linkToken + '"')
    } catch (_) {
      return e.notFoundError('Balanço não encontrado')
    }
    var company = null
    try {
      company = $app.findRecordById('companies', bal.getString('company_id'))
    } catch (_) {}
    var resp = {
      company_name: company ? company.getString('name') : '',
      challenge_text: bal.getString('challenge_text'),
      balance_status: bal.getString('status'),
      colaborador_identificacao: bal.getString('colaborador_identificacao') || 'anonimo',
      participacao: null,
    }
    try {
      var p = $app.findFirstRecordByFilter(
        'challenge_participations',
        'balance_id = "' + bal.id + '" && session_token = "' + sessionToken + '"',
      )
      resp.participacao = {
        id: p.id,
        status: p.getString('status'),
        progress: JSON.parse(p.getString('progress') || 'null'),
        instrument_version: p.getInt('instrument_version'),
        answers: ownAnswers(p.id, bal.id),
      }
    } catch (_) {}
    return e.json(200, resp)
  }

  // ---- Líder autenticado ----
  const role = auth.getString('role')
  if (role !== 'participante' && role !== 'cliente') {
    return e.forbiddenError('Somente participantes acessam o balanço pela jornada')
  }
  var participant = null
  try {
    participant = $app.findFirstRecordByFilter('participants', 'user_id = "' + auth.id + '"')
  } catch (_) {
    try {
      participant = $app.findFirstRecordByFilter(
        'participants',
        'email = "' + auth.getString('email') + '"',
      )
    } catch (_2) {}
  }
  if (!participant) return e.badRequestError('Nenhum participante vinculado ao seu usuário')

  const companyId = participant.getString('company_id')
  if (!companyId) return e.json(200, { balances: [] })

  var balances = $app.findRecordsByFilter(
    'challenge_balances',
    'company_id = "' + companyId + '"',
    '-created',
    0,
    0,
  )
  var out = []
  for (var i = 0; i < balances.length; i++) {
    var b = balances[i]
    var total = $app.findRecordsByFilter(
      'challenge_participations',
      'balance_id = "' + b.id + '"',
      '',
      0,
      0,
    ).length
    var concluidas = $app.findRecordsByFilter(
      'challenge_participations',
      'balance_id = "' + b.id + '" && status = "concluida"',
      '',
      0,
      0,
    ).length
    var item = {
      id: b.id,
      challenge_text: b.getString('challenge_text'),
      transformation_pretendida: b.getString('transformation_pretendida'),
      ciclo: b.getString('ciclo'),
      status: b.getString('status'),
      instrument_version: b.getInt('instrument_version'),
      link_token: b.getString('link_token'), // para o líder convidar colaboradores
      counts: { total: total, concluidas: concluidas }, // CONTAGEM APENAS
      minha_participacao: null,
      devolutiva: null,
    }
    try {
      var mine = $app.findFirstRecordByFilter(
        'challenge_participations',
        'balance_id = "' +
          b.id +
          '" && perspective = "lider" && leader_participant_id = "' +
          participant.id +
          '"',
      )
      item.minha_participacao = {
        id: mine.id,
        status: mine.getString('status'),
        progress: JSON.parse(mine.getString('progress') || 'null'),
        instrument_version: mine.getInt('instrument_version'),
        answers: ownAnswers(mine.id, b.id),
      }
    } catch (_) {}
    if (b.getString('status') === 'devolutiva_publicada') {
      try {
        var dev = $app.findFirstRecordByFilter(
          'challenge_devolutivas',
          'balance_id = "' + b.id + '" && status = "publicado"',
        )
        var rawData = JSON.parse(dev.getString('blocks') || '[]')
        var devBlocks = Array.isArray(rawData)
          ? rawData
          : rawData && Array.isArray(rawData.blocks)
            ? rawData.blocks
            : []
        // devolutiva publicada pelo educador (inclui textos, imagens e gráficos da devolutiva)
        var safeBlocks = []
        for (var bl = 0; bl < devBlocks.length; bl++) {
          safeBlocks.push(devBlocks[bl])
        }
        item.devolutiva = { blocks: safeBlocks, published_at: dev.getString('published_at') }
      } catch (_) {}
    }
    out.push(item)
  }
  return e.json(200, { balances: out })
}

routerAdd('POST', '/backend/v1/balanco/state', handleBalancoState)
routerAdd('GET', '/backend/v1/balanco/list-journey', handleBalancoState)

// ---------------------------------------------------------------------------
// PÚBLICO/LÍDER: interact — conversa guiada com pergunta central + 1 aprofundamento
// ---------------------------------------------------------------------------
routerAdd('POST', '/backend/v1/balanco/interact', function (e) {
  const body = e.requestInfo().body || {}
  const sessionToken = typeof body.session_token === 'string' ? body.session_token.trim() : ''
  const linkToken = typeof body.token === 'string' ? body.token.trim() : ''
  const questionIdArg = typeof body.question_id === 'string' ? body.question_id.trim() : ''
  const text = typeof body.text === 'string' ? body.text.trim().substring(0, 20000) : ''
  const isSkip = Boolean(body.skip)
  const origin = body.origin === 'ditado' ? 'ditado' : 'digitado'
  const auth = e.auth

  // localizar participação
  var participation = null
  var balance = null
  var perspective = ''

  if (auth) {
    const role = auth.getString('role')
    if (role !== 'participante' && role !== 'cliente') {
      return e.forbiddenError('Somente participantes respondem pelo líder')
    }
    const balanceId = typeof body.balance_id === 'string' ? body.balance_id.trim() : ''
    if (!balanceId) return e.badRequestError('balance_id é obrigatório')
    try {
      balance = $app.findRecordById('challenge_balances', balanceId)
    } catch (_) {
      return e.notFoundError('Balanço não encontrado')
    }
    var participant = null
    try {
      participant = $app.findFirstRecordByFilter('participants', 'user_id = "' + auth.id + '"')
    } catch (_) {
      try {
        participant = $app.findFirstRecordByFilter(
          'participants',
          'email = "' + auth.getString('email') + '"',
        )
      } catch (_2) {}
    }
    if (!participant) return e.badRequestError('Nenhum participante vinculado ao seu usuário')
    try {
      participation = $app.findFirstRecordByFilter(
        'challenge_participations',
        'balance_id = "' +
          balanceId +
          '" && perspective = "lider" && leader_participant_id = "' +
          participant.id +
          '"',
      )
    } catch (_) {
      return e.notFoundError('Participação não iniciada')
    }
    perspective = 'lider'
  } else {
    if (!linkToken || !sessionToken) return e.badRequestError('Link inválido')
    try {
      balance = $app.findFirstRecordByFilter(
        'challenge_balances',
        'link_token = "' + linkToken + '"',
      )
    } catch (_) {
      return e.notFoundError('Balanço não encontrado')
    }
    try {
      participation = $app.findFirstRecordByFilter(
        'challenge_participations',
        'balance_id = "' + balance.id + '" && session_token = "' + sessionToken + '"',
      )
    } catch (_) {
      return e.notFoundError('Participação não iniciada')
    }
    perspective = 'colaborador'
  }

  if (balance.getString('status') !== 'coleta_em_andamento') {
    return e.badRequestError('A coleta deste balanço não está aberta')
  }

  var audience = perspective === 'lider' ? 'lider' : 'colaborador'

  // instrumento: dimensões ordenadas + perguntas do público
  var dims = $app.findRecordsByFilter(
    'challenge_dimensions',
    'balance_id = "' + balance.id + '"',
    'order',
    0,
    0,
  )
  var dimOrder = {}
  var dimTitle = {}
  for (var d = 0; d < dims.length; d++) {
    dimOrder[dims[d].id] = dims[d].getInt('order')
    dimTitle[dims[d].id] = dims[d].getString('title')
  }
  var allQ = $app.findRecordsByFilter(
    'challenge_questions',
    'balance_id = "' + balance.id + '"',
    'order',
    0,
    0,
  )
  var qs = []
  for (var q = 0; q < allQ.length; q++) {
    if (allQ[q].getString('audience') !== audience) continue
    qs.push({
      id: allQ[q].id,
      dimension_id: allQ[q].getString('dimension_id'),
      kind: allQ[q].getString('kind'),
      text: allQ[q].getString('text'),
      order: allQ[q].getInt('order'),
      dimOrder: dimOrder[allQ[q].getString('dimension_id')] || 0,
    })
  }
  qs.sort(function (a, b) {
    return a.dimOrder === b.dimOrder ? a.order - b.order : a.dimOrder - b.dimOrder
  })
  if (qs.length === 0) return e.badRequestError('Instrumento sem perguntas')

  // progresso (json lido com getString + JSON.parse)
  var progress = null
  try {
    progress = JSON.parse(participation.getString('progress') || 'null')
  } catch (_) {
    progress = null
  }
  var initNeeded =
    !progress || !Array.isArray(progress.items) || progress.items.length !== qs.length
  if (initNeeded) {
    var items = []
    for (var iq = 0; iq < qs.length; iq++) {
      items.push({
        question_id: qs[iq].id,
        status: 'nao_iniciada',
        awaiting_followup: false,
        followups: 0,
      })
    }
    progress = { items: items, done: false }
  }

  function activeIndex() {
    for (var i = 0; i < progress.items.length; i++) {
      if (progress.items[i].status === 'em_followup') return i
    }
    for (var j = 0; j < progress.items.length; j++) {
      if (progress.items[j].status === 'nao_iniciada') return j
    }
    return -1
  }

  function nextOpenIndex(from) {
    for (var i = from; i < progress.items.length; i++) {
      if (progress.items[i].status === 'nao_iniciada') return i
    }
    return -1
  }

  function closingSpeech() {
    return (
      'Obrigado por compartilhar suas percepções!\n' +
      'Sua contribuição foi registrada e será tratada com cuidado pela metanoia.\n' +
      'Ela ajuda a compreender como essa transformação está sendo vivida e percebida.'
    )
  }

  function saveAnswer(idx, answerText, answerOrigin, isFollowup) {
    var qid = progress.items[idx].question_id
    var existing = null
    try {
      existing = $app.findFirstRecordByFilter(
        'challenge_answers',
        'participation_id = "' + participation.id + '" && question_id = "' + qid + '"',
      )
    } catch (_) {}
    if (!existing) {
      const col = $app.findCollectionByNameOrId('challenge_answers')
      existing = new Record(col)
      existing.set('participation_id', participation.id)
      existing.set('question_id', qid)
      existing.set('origin', answerOrigin)
      existing.set('text', answerText)
      existing.set('followups', [])
      $app.save(existing)
      return existing
    }
    if (isFollowup) {
      var fus = []
      try {
        fus = JSON.parse(existing.getString('followups') || '[]')
      } catch (_) {
        fus = []
      }
      if (!Array.isArray(fus)) fus = []
      fus.push({ text: answerText, origin: answerOrigin, created: new Date().toISOString() })
      existing.set('followups', fus)
    } else {
      existing.set('text', answerText)
      existing.set('origin', answerOrigin)
    }
    existing.set('skipped', false)
    $app.save(existing)
    return existing
  }

  function skipAnswer(idx) {
    var qid = progress.items[idx].question_id
    var existing = null
    try {
      existing = $app.findFirstRecordByFilter(
        'challenge_answers',
        'participation_id = "' + participation.id + '" && question_id = "' + qid + '"',
      )
    } catch (_) {}
    if (!existing) {
      const col = $app.findCollectionByNameOrId('challenge_answers')
      existing = new Record(col)
      existing.set('participation_id', participation.id)
      existing.set('question_id', qid)
      existing.set('skipped', true)
      existing.set('followups', [])
      $app.save(existing)
    } else {
      existing.set('skipped', true)
      $app.save(existing)
    }
  }

  var DEFERRED_ACK = 'Sem problema! Podemos deixar essa para depois.'

  var SKIP_REGEX =
    /(não sei avaliar|nao sei avaliar|não sei|nao sei|prefiro não|prefiro nao|prefiro pular|pular essa|deixa pra depois|deixa para depois|sem resposta)/i
  function isSkipPhrase(t) {
    var s = (t || '').trim()
    return s.length > 0 && s.length <= 120 && SKIP_REGEX.test(s)
  }

  // ---- fala da IA: reconhecimento + (opcional) UM aprofundamento ----
  function aiSpeech(dimTitleText, questionText, answerText, followupCount) {
    var papel = perspective === 'lider' ? 'líder da empresa' : 'colaborador'
    var system =
      'Você é o conversador do Balanço do Desafio da metanoia.\n' +
      'Contexto: uma empresa está construindo um desafio de transformação. A IA investiga, organiza e amplia as possibilidades de compreensão; o educador interpreta, atribui sentido e orienta. NUNCA prescreva, aconselhe, elogie desempenho, atribua nota ou declare que o desafio foi alcançado.\n' +
      'Você conversa com o ' +
      papel +
      ' sobre UMA dimensão do desafio.\n' +
      'Dimensão: ' +
      dimTitleText +
      '\n' +
      'Pergunta central já feita: "' +
      questionText +
      '"\n' +
      'Resposta dada agora: "' +
      answerText +
      '"\n' +
      'Aprofundamentos já feitos nesta pergunta: ' +
      followupCount +
      '\n\n' +
      'REGRAS:\n' +
      '- Decida se vale UM aprofundamento. Regra geral: NÃO aprofunde quando a resposta já traz situação concreta, quando é simples e direta, quando a pessoa diz que não sabe, ou quando já houve um aprofundamento.\n' +
      '- Se a resposta relata um avanço SEM situação concreta: convide uma única vez a citar uma situação recente que evidencie isso.\n' +
      '- Se a resposta relata uma dificuldade SEM contexto: investigue uma única vez em quais situações ela aparece.\n' +
      '- Nunca presuma resposta positiva nem conduza à confirmação de evolução.\n' +
      '- Aceite respostas simples; não julgue; não exija justificativa; permita "não sei avaliar"; não insista.\n' +
      '- Uma pergunta por vez; texto breve (1 a 3 frases); nunca repita as palavras exatas da resposta; nunca pergunte algo já respondido.\n' +
      '- Se for apenas reconhecer (sem aprofundar), faça um reconhecimento breve e respeitoso SEM pergunta.\n' +
      'Retorne EXATAMENTE um objeto JSON: {"speech": "...", "followup": true|false}'
    var user = 'Gere a próxima fala do conversador.'
    try {
      var completion = $ai.chat({
        model: 'fast',
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      })
      var raw = (completion.choices[0].message.content || '').trim()
      var clean = raw
      if (clean.indexOf('```json') === 0) clean = clean.substring(7, clean.length - 3).trim()
      else if (clean.indexOf('```') === 0) clean = clean.substring(3, clean.length - 3).trim()
      var m = clean.match(/\{[\s\S]*\}/)
      if (m) clean = m[0]
      var parsed = JSON.parse(clean)
      return { speech: String(parsed.speech || ''), followup: Boolean(parsed.followup) }
    } catch (err) {
      console.error('[balanco interact AI error]', err)
      return { speech: 'Obrigado por compartilhar.', followup: false }
    }
  }

  var idx = activeIndex()
  var speech = ''
  var nowDone = false

  if (idx === -1) {
    // tudo percorrido
    speech = closingSpeech()
    nowDone = true
  } else if (!text && !isSkip) {
    // abrir a pergunta corrente (sem IA)
    var openQ =
      qs.filter(function (x) {
        return x.id === progress.items[idx].question_id
      })[0] || qs[idx]
    speech = dimTitle[openQ.dimension_id]
      ? dimTitle[openQ.dimension_id] + '\n\n' + openQ.text
      : openQ.text
  } else if (isSkip || (text && isSkipPhrase(text))) {
    skipAnswer(idx)
    progress.items[idx].status = 'pulada'
    progress.items[idx].awaiting_followup = false
    var nextSkip = nextOpenIndex(idx + 1)
    if (nextSkip === -1) {
      speech = DEFERRED_ACK + '\n\n' + closingSpeech()
      nowDone = true
    } else {
      var nqS =
        qs.filter(function (x) {
          return x.id === progress.items[nextSkip].question_id
        })[0] || qs[nextSkip]
      speech =
        DEFERRED_ACK +
        '\n\n' +
        (dimTitle[nqS.dimension_id] ? dimTitle[nqS.dimension_id] + '\n\n' : '') +
        nqS.text
    }
  } else {
    // resposta normal
    var isFollowup = progress.items[idx].status === 'em_followup'
    saveAnswer(idx, text, origin, isFollowup)
    var curQ =
      qs.filter(function (x) {
        return x.id === progress.items[idx].question_id
      })[0] || qs[idx]
    var ai = aiSpeech(
      dimTitle[curQ.dimension_id] || '',
      curQ.text,
      text,
      progress.items[idx].followups || 0,
    )

    if (ai.followup && !isFollowup) {
      // no máximo UM aprofundamento por pergunta
      progress.items[idx].status = 'em_followup'
      progress.items[idx].followups = (progress.items[idx].followups || 0) + 1
      speech = ai.speech
    } else {
      progress.items[idx].status = 'respondida'
      progress.items[idx].awaiting_followup = false
      var nextIdx = nextOpenIndex(idx + 1)
      if (nextIdx === -1) {
        speech = ai.speech + '\n\n' + closingSpeech()
        nowDone = true
      } else {
        var nq =
          qs.filter(function (x) {
            return x.id === progress.items[nextIdx].question_id
          })[0] || qs[nextIdx]
        speech =
          ai.speech +
          '\n\n' +
          (dimTitle[nq.dimension_id] ? dimTitle[nq.dimension_id] + '\n\n' : '') +
          nq.text
      }
    }
  }

  participation.set('progress', progress)
  if (nowDone) {
    participation.set('status', 'concluida')
  }
  $app.save(participation)

  if (nowDone) {
    try {
      var matchedInvInteract = $app.findFirstRecordByFilter(
        'challenge_invites',
        'matched_participation_id = "' + participation.id + '"',
      )
      if (
        matchedInvInteract &&
        matchedInvInteract.getString('status') !== 'correspondencia_pendente'
      ) {
        matchedInvInteract.set('status', 'concluido')
        $app.save(matchedInvInteract)
      }
    } catch (_) {}
  }

  return e.json(200, {
    speech: speech,
    progress: progress,
    done: nowDone,
    status: participation.getString('status'),
  })
})

// ---------------------------------------------------------------------------
// PÚBLICO/LÍDER: finish
// ---------------------------------------------------------------------------
routerAdd('POST', '/backend/v1/balanco/finish', function (e) {
  const body = e.requestInfo().body || {}
  const sessionToken = typeof body.session_token === 'string' ? body.session_token.trim() : ''
  const linkToken = typeof body.token === 'string' ? body.token.trim() : ''
  const auth = e.auth

  var participation = null
  if (auth) {
    const role = auth.getString('role')
    if (role !== 'participante' && role !== 'cliente') {
      return e.forbiddenError('Somente participantes encerram pelo líder')
    }
    const balanceId = typeof body.balance_id === 'string' ? body.balance_id.trim() : ''
    var participant = null
    try {
      participant = $app.findFirstRecordByFilter('participants', 'user_id = "' + auth.id + '"')
    } catch (_) {
      try {
        participant = $app.findFirstRecordByFilter(
          'participants',
          'email = "' + auth.getString('email') + '"',
        )
      } catch (_2) {}
    }
    if (!participant) return e.badRequestError('Nenhum participante vinculado ao seu usuário')
    try {
      participation = $app.findFirstRecordByFilter(
        'challenge_participations',
        'balance_id = "' +
          balanceId +
          '" && perspective = "lider" && leader_participant_id = "' +
          participant.id +
          '"',
      )
    } catch (_) {
      return e.notFoundError('Participação não iniciada')
    }
  } else {
    if (!linkToken || !sessionToken) return e.badRequestError('Link inválido')
    try {
      var balance = $app.findFirstRecordByFilter(
        'challenge_balances',
        'link_token = "' + linkToken + '"',
      )
      participation = $app.findFirstRecordByFilter(
        'challenge_participations',
        'balance_id = "' + balance.id + '" && session_token = "' + sessionToken + '"',
      )
    } catch (_) {
      return e.notFoundError('Participação não encontrada')
    }
  }

  participation.set('status', 'concluida')
  try {
    var prog = JSON.parse(participation.getString('progress') || 'null')
    if (prog && Array.isArray(prog.items)) {
      for (var i = 0; i < prog.items.length; i++) {
        if (prog.items[i].status === 'nao_iniciada' || prog.items[i].status === 'em_followup') {
          prog.items[i].status = 'pulada'
        }
      }
      prog.done = true
      participation.set('progress', prog)
    }
  } catch (_) {}
  $app.save(participation)

  // Atualizar invite associado, se houver
  try {
    var matchedInv = $app.findFirstRecordByFilter(
      'challenge_invites',
      'matched_participation_id = "' + participation.id + '"',
    )
    if (matchedInv && matchedInv.getString('status') !== 'correspondencia_pendente') {
      matchedInv.set('status', 'concluido')
      $app.save(matchedInv)
    }
  } catch (_) {}

  return e.json(200, { ok: true, id: participation.id, status: 'concluida' })
})

// ---------------------------------------------------------------------------
// EDUCADOR: detail — dados completos do balanço para o painel (admin/educador)
// ---------------------------------------------------------------------------
routerAdd('GET', '/backend/v1/balanco/detail', function (e) {
  var auth = e.auth
  if (!auth) return e.unauthorizedError('Autenticação necessária')
  var role = auth.getString('role')
  if (role !== 'admin' && role !== 'educador') return e.forbiddenError('Acesso restrito')

  // PocketBase não expõe query por requestInfo() na JSVM: usa o caminho da rota.
  // Padrão do projeto (dono_quiz): rota dinâmica quando precisa de parâmetro —
  // aqui aceita tanto querystring quanto corpo (POST fallback), mas registra GET.
  var url = e.request && e.request.url ? String(e.request.url) : ''
  var qs = ''
  var qIdx = url.indexOf('?')
  if (qIdx >= 0) qs = url.substring(qIdx + 1)
  var balanceId = ''
  var params = qs.split('&')
  for (var pi = 0; pi < params.length; pi++) {
    var kv = params[pi].split('=')
    if (kv[0] === 'id') balanceId = decodeURIComponent(kv[1] || '').trim()
  }
  if (!balanceId) {
    try {
      var bbody = e.requestInfo().body || {}
      if (typeof bbody.id === 'string') balanceId = bbody.id.trim()
      else if (typeof bbody.balance_id === 'string') balanceId = bbody.balance_id.trim()
    } catch (_) {}
  }
  if (!balanceId) return e.badRequestError('id é obrigatório')

  var balance
  try {
    balance = $app.findRecordById('challenge_balances', balanceId)
  } catch (_) {
    return e.notFoundError('Balanço não encontrado')
  }

  var company = null
  try {
    company = $app.findRecordById('companies', balance.getString('company_id'))
  } catch (_) {}

  var dims = $app.findRecordsByFilter(
    'challenge_dimensions',
    'balance_id = "' + balanceId + '"',
    'order',
    0,
    0,
  )
  var questions = $app.findRecordsByFilter(
    'challenge_questions',
    'balance_id = "' + balanceId + '"',
    'order',
    0,
    0,
  )
  var dimMap = {}
  var dimList = []
  for (var d = 0; d < dims.length; d++) {
    dimMap[dims[d].id] = dims[d].getString('title')
    dimList.push({
      id: dims[d].id,
      title: dims[d].getString('title'),
      order: dims[d].getInt('order'),
    })
  }
  var qMap = {}
  for (var q = 0; q < questions.length; q++) {
    qMap[questions[q].id] = {
      text: questions[q].getString('text'),
      kind: questions[q].getString('kind'),
      audience: questions[q].getString('audience'),
      dimension_id: questions[q].getString('dimension_id'),
      order: questions[q].getInt('order'),
    }
  }

  var parts = $app.findRecordsByFilter(
    'challenge_participations',
    'balance_id = "' + balanceId + '"',
    'created',
    0,
    0,
  )
  var concluidas = 0
  var partList = []
  for (var p = 0; p < parts.length; p++) {
    var part = parts[p]
    if (part.getString('status') === 'concluida') concluidas++
    var answersOut = []
    var answers = $app.findRecordsByFilter(
      'challenge_answers',
      'participation_id = "' + part.id + '"',
      'created',
      0,
      0,
    )
    for (var a = 0; a < answers.length; a++) {
      var ans = answers[a]
      var qd = qMap[ans.getString('question_id')] || { text: '', audience: '', kind: '' }
      var fus = []
      try {
        fus = JSON.parse(ans.getString('followups') || '[]')
      } catch (_) {
        fus = []
      }
      var followTxt = ''
      for (var f = 0; f < fus.length; f++) {
        followTxt += (followTxt ? ' | ' : '') + (fus[f] && fus[f].text ? fus[f].text : '')
      }
      var texto = ans.getString('text')
      var skipped = ans.getBool('skipped')
      answersOut.push({
        id: ans.id,
        question_label: qd.text + (followTxt ? ' — aprofundamento: ' + followTxt : ''),
        answer_text: skipped && !texto ? '' : texto,
      })
    }
    var participantName = ''
    if (part.getString('leader_participant_id')) {
      try {
        var lpart = $app.findRecordById('participants', part.getString('leader_participant_id'))
        participantName = lpart.getString('name')
      } catch (_) {}
    }
    partList.push({
      id: part.id,
      role: part.getString('perspective'),
      display_name: part.getString('display_name'),
      celular: part.getString('celular') || '',
      participant_name: participantName,
      status: part.getString('status'),
      instrument_version: part.getInt('instrument_version'),
      created: part.getString('created'),
      updated: part.getString('updated'),
      answers: answersOut,
    })
  }

  // Invites para acompanhamento nominal
  var invitesOut = []
  try {
    var invRecs = $app.findRecordsByFilter(
      'challenge_invites',
      'balance_id = "' + balanceId + '"',
      'created',
      0,
      0,
    )
    for (var inx = 0; inx < invRecs.length; inx++) {
      var ir = invRecs[inx]
      invitesOut.push({
        id: ir.id,
        balance_id: ir.getString('balance_id'),
        name: ir.getString('name'),
        celular: ir.getString('celular'),
        status: ir.getString('status'),
        matched_participation_id: ir.getString('matched_participation_id'),
        match_confirmed: ir.getBool('match_confirmed'),
        notes: ir.getString('notes'),
        created: ir.getString('created'),
        updated: ir.getString('updated'),
      })
    }
  } catch (_) {}

  // ---------------------------------------------------------------------------
  // Acompanhamento Nominal e Estatísticas Avançadas
  // ---------------------------------------------------------------------------
  var stats = {
    total_convidados: invitesOut.length,
    iniciadas: 0,
    concluidas: 0,
    em_andamento: 0,
    sem_participacao: 0,
    adesao_percent: null,
    concluidas_unicas: 0,
    concluidas_sem_match: 0,
  }

  var nominalList = []
  var matchedPartIds = {}
  var uniqueConcludedInvites = 0
  var pendingMatchesCount = 0

  function normName(s) {
    if (!s) return ''
    return String(s)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .replace(/\s+/g, ' ')
  }

  // Mapear cada convite para a nominalList
  for (var invIdx = 0; invIdx < invitesOut.length; invIdx++) {
    var inv = invitesOut[invIdx]
    var matchedPart = null
    if (inv.matched_participation_id) {
      for (var pmi = 0; pmi < partList.length; pmi++) {
        if (partList[pmi].id === inv.matched_participation_id) {
          matchedPart = partList[pmi]
          matchedPartIds[matchedPart.id] = inv.id
          break
        }
      }
    }

    var situacao = 'Aguardando participação'
    var situacaoRaw = 'aguardando'
    var matchStatus = 'none'
    var lastActivity = inv.updated || inv.created || ''
    var matchNote = ''

    if (inv.status === 'correspondencia_pendente') {
      situacao = 'Correspondência pendente'
      situacaoRaw = 'correspondencia_pendente'
      matchStatus = 'pending'
      pendingMatchesCount++
      matchNote = 'Ambiguidade ou múltiplos registros com nome semelhante'
    } else if (matchedPart) {
      if (matchedPart.status === 'concluida') {
        situacao = 'Concluído'
        situacaoRaw = 'concluido'
        uniqueConcludedInvites++
      } else {
        situacao = 'Em andamento'
        situacaoRaw = 'em_andamento'
      }
      matchStatus = inv.match_confirmed ? 'confirmed' : 'pending'
      lastActivity = matchedPart.updated || matchedPart.created || lastActivity
      matchNote = inv.match_confirmed
        ? 'Correspondência confirmada'
        : 'Correspondência automática estrita'
    } else if (inv.status === 'concluido') {
      situacao = 'Concluído'
      situacaoRaw = 'concluido'
      uniqueConcludedInvites++
    } else if (inv.status === 'em_andamento') {
      situacao = 'Em andamento'
      situacaoRaw = 'em_andamento'
    }

    nominalList.push({
      id: 'inv-' + inv.id,
      source: 'invite',
      invite_id: inv.id,
      participation_id: matchedPart ? matchedPart.id : undefined,
      name: inv.name,
      celular: (matchedPart && matchedPart.celular) || inv.celular || '',
      situacao: situacao,
      situacao_raw: situacaoRaw,
      last_activity: lastActivity,
      match_status: matchStatus,
      matched_participation_id:
        inv.matched_participation_id || (matchedPart ? matchedPart.id : undefined),
      match_note: matchNote,
    })
  }

  // Adicionar participações de colaboradores que NÃO foram associadas a nenhum convite da lista
  for (var p2 = 0; p2 < partList.length; p2++) {
    var colabPart = partList[p2]
    if (colabPart.role !== 'colaborador') continue
    if (matchedPartIds[colabPart.id]) continue // Já associada a um convite

    var pSituacao = colabPart.status === 'concluida' ? 'Concluído' : 'Em andamento'
    if (invitesOut.length > 0) {
      // Se há lista de convidados mas a participação está fora da lista ou ambígua
      pSituacao = 'Correspondência pendente'
      pendingMatchesCount++
    }

    nominalList.push({
      id: 'part-' + colabPart.id,
      source: 'participation',
      participation_id: colabPart.id,
      name: colabPart.display_name || 'Sem nome informado',
      celular: colabPart.celular || '',
      situacao: pSituacao,
      situacao_raw: colabPart.status,
      last_activity: colabPart.updated || colabPart.created || '',
      match_status: 'unmatched_participation',
      match_note: invitesOut.length > 0 ? 'Participação fora da lista ou não associada' : '',
    })

    if (colabPart.status === 'concluida') {
      stats.concluidas_sem_match++
    }
  }

  // Contagens para os cards de estatísticas (baseado nos colaboradores)
  var colabParts = partList.filter(function (cp) {
    return cp.role === 'colaborador'
  })
  stats.iniciadas = colabParts.length
  stats.concluidas = colabParts.filter(function (cp) {
    return cp.status === 'concluida'
  }).length
  stats.em_andamento = colabParts.filter(function (cp) {
    return cp.status === 'em_andamento'
  }).length

  if (invitesOut.length > 0) {
    stats.sem_participacao = invitesOut.filter(function (inv) {
      return !inv.matched_participation_id && inv.status === 'aguardando'
    }).length
    stats.concluidas_unicas = uniqueConcludedInvites

    // Regra de ouro da adesão:
    // 1. Calculado sobre convidados ÚNICOS concluídos (não duplicar se mesma pessoa responder 2x).
    // 2. NUNCA exibe 100% enquanto houver participações concluídas com correspondência pendente.
    var rawPercent = Math.round((uniqueConcludedInvites / invitesOut.length) * 100)
    if (rawPercent > 100) rawPercent = 100
    if (rawPercent === 100 && (pendingMatchesCount > 0 || stats.concluidas_sem_match > 0)) {
      rawPercent = 99 // Bloqueia 100% enquanto houver pendência
    }
    stats.adesao_percent = rawPercent
  } else {
    stats.sem_participacao = 0
    stats.adesao_percent = null // Sem lista, não calcula percentual de adesão
  }

  // proposal — dimensões com perguntas por papel, para edição no painel
  var dimsOut = []
  for (var di = 0; di < dimList.length; di++) {
    var dimItem = dimList[di]
    var lq = []
    var cq = []
    for (var qi = 0; qi < questions.length; qi++) {
      var qq = questions[qi]
      if (qq.getString('dimension_id') !== dimItem.id) continue
      var entry = { text: qq.getString('text'), kind: qq.getString('kind') }
      if (qq.getString('audience') === 'lider') lq.push(entry)
      else cq.push(entry)
    }
    var intentionVal = dims[di].getString('intention') || ''
    dimsOut.push({
      name: dimItem.title,
      intention: intentionVal,
      intencao_compreensao: intentionVal,
      leader_question: lq.length > 0 ? lq[0].text : '',
      collaborator_question: cq.length > 0 ? cq[0].text : '',
      leader_questions: lq.length > 0 ? lq : [{ text: '', kind: 'aberta' }],
      collaborator_questions: cq.length > 0 ? cq : [{ text: '', kind: 'aberta' }],
    })
  }
  var transfText = balance.getString('transformation_pretendida') || ''
  var proposal = null
  if (dimsOut.length > 0 || transfText.trim().length > 0) {
    proposal = {
      transformation_pretendida: transfText,
      dimensions: dimsOut,
    }
  }

  var notes = ''
  try {
    var noteRec = $app.findFirstRecordByFilter(
      'challenge_notes',
      'balance_id = "' + balanceId + '"',
    )
    notes = noteRec.getString('content')
  } catch (_) {}

  var devolutivaDraft = null
  try {
    var devRec = $app.findFirstRecordByFilter(
      'challenge_devolutivas',
      'balance_id = "' + balanceId + '"',
    )
    devolutivaDraft = devRec.getString('blocks')
  } catch (_) {}

  var consolidation = null
  try {
    var consRec = $app.findFirstRecordByFilter(
      'challenge_consolidations',
      'balance_id = "' + balanceId + '"',
      '-version',
    )
    var consData = {}
    try {
      consData = JSON.parse(consRec.getString('data') || '{}')
    } catch (_) {
      consData = {}
    }
    var points = []
    var secoes = consData.secoes || []
    for (var si = 0; si < secoes.length; si++) {
      var pts = secoes[si].pontos || []
      for (var sp = 0; sp < pts.length; sp++) {
        points.push({
          id: secoes[si].id + '-' + sp,
          text: pts[sp].texto || '',
          category: pts[sp].tipo || 'interpretacao_sugerida',
          refs: pts[sp].refs || [],
        })
      }
    }
    consolidation = {
      resumo_participantes: consData.resumo_participantes || '',
      distribuicao: consData.distribuicao || [],
      points: points,
      charts: null,
    }
  } catch (_) {}

  return e.json(200, {
    id: balance.id,
    company_name: company ? company.getString('name') : '',
    challenge_text: balance.getString('challenge_text'),
    transformation_pretendida: balance.getString('transformation_pretendida'),
    ciclo: balance.getString('ciclo'),
    periodo: '',
    status: balance.getString('status'),
    instrument_version: balance.getInt('instrument_version'),
    link_token: balance.getString('link_token'),
    proposal: proposal,
    notes: notes,
    devolutiva_draft: devolutivaDraft,
    consolidation: consolidation,
    counts: { total: partList.length, concluidas: concluidas },
    participations: partList,
    invites: invitesOut,
    stats: stats,
    nominal_list: nominalList,
  })
})

// ---------------------------------------------------------------------------
// EDUCADOR: refs — respostas que fundamentam um ponto da consolidação
// ---------------------------------------------------------------------------
routerAdd('GET', '/backend/v1/balanco/refs', function (e) {
  var auth = e.auth
  if (!auth) return e.unauthorizedError('Autenticação necessária')
  var role = auth.getString('role')
  if (role !== 'admin' && role !== 'educador') return e.forbiddenError('Acesso restrito')

  var url = e.request && e.request.url ? String(e.request.url) : ''
  var qs = ''
  var qIdx = url.indexOf('?')
  if (qIdx >= 0) qs = url.substring(qIdx + 1)
  var balanceId = ''
  var ids = []
  var params = qs.split('&')
  for (var pi = 0; pi < params.length; pi++) {
    var kv = params[pi].split('=')
    if (kv[0] === 'balance_id') balanceId = decodeURIComponent(kv[1] || '').trim()
    else if (kv[0] === 'ids') {
      var raw = decodeURIComponent(kv[1] || '')
      var partsIds = raw.split(',')
      for (var ii = 0; ii < partsIds.length; ii++) {
        var idv = partsIds[ii].trim()
        if (idv) ids.push(idv)
      }
    }
  }
  if (!balanceId || ids.length === 0) return e.badRequestError('balance_id e ids são obrigatórios')

  var balance = null
  try {
    balance = $app.findRecordById('challenge_balances', balanceId)
  } catch (_) {
    return e.notFoundError('Balanço não encontrado')
  }

  var questions = $app.findRecordsByFilter(
    'challenge_questions',
    'balance_id = "' + balanceId + '"',
    'order',
    0,
    0,
  )
  var qMap = {}
  for (var q = 0; q < questions.length; q++) {
    qMap[questions[q].id] = questions[q].getString('text')
  }
  var parts = $app.findRecordsByFilter(
    'challenge_participations',
    'balance_id = "' + balanceId + '"',
    'created',
    0,
    0,
  )
  var partMap = {}
  for (var p = 0; p < parts.length; p++) {
    var pn = parts[p].getString('display_name')
    if (parts[p].getString('perspective') === 'lider') {
      try {
        var lp = $app.findRecordById('participants', parts[p].getString('leader_participant_id'))
        pn = lp.getString('name')
      } catch (_) {}
    }
    partMap[parts[p].id] = pn
  }

  var answersOut = []
  for (var ai = 0; ai < ids.length; ai++) {
    var ans = null
    try {
      ans = $app.findRecordById('challenge_answers', ids[ai])
    } catch (_) {
      continue
    }
    var texto = ans.getString('text')
    var skipped = ans.getBool('skipped')
    answersOut.push({
      id: ans.id,
      question_label: qMap[ans.getString('question_id')] || '',
      answer_text: skipped && !texto ? '' : texto,
      display_name: partMap[ans.getString('participation_id')] || 'Anônimo',
    })
  }
  return e.json(200, { answers: answersOut })
})

// ---------------------------------------------------------------------------
// EDUCADOR: save-devolutiva — salva rascunho da devolutiva (a IA nunca publica)
// ---------------------------------------------------------------------------
routerAdd('POST', '/backend/v1/balanco/save-devolutiva', function (e) {
  var auth = e.auth
  if (!auth) return e.unauthorizedError('Autenticação necessária')
  var role = auth.getString('role')
  if (role !== 'admin' && role !== 'educador') return e.forbiddenError('Acesso restrito')

  const sbody = e.requestInfo().body || {}
  const sbalanceId = typeof sbody.balance_id === 'string' ? sbody.balance_id.trim() : ''
  if (!sbalanceId) return e.badRequestError('balance_id é obrigatório')
  var dev = sbody.devolutiva || {}
  if (typeof dev !== 'object' || dev === null) return e.badRequestError('devolutiva inválida')

  try {
    var existing = null
    try {
      existing = $app.findFirstRecordByFilter(
        'challenge_devolutivas',
        'balance_id = "' + sbalanceId + '"',
      )
    } catch (_) {}
    var payload = {
      text: typeof dev.text === 'string' ? dev.text : '',
      blocks: Array.isArray(dev.blocks) ? dev.blocks : [],
    }
    var blocksJson = JSON.stringify(payload)
    if (existing) {
      existing.set('blocks', blocksJson)
      $app.save(existing)
    } else {
      const dcol = $app.findCollectionByNameOrId('challenge_devolutivas')
      var drec = new Record(dcol)
      drec.set('balance_id', sbalanceId)
      drec.set('blocks', blocksJson)
      drec.set('status', 'rascunho')
      $app.save(drec)
    }
    return e.json(200, { ok: true })
  } catch (err) {
    return e.json(500, {
      error: 'Falha ao salvar devolutiva: ' + (err && err.message ? err.message : String(err)),
    })
  }
})

// ---------------------------------------------------------------------------
// EDUCADOR: save-notes — notas privadas do educador (nunca publicadas)
// ---------------------------------------------------------------------------
routerAdd('POST', '/backend/v1/balanco/save-notes', function (e) {
  var auth = e.auth
  if (!auth) return e.unauthorizedError('Autenticação necessária')
  var role = auth.getString('role')
  if (role !== 'admin' && role !== 'educador') return e.forbiddenError('Acesso restrito')

  const nbody = e.requestInfo().body || {}
  const nbalanceId = typeof nbody.balance_id === 'string' ? nbody.balance_id.trim() : ''
  if (!nbalanceId) return e.badRequestError('balance_id é obrigatório')
  var notesText = typeof nbody.notes === 'string' ? nbody.notes : ''

  try {
    var existingNote = null
    try {
      existingNote = $app.findFirstRecordByFilter(
        'challenge_notes',
        'balance_id = "' + nbalanceId + '"',
      )
    } catch (_) {}
    if (existingNote) {
      existingNote.set('content', notesText)
      $app.save(existingNote)
    } else {
      const ncol = $app.findCollectionByNameOrId('challenge_notes')
      var nrec = new Record(ncol)
      nrec.set('balance_id', nbalanceId)
      nrec.set('content', notesText)
      $app.save(nrec)
    }
    return e.json(200, { ok: true })
  } catch (err) {
    return e.json(500, {
      error: 'Falha ao salvar notas: ' + (err && err.message ? err.message : String(err)),
    })
  }
})

// ---------------------------------------------------------------------------
// EDUCADOR: save-instrument — salva ajustes da proposta editada no painel
// ---------------------------------------------------------------------------
routerAdd('POST', '/backend/v1/balanco/save-instrument', function (e) {
  var auth = e.auth
  if (!auth) return e.unauthorizedError('Autenticação necessária')
  var role = auth.getString('role')
  if (role !== 'admin' && role !== 'educador') return e.forbiddenError('Acesso restrito')

  const ibody = e.requestInfo().body || {}
  const ibalanceId = typeof ibody.balance_id === 'string' ? ibody.balance_id.trim() : ''
  if (!ibalanceId) return e.badRequestError('balance_id é obrigatório')
  var proposal = ibody.proposal || null
  if (!proposal || !Array.isArray(proposal.dimensions)) {
    return e.badRequestError('proposal inválida')
  }

  try {
    var balance = $app.findRecordById('challenge_balances', ibalanceId)
    var status = balance.getString('status')
    if (status !== 'rascunho') {
      return e.badRequestError('O instrumento só pode ser ajustado antes do início da coleta')
    }
    var oldQ = $app.findRecordsByFilter(
      'challenge_questions',
      'balance_id = "' + ibalanceId + '"',
      '',
      0,
      0,
    )
    for (var oq = 0; oq < oldQ.length; oq++) $app.delete(oldQ[oq])
    var oldD = $app.findRecordsByFilter(
      'challenge_dimensions',
      'balance_id = "' + ibalanceId + '"',
      '',
      0,
      0,
    )
    for (var od = 0; od < oldD.length; od++) $app.delete(oldD[od])
    var dimsCol = $app.findCollectionByNameOrId('challenge_dimensions')
    var qCol = $app.findCollectionByNameOrId('challenge_questions')
    var newDims = proposal.dimensions
    for (var i = 0; i < newDims.length; i++) {
      var dim = newDims[i]
      var dimRec = new Record(dimsCol)
      dimRec.set('balance_id', ibalanceId)
      dimRec.set('title', String(dim.name || '').substring(0, 500))
      dimRec.set(
        'intention',
        String(dim.intencao_compreensao || dim.intention || '').substring(0, 2000),
      )
      dimRec.set('order', i)
      $app.save(dimRec)
      var grupos = [
        { audience: 'lider', main: dim.leader_question, list: dim.leader_questions },
        {
          audience: 'colaborador',
          main: dim.collaborator_question,
          list: dim.collaborator_questions,
        },
      ]
      for (var g = 0; g < grupos.length; g++) {
        var rawList = Array.isArray(grupos[g].list) ? grupos[g].list : []
        var principal = String(grupos[g].main || '').trim()
        var lista = []
        if (principal) {
          lista.push({ text: principal, kind: 'estruturada' })
        }
        for (var ri = 0; ri < rawList.length; ri++) {
          var rItem = rawList[ri]
          if (!rItem) continue
          var rText = String(rItem.text || '').trim()
          if (!rText) continue
          // Evitar duplicar pergunta principal se estiver na lista
          if (rText === principal) continue
          lista.push({ text: rText, kind: rItem.kind === 'aberta' ? 'aberta' : 'estruturada' })
        }
        for (var pi2 = 0; pi2 < lista.length; pi2++) {
          var item = lista[pi2]
          var kind = item.kind === 'aberta' ? 'aberta' : 'estruturada'
          var qRec = new Record(qCol)
          qRec.set('balance_id', ibalanceId)
          qRec.set('dimension_id', dimRec.id)
          qRec.set('audience', grupos[g].audience)
          qRec.set('kind', kind)
          qRec.set('text', String(item.text).substring(0, 2000))
          qRec.set('order', pi2)
          $app.save(qRec)
        }
      }
    }
    if (typeof proposal.transformation_pretendida === 'string') {
      balance.set(
        'transformation_pretendida',
        proposal.transformation_pretendida.substring(0, 4000),
      )
      $app.save(balance)
    }
    return e.json(200, { ok: true })
  } catch (err) {
    return e.json(500, {
      error: 'Falha ao salvar instrumento: ' + (err && err.message ? err.message : String(err)),
    })
  }
})

// ---------------------------------------------------------------------------
// EDUCADOR: close-collection — encerra a coleta (coleta_em_andamento → coleta_encerrada)
// ---------------------------------------------------------------------------
routerAdd('POST', '/backend/v1/balanco/close-collection', function (e) {
  var auth = e.auth
  if (!auth) return e.unauthorizedError('Autenticação necessária')
  var role = auth.getString('role')
  if (role !== 'admin' && role !== 'educador') return e.forbiddenError('Acesso restrito')

  const cbody = e.requestInfo().body || {}
  const cbalanceId = typeof cbody.balance_id === 'string' ? cbody.balance_id.trim() : ''
  if (!cbalanceId) return e.badRequestError('balance_id é obrigatório')

  try {
    var balance = $app.findRecordById('challenge_balances', cbalanceId)
    if (balance.getString('status') !== 'coleta_em_andamento') {
      return e.badRequestError('A coleta não está em andamento')
    }
    balance.set('status', 'coleta_encerrada')
    $app.save(balance)

    // Tratar sessões de colaboradores em andamento: fechar graciosamente sem comprometer dados
    try {
      var runningParts = $app.findRecordsByFilter(
        'challenge_participations',
        'balance_id = "' + cbalanceId + '" && status = "em_andamento"',
        '',
        0,
        0,
      )
      for (var rpi = 0; rpi < runningParts.length; rpi++) {
        var rp = runningParts[rpi]
        // Se já respondeu ao menos uma pergunta, conclui para que suas respostas sejam aproveitadas na consolidação
        var hasAnswers = false
        try {
          var partAns = $app.findRecordsByFilter(
            'challenge_answers',
            'participation_id = "' + rp.id + '"',
            '',
            1,
            0,
          )
          if (partAns && partAns.length > 0) hasAnswers = true
        } catch (_) {}

        if (hasAnswers) {
          rp.set('status', 'concluida')
          $app.save(rp)
          try {
            var matchedInv = $app.findFirstRecordByFilter(
              'challenge_invites',
              'matched_participation_id = "' + rp.id + '"',
            )
            if (matchedInv && matchedInv.getString('status') !== 'correspondencia_pendente') {
              matchedInv.set('status', 'concluido')
              $app.save(matchedInv)
            }
          } catch (_) {}
        }
      }
    } catch (_) {}

    return e.json(200, { ok: true })
  } catch (err) {
    return e.json(500, {
      error: 'Falha ao encerrar coleta: ' + (err && err.message ? err.message : String(err)),
    })
  }
})

// ---------------------------------------------------------------------------
// EDUCADOR: start-curation — inicia curadoria (consolidacao_disponivel → curadoria_em_andamento)
// ---------------------------------------------------------------------------
routerAdd('POST', '/backend/v1/balanco/start-curation', function (e) {
  var auth = e.auth
  if (!auth) return e.unauthorizedError('Autenticação necessária')
  var role = auth.getString('role')
  if (role !== 'admin' && role !== 'educador') return e.forbiddenError('Acesso restrito')

  const sbody2 = e.requestInfo().body || {}
  const sbalanceId2 = typeof sbody2.balance_id === 'string' ? sbody2.balance_id.trim() : ''
  if (!sbalanceId2) return e.badRequestError('balance_id é obrigatório')

  try {
    var balance = $app.findRecordById('challenge_balances', sbalanceId2)
    if (balance.getString('status') !== 'consolidacao_disponivel') {
      return e.badRequestError('A consolidação não está disponível')
    }
    balance.set('status', 'curadoria_em_andamento')
    $app.save(balance)
    return e.json(200, { ok: true })
  } catch (err) {
    return e.json(500, {
      error: 'Falha ao iniciar curadoria: ' + (err && err.message ? err.message : String(err)),
    })
  }
})

// ---------------------------------------------------------------------------
// EDUCADOR: draft — IA propõe transformação + dimensões + perguntas
// ---------------------------------------------------------------------------
function handleBalancoDraft(e) {
  var auth = e.auth
  if (!auth) return e.unauthorizedError('Autenticação necessária')
  var role = auth.getString('role')
  if (role !== 'admin' && role !== 'educador') return e.forbiddenError('Acesso restrito')

  const body = e.requestInfo().body || {}
  const balanceId = typeof body.balance_id === 'string' ? body.balance_id.trim() : ''
  if (!balanceId) return e.badRequestError('balance_id é obrigatório')

  var balance
  try {
    balance = $app.findRecordById('challenge_balances', balanceId)
  } catch (_) {
    return e.notFoundError('Balanço não encontrado')
  }
  var challengeText = balance.getString('challenge_text')
  var company = null
  try {
    company = $app.findRecordById('companies', balance.getString('company_id'))
  } catch (_) {}

  var system =
    'Você apoia educadores da metanoia a estruturar o instrumento de investigação "Balanço do Desafio".\n' +
    'A metanoia acompanha empresas que constroem um "desafio" — uma intenção de transformação para um período.\n' +
    'PRINCÍPIO: a IA investiga, organiza e amplia as possibilidades de compreensão. Não formula metas, indicadores nem critérios de avaliação.\n' +
    'CRÍTICO METODOLÓGICO METANOIA: quando o desafio citar "riqueza" ou "riquezas", compreenda no sentido amplo da metodologia metanoia — geração de valor em múltiplas dimensões (prosperidade compartilhada, desenvolvimento humano, conhecimento, legado e sustentabilidade), NUNCA reduzida apenas a faturamento, lucro ou métricas financeiras. As perguntas devem refletir essa amplitude de geração de valor.\n' +
    'TAREFA: a partir do texto do desafio (VERBATIM, da empresa), propor:\n' +
    '1. transformation_pretendida: a transformação pretendida, expressa com AS EXPRESSÕES DO TEXTO ORIGINAL — parafraseie o mínimo possível, não invente metas nem indicadores.\n' +
    '2. dimensoes: de 3 a 5 dimensões de investigação extraídas do próprio texto. SEM categorias fixas ou prontas (nada de "comunicação", "processos" genéricos): cada dimensão nasce de uma expressão do desafio. O título da dimensão usa as palavras do desafio.\n' +
    '3. Para cada dimensão, perguntas para dois públicos — perguntas CENTRAIS FIXAS COMPARÁVEIS (mesma dimensão, perspectiva diferente):\n' +
    '   - lider: como o líder percebe essa dimensão no ciclo (ex.: "Como você percebe a evolução de X neste ciclo?").\n' +
    '   - colaborador: como o colaborador percebe a mesma dimensão na própria vivência (ex.: "Que mudanças você percebe em X para realizar o trabalho e tomar decisões?").\n' +
    '   - para cada público: 1 pergunta estruturada (essa central) + 1 pergunta aberta de abertura maior.\n' +
    '   - As perguntas centrais precisam ser comparáveis entre líder e colaborador (mesma dimensão, ângulo compatível).\n' +
    'Retorne EXATAMENTE um objeto JSON:\n' +
    '{"transformation_pretendida":"...","dimensoes":[{"titulo":"...","intencao":"...","lider":[{"kind":"estruturada","text":"..."},{"kind":"aberta","text":"..."}],"colaborador":[{"kind":"estruturada","text":"..."},{"kind":"aberta","text":"..."}]}]}'

  var user =
    'Empresa: ' +
    (company ? company.getString('name') : '') +
    '\n' +
    'Texto do desafio (verbatim): "' +
    challengeText +
    '"\n' +
    'Gere a proposta.'

  var replyText = ''
  try {
    var completion = $ai.chat({
      model: 'fast',
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    })
    replyText = completion.choices[0].message.content || ''
  } catch (err) {
    console.error('[balanco draft AI error]', err)
    return e.badRequestError(
      'Erro ao comunicar com a inteligência: ' + (err && err.message ? err.message : String(err)),
    )
  }

  var parsed = null
  try {
    var clean = replyText.trim()
    if (clean.indexOf('```json') === 0) clean = clean.substring(7, clean.length - 3).trim()
    else if (clean.indexOf('```') === 0) clean = clean.substring(3, clean.length - 3).trim()
    var m = clean.match(/\{[\s\S]*\}/)
    if (m) clean = m[0]
    parsed = JSON.parse(clean)
  } catch (pErr) {
    console.error('[balanco draft parse error]', replyText)
    return e.badRequestError('A inteligência retornou uma proposta ilegível. Tente novamente.')
  }
  if (!parsed || !Array.isArray(parsed.dimensoes) || parsed.dimensoes.length === 0) {
    return e.badRequestError('A proposta da inteligência veio sem dimensões. Tente novamente.')
  }

  // persistir proposta: substitui dimensões/perguntas existentes (apenas em rascunho/antes da coleta)
  var status = balance.getString('status')
  if (status !== 'rascunho') {
    return e.badRequestError('O instrumento só pode ser refeito antes do início da coleta')
  }
  try {
    var oldQ = $app.findRecordsByFilter(
      'challenge_questions',
      'balance_id = "' + balanceId + '"',
      '',
      0,
      0,
    )
    for (var oq = 0; oq < oldQ.length; oq++) $app.delete(oldQ[oq])
    var oldD = $app.findRecordsByFilter(
      'challenge_dimensions',
      'balance_id = "' + balanceId + '"',
      '',
      0,
      0,
    )
    for (var od = 0; od < oldD.length; od++) $app.delete(oldD[od])
  } catch (cleanupErr) {
    console.error('[balanco draft cleanup error]', cleanupErr)
  }

  var dimsCol = $app.findCollectionByNameOrId('challenge_dimensions')
  var qCol = $app.findCollectionByNameOrId('challenge_questions')
  for (var i = 0; i < parsed.dimensoes.length; i++) {
    var dim = parsed.dimensoes[i]
    var dimRec = new Record(dimsCol)
    dimRec.set('balance_id', balanceId)
    dimRec.set('title', String(dim.titulo || '').substring(0, 500))
    dimRec.set(
      'intention',
      String(dim.intencao || dim.o_que_queremos_compreender || '').substring(0, 2000),
    )
    dimRec.set('order', i)
    $app.save(dimRec)
    var grupos = [
      { audience: 'lider', list: dim.lider },
      { audience: 'colaborador', list: dim.colaborador },
    ]
    for (var g = 0; g < grupos.length; g++) {
      var list = Array.isArray(grupos[g].list) ? grupos[g].list : []
      for (var p = 0; p < list.length; p++) {
        var kind = list[p].kind === 'aberta' ? 'aberta' : 'estruturada'
        var qRec = new Record(qCol)
        qRec.set('balance_id', balanceId)
        qRec.set('dimension_id', dimRec.id)
        qRec.set('audience', grupos[g].audience)
        qRec.set('kind', kind)
        qRec.set('text', String(list[p].text || '').substring(0, 2000))
        qRec.set('order', p)
        $app.save(qRec)
      }
    }
  }
  if (parsed.transformation_pretendida) {
    balance.set(
      'transformation_pretendida',
      String(parsed.transformation_pretendida).substring(0, 4000),
    )
    $app.save(balance)
  }
  return e.json(200, { ok: true })
}

routerAdd('POST', '/backend/v1/balanco/draft', handleBalancoDraft)
routerAdd('POST', '/backend/v1/balanco/propose', handleBalancoDraft)

// ---------------------------------------------------------------------------
// EDUCADOR: activate — ativa coleta, gera link_token, fixa versão
// ---------------------------------------------------------------------------
routerAdd('POST', '/backend/v1/balanco/activate', function (e) {
  var auth = e.auth
  if (!auth) return e.unauthorizedError('Autenticação necessária')
  var role = auth.getString('role')
  if (role !== 'admin' && role !== 'educador') return e.forbiddenError('Acesso restrito')

  const body = e.requestInfo().body || {}
  const balanceId = typeof body.balance_id === 'string' ? body.balance_id.trim() : ''
  if (!balanceId) return e.badRequestError('balance_id é obrigatório')

  try {
    var balance = $app.findRecordById('challenge_balances', balanceId)

    // Validação estrita: não permitir ativar sem perguntas válidas
    var activeDims = $app.findRecordsByFilter(
      'challenge_dimensions',
      'balance_id = "' + balanceId + '"',
      'order',
      0,
      0,
    )
    if (activeDims.length === 0) {
      return e.badRequestError(
        'Não é possível ativar a coleta de um instrumento sem dimensões cadastradas.',
      )
    }
    var activeQuestions = $app.findRecordsByFilter(
      'challenge_questions',
      'balance_id = "' + balanceId + '"',
      'order',
      0,
      0,
    )
    if (activeQuestions.length === 0) {
      return e.badRequestError(
        'Não é possível ativar a coleta de um instrumento sem perguntas válidas.',
      )
    }
    var hasLeaderQ = false
    var hasCollabQ = false
    for (var aqi = 0; aqi < activeQuestions.length; aqi++) {
      var qTxt = String(activeQuestions[aqi].getString('text') || '').trim()
      var qAud = activeQuestions[aqi].getString('audience')
      if (qTxt.length > 0) {
        if (qAud === 'lider') hasLeaderQ = true
        if (qAud === 'colaborador') hasCollabQ = true
      }
    }
    if (!hasLeaderQ || !hasCollabQ) {
      return e.badRequestError(
        'O instrumento precisa ter perguntas válidas tanto para o líder quanto para os colaboradores.',
      )
    }

    var anyAnswers = 0
    try {
      var parts = $app.findRecordsByFilter(
        'challenge_participations',
        'balance_id = "' + balanceId + '"',
        '',
        0,
        0,
      )
      for (var pi = 0; pi < parts.length; pi++) {
        anyAnswers += $app.findRecordsByFilter(
          'challenge_answers',
          'participation_id = "' + parts[pi].id + '"',
          '',
          0,
          0,
        ).length
      }
    } catch (_) {}
    var version = balance.getInt('instrument_version') || 1
    if (anyAnswers > 0) {
      // alteração relevante NUNCA é retroativa: nova versão para novas participações
      version = version + 1
    }
    var token = balance.getString('link_token')
    if (!token) {
      token =
        'blc-' +
        Math.random().toString(36).substring(2, 10) +
        Math.random().toString(36).substring(2, 10)
    }
    balance.set('link_token', token)
    balance.set('instrument_version', version)
    balance.set('status', 'coleta_em_andamento')
    $app.save(balance)
    return e.json(200, { ok: true, link_token: token, instrument_version: version })
  } catch (err) {
    return e.json(500, {
      error: 'Falha ao ativar: ' + (err && err.message ? err.message : String(err)),
    })
  }
})

// ---------------------------------------------------------------------------
// EDUCADOR: consolidate — IA gera consolidação com rastreabilidade
// ---------------------------------------------------------------------------
routerAdd('POST', '/backend/v1/balanco/consolidate', function (e) {
  var auth = e.auth
  if (!auth) return e.unauthorizedError('Autenticação necessária')
  var role = auth.getString('role')
  if (role !== 'admin' && role !== 'educador') return e.forbiddenError('Acesso restrito')

  const body = e.requestInfo().body || {}
  const balanceId = typeof body.balance_id === 'string' ? body.balance_id.trim() : ''
  var balance
  try {
    balance = $app.findRecordById('challenge_balances', balanceId)
  } catch (_) {
    return e.notFoundError('Balanço não encontrado')
  }

  // montar dossiê de respostas (com ids — rastreabilidade)
  var dims = $app.findRecordsByFilter(
    'challenge_dimensions',
    'balance_id = "' + balanceId + '"',
    'order',
    0,
    0,
  )
  var dimMap = {}
  for (var d = 0; d < dims.length; d++) dimMap[dims[d].id] = dims[d].getString('title')
  var questions = $app.findRecordsByFilter(
    'challenge_questions',
    'balance_id = "' + balanceId + '"',
    'order',
    0,
    0,
  )
  var qMap = {}
  for (var q = 0; q < questions.length; q++) {
    qMap[questions[q].id] = {
      text: questions[q].getString('text'),
      audience: questions[q].getString('audience'),
      dimension: dimMap[questions[q].getString('dimension_id')] || '',
    }
  }
  var parts = $app.findRecordsByFilter(
    'challenge_participations',
    'balance_id = "' + balanceId + '"',
    'created',
    0,
    0,
  )
  if (parts.length === 0) return e.badRequestError('Nenhuma participação registrada neste balanço')

  var linhas = []
  var lideres = 0
  var colaboradores = 0
  for (var p = 0; p < parts.length; p++) {
    var part = parts[p]
    var persp = part.getString('perspective')
    if (persp === 'lider') lideres++
    else colaboradores++
    var ident = part.getString('display_name')
      ? part.getString('display_name')
      : persp === 'lider'
        ? 'líder'
        : 'colaborador anônimo'
    linhas.push(
      '--- PARTICIPANTE ' +
        (p + 1) +
        ' | perspectiva: ' +
        persp +
        ' | identificação: ' +
        ident +
        ' | participação_id: ' +
        part.id,
    )
    var answers = $app.findRecordsByFilter(
      'challenge_answers',
      'participation_id = "' + part.id + '"',
      'created',
      0,
      0,
    )
    for (var a = 0; a < answers.length; a++) {
      var ans = answers[a]
      var qd = qMap[ans.getString('question_id')] || { text: '', audience: '', dimension: '' }
      var fus = []
      try {
        fus = JSON.parse(ans.getString('followups') || '[]')
      } catch (_) {
        fus = []
      }
      var followTxt = ''
      for (var f = 0; f < fus.length; f++) {
        followTxt += ' | aprofundamento: ' + (fus[f] && fus[f].text ? fus[f].text : '')
      }
      var texto = ans.getString('text')
      var skipped = ans.getBool('skipped')
      linhas.push(
        '[resposta_id: ' +
          ans.id +
          '] dimensão: ' +
          qd.dimension +
          ' | público: ' +
          qd.audience +
          ' | pergunta: ' +
          qd.text +
          (skipped && !texto
            ? ' | (pulado — sem resposta)'
            : ' | resposta: "' + texto + '"' + followTxt),
      )
    }
  }

  var system =
    'Você é a inteligência de investigação do Balanço do Desafio da metanoia.\n' +
    'PRINCÍPIO: a IA investiga, organiza e amplia as possibilidades de compreensão. O educador interpreta, atribui sentido e orienta os próximos passos.\n' +
    'Você recebe as respostas de uma investigação com líderes e colaboradores de uma empresa sobre o desafio de transformação do ciclo.\n' +
    'TAREFA: produzir a CONSOLIDAÇÃO DA INVESTIGAÇÃO para o educador.\n\n' +
    'GUARDRAILS OBRIGATÓRIOS:\n' +
    '- Distinga SEMPRE quatro camadas e rotule cada ponto: "percepcao_relatada" (o que a pessoa disse perceber), "evidencia_apresentada" (situação concreta citada pela pessoa), "interpretacao_sugerida" (hipótese sua, claramente marcada como possibilidade) e "informacao_desconhecida" (ausência de dados — use "Não identificado neste período.").\n' +
    '- RASTREABILIDADE: cada ponto lista em "refs" os ids das respostas que o fundamentam (campo resposta_id). Se um ponto não se fundamenta em respostas específicas, refs fica vazio e o tipo é interpretacao_sugerida.\n' +
    '- REGRA DE OURO CONTRA ALUCINAÇÃO: é proibido inventar fatos, números, situações ou declarações que não estejam nas respostas.\n' +
    '- NUNCA atribua notas de desempenho, nunca compare pessoas entre si, nunca declare que o desafio foi alcançado (ou não).\n' +
    '- NUNCA identifique indivíduos: fale em "líderes" e "colaboradores".\n' +
    '- Distinga percepções de líderes das de colaboradores; aponte aproximações e divergências entre as perspectivas (com refs).\n' +
    '- Aceite a ausência: dimensões sem dados viram "informacao_desconhecida".\n' +
    '- LIMITAÇÃO DA AMOSTRA: explicite sempre em "resumo_participantes" a limitação de se tratar de uma amostra inicial reduzida (apenas as participações recebidas), destacando a necessidade de cautela contra generalizações precipitadas e indicando que os achados representam pontos de partida para reflexão educativa com o educador.\n\n' +
    'Retorne EXATAMENTE um objeto JSON:\n' +
    '{"resumo_participantes":"texto curto (quantos lideres, quantos colaboradores)","distribuicao":[{"dimension_id":"id da dimensão","dimension":"título","percepcao_lideres":"...","percepcao_colaboradores":"...","refs":["id"]}],"secoes":[{"id":"avancos","titulo":"Avanços relatados","pontos":[{"texto":"...","tipo":"percepcao_relatada|evidencia_apresentada|interpretacao_sugerida|informacao_desconhecida","refs":["id"]}]},{"id":"dificuldades","titulo":"Dificuldades e tensões","pontos":[...]},{"id":"aproximacoes","titulo":"Aproximações entre líder e colaboradores","pontos":[...]},{"id":"divergencias","titulo":"Divergências de percepção","pontos":[...]},{"id":"questoes_aprofundar","titulo":"Questões a aprofundar","pontos":[...]},{"id":"oportunidades_educativas","titulo":"Oportunidades educativas","pontos":[...]}]}'

  var user =
    'DESAFIO DA EMPRESA (verbatim): "' +
    balance.getString('challenge_text') +
    '"\n\n' +
    'TRANSFORMAÇÃO PRETENDIDA: "' +
    balance.getString('transformation_pretendida') +
    '"\n\n' +
    'RESPOSTAS DA INVESTIGAÇÃO:\n' +
    linhas.join('\n') +
    '\n\n' +
    'Totais: ' +
    lideres +
    ' líder(es), ' +
    colaboradores +
    ' colaborador(es).\n' +
    'Gere a consolidação.'

  var replyText = ''
  try {
    var completion = $ai.chat({
      model: 'fast',
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    })
    replyText = completion.choices[0].message.content || ''
  } catch (err) {
    console.error('[balanco consolidate AI error]', err)
    return e.badRequestError(
      'Erro ao comunicar com a inteligência: ' + (err && err.message ? err.message : String(err)),
    )
  }

  var parsed = null
  try {
    var clean = replyText.trim()
    if (clean.indexOf('```json') === 0) clean = clean.substring(7, clean.length - 3).trim()
    else if (clean.indexOf('```') === 0) clean = clean.substring(3, clean.length - 3).trim()
    var m = clean.match(/\{[\s\S]*\}/)
    if (m) clean = m[0]
    parsed = JSON.parse(clean)
  } catch (pErr) {
    console.error('[balanco consolidate parse error]', replyText)
    return e.badRequestError('A consolidação retornou ilegível. Tente novamente.')
  }

  var prevCount = $app.findRecordsByFilter(
    'challenge_consolidations',
    'balance_id = "' + balanceId + '"',
    '',
    0,
    0,
  ).length
  const col = $app.findCollectionByNameOrId('challenge_consolidations')
  var rec = new Record(col)
  rec.set('balance_id', balanceId)
  rec.set('data', JSON.stringify(parsed))
  rec.set('content', '')
  rec.set('version', prevCount + 1)
  $app.save(rec)

  balance.set('status', 'consolidacao_disponivel')
  $app.save(balance)

  return e.json(200, { ok: true, consolidation_id: rec.id, version: prevCount + 1 })
})

// ---------------------------------------------------------------------------
// EDUCADOR: chat — diálogo da curadoria fundamentado nas respostas
// ---------------------------------------------------------------------------
routerAdd('POST', '/backend/v1/balanco/chat', function (e) {
  var auth = e.auth
  if (!auth) return e.unauthorizedError('Autenticação necessária')
  var role = auth.getString('role')
  if (role !== 'admin' && role !== 'educador') return e.forbiddenError('Acesso restrito')

  const body = e.requestInfo().body || {}
  const balanceId = typeof body.balance_id === 'string' ? body.balance_id.trim() : ''
  var history = Array.isArray(body.messages) ? body.messages : []
  if (!balanceId) return e.badRequestError('balance_id é obrigatório')
  if (history.length === 0) return e.badRequestError('mensagem obrigatória')

  var balance
  try {
    balance = $app.findRecordById('challenge_balances', balanceId)
  } catch (_) {
    return e.notFoundError('Balanço não encontrado')
  }

  // dossiê compacto das respostas (mesma montagem da consolidação)
  var dims = $app.findRecordsByFilter(
    'challenge_dimensions',
    'balance_id = "' + balanceId + '"',
    'order',
    0,
    0,
  )
  var dimMap = {}
  for (var d = 0; d < dims.length; d++) dimMap[dims[d].id] = dims[d].getString('title')
  var questions = $app.findRecordsByFilter(
    'challenge_questions',
    'balance_id = "' + balanceId + '"',
    'order',
    0,
    0,
  )
  var qMap = {}
  for (var q = 0; q < questions.length; q++) {
    qMap[questions[q].id] = {
      text: questions[q].getString('text'),
      audience: questions[q].getString('audience'),
      dimension: dimMap[questions[q].getString('dimension_id')] || '',
    }
  }
  var parts = $app.findRecordsByFilter(
    'challenge_participations',
    'balance_id = "' + balanceId + '"',
    'created',
    0,
    0,
  )
  var linhas = []
  for (var p = 0; p < parts.length; p++) {
    var part = parts[p]
    linhas.push('--- participante | perspectiva: ' + part.getString('perspective'))
    var answers = $app.findRecordsByFilter(
      'challenge_answers',
      'participation_id = "' + part.id + '"',
      'created',
      0,
      0,
    )
    for (var a = 0; a < answers.length; a++) {
      var ans = answers[a]
      var qd = qMap[ans.getString('question_id')] || { text: '', audience: '', dimension: '' }
      linhas.push(
        '[resposta_id: ' +
          ans.id +
          '] ' +
          qd.dimension +
          ' (' +
          qd.audience +
          '): ' +
          qd.text +
          ' → "' +
          (ans.getBool('skipped') && !ans.getString('text') ? '(pulada)' : ans.getString('text')) +
          '"',
      )
    }
  }

  var system =
    'Você é a inteligência de apoio à Curadoria Educativa do Balanço do Desafio da metanoia.\n' +
    'Você dialoga com o EDUCADOR (não com participantes). O educador interpreta, atribui sentido e orienta os próximos passos — você investiga, organiza e amplia possibilidades de compreensão.\n' +
    'PRINCÍPIOS:\n' +
    '- Fundamente tudo nas respostas reais apresentadas abaixo (cite os resposta_id quando apoiar um ponto em dados).\n' +
    '- Reconheça lacunas: quando a investigação não trouxe dados, diga claramente que a informação é desconhecida ("Não identificado neste período.") — nunca preencha por inferência.\n' +
    '- Distingua percepção relatada, evidência apresentada, interpretação sugerida e informação desconhecida.\n' +
    '- Não atribua notas de desempenho; não declare o desafio alcançado; não prescreva soluções prontas — ofereça possibilidades de compreensão e perguntas para o educador pensar.\n' +
    '- Respostas breves e diretas (até 3 parágrafos), em português.\n\n' +
    'DESAFIO DA EMPRESA: "' +
    balance.getString('challenge_text') +
    '"\n\nRESPOSTAS:\n' +
    linhas.join('\n')

  var msgs = [{ role: 'system', content: system }]
  for (var i = 0; i < history.length; i++) {
    var h = history[i]
    if (!h || typeof h.content !== 'string' || !h.content.trim()) continue
    msgs.push({
      role: h.role === 'assistant' ? 'assistant' : 'user',
      content: h.content.substring(0, 8000),
    })
  }

  try {
    var completion = $ai.chat({ model: 'fast', messages: msgs })
    var speech = (completion.choices[0].message.content || '').trim()
    return e.json(200, { speech: speech })
  } catch (err) {
    console.error('[balanco chat AI error]', err)
    return e.badRequestError(
      'Erro ao comunicar com a inteligência: ' + (err && err.message ? err.message : String(err)),
    )
  }
})

// ---------------------------------------------------------------------------
// EDUCADOR: publish — publicação EXPLÍCITA da devolutiva (a IA nunca publica)
// ---------------------------------------------------------------------------
routerAdd('POST', '/backend/v1/balanco/publish', function (e) {
  var auth = e.auth
  if (!auth) return e.unauthorizedError('Autenticação necessária')
  var role = auth.getString('role')
  if (role !== 'admin' && role !== 'educador') return e.forbiddenError('Acesso restrito')

  const body = e.requestInfo().body || {}
  const balanceId = typeof body.balance_id === 'string' ? body.balance_id.trim() : ''
  try {
    var dev = $app.findFirstRecordByFilter(
      'challenge_devolutivas',
      'balance_id = "' + balanceId + '"',
    )
    var blocks = []
    try {
      var rawParsed = JSON.parse(dev.getString('blocks') || '[]')
      if (Array.isArray(rawParsed)) {
        blocks = rawParsed
      } else if (rawParsed && Array.isArray(rawParsed.blocks)) {
        blocks = rawParsed.blocks
      }
    } catch (_) {
      blocks = []
    }
    if (!Array.isArray(blocks) || blocks.length === 0) {
      return e.badRequestError('A devolutiva está vazia — construa o conteúdo antes de publicar')
    }
    dev.set('status', 'publicado')
    dev.set('published_at', new Date().toISOString())
    $app.save(dev)

    var balance = $app.findRecordById('challenge_balances', balanceId)
    balance.set('status', 'devolutiva_publicada')
    $app.save(balance)
    return e.json(200, { ok: true })
  } catch (_) {
    return e.badRequestError('Crie a devolutiva antes de publicar')
  }
})

// ---------------------------------------------------------------------------
// EDUCADOR: save-invites — salvar lista de convidados para acompanhamento nominal
// ---------------------------------------------------------------------------
routerAdd('POST', '/backend/v1/balanco/save-invites', function (e) {
  var auth = e.auth
  if (!auth) return e.unauthorizedError('Autenticação necessária')
  var role = auth.getString('role')
  if (role !== 'admin' && role !== 'educador') return e.forbiddenError('Acesso restrito')

  const body = e.requestInfo().body || {}
  const balanceId = typeof body.balance_id === 'string' ? body.balance_id.trim() : ''
  const items = Array.isArray(body.invites) ? body.invites : []
  if (!balanceId) return e.badRequestError('balance_id é obrigatório')

  try {
    $app.findRecordById('challenge_balances', balanceId)
  } catch (_) {
    return e.notFoundError('Balanço não encontrado')
  }

  try {
    var invCol = $app.findCollectionByNameOrId('challenge_invites')
    var existingInvites = $app.findRecordsByFilter(
      'challenge_invites',
      'balance_id = "' + balanceId + '"',
      '',
      0,
      0,
    )
    var existingMap = {}
    for (var ex = 0; ex < existingInvites.length; ex++) {
      existingMap[existingInvites[ex].id] = existingInvites[ex]
    }

    var sentIds = {}
    for (var i = 0; i < items.length; i++) {
      var item = items[i]
      if (!item) continue
      var name = typeof item.name === 'string' ? item.name.trim().substring(0, 200) : ''
      if (!name) continue
      var celular = typeof item.celular === 'string' ? item.celular.trim().substring(0, 50) : ''
      var id = typeof item.id === 'string' ? item.id.trim() : ''

      var rec
      if (id && existingMap[id]) {
        rec = existingMap[id]
        sentIds[id] = true
      } else {
        rec = new Record(invCol)
        rec.set('balance_id', balanceId)
        rec.set('status', 'aguardando')
        rec.set('match_confirmed', false)
      }
      rec.set('name', name)
      rec.set('celular', celular)
      if (typeof item.notes === 'string') rec.set('notes', item.notes.substring(0, 500))
      $app.save(rec)
      sentIds[rec.id] = true
    }

    // Se delete_missing for verdadeiro (ex: educador removeu convidado antes da coleta)
    if (body.delete_missing === true) {
      for (var ex2 = 0; ex2 < existingInvites.length; ex2++) {
        var oldRec = existingInvites[ex2]
        if (!sentIds[oldRec.id]) {
          $app.delete(oldRec)
        }
      }
    }

    // Reavaliar correspondências estritas e inequívocas para novos convidados
    var allInvites = $app.findRecordsByFilter(
      'challenge_invites',
      'balance_id = "' + balanceId + '"',
      '',
      0,
      0,
    )
    var allParts = $app.findRecordsByFilter(
      'challenge_participations',
      'balance_id = "' + balanceId + '" && perspective = "colaborador"',
      '',
      0,
      0,
    )

    for (var ai = 0; ai < allInvites.length; ai++) {
      var currentInv = allInvites[ai]
      if (
        currentInv.getString('matched_participation_id') &&
        currentInv.getBool('match_confirmed')
      ) {
        continue // já confirmado manualmente
      }
      var cleanInvName = currentInv
        .getString('name')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim()
        .replace(/\s+/g, ' ')
      var matchedParts = []
      for (var pi = 0; pi < allParts.length; pi++) {
        var cp = allParts[pi]
        var cleanCpName = cp
          .getString('display_name')
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .trim()
          .replace(/\s+/g, ' ')
        if (cleanCpName === cleanInvName) {
          matchedParts.push(cp)
        }
      }
      // Se exatamente 1 corresponde exato
      if (matchedParts.length === 1) {
        var matchedPart = matchedParts[0]
        currentInv.set('matched_participation_id', matchedPart.id)
        currentInv.set(
          'status',
          matchedPart.getString('status') === 'concluida' ? 'concluido' : 'em_andamento',
        )
        $app.save(currentInv)
      } else if (matchedParts.length > 1) {
        // Ambiguidade detectada! Exige confirmação do educador
        currentInv.set('status', 'correspondencia_pendente')
        $app.save(currentInv)
      }
    }

    return e.json(200, { ok: true })
  } catch (err) {
    return e.json(500, {
      error: 'Falha ao salvar convidados: ' + (err && err.message ? err.message : String(err)),
    })
  }
})

// ---------------------------------------------------------------------------
// EDUCADOR: match-invite — confirmar ou ajustar correspondência manualmente
// ---------------------------------------------------------------------------
routerAdd('POST', '/backend/v1/balanco/match-invite', function (e) {
  var auth = e.auth
  if (!auth) return e.unauthorizedError('Autenticação necessária')
  var role = auth.getString('role')
  if (role !== 'admin' && role !== 'educador') return e.forbiddenError('Acesso restrito')

  const body = e.requestInfo().body || {}
  const inviteId = typeof body.invite_id === 'string' ? body.invite_id.trim() : ''
  const participationId =
    typeof body.participation_id === 'string' ? body.participation_id.trim() : ''
  const action = typeof body.action === 'string' ? body.action.trim() : 'confirm' // confirm | unmatch

  if (!inviteId) return e.badRequestError('invite_id é obrigatório')

  try {
    var invRec = $app.findRecordById('challenge_invites', inviteId)
    if (action === 'unmatch') {
      invRec.set('matched_participation_id', '')
      invRec.set('match_confirmed', false)
      invRec.set('status', 'aguardando')
      $app.save(invRec)
      return e.json(200, { ok: true })
    }

    if (!participationId)
      return e.badRequestError('participation_id é obrigatório para confirmar associação')
    var partRec = $app.findRecordById('challenge_participations', participationId)
    invRec.set('matched_participation_id', partRec.id)
    invRec.set('match_confirmed', true)
    invRec.set('status', partRec.getString('status') === 'concluida' ? 'concluido' : 'em_andamento')
    $app.save(invRec)

    return e.json(200, { ok: true })
  } catch (err) {
    return e.json(500, {
      error: 'Falha ao processar associação: ' + (err && err.message ? err.message : String(err)),
    })
  }
})

// ---------------------------------------------------------------------------
// EDUCADOR: delete — exclusão definitiva APENAS de rascunhos sem dependências
// ---------------------------------------------------------------------------
routerAdd('POST', '/backend/v1/balanco/delete', function (e) {
  var auth = e.auth
  if (!auth) return e.unauthorizedError('Autenticação necessária')
  var role = auth.getString('role')
  if (role !== 'admin' && role !== 'educador') return e.forbiddenError('Acesso restrito')

  const body = e.requestInfo().body || {}
  const balanceId = typeof body.balance_id === 'string' ? body.balance_id.trim() : ''
  if (!balanceId) return e.badRequestError('balance_id é obrigatório')

  try {
    var balance = $app.findRecordById('challenge_balances', balanceId)
    var status = balance.getString('status')

    // Regra estrita: apenas rascunho pode ser excluído definitivamente
    if (status !== 'rascunho') {
      return e.badRequestError(
        'Apenas balanços em rascunho podem ser excluídos definitivamente. Balanços com coleta iniciada ou histórico devem ser Encerrados, Cancelados ou Arquivados.',
      )
    }

    // Verificar se existem respostas registradas
    var answersCount = 0
    var parts = $app.findRecordsByFilter(
      'challenge_participations',
      'balance_id = "' + balanceId + '"',
      '',
      0,
      0,
    )
    for (var pi = 0; pi < parts.length; pi++) {
      var ans = $app.findRecordsByFilter(
        'challenge_answers',
        'participation_id = "' + parts[pi].id + '"',
        '',
        0,
        0,
      )
      answersCount += ans.length
    }
    if (answersCount > 0) {
      return e.badRequestError(
        'Não é possível excluir o balanço pois existem ' +
          answersCount +
          ' resposta(s) registradas. Utilize a opção de arquivamento para preservar a integridade histórica.',
      )
    }

    // Verificar se existem devolutivas ou consolidação
    var devCount = $app.findRecordsByFilter(
      'challenge_devolutivas',
      'balance_id = "' + balanceId + '"',
      '',
      0,
      0,
    ).length
    var consCount = $app.findRecordsByFilter(
      'challenge_consolidations',
      'balance_id = "' + balanceId + '"',
      '',
      0,
      0,
    ).length
    if (devCount > 0 || consCount > 0) {
      return e.badRequestError(
        'Não é possível excluir o balanço pois já existem consolidações ou devolutivas geradas.',
      )
    }

    // Limpar convites
    var invites = $app.findRecordsByFilter(
      'challenge_invites',
      'balance_id = "' + balanceId + '"',
      '',
      0,
      0,
    )
    for (var ii = 0; ii < invites.length; ii++) {
      $app.delete(invites[ii])
    }

    // Limpar participações vazias se houver
    for (var ppi = 0; ppi < parts.length; ppi++) {
      $app.delete(parts[ppi])
    }

    // Limpar perguntas
    var questions = $app.findRecordsByFilter(
      'challenge_questions',
      'balance_id = "' + balanceId + '"',
      '',
      0,
      0,
    )
    for (var qi = 0; qi < questions.length; qi++) {
      $app.delete(questions[qi])
    }

    // Limpar dimensões
    var dims = $app.findRecordsByFilter(
      'challenge_dimensions',
      'balance_id = "' + balanceId + '"',
      '',
      0,
      0,
    )
    for (var di = 0; di < dims.length; di++) {
      $app.delete(dims[di])
    }

    // Excluir o balanço
    $app.delete(balance)

    return e.json(200, { ok: true })
  } catch (err) {
    return e.json(500, {
      error: 'Falha ao excluir balanço: ' + (err && err.message ? err.message : String(err)),
    })
  }
})

// ---------------------------------------------------------------------------
// EDUCADOR: duplicate — duplica instrumento em novo rascunho sem dados pessoais
// ---------------------------------------------------------------------------
routerAdd('POST', '/backend/v1/balanco/duplicate', function (e) {
  var auth = e.auth
  if (!auth) return e.unauthorizedError('Autenticação necessária')
  var role = auth.getString('role')
  if (role !== 'admin' && role !== 'educador') return e.forbiddenError('Acesso restrito')

  const body = e.requestInfo().body || {}
  const sourceBalanceId = typeof body.balance_id === 'string' ? body.balance_id.trim() : ''
  if (!sourceBalanceId) return e.badRequestError('balance_id é obrigatório')

  try {
    var source = $app.findRecordById('challenge_balances', sourceBalanceId)

    var balCol = $app.findCollectionByNameOrId('challenge_balances')
    var dimsCol = $app.findCollectionByNameOrId('challenge_dimensions')
    var qCol = $app.findCollectionByNameOrId('challenge_questions')

    var newBalance = new Record(balCol)
    newBalance.set('company_id', source.getString('company_id'))
    newBalance.set('challenge_text', source.getString('challenge_text'))
    newBalance.set('transformation_pretendida', source.getString('transformation_pretendida'))
    newBalance.set('cycle_label', (source.getString('cycle_label') || 'Ciclo') + ' (Cópia)')
    newBalance.set('status', 'rascunho')
    newBalance.set('instrument_version', 1)
    newBalance.set('link_token', '') // Novo token será gerado ao ativar
    newBalance.set('created_by', auth.id)
    $app.save(newBalance)

    // Copiar dimensões e perguntas do instrumento
    var sourceDims = $app.findRecordsByFilter(
      'challenge_dimensions',
      'balance_id = "' + sourceBalanceId + '"',
      'order',
      0,
      0,
    )
    for (var di = 0; di < sourceDims.length; di++) {
      var sDim = sourceDims[di]
      var newDim = new Record(dimsCol)
      newDim.set('balance_id', newBalance.id)
      newDim.set('title', sDim.getString('title'))
      newDim.set('intention', sDim.getString('intention'))
      newDim.set('order', sDim.getInt('order') || di)
      $app.save(newDim)

      var sQuestions = $app.findRecordsByFilter(
        'challenge_questions',
        'dimension_id = "' + sDim.id + '"',
        'order',
        0,
        0,
      )
      for (var qi = 0; qi < sQuestions.length; qi++) {
        var sQ = sQuestions[qi]
        var newQ = new Record(qCol)
        newQ.set('balance_id', newBalance.id)
        newQ.set('dimension_id', newDim.id)
        newQ.set('audience', sQ.getString('audience'))
        newQ.set('kind', sQ.getString('kind'))
        newQ.set('text', sQ.getString('text'))
        newQ.set('order', sQ.getInt('order') || qi)
        $app.save(newQ)
      }
    }

    return e.json(200, { ok: true, new_balance_id: newBalance.id })
  } catch (err) {
    return e.json(500, {
      error: 'Falha ao duplicar balanço: ' + (err && err.message ? err.message : String(err)),
    })
  }
})

// ---------------------------------------------------------------------------
// EDUCADOR: archive / unarchive — arquivar ou recuperar balanço
// ---------------------------------------------------------------------------
routerAdd('POST', '/backend/v1/balanco/archive', function (e) {
  var auth = e.auth
  if (!auth) return e.unauthorizedError('Autenticação necessária')
  var role = auth.getString('role')
  if (role !== 'admin' && role !== 'educador') return e.forbiddenError('Acesso restrito')

  const body = e.requestInfo().body || {}
  const balanceId = typeof body.balance_id === 'string' ? body.balance_id.trim() : ''
  const unarchive = body.unarchive === true
  if (!balanceId) return e.badRequestError('balance_id é obrigatório')

  try {
    var balance = $app.findRecordById('challenge_balances', balanceId)
    var currentStatus = balance.getString('status')

    if (unarchive) {
      if (currentStatus !== 'arquivado') {
        return e.badRequestError('O balanço não está arquivado')
      }
      // Restaurar para estado anterior ou rascunho/coleta_encerrada
      balance.set('status', 'coleta_encerrada')
      $app.save(balance)
      return e.json(200, { ok: true, status: 'coleta_encerrada' })
    }

    if (currentStatus === 'arquivado') {
      return e.badRequestError('O balanço já se encontra arquivado')
    }

    balance.set('status', 'arquivado')
    $app.save(balance)
    return e.json(200, { ok: true, status: 'arquivado' })
  } catch (err) {
    return e.json(500, {
      error: 'Falha ao arquivar balanço: ' + (err && err.message ? err.message : String(err)),
    })
  }
})

// ---------------------------------------------------------------------------
// EDUCADOR: cancel — cancelar balanço com coleta em andamento
// ---------------------------------------------------------------------------
routerAdd('POST', '/backend/v1/balanco/cancel', function (e) {
  var auth = e.auth
  if (!auth) return e.unauthorizedError('Autenticação necessária')
  var role = auth.getString('role')
  if (role !== 'admin' && role !== 'educador') return e.forbiddenError('Acesso restrito')

  const body = e.requestInfo().body || {}
  const balanceId = typeof body.balance_id === 'string' ? body.balance_id.trim() : ''
  if (!balanceId) return e.badRequestError('balance_id é obrigatório')

  try {
    var balance = $app.findRecordById('challenge_balances', balanceId)
    var currentStatus = balance.getString('status')
    if (currentStatus !== 'coleta_em_andamento' && currentStatus !== 'rascunho') {
      return e.badRequestError(
        'Apenas balanços em rascunho ou com coleta em andamento podem ser cancelados',
      )
    }

    balance.set('status', 'cancelado')
    $app.save(balance)
    return e.json(200, { ok: true, status: 'cancelado' })
  } catch (err) {
    return e.json(500, {
      error: 'Falha ao cancelar balanço: ' + (err && err.message ? err.message : String(err)),
    })
  }
})
