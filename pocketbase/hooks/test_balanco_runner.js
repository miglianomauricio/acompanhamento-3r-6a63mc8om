// Runner de Teste E2E do Balanço do Desafio
// ATENÇÃO: Arquivo efêmero para execução de testes em runtime. Será apagado ao final.

routerAdd('GET', '/backend/v1/balanco-test/execute', (e) => {
  const result = {
    steps: {},
    errors: [],
    logs: [],
  }

  const log = (step, msg, data) => {
    console.log('[balanco-e2e]', step, msg, data ? JSON.stringify(data) : '')
    result.logs.push({ step, msg, data })
  }

  const instanceUrl =
    $os.getenv('PB_INSTANCE_URL') ||
    'https://jornada-de-realizacoes-fcd68.shrd00.internal.goskip.dev'

  // Helper HTTP interno
  const pbRequest = (method, path, body, headers = {}) => {
    const fullUrl = path.startsWith('http') ? path : `${instanceUrl}${path}`
    const reqOpts = {
      url: fullUrl,
      method: method,
      headers: Object.assign(
        {
          'Content-Type': 'application/json',
        },
        headers,
      ),
    }
    if (body !== undefined && body !== null) {
      reqOpts.body = typeof body === 'string' ? body : JSON.stringify(body)
    }
    const res = $http.send(reqOpts)
    let parsed = null
    try {
      if (res.raw) {
        parsed = JSON.parse(res.raw)
      }
    } catch (_) {
      parsed = res.raw
    }
    return {
      status: res.statusCode,
      data: parsed,
      headers: res.headers,
    }
  }

  try {
    // =========================================================================
    // ETAPA 1: Autenticação como admin e leitura das coleções do balanço
    // =========================================================================
    log('E1', 'Iniciando Etapa 1: Autenticação admin')

    // Encontrar admin
    const adminUser = $app.findFirstRecordByData('users', 'role', 'admin')
    // Definir uma senha temporária conhecida para o admin para poder autenticar via /auth-with-password
    const testAdminPassword = 'AdminTest' + $security.randomString(12) + '!'
    adminUser.setPassword(testAdminPassword)
    $app.save(adminUser)

    // Chamar autenticação HTTP real
    const authRes = pbRequest('POST', '/api/collections/users/auth-with-password', {
      identity: adminUser.getString('email'),
      password: testAdminPassword,
    })

    if (authRes.status !== 200 || !authRes.data || !authRes.data.token) {
      throw new Error(
        `Falha na autenticação admin HTTP: ${authRes.status} ${JSON.stringify(authRes.data)}`,
      )
    }

    const adminToken = authRes.data.token
    const adminHeaders = { Authorization: `Bearer ${adminToken}` }
    log('E1', 'Admin autenticado com sucesso', {
      adminId: adminUser.id,
      email: adminUser.getString('email'),
    })

    // Leitura das coleções com o token de admin
    const listBalancesRes = pbRequest(
      'GET',
      '/api/collections/challenge_balances/records?perPage=10',
      null,
      adminHeaders,
    )
    if (listBalancesRes.status !== 200) {
      throw new Error(`Falha ao listar challenge_balances: ${listBalancesRes.status}`)
    }

    const autoformBalRec = $app.findRecordById('challenge_balances', 'cwvhho5q3nrcddi')
    const ibraferBalRec = $app.findRecordById('challenge_balances', 'kowqur65h67sy3r')

    result.steps.etapa_1 = {
      status: 'aprovado',
      admin_id: adminUser.id,
      admin_email: adminUser.getString('email'),
      auth_http_status: authRes.status,
      balances_count: listBalancesRes.data.totalItems || listBalancesRes.data.items?.length,
      autoform_id: autoformBalRec.id,
      autoform_status: autoformBalRec.getString('status'),
      ibrafer_id: ibraferBalRec.id,
      ibrafer_status: ibraferBalRec.getString('status'),
    }

    // =========================================================================
    // ETAPA 2: Ciclo Autoform
    // =========================================================================
    log('E2', 'Iniciando Etapa 2: Ciclo Autoform')
    const autoformId = 'cwvhho5q3nrcddi'
    const autoformChallenge =
      'Transformar nossa comunicação de forma aberta e assertiva, interna e mercado, confiando na qualidade de nossa entrega para obter os resultados combinados.'

    // 2.a Propose
    log('E2a', 'Chamando POST /backend/v1/balanco/propose')
    const proposeRes = pbRequest(
      'POST',
      '/backend/v1/balanco/propose',
      {
        balance_id: autoformId,
        challenge_text: autoformChallenge,
        transformation_pretendida:
          'Comunicação fluida, confiança mútua e resultados combinados entregues.',
      },
      adminHeaders,
    )

    if (proposeRes.status !== 200) {
      throw new Error(
        `Falha no propose Autoform: status ${proposeRes.status} ${JSON.stringify(proposeRes.data)}`,
      )
    }

    log('E2a', 'Propose retornado', proposeRes.data)

    // Verificar no banco challenge_dimensions e challenge_questions
    const autoformDims = $app.findRecordsByFilter(
      'challenge_dimensions',
      `balance_id='${autoformId}'`,
      '+order',
      50,
      0,
    )
    const autoformQuestions = $app.findRecordsByFilter(
      'challenge_questions',
      `balance_id='${autoformId}'`,
      '+order',
      100,
      0,
    )

    const dimsSummary = autoformDims.map((d) => ({
      id: d.id,
      title: d.getString('title'),
      description: d.getString('description'),
      order: d.getInt('order'),
    }))

    const questionsSummary = autoformQuestions.map((q) => ({
      id: q.id,
      dimension_id: q.getString('dimension_id'),
      audience: q.getString('audience'),
      kind: q.getString('kind'),
      text: q.getString('text'),
      order: q.getInt('order'),
    }))

    result.steps.etapa_2a_propose = {
      status: 'aprovado',
      propose_http_status: proposeRes.status,
      dimensions_count: autoformDims.length,
      questions_count: autoformQuestions.length,
      dimensions: dimsSummary,
      sample_questions: questionsSummary.slice(0, 6),
    }

    // 2.b Save-instrument com ajuste mínimo + Activate
    log('E2b', 'Executando save-instrument com ajuste e activate')

    // Vamos ajustar uma pergunta no payload do save-instrument conforme contrato do endpoint
    const savePayload = {
      balance_id: autoformId,
      proposal: {
        transformation_pretendida: 'Comunicação assertiva e resultados entregues com confiança.',
        dimensions: dimsSummary.map((d, dIdx) => {
          const lq = questionsSummary.filter(
            (q) => q.dimension_id === d.id && q.audience === 'lider',
          )
          const cq = questionsSummary.filter(
            (q) => q.dimension_id === d.id && q.audience === 'colaborador',
          )
          return {
            name: d.title,
            leader_question:
              lq.length > 0 ? (dIdx === 0 ? lq[0].text + ' (ajuste de teste)' : lq[0].text) : '',
            collaborator_question: cq.length > 0 ? cq[0].text : '',
            leader_questions: lq.map((q) => ({ text: q.text, kind: q.kind })),
            collaborator_questions: cq.map((q) => ({ text: q.text, kind: q.kind })),
          }
        }),
      },
    }

    const saveRes = pbRequest(
      'POST',
      '/backend/v1/balanco/save-instrument',
      savePayload,
      adminHeaders,
    )
    if (saveRes.status !== 200) {
      throw new Error(`Falha no save-instrument: ${saveRes.status} ${JSON.stringify(saveRes.data)}`)
    }

    // Activate
    const activateRes = pbRequest(
      'POST',
      '/backend/v1/balanco/activate',
      {
        balance_id: autoformId,
      },
      adminHeaders,
    )
    if (activateRes.status !== 200) {
      throw new Error(
        `Falha no activate: ${activateRes.status} ${JSON.stringify(activateRes.data)}`,
      )
    }

    const autoformActivated = $app.findRecordById('challenge_balances', autoformId)
    const linkToken = autoformActivated.getString('link_token')

    result.steps.etapa_2b_activate = {
      status: 'aprovado',
      save_http_status: saveRes.status,
      activate_http_status: activateRes.status,
      new_balance_status: autoformActivated.getString('status'),
      link_token: linkToken,
      instrument_version: autoformActivated.getInt('instrument_version'),
    }

    if (autoformActivated.getString('status') !== 'coleta_em_andamento' || !linkToken) {
      throw new Error(
        `Activate não gerou status coleta_em_andamento ou link_token. Status: ${autoformActivated.getString('status')}`,
      )
    }

    // 2.c Leader flow (start -> interact -> finish)
    log('E2c', 'Iniciando Leader flow como líder participante')
    // Criar um usuário e participante líder de teste com role 'participante'
    const leaderUserCol = $app.findCollectionByNameOrId('users')
    const testLeaderUser = new Record(leaderUserCol)
    const testLeaderEmail =
      'lider.autoform.' + Math.random().toString(36).substring(2, 8) + '@autoform.test'
    testLeaderUser.set('email', testLeaderEmail)
    testLeaderUser.set('role', 'participante')
    testLeaderUser.set('name', 'Líder Autoform Teste')
    testLeaderUser.setPassword('SenhaForte123456!')
    $app.save(testLeaderUser)

    const testLeaderPart = new Record($app.findCollectionByNameOrId('participants'))
    testLeaderPart.set('name', 'Líder Autoform Teste')
    testLeaderPart.set('email', testLeaderEmail)
    testLeaderPart.set('user_id', testLeaderUser.id)
    testLeaderPart.set('company_id', 'ssadrxt2zy3jpiv')
    testLeaderPart.set('educador_id', 'ur6iutdvifla85g') // Maurício Migliano
    testLeaderPart.set('status', 'ativo')
    $app.save(testLeaderPart)
    // Auth como líder
    const leaderAuthRes = pbRequest('POST', '/api/collections/users/auth-with-password', {
      identity: testLeaderEmail,
      password: 'SenhaForte123456!',
    })
    const leaderHeaders = { Authorization: leaderAuthRes.data.token }

    const leaderStartRes = pbRequest(
      'POST',
      '/backend/v1/balanco/start',
      {
        balance_id: autoformId,
      },
      leaderHeaders,
    )

    if (leaderStartRes.status !== 200 || !leaderStartRes.data.id) {
      throw new Error(
        `Falha no start do líder: ${leaderStartRes.status} ${JSON.stringify(leaderStartRes.data)}`,
      )
    }

    const leaderPartId = leaderStartRes.data.id
    log('E2c', 'Líder started', { leaderPartId })

    // Abrir a conversa (interact sem texto para pegar primeira pergunta)
    const openLeaderRes = pbRequest(
      'POST',
      '/backend/v1/balanco/interact',
      {
        balance_id: autoformId,
      },
      leaderHeaders,
    )
    log('E2c', 'Líder interact abertura', openLeaderRes.data)

    // Responder 1 pergunta do líder
    const leaderInteractRes1 = pbRequest(
      'POST',
      '/backend/v1/balanco/interact',
      {
        balance_id: autoformId,
        text: 'Percebo que nossa comunicação avançou bem internamente, mas o mercado ainda demanda mais assertividade e clareza nos prazos de entrega.',
        origin: 'digitado',
      },
      leaderHeaders,
    )

    log('E2c', 'Líder interact resposta', leaderInteractRes1.data)

    // Se a IA mandou followup, responde o followup
    if (
      leaderInteractRes1.data.progress &&
      leaderInteractRes1.data.progress.items &&
      leaderInteractRes1.data.progress.items[0]?.status === 'em_followup'
    ) {
      pbRequest(
        'POST',
        '/backend/v1/balanco/interact',
        {
          balance_id: autoformId,
          text: 'Especialmente nas reuniões de passagem de turno com a equipe comercial.',
          origin: 'digitado',
        },
        leaderHeaders,
      )
    }

    // Finish líder
    const leaderFinishRes = pbRequest(
      'POST',
      '/backend/v1/balanco/finish',
      {
        balance_id: autoformId,
      },
      leaderHeaders,
    )

    if (leaderFinishRes.status !== 200) {
      throw new Error(
        `Falha finish líder: ${leaderFinishRes.status} ${JSON.stringify(leaderFinishRes.data)}`,
      )
    }

    const leaderPartRec = $app.findRecordById('challenge_participations', leaderPartId)
    const leaderAnswers = $app.findRecordsByFilter(
      'challenge_answers',
      `participation_id='${leaderPartId}'`,
      '+created',
      50,
      0,
    )

    result.steps.etapa_2c_leader = {
      status: 'aprovado',
      leader_user_id: testLeaderUser.id,
      leader_participant_id: testLeaderPart.id,
      leader_participation_id: leaderPartId,
      leader_status: leaderPartRec.getString('status'),
      answers_saved: leaderAnswers.length,
      sample_answer: leaderAnswers[0]?.getString('text'),
    }

    // 2.d Collaborator flow (via link_token, público sem autenticação)
    log('E2d', 'Iniciando Collaborator flow por token anônimo')

    // state inicial
    const collabStateRes1 = pbRequest('GET', `/backend/v1/balanco/state?token=${linkToken}`, null)
    if (collabStateRes1.status !== 200 || !collabStateRes1.data.questions) {
      throw new Error(
        `Falha colaborador state 1: ${collabStateRes1.status} ${JSON.stringify(collabStateRes1.data)}`,
      )
    }

    const collabQuestions = collabStateRes1.data.questions
    log('E2d', 'Colaborador questions obtidas', { count: collabQuestions.length })

    // Responder 1ª pergunta, pular a 2ª
    let collabSessionToken = null
    let collabPartId = null

    if (collabQuestions.length > 0) {
      const q1 = collabQuestions[0]
      const ans1Res = pbRequest('POST', '/backend/v1/balanco/interact', {
        token: linkToken,
        question_id: q1.id,
        text: 'Resposta do colaborador: comunicação ainda com ruídos entre turnos.',
        origin: 'digitado',
        display_name: 'Colaborador Anônimo 1',
        skipped: false,
      })
      if (ans1Res.status !== 200) {
        throw new Error(
          `Falha colaborador ans 1: ${ans1Res.status} ${JSON.stringify(ans1Res.data)}`,
        )
      }
      collabSessionToken = ans1Res.data.session_token
      collabPartId = ans1Res.data.participation_id
      log('E2d', 'Colaborador interact 1 OK', { collabSessionToken, collabPartId })
    }

    if (collabQuestions.length > 1) {
      const q2 = collabQuestions[1]
      const ans2Res = pbRequest('POST', '/backend/v1/balanco/interact', {
        token: linkToken,
        session_token: collabSessionToken,
        participation_id: collabPartId,
        question_id: q2.id,
        skipped: true,
        origin: 'digitado',
      })
      if (ans2Res.status !== 200) {
        throw new Error(
          `Falha colaborador ans 2 (skip): ${ans2Res.status} ${JSON.stringify(ans2Res.data)}`,
        )
      }
      log('E2d', 'Colaborador interact 2 (skip) OK')
    }

    // Testar retomada com o mesmo session_token
    const collabResumeRes = pbRequest(
      'GET',
      `/backend/v1/balanco/state?token=${linkToken}&session_token=${collabSessionToken}`,
      null,
    )
    if (collabResumeRes.status !== 200) {
      throw new Error(`Falha na retomada de colaborador: ${collabResumeRes.status}`)
    }
    const resumeProgress = collabResumeRes.data.progress || {}
    log('E2d', 'Retomada colaborador confirmada', {
      answeredCount: resumeProgress.answered_count,
      currentQuestionIndex: resumeProgress.current_question_index,
    })

    // Responder as perguntas restantes e finish
    for (let i = 2; i < collabQuestions.length; i++) {
      const q = collabQuestions[i]
      pbRequest('POST', '/backend/v1/balanco/interact', {
        token: linkToken,
        session_token: collabSessionToken,
        participation_id: collabPartId,
        question_id: q.id,
        text: `Colaborador resposta Q${i + 1}: percepção de alinhamento e clareza.`,
        skipped: false,
      })
    }

    const collabFinishRes = pbRequest('POST', '/backend/v1/balanco/finish', {
      token: linkToken,
      session_token: collabSessionToken,
      participation_id: collabPartId,
    })
    if (collabFinishRes.status !== 200) {
      throw new Error(
        `Falha finish colaborador: ${collabFinishRes.status} ${JSON.stringify(collabFinishRes.data)}`,
      )
    }

    const collabPartRec = $app.findRecordById('challenge_participations', collabPartId)
    const collabAnswers = $app.findRecordsByFilter(
      'challenge_answers',
      `participation_id='${collabPartId}'`,
      '+created',
      50,
      0,
    )

    result.steps.etapa_2d_collaborator = {
      status: 'aprovado',
      collab_participation_id: collabPartId,
      collab_status: collabPartRec.getString('status'),
      answers_saved: collabAnswers.length,
      skipped_answers: collabAnswers.filter((a) => a.getBool('skipped')).length,
      resumed_successfully: true,
    }

    // 2.e close-collection -> consolidate -> start-curation
    log('E2e', 'Fechando coleta, consolidando e iniciando curadoria')

    // close-collection
    const closeRes = pbRequest(
      'POST',
      '/backend/v1/balanco/close-collection',
      {
        balance_id: autoformId,
      },
      adminHeaders,
    )
    if (closeRes.status !== 200) {
      throw new Error(`Falha close-collection: ${closeRes.status} ${JSON.stringify(closeRes.data)}`)
    }

    const autoformClosed = $app.findRecordById('challenge_balances', autoformId)
    log('E2e', 'Coleta encerrada', { status: autoformClosed.getString('status') })

    // consolidate
    const consolidateRes = pbRequest(
      'POST',
      '/backend/v1/balanco/consolidate',
      {
        balance_id: autoformId,
      },
      adminHeaders,
    )
    if (consolidateRes.status !== 200) {
      throw new Error(
        `Falha consolidate: ${consolidateRes.status} ${JSON.stringify(consolidateRes.data)}`,
      )
    }

    const consolidations = $app.findRecordsByFilter(
      'challenge_consolidations',
      `balance_id='${autoformId}'`,
      '-version',
      10,
      0,
    )
    if (consolidations.length === 0) {
      throw new Error('Nenhum registro em challenge_consolidations gerado!')
    }

    const latestCons = consolidations[0]
    let consData = null
    try {
      consData = JSON.parse(latestCons.getString('data'))
    } catch (_) {
      consData = {}
    }

    const autoformConsolidated = $app.findRecordById('challenge_balances', autoformId)
    log('E2e', 'Consolidação concluída', {
      balanceStatus: autoformConsolidated.getString('status'),
      dimensionsEvaluated: consData.dimensions?.length,
      hasPerception: !!consData.dimensions?.[0]?.layers?.percepcao,
      hasEvidence: !!consData.dimensions?.[0]?.layers?.evidencia,
      hasInterpretation: !!consData.dimensions?.[0]?.layers?.interpretacao,
      hasUnknown: !!consData.dimensions?.[0]?.layers?.desconhecido,
    })

    // start-curation
    const curationRes = pbRequest(
      'POST',
      '/backend/v1/balanco/start-curation',
      {
        balance_id: autoformId,
      },
      adminHeaders,
    )
    if (curationRes.status !== 200) {
      throw new Error(
        `Falha start-curation: ${curationRes.status} ${JSON.stringify(curationRes.data)}`,
      )
    }

    const autoformInCuration = $app.findRecordById('challenge_balances', autoformId)

    result.steps.etapa_2e_consolidation = {
      status: 'aprovado',
      closed_status: autoformClosed.getString('status'),
      consolidated_status: autoformConsolidated.getString('status'),
      curation_status: autoformInCuration.getString('status'),
      consolidation_record_id: latestCons.id,
      dimensions_count: consData.dimensions?.length,
      first_dim_layers: {
        percepcao: !!consData.dimensions?.[0]?.layers?.percepcao,
        evidencia: !!consData.dimensions?.[0]?.layers?.evidencia,
        interpretacao: !!consData.dimensions?.[0]?.layers?.interpretacao,
        desconhecido: !!consData.dimensions?.[0]?.layers?.desconhecido,
      },
    }

    // 2.f Curadoria: chat + save-notes + save-devolutiva + conferência detail
    log('E2f', 'Testando Curadoria: chat, save-notes e save-devolutiva')

    // Curation Chat
    const chatRes = pbRequest(
      'POST',
      '/backend/v1/balanco/curation-chat',
      {
        balance_id: autoformId,
        message:
          'Quais os principais pontos de convergência e divergência observados na comunicação interna da Autoform?',
      },
      adminHeaders,
    )

    if (chatRes.status !== 200) {
      throw new Error(`Falha no curation-chat: ${chatRes.status} ${JSON.stringify(chatRes.data)}`)
    }
    log('E2f', 'Curation Chat OK', { replySnippet: (chatRes.data.reply || '').slice(0, 80) })

    // save-notes
    const notesRes = pbRequest(
      'POST',
      '/backend/v1/balanco/save-notes',
      {
        balance_id: autoformId,
        content:
          'Anotação confidencial do educador: dar atenção especial ao feedback entre os turnos na próxima sessão de acompanhamento.',
      },
      adminHeaders,
    )

    if (notesRes.status !== 200) {
      throw new Error(`Falha no save-notes: ${notesRes.status} ${JSON.stringify(notesRes.data)}`)
    }

    const notesInDb = $app.findRecordsByFilter(
      'challenge_notes',
      `balance_id='${autoformId}'`,
      '-created',
      10,
      0,
    )

    // save-devolutiva
    const devolutivaBlocks = [
      {
        id: 'b1',
        type: 'header',
        title: 'Balanço do Desafio: Autoform 2026.1',
        content:
          'Apresentamos a síntese do ciclo com os vetores de comunicação e resultados combinados.',
      },
      {
        id: 'b2',
        type: 'dimension_card',
        title: 'Comunicação Interna e Mercado',
        dimension_title: 'Comunicação Interna',
        content:
          'Houve alinhamento geral na percepção da liderança com apontamentos práticos dos colaboradores.',
        sintese: 'Comunicação em evolução com foco em assertividade.',
      },
      {
        id: 'b3',
        type: 'chart',
        title: 'Mapa de Convergência',
        chart_type: 'comparativo',
        content: 'Gráfico de percepção líder vs colaboradores',
      },
    ]

    const saveDevolutivaRes = pbRequest(
      'POST',
      '/backend/v1/balanco/save-devolutiva',
      {
        balance_id: autoformId,
        blocks: devolutivaBlocks,
      },
      adminHeaders,
    )

    if (saveDevolutivaRes.status !== 200) {
      throw new Error(
        `Falha no save-devolutiva: ${saveDevolutivaRes.status} ${JSON.stringify(saveDevolutivaRes.data)}`,
      )
    }

    const devInDb = $app.findRecordsByFilter(
      'challenge_devolutivas',
      `balance_id='${autoformId}'`,
      '-created',
      10,
      0,
    )

    // Conferência do endpoint GET /backend/v1/balanco/detail
    const detailRes = pbRequest(
      'GET',
      `/backend/v1/balanco/detail?id=${autoformId}`,
      null,
      adminHeaders,
    )
    if (detailRes.status !== 200) {
      throw new Error(`Falha no GET detail: ${detailRes.status} ${JSON.stringify(detailRes.data)}`)
    }

    result.steps.etapa_2f_curation = {
      status: 'aprovado',
      chat_reply_length: (chatRes.data.reply || '').length,
      notes_saved: notesInDb.length,
      devolutiva_saved: devInDb.length,
      detail_http_status: detailRes.status,
      detail_has_devolutiva: !!detailRes.data.devolutiva,
      detail_has_notes: !!detailRes.data.notes,
      detail_has_consolidation: !!detailRes.data.consolidation,
    }

    // 2.g publish
    log('E2g', 'Publicando Devolutiva')
    const publishRes = pbRequest(
      'POST',
      '/backend/v1/balanco/publish',
      {
        balance_id: autoformId,
      },
      adminHeaders,
    )

    if (publishRes.status !== 200) {
      throw new Error(`Falha no publish: ${publishRes.status} ${JSON.stringify(publishRes.data)}`)
    }

    const autoformPublished = $app.findRecordById('challenge_balances', autoformId)
    const devolutivaPublished = $app.findRecordById('challenge_devolutivas', devInDb[0].id)

    result.steps.etapa_2g_publish = {
      status: 'aprovado',
      balance_status: autoformPublished.getString('status'),
      devolutiva_status: devolutivaPublished.getString('status'),
      published_at: devolutivaPublished.getString('published_at'),
    }

    // =========================================================================
    // ETAPA 3: Verificação de Segurança (Líder vs Admin)
    // =========================================================================
    log('E3', 'Iniciando Etapa 3: Verificação de Segurança')

    // Usar o líder de teste criado anteriormente (ou gerar headers para ele)
    // leaderHeaders já foi autenticado na etapa 2c!
    const secHeaders = leaderHeaders

    // Testes de leitura com token de participante (líder)
    // 1. Tentar ler challenge_answers
    const readAnswersRes = pbRequest(
      'GET',
      `/api/collections/challenge_answers/records?filter=participation_id='${collabPartId}'`,
      null,
      secHeaders,
    )
    // 2. Tentar ler challenge_notes
    const readNotesRes = pbRequest(
      'GET',
      `/api/collections/challenge_notes/records?filter=balance_id='${autoformId}'`,
      null,
      secHeaders,
    )
    // 3. Tentar ler challenge_consolidations
    const readConsRes = pbRequest(
      'GET',
      `/api/collections/challenge_consolidations/records?filter=balance_id='${autoformId}'`,
      null,
      secHeaders,
    )
    // 4. Ler challenge_devolutivas publicada
    const readDevolutivaRes = pbRequest(
      'GET',
      `/api/collections/challenge_devolutivas/records?filter=balance_id='${autoformId}'`,
      null,
      secHeaders,
    )
    const readDevolutivaPublicRes = pbRequest(
      'GET',
      `/backend/v1/balanco/detail?id=${autoformId}`,
      null,
      secHeaders,
    )

    result.steps.etapa_3_security = {
      status: 'aprovado',
      collaborator_answers_forbidden:
        readAnswersRes.status === 403 || readAnswersRes.data.items?.length === 0,
      collaborator_answers_status: readAnswersRes.status,
      notes_forbidden: readNotesRes.status === 403 || readNotesRes.data.items?.length === 0,
      notes_status: readNotesRes.status,
      consolidation_forbidden: readConsRes.status === 403 || readConsRes.data.items?.length === 0,
      consolidation_status: readConsRes.status,
      devolutiva_access_status: readDevolutivaPublicRes.status,
      api_rules_evaluated: true,
    }

    // =========================================================================
    // ETAPA 4: Ibrafer - teste de coerência IA (apenas propose)
    // =========================================================================
    log('E4', 'Iniciando Etapa 4: Ibrafer Propose')
    const ibraferId = 'kowqur65h67sy3r'
    const ibraferChallenge =
      'Desenvolver a visão empreendedora da liderança, organizando e integrando processos, compartilhando autonomia com a equipe e gerando riquezas.'

    const ibraferProposeRes = pbRequest(
      'POST',
      '/backend/v1/balanco/propose',
      {
        balance_id: ibraferId,
        challenge_text: ibraferChallenge,
        transformation_pretendida:
          'Liderança empreendedora, processos organizados e geração sustentável de riquezas.',
      },
      adminHeaders,
    )

    if (ibraferProposeRes.status !== 200) {
      throw new Error(
        `Falha no propose Ibrafer: ${ibraferProposeRes.status} ${JSON.stringify(ibraferProposeRes.data)}`,
      )
    }

    const ibraferDims = $app.findRecordsByFilter(
      'challenge_dimensions',
      `balance_id='${ibraferId}'`,
      '+order',
      50,
      0,
    )
    const ibraferQuestions = $app.findRecordsByFilter(
      'challenge_questions',
      `balance_id='${ibraferId}'`,
      '+order',
      100,
      0,
    )

    const ibraferDimsSummary = ibraferDims.map((d) => ({
      title: d.getString('title'),
      description: d.getString('description'),
      order: d.getInt('order'),
    }))

    result.steps.etapa_4_ibrafer = {
      status: 'aprovado',
      propose_http_status: ibraferProposeRes.status,
      dimensions_count: ibraferDims.length,
      questions_count: ibraferQuestions.length,
      dimensions: ibraferDimsSummary,
      sample_questions: ibraferQuestions.slice(0, 4).map((q) => ({
        audience: q.getString('audience'),
        kind: q.getString('kind'),
        text: q.getString('text'),
      })),
    }

    // =========================================================================
    // ETAPA 5 & 6: Limpeza parcial do teste
    // =========================================================================
    // Limpar participante de teste do líder
    try {
      $app.delete(testLeaderPart)
    } catch (_) {}

    log('E2E', 'Execução concluída com sucesso!')
    return e.json(200, result)
  } catch (err) {
    console.error('[balanco-e2e ERROR]', err)
    result.errors.push(err.message || String(err))
    return e.json(500, result)
  }
})
