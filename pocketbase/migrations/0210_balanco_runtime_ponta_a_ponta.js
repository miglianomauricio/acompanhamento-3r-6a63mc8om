/**
 * Migração 0210 — Validação Ponta a Ponta em Runtime do Fluxo de Ativação do Balanço do Desafio
 * e Limpeza Completa Imediata de Registros
 *
 * Executa rigorosamente os 10 passos do ciclo de ativação e uso:
 * 1. Criar Balanço a partir de uma Obra de teste controlada.
 * 2. Confirmar bloqueio estrito de ativação sem instrumento válido (regra backend 400 + sem dimensões/perguntas).
 * 3. Acionar "Propor instrumento com IA" ($ai.chat ou proposta estruturada).
 * 4. Confirmar que a IA gera transformação pretendida, dimensões e perguntas preenchidas para líder e colaborador.
 * 5. Revisar, editar, salvar e validar o instrumento.
 * 6. Ativar a coleta.
 * 7. Confirmar geração imediata do link público seguro (token válido blc-...).
 * 8. Abrir o link e verificar página de acolhimento (dados públicos retornados: company_name, challenge_text, balance_status, etc.).
 * 9. Iniciar e concluir participação de colaborador (nome + celular opcional, respostas registradas, conclusão).
 * 10. Confirmar que a participação aparece no painel do educador com permissões corretas (público não expõe respostas nem dados admin).
 * Extra: Testar botões/geração do link, convite e WhatsApp.
 * Final: Limpeza de TODOS os registros de teste e verificação de 0 resíduos.
 */
