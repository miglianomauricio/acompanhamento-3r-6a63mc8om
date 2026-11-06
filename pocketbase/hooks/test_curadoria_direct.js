// Teste direto executado dentro do cron sem HTTP loopback
cronAdd('curadoria_direct_validator', '* * * * *', function () {
  cronRemove('curadoria_direct_validator')
  console.log('[CURADORIA_DIRECT_START]')

  var balanceId = 'cwvhho5q3nrcddi'
  var leaderUserId = 'loc8qpaagxs0e1w' // Lais (cliente/líder da Autoform)
  var educatorUserId = 'w63030u4011o724' // Marcus (educador)

  // 1. ACESSO E ANÁLISE (Consolidação 4 camadas, dimensões, líder x colaborador, refs)
  try {
    var cons = $app.findFirstRecordByFilter(
      'challenge_consolidations',
      'balance_id = "' + balanceId + '"',
    )
    var points = JSON.parse(cons.getString('points') || '[]')
    var resumo = cons.getString('resumo_participantes')
    var dist = JSON.parse(cons.getString('distribuicao') || '[]')

    var cats = {
      percepcao_relatada: 0,
      evidencia_apresentada: 0,
      interpretacao_sugerida: 0,
      informacao_desconhecida: 0,
    }
    var sampleRefs = []
    for (var i = 0; i < points.length; i++) {
      var c = points[i].category
      if (cats[c] !== undefined) cats[c]++
      if (points[i].refs && points[i].refs.length > 0 && sampleRefs.length === 0) {
        sampleRefs = points[i].refs
      }
    }

    // Consulta de rastreabilidade para as respostas referenciadas
    var resolvedAnswers = []
    for (var r = 0; r < sampleRefs.length; r++) {
      try {
        var ans = $app.findRecordById('challenge_answers', sampleRefs[r])
        var part = $app.findRecordById('challenge_participations', ans.getString('participation_id'))
        var q = $app.findRecordById('challenge_questions', ans.getString('question_id'))
        resolvedAnswers.push({
          answer_id: ans.id,
          text: ans.getString('text'),
          perspective: part.getString('perspective'),
          question: q.getString('text'),
        })
      } catch (e) {
        resolvedAnswers.push({ error: String(e) })
      }
    }

    console.log('[EVAL_T1_SUCCESS]: ' + JSON.stringify({
      points_count: points.length,
      resumo_sample_limit: resumo.substring(0, 100),
      distribuicao_dims: dist.length,
      categories: cats,
      sample_refs: sampleRefs,
      resolved_answers_count: resolvedAnswers.length,
      sample_resolved: resolvedAnswers[0] || null,
    }))
  } catch (err1) {
    console.error('[EVAL_T1_ERROR]: ' + String(err1))
  }

  // 2. INVESTIGAR COM A IA
  try {
    var balance = $app.findRecordById('challenge_balances', balanceId)
    var dims = $app.findRecordsByFilter('challenge_dimensions', 'balance_id = "' + balanceId + '"', 'order', 0, 0)
    var dimMap = {}
    for (var d = 0; d < dims.length; d++) dimMap[dims[d].id] = dims[d].getString('title')
    var questions = $app.findRecordsByFilter('challenge_questions', 'balance_id = "' + balanceId + '"', 'order', 0, 0)
    var qMap = {}
    for (var q = 0; q < questions.length; q++) {
      qMap[questions[q].id] = {
        text: questions[q].getString('text'),
        audience: questions[q].getString('audience'),
        dimension: dimMap[questions[q].getString('dimension_id')] || '',
      }
    }
    var parts = $app.findRecordsByFilter('challenge_participations', 'balance_id = "' + balanceId + '"', 'created', 0, 0)
    var linhas = []
    for (var p = 0; p < parts.length; p++) {
      var part = parts[p]
      linhas.push('--- participante | perspectiva: ' + part.getString('perspective'))
      var answers = $app.findRecordsByFilter('challenge_answers', 'participation_id = "' + part.id + '"', 'created', 0, 0)
      for (var a = 0; a < answers.length; a++) {
        var ans = answers[a]
        var qd = qMap[ans.getString('question_id')] || { text: '', audience: '', dimension: '' }
        linhas.push('[resposta_id: ' + ans.id + '] ' + qd.dimension + ' (' + qd.audience + '): ' + qd.text + ' → "' + (ans.getBool('skipped') && !ans.getString('text') ? '(pulada)' : ans.getString('text')) + '"')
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
      'DESAFIO DA EMPRESA: "' + balance.getString('challenge_text') + '"\n\nRESPOSTAS:\n' + linhas.join('\n')

    var q1 = 'Que diferenças de percepção aparecem entre o líder e o colaborador em relação à comunicação? Quais respostas fundamentam essa interpretação e o que ainda não sabemos?'
    var comp1 = $ai.chat({
      model: 'fast',
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: q1 },
      ],
    })
    var speech1 = (comp1.choices[0].message.content || '').trim()

    var q2 = 'Com base nessa lacuna sobre o que ainda não sabemos, que pergunta investigativa o educador pode levar para a próxima conversa com o líder?'
    var comp2 = $ai.chat({
      model: 'fast',
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: q1 },
        { role: 'assistant', content: speech1 },
        { role: 'user', content: q2 },
      ],
    })
    var speech2 = (comp2.choices[0].message.content || '').trim()

    console.log('[EVAL_T2_Q1]: ' + speech1)
    console.log('[EVAL_T2_Q2]: ' + speech2)
  } catch (err2) {
    console.error('[EVAL_T2_ERROR]: ' + String(err2))
  }

  // 3. ANOTAÇÕES PRIVADAS
  try {
    var noteContent = 'Anotação privada do educador Marcus (Validação v0.0.214): Focar na discrepância entre a comunicação interna vista pelo líder e a sensação de desalinhamento do colaborador.'
    var noteCol = $app.findCollectionByNameOrId('challenge_notes')
    var existingNote = null
    try {
      existingNote = $app.findFirstRecordByFilter('challenge_notes', 'balance_id = "' + balanceId + '"')
    } catch (_) {}

    if (existingNote) {
      existingNote.set('content', noteContent)
      $app.save(existingNote)
    } else {
      var nrec = new Record(noteCol)
      nrec.set('balance_id', balanceId)
      nrec.set('educator_id', educatorUserId)
      nrec.set('content', noteContent)
      $app.save(nrec)
    }

    // Reabertura e verificação
    var reloadedNote = $app.findFirstRecordByFilter('challenge_notes', 'balance_id = "' + balanceId + '"')
    var noteMatches = reloadedNote.getString('content') === noteContent

    // Verificação de Regras da coleção challenge_notes
    // listRule, viewRule, createRule, updateRule, deleteRule
    var noteRules = {
      listRule: noteCol.listRule,
      viewRule: noteCol.viewRule,
      createRule: noteCol.createRule,
      updateRule: noteCol.updateRule,
    }

    console.log('[EVAL_T3_SUCCESS]: ' + JSON.stringify({
      saved_id: reloadedNote.id,
      note_matches: noteMatches,
      rules: noteRules,
      content_sample: reloadedNote.getString('content'),
    }))
  } catch (err3) {
    console.error('[EVAL_T3_ERROR]: ' + String(err3))
  }

  // 4. EDITOR DA DEVOLUTIVA
  try {
    var draft = {
      text: 'Reflexão do educador: A qualidade da entrega é reconhecida, mas os canais de diálogo diário demandam maior clareza combinada.',
      blocks: [
        { type: 'titulo', text: 'Balanço da Comunicação e Entrega - Ciclo 1' },
        { type: 'texto', text: 'Primeira seção: O desafio de transformar nossa comunicação interna e de mercado requer um ritmo constante de alinhamento.' },
        { type: 'negrito', text: 'Ponto focal de atenção: clareza nos combinados e redução de ruídos de expectativa.' },
        { type: 'texto', text: 'Segunda seção: Quando confrontamos a visão da liderança com o cotidiano do colaborador, surgem ricas oportunidades de escuta.' },
        { type: 'imagem', url: 'https://img.usecurling.com/p/600/300?q=collaboration&color=blue', caption: 'Mapa de alinhamento e diálogo' },
        { type: 'grafico', text: 'Distribuição por dimensão: Comunicação Interna x Qualidade de Entrega' },
        { type: 'texto', text: 'Trecho aproveitado da análise: Comunicação aberta com o time ainda encontra barreiras no dia a dia operacional.' },
      ],
    }

    var devCol = $app.findCollectionByNameOrId('challenge_devolutivas')
    var existingDev = null
    try {
      existingDev = $app.findFirstRecordByFilter('challenge_devolutivas', 'balance_id = "' + balanceId + '"')
    } catch (_) {}

    var payloadJson = JSON.stringify(draft)
    if (existingDev) {
      existingDev.set('blocks', payloadJson)
      $app.save(existingDev)
    } else {
      var drec = new Record(devCol)
      drec.set('balance_id', balanceId)
      drec.set('blocks', payloadJson)
      drec.set('status', 'rascunho')
      $app.save(drec)
    }

    // Reabertura e verificação
    var reloadedDev = $app.findFirstRecordByFilter('challenge_devolutivas', 'balance_id = "' + balanceId + '"')
    var parsedDev = JSON.parse(reloadedDev.getString('blocks'))
    var devStatus = reloadedDev.getString('status')

    var hasTitle = false
    var hasImg = false
    var hasChart = false
    var hasReflection = parsedDev.text === draft.text
    for (var bi = 0; bi < parsedDev.blocks.length; bi++) {
      var bk = parsedDev.blocks[bi]
      if (bk.type === 'titulo') hasTitle = true
      if (bk.type === 'imagem' && bk.url) hasImg = true
      if (bk.type === 'grafico') hasChart = true
    }

    console.log('[EVAL_T4_SUCCESS]: ' + JSON.stringify({
      saved_id: reloadedDev.id,
      status: devStatus,
      total_blocks: parsedDev.blocks.length,
      hasTitle: hasTitle,
      hasImg: hasImg,
      hasChart: hasChart,
      hasReflection: hasReflection,
      all_elements_preserved: parsedDev.blocks.length === 7 && hasTitle && hasImg && hasChart && hasReflection,
    }))
  } catch (err4) {
    console.error('[EVAL_T4_ERROR]: ' + String(err4))
  }

  // 5. PROTEÇÃO DA INFORMAÇÃO
  try {
    // Verificar regras de acesso das coleções
    var consCol = $app.findCollectionByNameOrId('challenge_consolidations')
    var answersCol = $app.findCollectionByNameOrId('challenge_answers')
    var notesCol = $app.findCollectionByNameOrId('challenge_notes')
    var devCol = $app.findCollectionByNameOrId('challenge_devolutivas')

    // Verificar se o rascunho aparece na list-journey
    // Simular list-journey como líder
    var leaderParts = $app.findRecordsByFilter('challenge_participations', 'participant_id = "0oan7t1d9dyi43i" && role = "lider"', 'created', 0, 0)
    var journeyBalances = []
    for (var lp = 0; lp < leaderParts.length; lp++) {
      var b = $app.findRecordById('challenge_balances', leaderParts[lp].getString('balance_id'))
      var item = { id: b.id, status: b.getString('status'), devolutiva: null }
      if (b.getString('status') === 'devolutiva_publicada') {
        try {
          var devPub = $app.findFirstRecordByFilter('challenge_devolutivas', 'balance_id = "' + b.id + '" && status = "publicado"')
          item.devolutiva = devPub.id
        } catch (_) {}
      }
      journeyBalances.push(item)
    }

    console.log('[EVAL_T5_SUCCESS]: ' + JSON.stringify({
      consolidations_listRule: consCol.listRule,
      consolidations_viewRule: consCol.viewRule,
      answers_listRule: answersCol.listRule,
      answers_viewRule: answersCol.viewRule,
      notes_listRule: notesCol.listRule,
      notes_viewRule: notesCol.viewRule,
      devolutivas_listRule: devCol.listRule,
      devolutivas_viewRule: devCol.viewRule,
      journey_balances: journeyBalances,
      draft_hidden: journeyBalances.length > 0 ? journeyBalances[0].devolutiva === null : true,
    }))
  } catch (err5) {
    console.error('[EVAL_T5_ERROR]: ' + String(err5))
  }
})
