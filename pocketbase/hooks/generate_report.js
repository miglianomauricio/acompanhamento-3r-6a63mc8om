routerAdd(
  'GET',
  '/backend/v1/participants/{id}/report',
  (e) => {
    // --- Núcleo metodológico (antes em shared/methodology.js, agora inline) ---
    // O runtime PocketBase do Skip Cloud executa handlers em um pool de VMs
    // separado: require() de arquivos compartilhados falha com "Invalid module".
    var EMPTY_FIELD_CONVENTION = 'Não identificado neste período.'
    var METHODOLOGY_DISTINCTIONS = [
      'Experimentação ≠ Incorporação: Testar, praticar ou tentar uma ação ainda não constitui incorporação.',
      'Experimentação ≠ Realização: Tentar algo não é o mesmo que ter concluído uma entrega concreta.',
      'Realização ≠ Resultado: A conclusão de uma entrega ou projeto é realização; o efeito mensurável, métrica ou impacto de negócio gerado por ela é resultado.',
      'Intenção ≠ Ação: Planejar, ter vontade ou prometer fazer não é experimentação nem realização.',
      'Correlação ≠ Causalidade: Dois fatos ocorridos concomitantemente não implicam que um causou o outro sem evidência explícita.',
      'Hipótese ≠ Fato: Interpretações ou possibilidades devem ser tratadas como hipóteses, nunca como certezas factuais.',
      'Ausência de evidência ≠ Evidência de ausência: Se a conversa não abordou um aspecto, não significa que ele não exista, apenas que não há dados no período.',
      'Correção ≠ Evolução: Correção do Ponto A cria nova versão datada com origem "correção", mantendo apenas uma versão vigente. Evolução posterior na jornada nunca altera o Ponto A.',
      'Evidência ≠ Interpretação ≠ Validado: Três camadas nunca fundidas: o que o participante disse/anexou (evidência), a síntese provisória da IA (interpretação) e o que recebeu confirmação explícita (conteúdo validado).',
    ]
    var METHODOLOGY_GUARDRAILS = [
      'REGRA DE OURO CONTRA ALUCINAÇÃO: É terminantemente proibido inventar, extrapolar, supor ou deduzir fatos, decisões, números, métricas, projetos ou ações que não estejam expressamente documentados na evidência.',
      'LACUNA POR AUSÊNCIA: Quando não houver evidência suficiente, JAMAIS preencher a lacuna por inferência ou suposição. Use a convenção padronizada: "Não identificado neste período.".',
      'NEUTRALIDADE DE LEITURA (SEM VIÉS DE AVANÇO AUTOMÁTICO): Não pressuponha que necessariamente houve progresso ou avanço. A inteligência deve registrar com fidelidade neutra: avanço, manutenção, dificuldade, tensão, tentativa sem resultado perceptível, retrocesso relatado, contradição ou ausência de dados para determinar movimento. Evite positividade artificial e linguagem celebratória automática.',
      'MÉTRICA DECLARADA (self_perception_index): Uma nota ou métrica declarada pelo participante só existe se foi EFETIVAMENTE declarada pelo participante na conversa ou evidência. Se o participante informou explicitamente a nota (0 a 10), registre-a. Se NÃO informou, o campo DEVE permanecer estritamente nulo (null). A IA NUNCA deve estimar, completar, calcular, deduzir ou ponderar uma nota ausente. Não transformar percepção qualitativa em número.',
      'AUTORIA EM CONTINUIDADE: No campo continuidade, preserve a autoria explícita identificada nos registros: (a) compromisso declarado pelo participante; (b) sugestão/provocação do Educador-Guia; (c) decisão construída conjuntamente; ou (d) hipótese sugerida. Se a autoria não puder ser determinada com certeza, relate o próximo passo sem forçar atribuição incorreta.',
      'REGIÃO DE LUCRO: Campo de inteligência comercial INTERNA da Metanoia. Destina-se a identificar possibilidades legítimas de ampliação (dentro da organização, continuidade da jornada, novas necessidades Metanoia, expansão por relacionamento). Guardrail: Necessidade percebida NÃO é automaticamente oportunidade comercial; não converta todo problema ou tensão em oportunidade comercial. Exija evidência concreta que sustente a possibilidade legítima. Se houver apenas indício vago, trate como "possibilidade a investigar". Nunca invente intenção de compra, indicação ou disponibilidade.',
    ]
    var methodology = {
      EMPTY_FIELD_CONVENTION: EMPTY_FIELD_CONVENTION,
      buildMethodologyPromptSection: function (options) {
        var op = (options && options.operationType) || 'transcription'
        var lines = []
        lines.push('--- NÚCLEO METODOLÓGICO METANOIA ---')
        lines.push(
          'Princípio: escuta atenta, critério interpretativo factual e rigor metodológico.',
        )
        lines.push('')
        lines.push('DISTINÇÕES CARDINAIS:')
        for (var i = 0; i < METHODOLOGY_DISTINCTIONS.length; i++) {
          lines.push('• ' + METHODOLOGY_DISTINCTIONS[i])
        }
        lines.push('')
        lines.push('GUARDRAILS OBRIGATÓRIOS:')
        for (var j = 0; j < METHODOLOGY_GUARDRAILS.length; j++) {
          lines.push('• ' + METHODOLOGY_GUARDRAILS[j])
        }
        lines.push('')
        if (op === 'anamnesis_synthesis') {
          lines.push('CRITÉRIOS PARA A SÍNTESE DE ANAMNESE (7 SEÇÕES):')
          lines.push('1. MEU NEGÓCIO: síntese fiel da atividade, clientes e organização interna.')
          lines.push(
            '2. QUANDO ESTAMOS FUNCIONANDO BEM...: momentos de melhor funcionamento e dinâmica.',
          )
          lines.push(
            '3. HOJE, O QUE MAIS MERECE MINHA ATENÇÃO...: o desafio principal sem julgamento ou solução.',
          )
          lines.push('4. NESTE PERCURSO QUERO CONSTRUIR...: objetivos declarados para o programa.')
          lines.push('5. VOU SENTIR QUE VALEU A PENA SE...: o critério de sucesso do participante.')
          lines.push(
            '6. O QUE DESEJO CONSTRUIR: visão de futuro (2 anos), transformações prioritárias e conquistas desejadas — preservando o sentido das declarações, sem interpretações não sustentadas.',
          )
          lines.push(
            '7. O QUE ESPERO DA METANOIA: expectativas do participante em relação à metanoia e ao percurso Alta Potência — preservando o sentido das declarações.',
          )
          lines.push(
            'GUARDRAIL: Cada seção deve guardar as referências das mensagens/anexos que a fundamentam.',
          )
          lines.push('Se uma seção não tiver evidência, use: "' + EMPTY_FIELD_CONVENTION + '".')
        } else if (op === 'transcription' || op === 'notes_synthesis') {
          lines.push('CRITÉRIOS DOS CAMPOS DA CONVERSA:')
          lines.push(
            '1. Síntese (synthesis): Resumo conciso, neutro e objetivo dos tópicos do encontro.',
          )
          lines.push(
            '2. Revelação / Consciência (consciencia): Tomadas de consciência e percepções.',
          )
          lines.push(
            '3. Significado / Escolha (escolha): Decisões conscientes, valores ou diretrizes.',
          )
          lines.push('4. Experimentação (realizacao): Testes, novas práticas em andamento.')
          lines.push(
            '5. Incorporação (impacto): Hábitos internalizados e transformações consolidadas.',
          )
          lines.push('6. Continuidade (continuidade): Próximos passos preservando autoria.')
          lines.push('7. Realizações 3R (realizacoes): Entregas/projetos concluídos comprovados.')
          lines.push('8. Resultados 3R (resultados): Efeitos práticos mensuráveis.')
          lines.push(
            '9. Região de Lucro (regiao_de_lucro): Oportunidades comerciais legítimas Metanoia.',
          )
          lines.push(
            '10. Índice de Autopercepção: Nota numérica 0 a 10 SOMENTE SE DITA VERBALMENTE.',
          )
        }
        return lines.join('\n')
      },
    }
    const id = e.request.pathValue('id')
    const auth = e.auth
    const userId = auth ? auth.id : ''
    if (!userId) return e.json(401, { error: 'auth required' })

    const userRole = auth.getString('role')
    const isClientRole = userRole === 'participante' || userRole === 'cliente'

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
      if (isClientRole) {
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
        educador_recommendations: participant.getString('educador_recommendations'),
        last_active_at: participant.getString('last_active_at'),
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
        // Se for participante/cliente: confidential_notes e regiao_de_lucro NUNCA são expostos na API
        var itemConfidentialNotes = isClientRole ? '' : c.getString('confidential_notes')
        var itemRegiaoLucro = isClientRole ? '' : c.getString('regiao_de_lucro')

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
          confidential_notes: itemConfidentialNotes,
          self_perception_index: c.get('self_perception_index'),
          realizacoes: c.getString('realizacoes'),
          resultados: c.getString('resultados'),
          regiao_de_lucro: itemRegiaoLucro,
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
      // Média geral da jornada (calculada APENAS sobre conversas onde há nota efetivamente declarada)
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
        const methodologyBlock = methodology.buildMethodologyPromptSection({
          operationType: 'monthly_report',
        })

        var promptLines = []
        promptLines.push(
          'Você é o auditor e sintetizador sênior da metodologia Metanoia (Educação para Realizações & Resultados • Metodologia Prosa & 3R).',
        )
        promptLines.push(
          'Analise ESTRITAMENTE os registros mensais documentados do participante: ' +
            participantData.name +
            ' (Obra: ' +
            (participantData.company || 'N/A') +
            ', Cargo: ' +
            (participantData.role || 'N/A') +
            ', Programa: ' +
            (participantData.program_name || 'N/A') +
            ').',
        )
        promptLines.push('')
        promptLines.push(methodologyBlock)
        promptLines.push('')
        promptLines.push('INSTRUÇÕES ESPECÍFICAS DE CONSOLIDAÇÃO:')
        promptLines.push(
          '1. Gere um objeto JSON consolidado APENAS para os meses fornecidos abaixo.',
        )
        promptLines.push(
          '2. "frase_sintese": 1 a 2 frases concisas resumindo fiel e neutramente o trabalho e movimento do mês (leitura neutra sem viés de avanço automático; relate avanço, manutenção, dificuldade, tensão ou retrocesso relatado).',
        )
        promptLines.push(
          '3. "revelacao": sintetize autoconsciência/percepções expressas pelo participante (viradas de chave, insights). Se não houver registro expresso, use EXATAMENTE "' +
            methodology.EMPTY_FIELD_CONVENTION +
            '".',
        )
        promptLines.push(
          '4. "significado": sintetize escolhas conscientes, valores ou diretrizes expressas. Se não houver, use EXATAMENTE "' +
            methodology.EMPTY_FIELD_CONVENTION +
            '".',
        )
        promptLines.push(
          '5. "experimentacao": sintetize práticas, testes e ensaios concretos em andamento (Experimentação ≠ Incorporação; Experimentação ≠ Realização; Intenção ≠ Ação). Se não houver, use EXATAMENTE "' +
            methodology.EMPTY_FIELD_CONVENTION +
            '".',
        )
        promptLines.push(
          '6. "incorporacao": sintetize transformações e hábitos consolidados no tempo. Se não houver, use EXATAMENTE "' +
            methodology.EMPTY_FIELD_CONVENTION +
            '".',
        )
        promptLines.push(
          '7. "realizacoes": ARRAY DE STRINGS contendo APENAS entregas concluídas comprovadas nos registros do mês (Realização ≠ Resultado; máx 3 a 4 bullets). Se não houver, retorne EXATAMENTE ["' +
            methodology.EMPTY_FIELD_CONVENTION +
            '"].',
        )
        promptLines.push(
          '8. "resultados": ARRAY DE STRINGS contendo APENAS efeitos mensuráveis, métricas de negócio ou feedback concreto nos registros do mês. Se não houver, retorne EXATAMENTE ["' +
            methodology.EMPTY_FIELD_CONVENTION +
            '"].',
        )
        promptLines.push(
          '9. "regiao_de_lucro": ARRAY DE STRINGS contendo APENAS oportunidades comerciais legítimas da Metanoia sustentadas por fatos (necessidade percebida ≠ oportunidade comercial; indício vago = "[A investigar]"; NUNCA inventar interesse comercial, intenção de compra ou disponibilidade). Se não houver, retorne EXATAMENTE ["' +
            methodology.EMPTY_FIELD_CONVENTION +
            '"].',
        )
        promptLines.push(
          '10. Utilize Descobertas e Evidências do mês somente se contiverem texto ou informações factuais concretas.',
        )
        promptLines.push(
          '11. Distinções metodológicas cardinais: Experimentação≠Incorporação, Experimentação≠Realização, Realização≠Resultado, Intenção≠Ação, Correlação≠Causalidade, Hipótese≠Fato, Ausência de evidência≠Evidência de ausência.',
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
        promptLines.push('    "realizacoes": ["Item 1"],')
        promptLines.push('    "resultados": ["Item 1"],')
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
                promptLines.push('  - Experiências: ' + dItem.personal_history)
              if (dItem.company_name) promptLines.push('  - Obra / Unidade: ' + dItem.company_name)
              if (dItem.company_business)
                promptLines.push('  - Negócio da obra: ' + dItem.company_business)
              if (dItem.company_challenge)
                promptLines.push('  - Desafio da obra: ' + dItem.company_challenge)
              if (dItem.personal_challenge)
                promptLines.push('  - Desafio pessoal: ' + dItem.personal_challenge)
              if (dItem.indispensable)
                promptLines.push('  - Indispensável / Valores: ' + dItem.indispensable)
              if (dItem.desires) promptLines.push('  - Desejos e aspirações: ' + dItem.desires)
              if (dItem.health_restrictions)
                promptLines.push('  - Outras informações importantes: ' + dItem.health_restrictions)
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
      var EMPTY = methodology.EMPTY_FIELD_CONVENTION

      for (var m = 0; m < monthsOrder.length; m++) {
        var key = monthsOrder[m]
        var group = monthsMap[key]
        var convsInMonth = group.conversations

        // Cálculo da média mensal de percepção (apenas sobre conversas com nota explícita, sem IA, 1 casa decimal)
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

        // 1. Extrair estritamente dados reais dos registros brutos do mês para conferência factual
        var realRevParts = []
        var realSigParts = []
        var realExpParts = []
        var realIncParts = []
        var realRzParts = []
        var realResParts = []
        var realRlParts = []
        var realSynthParts = []

        for (var cidx = 0; cidx < convsInMonth.length; cidx++) {
          var cItem = convsInMonth[cidx]
          if (cItem.synthesis && cItem.synthesis.trim()) realSynthParts.push(cItem.synthesis.trim())
          if (cItem.consciencia && cItem.consciencia.trim())
            realRevParts.push(cItem.consciencia.trim())
          if (cItem.escolha && cItem.escolha.trim()) realSigParts.push(cItem.escolha.trim())
          if (cItem.realizacao && cItem.realizacao.trim())
            realExpParts.push(cItem.realizacao.trim())
          if (cItem.impacto && cItem.impacto.trim()) realIncParts.push(cItem.impacto.trim())
          if (cItem.realizacoes && cItem.realizacoes.trim()) {
            var rzLines = cItem.realizacoes.split('\n')
            for (var rli = 0; rli < rzLines.length; rli++) {
              var rzCl = rzLines[rli].replace(/^[-*•]\s*/, '').trim()
              if (rzCl) realRzParts.push(rzCl)
            }
          }
          if (cItem.resultados && cItem.resultados.trim()) {
            var resLines = cItem.resultados.split('\n')
            for (var reli = 0; reli < resLines.length; reli++) {
              var resCl = resLines[reli].replace(/^[-*•]\s*/, '').trim()
              if (resCl) realResParts.push(resCl)
            }
          }
          // Região de lucro só é extraída se o usuário NÃO for participante/cliente
          if (!isClientRole && cItem.regiao_de_lucro && cItem.regiao_de_lucro.trim()) {
            var rlLines = cItem.regiao_de_lucro.split('\n')
            for (var rli2 = 0; rli2 < rlLines.length; rli2++) {
              var rlCl = rlLines[rli2].replace(/^[-*•]\s*/, '').trim()
              if (rlCl) realRlParts.push(rlCl)
            }
          }
        }

        for (var edx = 0; edx < monthEvidences.length; edx++) {
          var evItem = monthEvidences[edx]
          if (evItem.personal_history && evItem.personal_history.trim()) {
            realRevParts.push(evItem.personal_history.trim())
          }
          if (evItem.personal_challenge && evItem.personal_challenge.trim()) {
            realRevParts.push('Desafio pessoal: ' + evItem.personal_challenge.trim())
          }
          if (evItem.indispensable && evItem.indispensable.trim()) {
            realSigParts.push('Valores indispensáveis: ' + evItem.indispensable.trim())
          }
          if (evItem.desires && evItem.desires.trim()) {
            realSigParts.push('Desejos e aspirações: ' + evItem.desires.trim())
          }
          if (evItem.company_challenge && evItem.company_challenge.trim()) {
            realSigParts.push('Desafio do negócio: ' + evItem.company_challenge.trim())
          }
        }

        if (aiMonth) {
          fraseSintese = (aiMonth.frase_sintese || '').trim()

          // Validação anti-alucinação: se não há base real nos registros, força EMPTY
          if (realRevParts.length > 0) {
            revelacao = (aiMonth.revelacao || '').trim() || realRevParts.join(' ')
          } else {
            revelacao = EMPTY
          }

          if (realSigParts.length > 0) {
            significado = (aiMonth.significado || '').trim() || realSigParts.join(' ')
          } else {
            significado = EMPTY
          }

          if (realExpParts.length > 0) {
            experimentacao = (aiMonth.experimentacao || '').trim() || realExpParts.join(' ')
          } else {
            experimentacao = EMPTY
          }

          if (realIncParts.length > 0) {
            incorporacao = (aiMonth.incorporacao || '').trim() || realIncParts.join(' ')
          } else {
            incorporacao = EMPTY
          }

          // Normalizar realizacoes (array de strings)
          if (realRzParts.length > 0) {
            if (Array.isArray(aiMonth.realizacoes)) {
              realizacoesList = aiMonth.realizacoes
                .map(function (s) {
                  return typeof s === 'string' ? s.trim() : ''
                })
                .filter(function (s) {
                  return (
                    s.length > 0 &&
                    s !== EMPTY &&
                    s !== 'Não identificado neste período.' &&
                    s !== 'Não foram identificadas evidências suficientes nesta conversa.'
                  )
                })
            } else if (typeof aiMonth.realizacoes === 'string' && aiMonth.realizacoes.trim()) {
              realizacoesList = aiMonth.realizacoes
                .split('\n')
                .map(function (s) {
                  return s.replace(/^[-*•]\s*/, '').trim()
                })
                .filter(function (s) {
                  return (
                    s.length > 0 &&
                    s !== EMPTY &&
                    s !== 'Não identificado neste período.' &&
                    s !== 'Não foram identificadas evidências suficientes nesta conversa.'
                  )
                })
            }
            if (realizacoesList.length === 0) {
              realizacoesList = realRzParts
            }
          } else {
            realizacoesList = [EMPTY]
          }

          // Normalizar resultados (array de strings)
          if (realResParts.length > 0) {
            if (Array.isArray(aiMonth.resultados)) {
              resultadosList = aiMonth.resultados
                .map(function (s) {
                  return typeof s === 'string' ? s.trim() : ''
                })
                .filter(function (s) {
                  return (
                    s.length > 0 &&
                    s !== EMPTY &&
                    s !== 'Não identificado neste período.' &&
                    s !== 'Não foram identificadas evidências suficientes nesta conversa.'
                  )
                })
            } else if (typeof aiMonth.resultados === 'string' && aiMonth.resultados.trim()) {
              resultadosList = aiMonth.resultados
                .split('\n')
                .map(function (s) {
                  return s.replace(/^[-*•]\s*/, '').trim()
                })
                .filter(function (s) {
                  return (
                    s.length > 0 &&
                    s !== EMPTY &&
                    s !== 'Não identificado neste período.' &&
                    s !== 'Não foram identificadas evidências suficientes nesta conversa.'
                  )
                })
            }
            if (resultadosList.length === 0) {
              resultadosList = realResParts
            }
          } else {
            resultadosList = [EMPTY]
          }

          // Normalizar regiao_de_lucro (array de strings) - NUNCA exposto ao participante
          if (!isClientRole && realRlParts.length > 0) {
            if (Array.isArray(aiMonth.regiao_de_lucro)) {
              regiaoLucroList = aiMonth.regiao_de_lucro
                .map(function (s) {
                  return typeof s === 'string' ? s.trim() : ''
                })
                .filter(function (s) {
                  return (
                    s.length > 0 &&
                    s !== EMPTY &&
                    s !== 'Não identificado neste período.' &&
                    s !== 'Não foram identificadas evidências suficientes nesta conversa.'
                  )
                })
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
                  return (
                    s.length > 0 &&
                    s !== EMPTY &&
                    s !== 'Não identificado neste período.' &&
                    s !== 'Não foram identificadas evidências suficientes nesta conversa.'
                  )
                })
            }
            if (regiaoLucroList.length === 0) {
              regiaoLucroList = realRlParts
            }
          } else {
            regiaoLucroList = [EMPTY]
          }
        }

        // Fallback robusto e puramente factual caso a IA não tenha rodado
        if (!fraseSintese) {
          if (realSynthParts.length > 0) {
            fraseSintese = realSynthParts.join(' ')
          } else if (convsInMonth.length > 0) {
            fraseSintese =
              'Período com ' +
              convsInMonth.length +
              ' conversa(s) de desenvolvimento registrada(s).'
          } else if (monthEvidences.length > 0) {
            fraseSintese =
              'Período com ' +
              monthEvidences.length +
              ' descoberta(s) e evidência(s) registrada(s).'
          }
        }

        if (!revelacao) {
          revelacao = realRevParts.length > 0 ? realRevParts.join(' ') : EMPTY
        }
        if (!significado) {
          significado = realSigParts.length > 0 ? realSigParts.join(' ') : EMPTY
        }
        if (!experimentacao) {
          experimentacao = realExpParts.length > 0 ? realExpParts.join(' ') : EMPTY
        }
        if (!incorporacao) {
          incorporacao = realIncParts.length > 0 ? realIncParts.join(' ') : EMPTY
        }
        if (realizacoesList.length === 0) {
          realizacoesList = realRzParts.length > 0 ? realRzParts : [EMPTY]
        }
        if (resultadosList.length === 0) {
          resultadosList = realResParts.length > 0 ? realResParts : [EMPTY]
        }
        if (!isClientRole && regiaoLucroList.length === 0) {
          regiaoLucroList = realRlParts.length > 0 ? realRlParts : [EMPTY]
        } else if (isClientRole) {
          regiaoLucroList = []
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
            regiao_de_lucro: isClientRole ? [] : regiaoLucroList,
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
