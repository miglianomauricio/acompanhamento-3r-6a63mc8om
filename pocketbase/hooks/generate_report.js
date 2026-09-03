routerAdd(
  'GET',
  '/backend/v1/participants/{id}/report',
  (e) => {
    const id = e.request.pathValue('id')
    const auth = e.auth
    const userId = auth ? auth.id : ''
    if (!userId) return e.json(401, { error: 'auth required' })

    const userRole = auth.getString('role')

    try {
      var participant = null
      try {
        participant = $app.findRecordById('participants', id)
      } catch (_) {}

      if (!participant) {
        // Tentar encontrar por user_id = id
        try {
          var byUser = $app.findRecordsByFilter('participants', 'user_id = "' + id + '"', '', 1, 0)
          if (byUser && byUser.length > 0) {
            participant = byUser[0]
          }
        } catch (_) {}
      }

      if (!participant) {
        // Tentar encontrar participante por email do usuário correspondente ao ID
        try {
          var userObj = $app.findRecordById('users', id)
          var userEmail = userObj ? userObj.getString('email') : ''
          if (userEmail) {
            var byEmail = $app.findRecordsByFilter(
              'participants',
              'email = "' + userEmail + '"',
              '',
              1,
              0,
            )
            if (byEmail && byEmail.length > 0) {
              participant = byEmail[0]
            }
          }
        } catch (_) {}
      }

      if (!participant) {
        return e.json(404, { error: 'Participante não encontrado' })
      }

      var participantRecordId = participant.id

      // Verificação de autorização legítima:
      // Se for participante, só pode acessar seu próprio relatório (por user_id ou por email)
      // Se for educador ou admin, pode acessar
      if (userRole === 'participante') {
        var partUserId = participant.getString('user_id')
        var partEmail = participant.getString('email')
        var authEmail = auth.getString('email')
        var isOwnUser =
          (partUserId && partUserId === userId) ||
          (partEmail && authEmail && partEmail.toLowerCase() === authEmail.toLowerCase())
        if (!isOwnUser) {
          return e.json(403, { error: 'Você não tem permissão para visualizar este relatório.' })
        }
      }

      // Buscar program e educador de forma segura e direta via findRecordById
      var program = null
      var progId = participant.getString('program_id')
      if (progId) {
        try {
          program = $app.findRecordById('programs', progId)
        } catch (_) {}
      }

      var educador = null
      var eduId = participant.getString('educador_id')
      if (eduId) {
        try {
          educador = $app.findRecordById('users', eduId)
        } catch (_) {}
      }

      // Buscar todos os programas vinculados via participant_programs
      var programNames = []
      try {
        var pps = $app.findRecordsByFilter(
          'participant_programs',
          'participant_id = "' + participantRecordId + '"',
          'created',
          0,
          0,
        )
        for (var pIdx = 0; pIdx < pps.length; pIdx++) {
          var ppProgId = pps[pIdx].getString('program_id')
          if (ppProgId) {
            try {
              var progRec = $app.findRecordById('programs', ppProgId)
              if (progRec) {
                var pName = progRec.getString('name')
                if (pName && programNames.indexOf(pName) === -1) {
                  programNames.push(pName)
                }
              }
            } catch (_) {}
          }
        }
      } catch (_) {}

      var resolvedProgramName =
        programNames.length > 0 ? programNames.join(', ') : program ? program.getString('name') : ''

      var avatarName = participant.getString('avatar')
      var avatarUrl = ''
      if (avatarName) {
        avatarUrl = '/api/files/participants/' + participant.id + '/' + avatarName
      }

      const participantData = {
        id: participant.id,
        name: participant.getString('name'),
        role: participant.getString('role'),
        company: participant.getString('company'),
        team: participant.getString('team'),
        status: participant.getString('status'),
        stage: participant.getString('stage'),
        goals: participant.getString('goals'),
        periodicity_days: participant.get('periodicity_days'),
        next_date: participant.getString('next_date'),
        celular: participant.getString('celular'),
        email: participant.getString('email'),
        birth_date: participant.getString('birth_date'),
        avatar: avatarName,
        avatar_url: avatarUrl,
        program_id: participant.getString('program_id'),
        program_name: resolvedProgramName,
        educador_name: educador ? educador.getString('name') : '',
      }

      var conversations = $app.findRecordsByFilter(
        'conversations',
        'participant_id = "' + participantRecordId + '"',
        'date,created',
        0,
        0,
      )

      var convData = []
      for (var i = 0; i < conversations.length; i++) {
        var c = conversations[i]
        convData.push({
          id: c.id,
          date: c.getString('date'),
          duration: c.get('duration'),
          format: c.getString('format'),
          synthesis: c.getString('synthesis'),
          consciencia: c.getString('consciencia'),
          escolha: c.getString('escolha'),
          realizacao: c.getString('realizacao'),
          impacto: c.getString('impacto'),
          continuidade: c.getString('continuidade'),
          self_perception_index: c.get('self_perception_index'),
          realizacoes: c.getString('realizacoes'),
          resultados: c.getString('resultados'),
          regiao_de_lucro: c.getString('regiao_de_lucro'),
          is_draft: c.getBool('is_draft'),
          is_authorized: c.getBool('is_authorized'),
        })
      }

      // Buscar descobertas (discoveries) com anexos
      var discoveries = $app.findRecordsByFilter(
        'discoveries',
        'participant_id = "' + participantRecordId + '"',
        'discovery_date,created',
        0,
        0,
      )

      var discData = []
      for (var d = 0; d < discoveries.length; d++) {
        var dc = discoveries[d]
        var attName = dc.getString('attachment')
        var attUrl = ''
        if (attName) {
          attUrl = '/api/files/discoveries/' + dc.id + '/' + attName
        }
        discData.push({
          id: dc.id,
          discovery_date: dc.getString('discovery_date'),
          created: dc.getString('created'),
          personal_history: dc.getString('personal_history'),
          company_name: dc.getString('company_name'),
          company_business: dc.getString('company_business'),
          company_challenge: dc.getString('company_challenge'),
          personal_challenge: dc.getString('personal_challenge'),
          indispensable: dc.getString('indispensable'),
          desires: dc.getString('desires'),
          health_restrictions: dc.getString('health_restrictions'),
          attachment: attName,
          attachment_url: attUrl,
        })
      }

      var commitments = $app.findRecordsByFilter(
        'commitments',
        'participant_id = "' + participantRecordId + '"',
        'deadline',
        0,
        0,
      )

      var commData = []
      for (var j = 0; j < commitments.length; j++) {
        var cm = commitments[j]
        commData.push({
          id: cm.id,
          description: cm.getString('description'),
          deadline: cm.getString('deadline'),
          status: cm.getString('status'),
          result_expected: cm.getString('result_expected'),
          completion_date: cm.getString('completion_date'),
        })
      }

      // 1. Agrupar conversas e descobertas por mês/ano (YYYY-MM)
      var monthsMap = {}
      var monthsOrder = []

      for (var ci = 0; ci < convData.length; ci++) {
        var conversation = convData[ci]
        var rawDate = conversation.date || ''
        var monthKey = ''
        if (rawDate && rawDate.length >= 7) {
          monthKey = rawDate.substring(0, 7)
        } else {
          monthKey = 'sem-data'
        }

        if (!monthsMap[monthKey]) {
          monthsMap[monthKey] = {
            key: monthKey,
            conversations: [],
          }
          monthsOrder.push(monthKey)
        }
        monthsMap[monthKey].conversations.push(conversation)
      }

      // Associar descobertas aos meses (pela discovery_date ou created)
      var discoveriesByMonth = {}
      for (var di = 0; di < discData.length; di++) {
        var disc = discData[di]
        var dDate = disc.discovery_date || disc.created || ''
        var dMonthKey = ''
        if (dDate && dDate.length >= 7) {
          dMonthKey = dDate.substring(0, 7)
        } else {
          dMonthKey = 'sem-data'
        }
        if (!discoveriesByMonth[dMonthKey]) {
          discoveriesByMonth[dMonthKey] = []
        }
        discoveriesByMonth[dMonthKey].push(disc)

        // Se um mês possui descobertas mas não conversas, incluir na lista de meses
        if (!monthsMap[dMonthKey]) {
          monthsMap[dMonthKey] = {
            key: dMonthKey,
            conversations: [],
          }
          monthsOrder.push(dMonthKey)
        }
      }

      // Ordenar chaves de meses em ordem cronológica crescente
      monthsOrder.sort(function (a, b) {
        if (a === 'sem-data') return 1
        if (b === 'sem-data') return -1
        return a.localeCompare(b)
      })
      // 2. Calcular estatísticas de percepção
      // Média geral da jornada
      var totalScoreSum = 0
      var totalScoreCount = 0
      for (var sc = 0; sc < convData.length; sc++) {
        var score = convData[sc].self_perception_index
        if (score != null && typeof score === 'number' && !isNaN(score)) {
          totalScoreSum += score
          totalScoreCount++
        }
      }
      var journeyAverageScore =
        totalScoreCount > 0 ? Math.round((totalScoreSum / totalScoreCount) * 10) / 10 : null

      // Contagem de evidências com anexo
      var totalEvidences = 0
      for (var ed = 0; ed < discData.length; ed++) {
        if (discData[ed].attachment) {
          totalEvidences++
        }
      }

      // Compromissos ativos (não realizados / não cancelados)
      var activeCommitmentsCount = 0
      for (var ac = 0; ac < commData.length; ac++) {
        var st = (commData[ac].status || '').toLowerCase()
        if (st !== 'realizado' && st !== 'cancelado') {
          activeCommitmentsCount++
        }
      }

      // 3. Preparar estrutura de dados de cada mês para consolidação com IA
      var monthlySummaryMap = {}

      if (monthsOrder.length > 0) {
        // Montar prompt para IA consolidar por mês
        var promptLines = []
        promptLines.push(
          'Você é o especialista de consolidação da metodologia Metanoia (Educação para Realizações & Resultados • Metodologia Prosa & 3R).',
        )
        promptLines.push(
          'Analise os registros mensais da jornada de desenvolvimento do participante: ' +
            participantData.name +
            ' (Empresa: ' +
            participantData.company +
            ', Cargo: ' +
            participantData.role +
            ', Programa: ' +
            participantData.program_name +
            ').',
        )
        promptLines.push('')
        promptLines.push('INSTRUÇÕES RIGOROSAS:')
        promptLines.push(
          '1. Para CADA mês listado abaixo, gere uma síntese consolidada estruturada no formato JSON exato.',
        )
        promptLines.push(
          '2. Elimine repetições, preservando fatos, decisões, aprendizados práticos e evolução.',
        )
        promptLines.push(
          '3. Quando um mesmo assunto aparecer em conversas ou descobertas de um mesmo mês, consolide numa única ideia mostrando a evolução.',
        )
        promptLines.push(
          '4. Incorpore explicitamente as DESCOBERTAS e EVIDÊNCIAS do mês (histórico pessoal, desafios, empresa, valores e evidências em anexo/imagem registradas) na consolidação: elas enriquecem os pilares de Revelação (autoconsciência e contexto), Significado (valores e escolhas), Experimentação (práticas frente aos desafios) e Incorporação/3R (realizações, resultados gerados e região de lucro).',
        )
        promptLines.push(
          '5. NUNCA invente informações ou dados que não estejam expressos nos registros (conversas ou descobertas).',
        )
        promptLines.push(
          '6. Se um campo não tiver informação suficiente nos registros do mês, retorne EXATAMENTE o texto "Não identificado neste período." (sem variações).',
        )
        promptLines.push(
          '7. "frase_sintese": 1 a 2 frases concisas e marcantes sintetizando o foco e o tom do mês.',
        )
        promptLines.push(
          '8. "revelacao", "significado", "experimentacao", "incorporacao": parágrafos curtos de 2 a 3 linhas cada.',
        )
        promptLines.push(
          '9. "realizacoes" e "resultados": DEVE SER um ARRAY DE STRINGS (JSON Array) contendo de 3 a 5 bullets curtos e objetivos por card. Se não houver itens suficientes, retorne os itens existentes ou ["Não identificado neste período."].',
        )
        promptLines.push(
          '10. "regiao_de_lucro": DEVE SER um ARRAY DE STRINGS (JSON Array) contendo de 1 a 3 itens curtos, ou ["Não identificado neste período."].',
        )
        promptLines.push('')
        promptLines.push(
          'O retorno DEVE SER EXCLUSIVAMENTE um array JSON de objetos, com este formato exato:',
        )
        promptLines.push('[')
        promptLines.push('  {')
        promptLines.push('    "mes": "YYYY-MM",')
        promptLines.push('    "frase_sintese": "...",')
        promptLines.push('    "revelacao": "...",')
        promptLines.push('    "significado": "...",')
        promptLines.push('    "experimentacao": "...",')
        promptLines.push('    "incorporacao": "...",')
        promptLines.push('    "realizacoes": ["Item 1", "Item 2", "Item 3"],')
        promptLines.push('    "resultados": ["Item 1", "Item 2", "Item 3"],')
        promptLines.push('    "regiao_de_lucro": ["Item 1"]')
        promptLines.push('  }')
        promptLines.push(']')
        promptLines.push('')
        promptLines.push('REGISTROS POR MÊS:')

        for (var mi = 0; mi < monthsOrder.length; mi++) {
          var mKey = monthsOrder[mi]
          var mConvs = monthsMap[mKey].conversations
          var mDiscs = discoveriesByMonth[mKey] || []
          promptLines.push(
            '\n=== MÊS: ' +
              mKey +
              ' (' +
              mConvs.length +
              ' conversas, ' +
              mDiscs.length +
              ' descobertas/evidências) ===',
          )

          if (mDiscs.length > 0) {
            promptLines.push('--- DESCOBERTAS E EVIDÊNCIAS DO MÊS ---')
            for (var didx = 0; didx < mDiscs.length; didx++) {
              var dItem = mDiscs[didx]
              var dDate = dItem.discovery_date || dItem.created || 'N/D'
              var dTitle =
                dItem.company_name ||
                (dItem.personal_history
                  ? dItem.personal_history.split('\n')[0].substring(0, 50)
                  : '') ||
                dItem.attachment ||
                'Descoberta ' + (didx + 1)
              promptLines.push(
                '• Descoberta ' + (didx + 1) + ' - ' + dTitle + ' (Data: ' + dDate + '):',
              )
              if (dItem.personal_history)
                promptLines.push('  - Histórico pessoal: ' + dItem.personal_history)
              if (dItem.company_name)
                promptLines.push('  - Empresa / Unidade: ' + dItem.company_name)
              if (dItem.company_business)
                promptLines.push('  - Negócio da empresa: ' + dItem.company_business)
              if (dItem.company_challenge)
                promptLines.push('  - Desafio da empresa: ' + dItem.company_challenge)
              if (dItem.personal_challenge)
                promptLines.push('  - Desafio pessoal: ' + dItem.personal_challenge)
              if (dItem.indispensable)
                promptLines.push('  - Indispensável / Valores: ' + dItem.indispensable)
              if (dItem.desires) promptLines.push('  - Desejos e aspirações: ' + dItem.desires)
              if (dItem.health_restrictions)
                promptLines.push('  - Cuidados / Saúde: ' + dItem.health_restrictions)
              if (dItem.attachment) {
                var isImg = /\.(png|jpe?g|webp|gif|svg|avif)$/i.test(dItem.attachment)
                promptLines.push(
                  '  - Anexo registrado: ' +
                    dItem.attachment +
                    (isImg ? ' (Evidência visual em imagem anexada)' : ' (Documento anexado)'),
                )
              }
            }
          }

          if (mConvs.length > 0) {
            promptLines.push('--- CONVERSAS DO MÊS ---')
            for (var cidx = 0; cidx < mConvs.length; cidx++) {
              var cItem = mConvs[cidx]
              promptLines.push(
                '• Conversa ' + (cidx + 1) + ' (Data: ' + (cItem.date || 'N/D') + '):',
              )
              if (cItem.synthesis) promptLines.push('  - Síntese: ' + cItem.synthesis)
              if (cItem.consciencia)
                promptLines.push('  - Consciência (Revelação): ' + cItem.consciencia)
              if (cItem.escolha) promptLines.push('  - Escolha (Significado): ' + cItem.escolha)
              if (cItem.realizacao)
                promptLines.push('  - Realização (Experimentação): ' + cItem.realizacao)
              if (cItem.impacto) promptLines.push('  - Impacto (Incorporação): ' + cItem.impacto)
              if (cItem.realizacoes) promptLines.push('  - Realizações: ' + cItem.realizacoes)
              if (cItem.resultados) promptLines.push('  - Resultados: ' + cItem.resultados)
              if (cItem.regiao_de_lucro)
                promptLines.push('  - Região de Lucro: ' + cItem.regiao_de_lucro)
              if (cItem.self_perception_index != null)
                promptLines.push(
                  '  - Índice de autopercepção: ' + cItem.self_perception_index + '/10',
                )
            }
          }
        }

        var fullAiPrompt = promptLines.join('\n')

        var aiResponseText = ''
        try {
          // 1. Tentar primeiro via agente nativo 'jornada-assistente'
          try {
            if (userId) {
              var agentRes = $ai.agent('jornada-assistente').chat({
                user_id: userId,
                message: fullAiPrompt,
              })
              if (agentRes && agentRes.content) {
                aiResponseText = agentRes.content
              }
            }
          } catch (_) {
            // Fallback para $ai.chat
          }

          // 2. Se agente não respondeu, fallback direto para $ai.chat model 'fast'
          if (!aiResponseText) {
            var chatRes = $ai.chat({
              model: 'fast',
              messages: [
                {
                  role: 'system',
                  content:
                    'Você é um assistente sênior da Metanoia que consolida relatórios mensais de desenvolvimento executivo. Responda APENAS com o JSON válido solicitado, sem blocos markdown extras ou preâmbulos.',
                },
                { role: 'user', content: fullAiPrompt },
              ],
            })
            if (chatRes && chatRes.choices && chatRes.choices.length > 0) {
              aiResponseText = chatRes.choices[0].message.content || ''
            }
          }
        } catch (chatErr) {
          // IA falhou; fallback sem quebrar relatório
        }
        if (aiResponseText) {
          try {
            var cleanJson = aiResponseText.trim()
            if (cleanJson.indexOf('```') !== -1) {
              cleanJson = cleanJson
                .replace(/^```json\s*/i, '')
                .replace(/^```\s*/i, '')
                .replace(/```\s*$/i, '')
                .trim()
            }
            var parsed = JSON.parse(cleanJson)
            if (Array.isArray(parsed)) {
              for (var p = 0; p < parsed.length; p++) {
                var item = parsed[p]
                if (item && item.mes) {
                  monthlySummaryMap[item.mes] = item
                }
              }
            }
          } catch (_) {
            // Falha de parse JSON da IA — o fallback concatenado será acionado mês a mês
          }
        }
      }

      // 4. Montar a lista final de meses estruturados (months)
      var finalMonths = []
      for (var m = 0; m < monthsOrder.length; m++) {
        var key = monthsOrder[m]
        var group = monthsMap[key]
        var convsInMonth = group.conversations

        // Cálculo da média mensal de percepção (sem IA, 1 casa decimal)
        var mScoreSum = 0
        var mScoreCount = 0
        for (var ms = 0; ms < convsInMonth.length; ms++) {
          var val = convsInMonth[ms].self_perception_index
          if (val != null && typeof val === 'number' && !isNaN(val)) {
            mScoreSum += val
            mScoreCount++
          }
        }
        var monthAverageScore =
          mScoreCount > 0 ? Math.round((mScoreSum / mScoreCount) * 10) / 10 : null

        // Evidências deste mês
        var monthEvidences = discoveriesByMonth[key] || []

        // Síntese consolidada da IA ou fallback de concatenação
        var aiMonth = monthlySummaryMap[key]

        var fraseSintese = ''
        var revelacao = ''
        var significado = ''
        var experimentacao = ''
        var incorporacao = ''
        var realizacoesList = []
        var resultadosList = []
        var regiaoLucroList = []

        if (aiMonth) {
          fraseSintese = aiMonth.frase_sintese || ''
          revelacao = aiMonth.revelacao || 'Não identificado neste período.'
          significado = aiMonth.significado || 'Não identificado neste período.'
          experimentacao = aiMonth.experimentacao || 'Não identificado neste período.'
          incorporacao = aiMonth.incorporacao || 'Não identificado neste período.'

          // Normalizar realizacoes (array de strings)
          if (Array.isArray(aiMonth.realizacoes)) {
            realizacoesList = aiMonth.realizacoes
          } else if (typeof aiMonth.realizacoes === 'string' && aiMonth.realizacoes.trim()) {
            realizacoesList = aiMonth.realizacoes
              .split('\n')
              .map(function (s) {
                return s.replace(/^[-*•]\s*/, '').trim()
              })
              .filter(function (s) {
                return s.length > 0
              })
          }

          // Normalizar resultados (array de strings)
          if (Array.isArray(aiMonth.resultados)) {
            resultadosList = aiMonth.resultados
          } else if (typeof aiMonth.resultados === 'string' && aiMonth.resultados.trim()) {
            resultadosList = aiMonth.resultados
              .split('\n')
              .map(function (s) {
                return s.replace(/^[-*•]\s*/, '').trim()
              })
              .filter(function (s) {
                return s.length > 0
              })
          }

          // Normalizar regiao_de_lucro (array de strings)
          if (Array.isArray(aiMonth.regiao_de_lucro)) {
            regiaoLucroList = aiMonth.regiao_de_lucro
          } else if (
            typeof aiMonth.regiao_de_lucro === 'string' &&
            aiMonth.regiao_de_lucro.trim()
          ) {
            regiaoLucroList = aiMonth.regiao_de_lucro
              .split('\n')
              .map(function (s) {
                return s.replace(/^[-*•]\s*/, '').trim()
              })
              .filter(function (s) {
                return s.length > 0
              })
          }
        }

        // Fallback robusto se a IA falhou ou retornou vazio (incorpora conversas E descobertas)
        if (!fraseSintese) {
          var synthParts = []
          for (var sp = 0; sp < convsInMonth.length; sp++) {
            if (convsInMonth[sp].synthesis) {
              synthParts.push(convsInMonth[sp].synthesis)
            }
          }
          if (synthParts.length === 0 && monthEvidences.length > 0) {
            for (var sep = 0; sep < monthEvidences.length; sep++) {
              var evItem = monthEvidences[sep]
              var evText =
                evItem.personal_history ||
                evItem.company_challenge ||
                evItem.personal_challenge ||
                evItem.company_name ||
                ''
              if (evText) {
                synthParts.push(evText.split('\n')[0].substring(0, 100))
                break
              }
            }
          }
          fraseSintese =
            synthParts.length > 0
              ? synthParts.join(' ')
              : convsInMonth.length > 0
                ? 'Período com ' +
                  convsInMonth.length +
                  ' conversa(s) de desenvolvimento registrada(s).'
                : 'Período com ' +
                  monthEvidences.length +
                  ' descoberta(s)/evidência(s) registrada(s).'
        }

        if (!revelacao || revelacao === 'Não identificado neste período.') {
          var revParts = []
          for (var rp = 0; rp < convsInMonth.length; rp++) {
            if (convsInMonth[rp].consciencia) revParts.push(convsInMonth[rp].consciencia)
          }
          // Adicionar autoconsciência e contexto das descobertas
          for (var rpd = 0; rpd < monthEvidences.length; rpd++) {
            var dRev = monthEvidences[rpd]
            if (dRev.personal_history) revParts.push(dRev.personal_history)
            if (dRev.personal_challenge)
              revParts.push('Desafio pessoal identificado: ' + dRev.personal_challenge)
          }
          revelacao = revParts.length > 0 ? revParts.join(' ') : 'Não identificado neste período.'
        }

        if (!significado || significado === 'Não identificado neste período.') {
          var sigParts = []
          for (var sg = 0; sg < convsInMonth.length; sg++) {
            if (convsInMonth[sg].escolha) sigParts.push(convsInMonth[sg].escolha)
          }
          // Adicionar valores inegociáveis, desejos e empresa das descobertas
          for (var sgd = 0; sgd < monthEvidences.length; sgd++) {
            var dSig = monthEvidences[sgd]
            if (dSig.indispensable) sigParts.push('Valores e indispensáveis: ' + dSig.indispensable)
            if (dSig.desires) sigParts.push('Desejos e aspirações: ' + dSig.desires)
            if (dSig.company_challenge)
              sigParts.push('Desafio do negócio: ' + dSig.company_challenge)
          }
          significado = sigParts.length > 0 ? sigParts.join(' ') : 'Não identificado neste período.'
        }

        if (!experimentacao || experimentacao === 'Não identificado neste período.') {
          var expParts = []
          for (var ep = 0; ep < convsInMonth.length; ep++) {
            if (convsInMonth[ep].realizacao) expParts.push(convsInMonth[ep].realizacao)
          }
          // Adicionar ações registradas nas evidências com imagem/anexo
          for (var epd = 0; epd < monthEvidences.length; epd++) {
            var dExp = monthEvidences[epd]
            if (dExp.attachment) {
              var expName = dExp.company_name || dExp.attachment
              expParts.push('Aplicação prática documentada com evidência: ' + expName)
            }
          }
          experimentacao =
            expParts.length > 0 ? expParts.join(' ') : 'Não identificado neste período.'
        }

        if (!incorporacao || incorporacao === 'Não identificado neste período.') {
          var incParts = []
          for (var ip = 0; ip < convsInMonth.length; ip++) {
            if (convsInMonth[ip].impacto) incParts.push(convsInMonth[ip].impacto)
          }
          for (var ipd = 0; ipd < monthEvidences.length; ipd++) {
            var dInc = monthEvidences[ipd]
            if (dInc.company_business) {
              incParts.push('Impacto consolidado no contexto de ' + dInc.company_business)
            }
          }
          incorporacao =
            incParts.length > 0 ? incParts.join(' ') : 'Não identificado neste período.'
        }

        if (realizacoesList.length === 0) {
          var rzParts = []
          for (var rzi = 0; rzi < convsInMonth.length; rzi++) {
            if (convsInMonth[rzi].realizacoes) {
              var lines = convsInMonth[rzi].realizacoes.split('\n')
              for (var li = 0; li < lines.length; li++) {
                var cleaned = lines[li].replace(/^[-*•]\s*/, '').trim()
                if (cleaned) rzParts.push(cleaned)
              }
            }
          }
          for (var rzd = 0; rzd < monthEvidences.length; rzd++) {
            var dRz = monthEvidences[rzd]
            if (dRz.attachment) {
              var rzTitle = dRz.company_name || 'Evidência documentada'
              rzParts.push(rzTitle + ' (registro de evidência em anexo)')
            } else if (dRz.company_name) {
              rzParts.push('Descoberta documentada: ' + dRz.company_name)
            }
          }
          realizacoesList = rzParts.length > 0 ? rzParts : ['Não identificado neste período.']
        }

        if (resultadosList.length === 0) {
          var resParts = []
          for (var resi = 0; resi < convsInMonth.length; resi++) {
            if (convsInMonth[resi].resultados) {
              var rLines = convsInMonth[resi].resultados.split('\n')
              for (var rli = 0; rli < rLines.length; rli++) {
                var rCleaned = rLines[rli].replace(/^[-*•]\s*/, '').trim()
                if (rCleaned) resParts.push(rCleaned)
              }
            }
          }
          resultadosList = resParts.length > 0 ? resParts : ['Não identificado neste período.']
        }

        if (regiaoLucroList.length === 0) {
          var rlParts = []
          for (var rli2 = 0; rli2 < convsInMonth.length; rli2++) {
            if (convsInMonth[rli2].regiao_de_lucro) {
              var rlLines = convsInMonth[rli2].regiao_de_lucro.split('\n')
              for (var rlli = 0; rlli < rlLines.length; rlli++) {
                var rlCleaned = rlLines[rlli].replace(/^[-*•]\s*/, '').trim()
                if (rlCleaned) rlParts.push(rlCleaned)
              }
            }
          }
          regiaoLucroList = rlParts.length > 0 ? rlParts : ['Não identificado neste período.']
        }
        finalMonths.push({
          key: key,
          conversations_count: convsInMonth.length,
          average_score: monthAverageScore,
          evidences: monthEvidences,
          synthesis: {
            frase_sintese: fraseSintese,
            revelacao: revelacao,
            significado: significado,
            experimentacao: experimentacao,
            incorporacao: incorporacao,
            realizacoes: realizacoesList,
            resultados: resultadosList,
            regiao_de_lucro: regiaoLucroList,
          },
        })
      }

      // Indicadores gerais para a faixa horizontal do cabeçalho
      var indicators = {
        conversations_count: convData.length,
        discoveries_count: discData.length,
        active_commitments_count: activeCommitmentsCount,
        total_commitments_count: commData.length,
        evidences_count: totalEvidences,
        journey_average_score: journeyAverageScore,
      }

      return e.json(200, {
        participant: participantData,
        conversations: convData,
        discoveries: discData,
        commitments: commData,
        months: finalMonths,
        indicators: indicators,
      })
    } catch (err) {
      console.log('ERRO REPORT HOOK: ' + (err && err.message ? err.message : String(err)))
      return e.json(500, {
        error: 'Falha ao gerar relatorio: ' + (err && err.message ? err.message : String(err)),
      })
    }
  },
  $apis.requireAuth(),
)