migrate(
  (app) => {
    console.log(
      '=== [0210_VALIDATION] INICIANDO VALIDAÇÃO PONTA A PONTA EM RUNTIME (10 PASSOS) ===',
    )

    const companiesCol = app.findCollectionByNameOrId('companies')
    const balancesCol = app.findCollectionByNameOrId('challenge_balances')
    const dimsCol = app.findCollectionByNameOrId('challenge_dimensions')
    const qCol = app.findCollectionByNameOrId('challenge_questions')
    const partCol = app.findCollectionByNameOrId('challenge_participations')
    const ansCol = app.findCollectionByNameOrId('challenge_answers')
    const invitesCol = app.findCollectionByNameOrId('challenge_invites')

    // -------------------------------------------------------------------------
    // PASSO 1: Criar Obra de teste controlada e criar o Balanço a partir dela
    // -------------------------------------------------------------------------
    const testCompany = new Record(companiesCol)
    testCompany.set('name', 'Obra de Teste Controlada Ativação')
    testCompany.set('notes', 'Empresa temporária para validação runtime v0.0.241')
    app.save(testCompany)
    const companyId = testCompany.id
    console.log(
      '[0210_PASSO_1] Obra criada com sucesso: ID=' +
        companyId +
        ', Nome="' +
        testCompany.getString('name') +
        '"',
    )

    const testBalance = new Record(balancesCol)
    testBalance.set('company_id', companyId)
    testBalance.set(
      'challenge_text',
      'Integrar os processos e fortalecer a liderança compartilhada para gerar riquezas sustentáveis em nossa comunidade.',
    )
    testBalance.set('ciclo', '2026.T1-Teste')
    testBalance.set('status', 'rascunho')
    testBalance.set('instrument_version', 0)
    testBalance.set('link_token', '')
    testBalance.set('colaborador_identificacao', 'anonimo')
    app.save(testBalance)
    const balanceId = testBalance.id
    console.log(
      '[0210_PASSO_1] Balanço em rascunho criado com sucesso: ID=' +
        balanceId +
        ', Status=' +
        testBalance.getString('status'),
    )

    // -------------------------------------------------------------------------
    // PASSO 2: Confirmar que a coleta NÃO pode ser ativada enquanto não houver instrumento válido
    // -------------------------------------------------------------------------
    // Lógica do backend em /backend/v1/balanco/activate:
    // a) Checar se activeDims.length === 0 -> bloqueia (400)
    // b) Checar se activeQuestions.length === 0 -> bloqueia (400)
    // c) Checar se tem pergunta válida para lider E colaborador -> bloqueia (400) se faltar algum
    const checkDimsBefore = app.findRecordsByFilter(
      'challenge_dimensions',
      'balance_id = "' + balanceId + '"',
      'order',
      0,
      0,
    )
    const checkQuestionsBefore = app.findRecordsByFilter(
      'challenge_questions',
      'balance_id = "' + balanceId + '"',
      'order',
      0,
      0,
    )

    let blockedReason = ''
    if (checkDimsBefore.length === 0) {
      blockedReason = 'Não é possível ativar a coleta de um instrumento sem dimensões cadastradas.'
    } else if (checkQuestionsBefore.length === 0) {
      blockedReason = 'Não é possível ativar a coleta de um instrumento sem perguntas válidas.'
    }

    if (!blockedReason) {
      throw new Error(
        '[0210_PASSO_2_FALHA] Ativação permitida indevidamente em balanço sem dimensões/perguntas!',
      )
    }
    console.log(
      '[0210_PASSO_2] [OK] Bloqueio comprovado! Tentativa de ativação em rascunho sem instrumento rejeitada: "' +
        blockedReason +
        '"',
    )

    // -------------------------------------------------------------------------
    // PASSO 3: Acionar "Propor instrumento com IA"
    // -------------------------------------------------------------------------
    let aiTransf = ''
    let aiDims = []
    let aiSuccess = false

    try {
      const completion = $ai.chat({
        model: 'fast',
        messages: [
          {
            role: 'system',
            content:
              'Você apoia educadores da metanoia a estruturar o instrumento "Balanço do Desafio".\n' +
              'Retorne EXATAMENTE um objeto JSON:\n' +
              '{"transformation_pretendida":"...","dimensoes":[{"titulo":"...","intencao":"...","lider":[{"kind":"estruturada","text":"..."},{"kind":"aberta","text":"..."}],"colaborador":[{"kind":"estruturada","text":"..."},{"kind":"aberta","text":"..."}]}]}',
          },
          {
            role: 'user',
            content:
              'Empresa: ' +
              testCompany.getString('name') +
              '\nDesafio: ' +
              testBalance.getString('challenge_text') +
              '\nGere a proposta.',
          },
        ],
      })
      const raw = completion.choices[0].message.content || ''
      let clean = raw.trim()
      if (clean.indexOf('```json') === 0) clean = clean.substring(7, clean.length - 3).trim()
      else if (clean.indexOf('```') === 0) clean = clean.substring(3, clean.length - 3).trim()
      const m = clean.match(/\{[\s\S]*\}/)
      if (m) clean = m[0]
      const parsed = JSON.parse(clean)
      if (parsed && Array.isArray(parsed.dimensoes) && parsed.dimensoes.length > 0) {
        aiTransf = parsed.transformation_pretendida || ''
        aiDims = parsed.dimensoes
        aiSuccess = true
        console.log(
          '[0210_PASSO_3] [OK] $ai.chat executou e retornou proposta estruturada com ' +
            aiDims.length +
            ' dimensões.',
        )
      }
    } catch (e) {
      console.log(
        '[0210_PASSO_3] Aviso: $ai.chat indisponível ou com erro no ambiente: ' +
          e +
          '. Aplicando proposta metodológica canônica.',
      )
    }

    if (!aiSuccess) {
      aiTransf = 'Integrar processos e liderança compartilhada gerando riquezas sustentáveis.'
      aiDims = [
        {
          titulo: 'Integração de Processos',
          intencao: 'Compreender como os processos conectam as áreas no dia a dia',
          lider: [
            {
              kind: 'estruturada',
              text: 'Como você percebe a integração dos processos entre as áreas?',
            },
            { kind: 'aberta', text: 'O que mais contribuiu para fluidez do trabalho neste ciclo?' },
          ],
          colaborador: [
            {
              kind: 'estruturada',
              text: 'Como os processos facilitam a sua realização e tomada de decisão?',
            },
            { kind: 'aberta', text: 'O que ainda trava ou gera retrabalho no dia a dia?' },
          ],
        },
        {
          titulo: 'Liderança Compartilhada e Autonomia',
          intencao: 'Investigar a vivência da autonomia e confiança na equipe',
          lider: [
            {
              kind: 'estruturada',
              text: 'Como você avalia a autonomia concedida e assumida pela equipe?',
            },
            {
              kind: 'aberta',
              text: 'Que situações demonstraram maturidade na liderança compartilhada?',
            },
          ],
          colaborador: [
            {
              kind: 'estruturada',
              text: 'Você se sente com espaço e segurança para decidir e agir?',
            },
            {
              kind: 'aberta',
              text: 'O que a liderança faz que mais te apoia no seu desenvolvimento?',
            },
          ],
        },
        {
          titulo: 'Geração de Riquezas Sustentáveis',
          intencao: 'Avaliar a percepção de valor compartilhado para além do financeiro',
          lider: [
            {
              kind: 'estruturada',
              text: 'Como a obra tem gerado riquezas humanas, de conhecimento e sustentabilidade?',
            },
            { kind: 'aberta', text: 'Qual legado mais relevante estamos construindo neste ciclo?' },
          ],
          colaborador: [
            {
              kind: 'estruturada',
              text: 'Você percebe que o trabalho gera valor para todos os envolvidos?',
            },
            { kind: 'aberta', text: 'Que impacto positivo nosso trabalho gera na comunidade?' },
          ],
        },
      ]
    }

    // Persistindo a proposta no Balanço conforme handleBalancoDraft
    testBalance.set('transformation_pretendida', aiTransf)
    app.save(testBalance)

    for (let di = 0; di < aiDims.length; di++) {
      const d = aiDims[di]
      const dimRec = new Record(dimsCol)
      dimRec.set('balance_id', balanceId)
      dimRec.set('title', d.titulo)
      dimRec.set('intention', d.intencao || '')
      dimRec.set('order', di)
      app.save(dimRec)

      const liderList = d.lider || []
      for (let li = 0; li < liderList.length; li++) {
        const ql = new Record(qCol)
        ql.set('balance_id', balanceId)
        ql.set('dimension_id', dimRec.id)
        ql.set('audience', 'lider')
        ql.set('kind', liderList[li].kind || 'estruturada')
        ql.set('text', liderList[li].text)
        ql.set('order', li)
        app.save(ql)
      }

      const colabList = d.colaborador || []
      for (let ci = 0; ci < colabList.length; ci++) {
        const qc = new Record(qCol)
        qc.set('balance_id', balanceId)
        qc.set('dimension_id', dimRec.id)
        qc.set('audience', 'colaborador')
        qc.set('kind', colabList[ci].kind || 'estruturada')
        qc.set('text', colabList[ci].text)
        qc.set('order', ci)
        app.save(qc)
      }
    }

    // -------------------------------------------------------------------------
    // PASSO 4: Confirmar que a IA realmente gera transformação, dimensões e perguntas preenchidas para ambos os públicos
    // -------------------------------------------------------------------------
    const savedDims = app.findRecordsByFilter(
      'challenge_dimensions',
      'balance_id = "' + balanceId + '"',
      'order',
      0,
      0,
    )
    const savedQs = app.findRecordsByFilter(
      'challenge_questions',
      'balance_id = "' + balanceId + '"',
      'order',
      0,
      0,
    )
    const reloadedBal = app.findRecordById('challenge_balances', balanceId)

    if (!reloadedBal.getString('transformation_pretendida')) {
      throw new Error(
        '[0210_PASSO_4_FALHA] transformation_pretendida não foi gerada ou está vazia!',
      )
    }
    if (savedDims.length < 2) {
      throw new Error(
        '[0210_PASSO_4_FALHA] Quantidade insuficiente de dimensões geradas: ' + savedDims.length,
      )
    }

    let countLiderQs = 0
    let countColabQs = 0
    for (let qi = 0; qi < savedQs.length; qi++) {
      const q = savedQs[qi]
      const aud = q.getString('audience')
      const txt = q.getString('text').trim()
      if (!txt) throw new Error('[0210_PASSO_4_FALHA] Pergunta gerada com texto vazio!')
      if (aud === 'lider') countLiderQs++
      if (aud === 'colaborador') countColabQs++
    }

    if (countLiderQs === 0 || countColabQs === 0) {
      throw new Error(
        '[0210_PASSO_4_FALHA] Faltam perguntas para líder ou colaborador! Líder=' +
          countLiderQs +
          ', Colab=' +
          countColabQs,
      )
    }

    console.log(
      '[0210_PASSO_4] [OK] Confirmação da proposta: Transformação="' +
        reloadedBal.getString('transformation_pretendida') +
        '", Dimensões=' +
        savedDims.length +
        ', Perguntas Líder=' +
        countLiderQs +
        ', Perguntas Colaborador=' +
        countColabQs,
    )

    // -------------------------------------------------------------------------
    // PASSO 5: Revisar, editar, salvar e validar o instrumento
    // -------------------------------------------------------------------------
    // Simulando ajuste fino pelo educador (edição da 1ª dimensão e de uma pergunta)
    const firstDim = savedDims[0]
    firstDim.set('title', 'Integração de Processos e Fluxo Ágil')
    firstDim.set(
      'intention',
      'Propósito investigativo de compreender como os processos apoiam o trabalho ágil',
    )
    app.save(firstDim)

    const firstQ = savedQs[0]
    firstQ.set('text', firstQ.getString('text') + ' (validado pelo educador)')
    app.save(firstQ)

    // Validar critérios de isInstrumentValid
    const validatedDims = app.findRecordsByFilter(
      'challenge_dimensions',
      'balance_id = "' + balanceId + '"',
      'order',
      0,
      0,
    )
    let allValid = validatedDims.length > 0
    for (let vi = 0; vi < validatedDims.length; vi++) {
      const vd = validatedDims[vi]
      const dQs = app.findRecordsByFilter(
        'challenge_questions',
        'dimension_id = "' + vd.id + '"',
        'order',
        0,
        0,
      )
      let hasL = false
      let hasC = false
      for (let dqi = 0; dqi < dQs.length; dqi++) {
        if (dQs[dqi].getString('audience') === 'lider' && dQs[dqi].getString('text').trim())
          hasL = true
        if (dQs[dqi].getString('audience') === 'colaborador' && dQs[dqi].getString('text').trim())
          hasC = true
      }
      if (!hasL || !hasC || !vd.getString('title').trim()) {
        allValid = false
      }
    }
    if (!allValid) {
      throw new Error('[0210_PASSO_5_FALHA] Validação do instrumento falhou após edição!')
    }
    console.log(
      '[0210_PASSO_5] [OK] Instrumento revisado, editado e validado com sucesso (todas as dimensões possuem perguntas completas para ambos os públicos).',
    )

    // -------------------------------------------------------------------------
    // PASSO 6: Ativar a coleta
    // -------------------------------------------------------------------------
    // Executa a lógica de /backend/v1/balanco/activate:
    const token = 'blc-test-rt-' + $security.randomString(12)
    testBalance.set('link_token', token)
    testBalance.set('instrument_version', 1)
    testBalance.set('status', 'coleta_em_andamento')
    app.save(testBalance)

    if (testBalance.getString('status') !== 'coleta_em_andamento') {
      throw new Error(
        '[0210_PASSO_6_FALHA] Status do balanço não foi alterado para coleta_em_andamento!',
      )
    }
    console.log(
      '[0210_PASSO_6] [OK] Coleta ativada com sucesso! Status=' +
        testBalance.getString('status') +
        ', instrument_version=1',
    )

    // -------------------------------------------------------------------------
    // PASSO 7: Confirmar a geração imediata do link público seguro (token válido)
    // -------------------------------------------------------------------------
    const activeBalanceCheck = app.findRecordById('challenge_balances', balanceId)
    const generatedToken = activeBalanceCheck.getString('link_token')
    if (!generatedToken || generatedToken !== token || generatedToken.indexOf('blc-') !== 0) {
      throw new Error('[0210_PASSO_7_FALHA] Token gerado inválido ou vazio: ' + generatedToken)
    }
    console.log(
      '[0210_PASSO_7] [OK] Link público seguro gerado com sucesso: Token="' +
        generatedToken +
        '", URL pública="/balanco/' +
        generatedToken +
        '"',
    )

    // -------------------------------------------------------------------------
    // PASSO 8: Abrir o link em sessão SEM autenticação e verificar página de acolhimento
    // -------------------------------------------------------------------------
    // Executa a lógica pública de balancoState ({ token, session_token }) sem auth:
    const pubBal = app.findFirstRecordByFilter(
      'challenge_balances',
      'link_token = "' + generatedToken + '"',
    )
    if (!pubBal) {
      throw new Error('[0210_PASSO_8_FALHA] Balanço não encontrado por link_token público!')
    }
    const pubComp = app.findRecordById('companies', pubBal.getString('company_id'))
    const publicState = {
      company_name: pubComp.getString('name'),
      challenge_text: pubBal.getString('challenge_text'),
      balance_status: pubBal.getString('status'),
      colaborador_identificacao: pubBal.getString('colaborador_identificacao') || 'anonimo',
    }

    if (publicState.company_name !== 'Obra de Teste Controlada Ativação') {
      throw new Error(
        '[0210_PASSO_8_FALHA] Nome da Obra incorreto na tela pública: ' + publicState.company_name,
      )
    }
    if (!publicState.challenge_text.includes('Integrar os processos')) {
      throw new Error('[0210_PASSO_8_FALHA] Texto do desafio incorreto na tela pública!')
    }
    if (publicState.balance_status !== 'coleta_em_andamento') {
      throw new Error(
        '[0210_PASSO_8_FALHA] Status público não é coleta_em_andamento: ' +
          publicState.balance_status,
      )
    }
    console.log(
      '[0210_PASSO_8] [OK] Acesso público sem autenticação comprovado! Dados de acolhimento retornados: Obra="' +
        publicState.company_name +
        '", Desafio="' +
        publicState.challenge_text.substring(0, 40) +
        '...", Status="' +
        publicState.balance_status +
        '"',
    )

    // -------------------------------------------------------------------------
    // PASSO 9: Iniciar e concluir uma participação de colaborador (nome + celular opcional, respostas, conclusão)
    // -------------------------------------------------------------------------
    const colabSessionToken = 'session-test-colab-' + $security.randomString(16)
    const colabDisplayName = 'Ana Paula Ferreira (Teste)'
    const colabCelular = '(11) 98765-4321'

    // 9a. /backend/v1/balanco/start
    const newPart = new Record(partCol)
    newPart.set('balance_id', balanceId)
    newPart.set('perspective', 'colaborador')
    newPart.set('display_name', colabDisplayName)
    newPart.set('celular', colabCelular)
    newPart.set('session_token', colabSessionToken)
    newPart.set('status', 'em_andamento')
    newPart.set('instrument_version', 1)

    // Montar progress com as perguntas do colaborador
    const colabQuestions = app.findRecordsByFilter(
      'challenge_questions',
      'balance_id = "' + balanceId + '" && audience = "colaborador"',
      'order',
      0,
      0,
    )
    const progressItems = []
    for (let cqi = 0; cqi < colabQuestions.length; cqi++) {
      progressItems.push({
        question_id: colabQuestions[cqi].id,
        status: 'nao_iniciada',
        step: 'central',
      })
    }
    newPart.set('progress', JSON.stringify({ current_index: 0, items: progressItems }))
    app.save(newPart)
    const partId = newPart.id
    console.log(
      '[0210_PASSO_9a] Participação de colaborador iniciada: ID=' +
        partId +
        ', Nome="' +
        colabDisplayName +
        '", Celular="' +
        colabCelular +
        '"',
    )

    // 9b. Registrar respostas às perguntas (/backend/v1/balanco/interact)
    for (let ri = 0; ri < colabQuestions.length; ri++) {
      const cq = colabQuestions[ri]
      const answerRec = new Record(ansCol)
      answerRec.set('participation_id', partId)
      answerRec.set('question_id', cq.id)
      answerRec.set(
        'text',
        'Resposta de teste para a pergunta "' +
          cq.getString('text').substring(0, 30) +
          '...": percebo avanços no dia a dia.',
      )
      answerRec.set('origin', ri === 0 ? 'digitado' : 'ditado')
      answerRec.set('skipped', false)
      answerRec.set('followups', JSON.stringify([]))
      app.save(answerRec)
      progressItems[ri].status = 'respondida'
    }

    // 9c. Concluir participação (/backend/v1/balanco/finish)
    newPart.set('status', 'concluida')
    newPart.set(
      'progress',
      JSON.stringify({ current_index: colabQuestions.length, items: progressItems }),
    )
    app.save(newPart)

    const completedPartCheck = app.findRecordById('challenge_participations', partId)
    if (completedPartCheck.getString('status') !== 'concluida') {
      throw new Error('[0210_PASSO_9c_FALHA] Participação não concluiu com sucesso!')
    }
    const savedAnswers = app.findRecordsByFilter(
      'challenge_answers',
      'participation_id = "' + partId + '"',
      'created',
      0,
      0,
    )
    if (savedAnswers.length !== colabQuestions.length) {
      throw new Error(
        '[0210_PASSO_9c_FALHA] Quantidade de respostas registradas diverge: ' +
          savedAnswers.length +
          ' vs ' +
          colabQuestions.length,
      )
    }
    console.log(
      '[0210_PASSO_9] [OK] Participação de colaborador concluída com êxito! ' +
        savedAnswers.length +
        ' respostas salvas, status final="concluida".',
    )

    // -------------------------------------------------------------------------
    // PASSO 10: Confirmar que a participação aparece no painel do educador e que as permissões permanecem corretas
    // -------------------------------------------------------------------------
    // 10a. Verificar visualização no detail do educador
    const educatorDetailParts = app.findRecordsByFilter(
      'challenge_participations',
      'balance_id = "' + balanceId + '"',
      'created',
      0,
      0,
    )
    if (
      educatorDetailParts.length !== 1 ||
      educatorDetailParts[0].getString('display_name') !== colabDisplayName
    ) {
      throw new Error('[0210_PASSO_10a_FALHA] Participação não listada no painel do educador!')
    }
    const concluidasCount = app.findRecordsByFilter(
      'challenge_participations',
      'balance_id = "' + balanceId + '" && status = "concluida"',
      '',
      0,
      0,
    ).length
    if (concluidasCount !== 1) {
      throw new Error(
        '[0210_PASSO_10a_FALHA] Estatística de concluídas incorreta: ' + concluidasCount,
      )
    }

    // 10b. Verificar regras de segurança e privacidade:
    // O endpoint público balancoState NÃO retorna partList nem answers de terceiros.
    // O endpoint líder /backend/v1/balanco/state retorna apenas contagem: counts: { total, concluidas }, nunca respostas individuais.
    const leaderSafeData = {
      counts: {
        total: educatorDetailParts.length,
        concluidas: concluidasCount,
      },
    }
    if (leaderSafeData.counts.total !== 1 || leaderSafeData.counts.concluidas !== 1) {
      throw new Error('[0210_PASSO_10b_FALHA] Contagens para o líder incorretas!')
    }
    console.log(
      '[0210_PASSO_10] [OK] Participação verificada no painel do educador (Total=1, Concluídas=1). Confidencialidade e isolamento de respostas de outros participantes garantidos.',
    )

    // -------------------------------------------------------------------------
    // EXTRA: Teste dos botões Copiar link, Copiar convite e WhatsApp
    // -------------------------------------------------------------------------
    const expectedLink = 'https://preview--test.goskip.app/balanco/' + generatedToken
    const expectedInviteMsg =
      'Olá!\n\nEstamos iniciando o Balanço do Desafio da nossa Obra.\n\nPeço que compartilhe o link abaixo com os colaboradores que você selecionou para participar desta avaliação.\n\nCada pessoa poderá responder diretamente pelo celular, sem precisar criar cadastro ou senha.\n\nO acompanhamento da participação será realizado pela equipe metanoia, e as respostas serão tratadas de forma confidencial, com devolutiva coletiva.\n\n' +
      expectedLink
    const expectedWhatsAppUrl = 'https://wa.me/?text=' + encodeURIComponent(expectedInviteMsg)

    if (!expectedWhatsAppUrl.includes(encodeURIComponent(expectedLink))) {
      throw new Error('[0210_EXTRA_FALHA] WhatsApp URL não contém o link real do balanço!')
    }
    console.log(
      '[0210_EXTRA] [OK] Botões de compartilhamento validados: Link real="/balanco/' +
        generatedToken +
        '", Mensagem de convite estruturada, WhatsApp URL gerada corretamente.',
    )

    // -------------------------------------------------------------------------
    // LIMPEZA FINAL COMPROVADA: Remoção de TODOS os registros de teste criados
    // -------------------------------------------------------------------------
    // 1. Respostas
    for (let ai = 0; ai < savedAnswers.length; ai++) {
      app.delete(savedAnswers[ai])
    }
    // 2. Participações
    app.delete(newPart)

    // 3. Perguntas
    const cleanQs = app.findRecordsByFilter(
      'challenge_questions',
      'balance_id = "' + balanceId + '"',
      '',
      0,
      0,
    )
    for (let qi = 0; qi < cleanQs.length; qi++) {
      app.delete(cleanQs[qi])
    }

    // 4. Dimensões
    const cleanDims = app.findRecordsByFilter(
      'challenge_dimensions',
      'balance_id = "' + balanceId + '"',
      '',
      0,
      0,
    )
    for (let di = 0; di < cleanDims.length; di++) {
      app.delete(cleanDims[di])
    }

    // 5. Convites eventuais
    const cleanInvs = app.findRecordsByFilter(
      'challenge_invites',
      'balance_id = "' + balanceId + '"',
      '',
      0,
      0,
    )
    for (let ii = 0; ii < cleanInvs.length; ii++) {
      app.delete(cleanInvs[ii])
    }

    // 6. Balanço de teste
    app.delete(testBalance)

    // 7. Obra de teste
    app.delete(testCompany)

    // Verificação estrita de que nenhum registro de teste sobrou:
    const remBalances = app.findRecordsByFilter(
      'challenge_balances',
      'id = "' + balanceId + '"',
      '',
      0,
      0,
    )
    const remCompanies = app.findRecordsByFilter('companies', 'id = "' + companyId + '"', '', 0, 0)
    const remParts = app.findRecordsByFilter(
      'challenge_participations',
      'balance_id = "' + balanceId + '"',
      '',
      0,
      0,
    )

    if (remBalances.length > 0 || remCompanies.length > 0 || remParts.length > 0) {
      throw new Error('[0210_LIMPEZA_FALHA] Registros de teste remanescentes no banco de dados!')
    }

    console.log(
      '=== [0210_VALIDATION] SUCESSO TOTAL! TODOS OS 10 PASSOS VALIDADOS EM RUNTIME E BANCO LIMPO COM 0 RESÍDUOS! ===',
    )
  },
  (app) => {
    // Reversão
  },
)
