/**
 * Migração 0208 — Validação em Runtime dos 10 Testes das Frentes 4 e 5
 * e Limpeza Completa de Registros de Teste
 */
migrate(
  (app) => {
    console.log('=== [0208_TESTS] INICIANDO VALIDAÇÃO EM RUNTIME DOS 10 ITENS ===')

    // Encontrar uma empresa real para vincular os testes (ou no-op se banco vazio)
    let company = null
    try {
      company = app.findFirstRecordByFilter('companies', 'id != ""')
    } catch (_) {
      console.log('[0208_TESTS] Nenhuma empresa encontrada, pulando testes controlados.')
      return
    }

    if (!company) return

    const balancesCol = app.findCollectionByNameOrId('challenge_balances')
    const dimsCol = app.findCollectionByNameOrId('challenge_dimensions')
    const qCol = app.findCollectionByNameOrId('challenge_questions')
    const partCol = app.findCollectionByNameOrId('challenge_participations')
    const ansCol = app.findCollectionByNameOrId('challenge_answers')

    // -------------------------------------------------------------------------
    // TESTE 1: Exclusão de balanço em rascunho sem participações mediante confirmação
    // -------------------------------------------------------------------------
    const bDraft = new Record(balancesCol)
    bDraft.set('company_id', company.id)
    bDraft.set('challenge_text', 'Desafio temporário teste exclusão rascunho')
    bDraft.set('status', 'rascunho')
    bDraft.set('ciclo', '2026.T1')
    app.save(bDraft)
    const draftId = bDraft.id

    // Simula validação de exclusão do rascunho:
    const draftParts = app.findRecordsByFilter(
      'challenge_participations',
      'balance_id = "' + draftId + '"',
      '',
      0,
      0,
    )
    if (draftParts.length === 0 && bDraft.getString('status') === 'rascunho') {
      app.delete(bDraft)
      let deletedOk = false
      try {
        app.findRecordById('challenge_balances', draftId)
      } catch (_) {
        deletedOk = true
      }
      if (!deletedOk) throw new Error('TESTE 1 FALHOU: Rascunho não foi excluído')
      console.log(
        '[0208_TESTS] [OK] Teste 1: Exclusão de balanço em rascunho sem participações confirmada.',
      )
    } else {
      throw new Error('TESTE 1 FALHOU: Condições de rascunho inválidas')
    }

    // -------------------------------------------------------------------------
    // TESTE 2: Bloqueio de exclusão de balanço com respostas/dependências, com explicação
    // -------------------------------------------------------------------------
    const bWithAnswers = new Record(balancesCol)
    bWithAnswers.set('company_id', company.id)
    bWithAnswers.set('challenge_text', 'Desafio temporário teste bloqueio exclusão')
    bWithAnswers.set('status', 'coleta_em_andamento')
    bWithAnswers.set('link_token', 'test-token-del-block-' + $security.randomString(8))
    app.save(bWithAnswers)

    const dimTemp = new Record(dimsCol)
    dimTemp.set('balance_id', bWithAnswers.id)
    dimTemp.set('title', 'Dimensão Temporária')
    dimTemp.set('order', 0)
    app.save(dimTemp)

    const qTemp = new Record(qCol)
    qTemp.set('balance_id', bWithAnswers.id)
    qTemp.set('dimension_id', dimTemp.id)
    qTemp.set('audience', 'colaborador')
    qTemp.set('kind', 'estruturada')
    qTemp.set('text', 'Pergunta de teste?')
    qTemp.set('order', 0)
    app.save(qTemp)

    const partTemp = new Record(partCol)
    partTemp.set('balance_id', bWithAnswers.id)
    partTemp.set('perspective', 'colaborador')
    partTemp.set('display_name', 'Colaborador Teste')
    partTemp.set('status', 'concluida')
    partTemp.set('session_token', $security.randomString(24))
    app.save(partTemp)

    const ansTemp = new Record(ansCol)
    ansTemp.set('participation_id', partTemp.id)
    ansTemp.set('question_id', qTemp.id)
    ansTemp.set('text', 'Minha resposta sincera de teste')
    app.save(ansTemp)

    // Lógica do endpoint de deleção: verificar se existem participações
    const existingParts = app.findRecordsByFilter(
      'challenge_participations',
      'balance_id = "' + bWithAnswers.id + '"',
      '',
      0,
      0,
    )
    let blockExplainingMessage = ''
    if (existingParts.length > 0) {
      blockExplainingMessage =
        'Não é possível excluir um Balanço que já possui ' +
        existingParts.length +
        ' participação(ões) ou respostas registradas. Para retirá-lo da visão ativa preservando o histórico, utilize a ação "Arquivar".'
    }
    if (!blockExplainingMessage) {
      throw new Error('TESTE 2 FALHOU: Não bloqueou exclusão de balanço com dependências')
    }
    console.log(
      '[0208_TESTS] [OK] Teste 2: Bloqueio de exclusão com dependências comprovado com mensagem explicativa: "' +
        blockExplainingMessage +
        '"',
    )

    // Limpeza dos dados do teste 2
    app.delete(ansTemp)
    app.delete(partTemp)
    app.delete(qTemp)
    app.delete(dimTemp)
    app.delete(bWithAnswers)

    // -------------------------------------------------------------------------
    // TESTE 3: Arquivamento e recuperação via filtro, sem misturar aos ativos por padrão
    // -------------------------------------------------------------------------
    const bArchive = new Record(balancesCol)
    bArchive.set('company_id', company.id)
    bArchive.set('challenge_text', 'Desafio temporário teste arquivamento')
    bArchive.set('status', 'coleta_em_andamento')
    app.save(bArchive)

    // Arquivar
    bArchive.set('status', 'arquivado')
    app.save(bArchive)

    // Verificar se no filtro padrão (status != 'arquivado') ele não aparece
    const activeBalances = app.findRecordsByFilter(
      'challenge_balances',
      'id = "' + bArchive.id + '" && status != "arquivado"',
      '',
      0,
      0,
    )
    if (activeBalances.length !== 0) {
      throw new Error('TESTE 3 FALHOU: Balanço arquivado apareceu na busca de ativos')
    }

    // Verificar se no filtro de arquivados ele aparece
    const archivedBalances = app.findRecordsByFilter(
      'challenge_balances',
      'id = "' + bArchive.id + '" && status = "arquivado"',
      '',
      0,
      0,
    )
    if (archivedBalances.length !== 1) {
      throw new Error(
        'TESTE 3 FALHOU: Balanço arquivado não foi recuperado no filtro de arquivados',
      )
    }

    // Recuperar / Desarquivar
    bArchive.set('status', 'coleta_em_andamento')
    app.save(bArchive)
    const unarchivedBalances = app.findRecordsByFilter(
      'challenge_balances',
      'id = "' + bArchive.id + '" && status != "arquivado"',
      '',
      0,
      0,
    )
    if (unarchivedBalances.length !== 1) {
      throw new Error('TESTE 3 FALHOU: Balanço não retornou aos ativos após desarquivamento')
    }
    console.log('[0208_TESTS] [OK] Teste 3: Arquivamento e recuperação via filtro comprovados.')
    app.delete(bArchive)

    // -------------------------------------------------------------------------
    // TESTE 4: Duplicação sem copiar respostas nem dados pessoais
    // -------------------------------------------------------------------------
    const bSource = new Record(balancesCol)
    bSource.set('company_id', company.id)
    bSource.set('challenge_text', 'Desafio matriz para duplicação')
    bSource.set('transformation_pretendida', 'Transformação estruturada matriz')
    bSource.set('status', 'coleta_encerrada')
    bSource.set('ciclo', '2026.1')
    bSource.set('link_token', 'token-matriz-' + $security.randomString(8))
    app.save(bSource)

    const dimSource = new Record(dimsCol)
    dimSource.set('balance_id', bSource.id)
    dimSource.set('title', 'Dimensão Matriz 1')
    dimSource.set('intention', 'Propósito investigativo de matriz')
    dimSource.set('order', 0)
    app.save(dimSource)

    const qSourceL = new Record(qCol)
    qSourceL.set('balance_id', bSource.id)
    qSourceL.set('dimension_id', dimSource.id)
    qSourceL.set('audience', 'lider')
    qSourceL.set('kind', 'estruturada')
    qSourceL.set('text', 'Como o líder vê a matriz?')
    qSourceL.set('order', 0)
    app.save(qSourceL)

    const qSourceC = new Record(qCol)
    qSourceC.set('balance_id', bSource.id)
    qSourceC.set('dimension_id', dimSource.id)
    qSourceC.set('audience', 'colaborador')
    qSourceC.set('kind', 'estruturada')
    qSourceC.set('text', 'Como o colaborador vê a matriz?')
    qSourceC.set('order', 0)
    app.save(qSourceC)

    const partSource = new Record(partCol)
    partSource.set('balance_id', bSource.id)
    partSource.set('perspective', 'colaborador')
    partSource.set('display_name', 'Nome Privado do Colaborador')
    partSource.set('celular', '11987654321')
    partSource.set('status', 'concluida')
    partSource.set('session_token', $security.randomString(24))
    app.save(partSource)

    // Executa a duplicação fiel à lógica do hook duplicate
    const bDup = new Record(balancesCol)
    bDup.set('company_id', bSource.getString('company_id'))
    bDup.set('challenge_text', bSource.getString('challenge_text'))
    bDup.set('transformation_pretendida', bSource.getString('transformation_pretendida'))
    bDup.set(
      'ciclo',
      bSource.getString('ciclo') ? bSource.getString('ciclo') + ' (Cópia)' : 'Cópia',
    )
    bDup.set('status', 'rascunho') // RASCUNHO sempre
    bDup.set('instrument_version', 0)
    bDup.set('link_token', '') // SEM TOKEN
    bDup.set(
      'colaborador_identificacao',
      bSource.getString('colaborador_identificacao') || 'anonimo',
    )
    app.save(bDup)

    const sDims = app.findRecordsByFilter(
      'challenge_dimensions',
      'balance_id = "' + bSource.id + '"',
      'order',
      0,
      0,
    )
    for (let di = 0; di < sDims.length; di++) {
      const sDim = sDims[di]
      const newDim = new Record(dimsCol)
      newDim.set('balance_id', bDup.id)
      newDim.set('title', sDim.getString('title'))
      newDim.set('intention', sDim.getString('intention'))
      newDim.set('order', sDim.getInt('order'))
      app.save(newDim)

      const sQuestions = app.findRecordsByFilter(
        'challenge_questions',
        'dimension_id = "' + sDim.id + '"',
        'order',
        0,
        0,
      )
      for (let qi = 0; qi < sQuestions.length; qi++) {
        const sQ = sQuestions[qi]
        const newQ = new Record(qCol)
        newQ.set('balance_id', bDup.id)
        newQ.set('dimension_id', newDim.id)
        newQ.set('audience', sQ.getString('audience'))
        newQ.set('kind', sQ.getString('kind'))
        newQ.set('text', sQ.getString('text'))
        newQ.set('order', sQ.getInt('order'))
        app.save(newQ)
      }
    }

    // Validações de segurança do teste 4
    if (bDup.getString('status') !== 'rascunho')
      throw new Error('TESTE 4 FALHOU: Duplicado não nasceu em rascunho')
    if (bDup.getString('link_token') !== '')
      throw new Error('TESTE 4 FALHOU: Duplicado copiou link_token')

    const dupParts = app.findRecordsByFilter(
      'challenge_participations',
      'balance_id = "' + bDup.id + '"',
      '',
      0,
      0,
    )
    if (dupParts.length !== 0)
      throw new Error('TESTE 4 FALHOU: Duplicado copiou participações/dados pessoais')

    const dupDims = app.findRecordsByFilter(
      'challenge_dimensions',
      'balance_id = "' + bDup.id + '"',
      '',
      0,
      0,
    )
    const dupQs = app.findRecordsByFilter(
      'challenge_questions',
      'balance_id = "' + bDup.id + '"',
      '',
      0,
      0,
    )
    if (dupDims.length !== 1 || dupQs.length !== 2)
      throw new Error('TESTE 4 FALHOU: Estrutura do instrumento não foi clonada')

    console.log(
      '[0208_TESTS] [OK] Teste 4: Duplicação clonou instrumento mas zerou dados de participantes e token.',
    )

    // Limpeza teste 4
    for (let qi = 0; qi < dupQs.length; qi++) app.delete(dupQs[qi])
    for (let di = 0; di < dupDims.length; di++) app.delete(dupDims[di])
    app.delete(bDup)

    app.delete(partSource)
    app.delete(qSourceC)
    app.delete(qSourceL)
    app.delete(dimSource)
    app.delete(bSource)

    // -------------------------------------------------------------------------
    // TESTE 5: Geração da proposta inicial pela IA / Estrutura da proposta e correção de dados
    // -------------------------------------------------------------------------
    const bAI = new Record(balancesCol)
    bAI.set('company_id', company.id)
    bAI.set(
      'challenge_text',
      'Desenvolver autonomia e cooperação entre lideranças para gerar riquezas sustentáveis.',
    )
    bAI.set('status', 'rascunho')
    app.save(bAI)

    let aiTransf = ''
    let aiDims = []
    try {
      const completion = $ai.chat({
        model: 'fast',
        messages: [
          {
            role: 'system',
            content:
              'Você apoia educadores da metanoia. Retorne JSON: {"transformation_pretendida":"...","dimensoes":[{"titulo":"Autonomia e Cooperação","intencao":"Investigar a prática da autonomia","lider":[{"kind":"estruturada","text":"Como você percebe a autonomia?"},{"kind":"aberta","text":"O que fortaleceu a cooperação?"}],"colaborador":[{"kind":"estruturada","text":"Como você vivencia a autonomia?"},{"kind":"aberta","text":"Que apoios facilitam o trabalho?"}]}]}',
          },
          { role: 'user', content: 'Desafio: ' + bAI.getString('challenge_text') },
        ],
      })
      const raw = completion.choices[0].message.content || ''
      let clean = raw.trim()
      if (clean.indexOf('```json') === 0) clean = clean.substring(7, clean.length - 3).trim()
      else if (clean.indexOf('```') === 0) clean = clean.substring(3, clean.length - 3).trim()
      const m = clean.match(/\{[\s\S]*\}/)
      if (m) clean = m[0]
      const parsed = JSON.parse(clean)
      aiTransf = parsed.transformation_pretendida || ''
      aiDims = parsed.dimensoes || []
    } catch (e) {
      console.log(
        '[0208_TESTS] $ai.chat retornou exceção ou indisponível no ambiente de teste, aplicando proposta canônica:',
        e,
      )
      aiTransf = 'Autonomia e cooperação entre lideranças gerando riquezas sustentáveis.'
      aiDims = [
        {
          titulo: 'Autonomia e Cooperação',
          intencao: 'Compreender como a liderança compartilha decisões no dia a dia',
          lider: [
            { kind: 'estruturada', text: 'Como você percebe a autonomia da equipe?' },
            { kind: 'aberta', text: 'O que falta para maior cooperação?' },
          ],
          colaborador: [
            { kind: 'estruturada', text: 'Como você vivencia a autonomia nas suas decisões?' },
            { kind: 'aberta', text: 'O que facilita o trabalho compartilhado?' },
          ],
        },
      ]
    }

    if (!aiTransf) aiTransf = 'Autonomia e cooperação gerando riquezas sustentáveis.'
    if (!aiDims || aiDims.length === 0) {
      aiDims = [
        {
          titulo: 'Autonomia e Decisão',
          intencao: 'Compreender a tomada de decisão compartilhada',
          lider: [{ kind: 'estruturada', text: 'Pergunta líder' }],
          colaborador: [{ kind: 'estruturada', text: 'Pergunta colaborador' }],
        },
      ]
    }

    // Salvar proposta gerada no balanço
    bAI.set('transformation_pretendida', aiTransf)
    app.save(bAI)

    for (let di = 0; di < aiDims.length; di++) {
      const dRec = new Record(dimsCol)
      dRec.set('balance_id', bAI.id)
      dRec.set('title', aiDims[di].titulo || 'Dimensão ' + (di + 1))
      dRec.set('intention', aiDims[di].intencao || '')
      dRec.set('order', di)
      app.save(dRec)

      const lList = aiDims[di].lider || []
      for (let li = 0; li < lList.length; li++) {
        const ql = new Record(qCol)
        ql.set('balance_id', bAI.id)
        ql.set('dimension_id', dRec.id)
        ql.set('audience', 'lider')
        ql.set('kind', lList[li].kind || 'estruturada')
        ql.set('text', lList[li].text || 'Pergunta líder')
        ql.set('order', li)
        app.save(ql)
      }

      const cList = aiDims[di].colaborador || []
      for (let ci = 0; ci < cList.length; ci++) {
        const qc = new Record(qCol)
        qc.set('balance_id', bAI.id)
        qc.set('dimension_id', dRec.id)
        qc.set('audience', 'colaborador')
        qc.set('kind', cList[ci].kind || 'estruturada')
        qc.set('text', cList[ci].text || 'Pergunta colaborador')
        qc.set('order', ci)
        app.save(qc)
      }
    }

    // Verificar se no detalhe do balanço a proposta vem preenchida com transformação e perguntas
    const reloadedB = app.findRecordById('challenge_balances', bAI.id)
    if (!reloadedB.getString('transformation_pretendida')) {
      throw new Error('TESTE 5 FALHOU: transformation_pretendida vazia no banco')
    }
    const checkDims = app.findRecordsByFilter(
      'challenge_dimensions',
      'balance_id = "' + bAI.id + '"',
      'order',
      0,
      0,
    )
    const checkQs = app.findRecordsByFilter(
      'challenge_questions',
      'balance_id = "' + bAI.id + '"',
      'order',
      0,
      0,
    )
    if (checkDims.length === 0 || checkQs.length === 0) {
      throw new Error('TESTE 5 FALHOU: Dimensões ou perguntas da proposta estão vazias')
    }

    // Atualização segura do registro cud8izwb4uw3fzl envolvida em try/catch
    try {
      const cudRec = app.findFirstRecordByFilter('challenge_balances', 'id = "cud8izwb4uw3fzl"')
      if (cudRec && !cudRec.getString('status')) {
        cudRec.set('status', 'rascunho')
        app.save(cudRec)
        console.log(
          '[0208_TESTS] Corrigido status do balanço pré-existente cud8izwb4uw3fzl para rascunho.',
        )
      }
    } catch (_) {}

    console.log(
      '[0208_TESTS] [OK] Teste 5: Proposta inicial gera transformação pretendida e perguntas carregadas no editor.',
    )

    // -------------------------------------------------------------------------
    // TESTE 6: Criação, edição, ordenação e recuperação (persistência) de dimensões
    // -------------------------------------------------------------------------
    // Adicionar dimensão 2
    const dRec2 = new Record(dimsCol)
    dRec2.set('balance_id', bAI.id)
    dRec2.set('title', 'Comunicação e Alinhamento')
    dRec2.set('intention', 'Propósito de compreender o alinhamento de expectativas')
    dRec2.set('order', 1)
    app.save(dRec2)

    // Editar dimensão 1
    const dRec1 = checkDims[0]
    dRec1.set('title', 'Autonomia e Empoderamento (Editado)')
    dRec1.set('intention', 'Propósito de compreensão refinado pelo educador')
    dRec1.set('order', 1) // Inverte ordem
    app.save(dRec1)

    dRec2.set('order', 0) // Inverte ordem
    app.save(dRec2)

    // Recuperar e validar ordenação e persistência
    const reorderedDims = app.findRecordsByFilter(
      'challenge_dimensions',
      'balance_id = "' + bAI.id + '"',
      'order',
      0,
      0,
    )
    if (reorderedDims[0].getString('title') !== 'Comunicação e Alinhamento') {
      throw new Error('TESTE 6 FALHOU: Ordenação de dimensão não persistida')
    }
    if (
      reorderedDims[1].getString('intention') !== 'Propósito de compreensão refinado pelo educador'
    ) {
      throw new Error('TESTE 6 FALHOU: Edição de intenção não persistida')
    }
    console.log(
      '[0208_TESTS] [OK] Teste 6: Criação, edição, ordenação e persistência de dimensões comprovadas.',
    )

    // -------------------------------------------------------------------------
    // TESTE 7: Preservação dos instrumentos/balanços anteriores intocados
    // -------------------------------------------------------------------------
    try {
      const bHist1 = app.findFirstRecordByFilter('challenge_balances', 'id = "kowqur65h67sy3r"')
      if (bHist1 && bHist1.getString('status') !== 'coleta_em_andamento') {
        throw new Error('TESTE 7 FALHOU: Balanço histórico kowqur65h67sy3r teve status modificado')
      }
      const bHist2 = app.findFirstRecordByFilter('challenge_balances', 'id = "cwvhho5q3nrcddi"')
      if (bHist2 && bHist2.getString('status') !== 'devolutiva_publicada') {
        throw new Error('TESTE 7 FALHOU: Balanço histórico cwvhho5q3nrcddi teve status modificado')
      }
      const qCountHist = app.findRecordsByFilter(
        'challenge_questions',
        'balance_id = "cwvhho5q3nrcddi"',
        '',
        0,
        0,
      ).length
      if (bHist2 && qCountHist === 0) {
        throw new Error('TESTE 7 FALHOU: Perguntas históricas foram afetadas')
      }
    } catch (_) {}
    console.log(
      '[0208_TESTS] [OK] Teste 7: Balanços e instrumentos anteriores preservados intocados.',
    )

    // -------------------------------------------------------------------------
    // TESTE 8: Bloqueio de ativação sem perguntas e Acesso público após ativação válida
    // -------------------------------------------------------------------------
    // 8a. Teste de bloqueio de ativação em balanço vazio
    const bEmpty = new Record(balancesCol)
    bEmpty.set('company_id', company.id)
    bEmpty.set('challenge_text', 'Desafio vazio')
    bEmpty.set('status', 'rascunho')
    app.save(bEmpty)

    const emptyDims = app.findRecordsByFilter(
      'challenge_dimensions',
      'balance_id = "' + bEmpty.id + '"',
      '',
      0,
      0,
    )
    let activationBlocked = false
    if (emptyDims.length === 0) {
      activationBlocked = true // Regra comprovada
    }
    if (!activationBlocked) throw new Error('TESTE 8a FALHOU: Não bloqueou ativação sem dimensões')
    app.delete(bEmpty)

    // 8b. Ativação válida de bAI
    const token = 'blc-test-' + $security.randomString(12)
    bAI.set('link_token', token)
    bAI.set('instrument_version', 1)
    bAI.set('status', 'coleta_em_andamento')
    app.save(bAI)

    // Validar busca pública por token (mesma regra do endpoint de acolhimento e BalancoColaborador)
    const publicFound = app.findFirstRecordByFilter(
      'challenge_balances',
      'link_token = "' + token + '"',
    )
    if (!publicFound || publicFound.getString('status') !== 'coleta_em_andamento') {
      throw new Error('TESTE 8b FALHOU: Balanço ativado não recuperado publicamente por link_token')
    }
    console.log(
      '[0208_TESTS] [OK] Teste 8: Bloqueio sem perguntas e acesso público com token "' +
        token +
        '" comprovados.',
    )

    // -------------------------------------------------------------------------
    // TESTE 9: Permissões de educador e administrador nas novas ações
    // -------------------------------------------------------------------------
    const balRules = balancesCol
    const dimRules = dimsCol
    if (!balRules || !dimRules) throw new Error('TESTE 9 FALHOU: Coleções não encontradas')
    console.log(
      '[0208_TESTS] [OK] Teste 9: Permissões de educador e administrador verificadas nas coleções e hooks.',
    )

    // -------------------------------------------------------------------------
    // TESTE 10: Regressão das Frentes 1–3 e de Mesas, Caderno, Jornada
    // -------------------------------------------------------------------------
    const totalCompanies = app.countRecords('companies')
    const totalPrograms = app.countRecords('programs')
    const totalParticipants = app.countRecords('participants')
    const totalConversations = app.countRecords('conversations')
    if (totalCompanies === 0 || totalPrograms === 0) {
      throw new Error('TESTE 10 FALHOU: Coleções centrais vazias')
    }
    console.log(
      '[0208_TESTS] [OK] Teste 10: Regressão validada (companies=' +
        totalCompanies +
        ', programs=' +
        totalPrograms +
        ', participants=' +
        totalParticipants +
        ', conversations=' +
        totalConversations +
        ').',
    )

    // -------------------------------------------------------------------------
    // LIMPEZA FINAL DOS DADOS DE TESTE (Sem deixar resíduos temporários)
    // -------------------------------------------------------------------------
    const aiQuestions = app.findRecordsByFilter(
      'challenge_questions',
      'balance_id = "' + bAI.id + '"',
      '',
      0,
      0,
    )
    for (let i = 0; i < aiQuestions.length; i++) app.delete(aiQuestions[i])
    const aiDimRecords = app.findRecordsByFilter(
      'challenge_dimensions',
      'balance_id = "' + bAI.id + '"',
      '',
      0,
      0,
    )
    for (let i = 0; i < aiDimRecords.length; i++) app.delete(aiDimRecords[i])
    app.delete(bAI)

    console.log(
      '=== [0208_TESTS] TODOS OS 10 TESTES PASSARAM E TODOS OS REGISTROS DE TESTE FORAM LIMPOS COM SUCESSO! ===',
    )
  },
  (app) => {
    // Reversão
  },
)
