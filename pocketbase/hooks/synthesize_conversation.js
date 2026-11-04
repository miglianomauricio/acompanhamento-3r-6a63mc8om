routerAdd(
  'POST',
  '/backend/v1/synthesize',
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
    const body = e.requestInfo().body || {}
    const notes = body.notes
    const participantId = body.participant_id || ''
    const userId = e.auth ? e.auth.id : ''

    if (!notes || typeof notes !== 'string' || !notes.trim()) {
      return e.badRequestError('Nenhum texto de anotações fornecido.')
    }

    const maxChars = 35000
    const truncated =
      notes.length > maxChars ? notes.substring(0, maxChars) + '\n[... anotações truncadas]' : notes

    // Contexto histórico do participante se disponível
    let historyContext = ''
    let participantName = ''
    if (participantId) {
      try {
        const pRec = $app.findRecordById('participants', participantId)
        if (pRec) {
          participantName = pRec.getString('name') || ''
        }
      } catch (_) {}

      try {
        const pastConvs = $app.findRecordsByFilter(
          'conversations',
          'participant_id = "' + participantId + '"',
          '-date,-created',
          4,
          0,
        )
        if (pastConvs && pastConvs.length > 0) {
          const lines = []
          for (let pi = 0; pi < pastConvs.length; pi++) {
            const pc = pastConvs[pi]
            const d = pc.getString('date') || pc.getString('created') || 'Data anterior'
            lines.push('--- Conversa anterior (' + d + ') ---')
            if (pc.getString('synthesis')) lines.push('Síntese: ' + pc.getString('synthesis'))
            if (pc.getString('consciencia'))
              lines.push('Revelação anterior: ' + pc.getString('consciencia'))
            if (pc.getString('escolha'))
              lines.push('Significado anterior: ' + pc.getString('escolha'))
            if (pc.getString('realizacao'))
              lines.push('Experimentação anterior: ' + pc.getString('realizacao'))
            if (pc.getString('impacto'))
              lines.push('Incorporação anterior: ' + pc.getString('impacto'))
            if (pc.getString('realizacoes'))
              lines.push('Realizações anteriores: ' + pc.getString('realizacoes'))
            if (pc.getString('resultados'))
              lines.push('Resultados anteriores: ' + pc.getString('resultados'))
            if (pc.getString('continuidade'))
              lines.push('Próximos passos combinados: ' + pc.getString('continuidade'))
          }
          if (lines.length > 0) {
            historyContext =
              '\n\n# HISTÓRICO DA JORNADA DO PARTICIPANTE (CONTEXTO PREGRESSO):\n' +
              'Use estes registros anteriores APENAS como contexto para compreender o movimento da jornada — para distinguir novidade de repetição, Experimentação de Incorporação, intenção anterior de Realização atual etc. NÃO copie estes registros para a conversa atual.\n\n' +
              lines.join('\n')
          }
        }
      } catch (_) {}
    }

    const methodologyBlock = methodology.buildMethodologyPromptSection({
      operationType: 'notes_synthesis',
    })

    const systemPrompt = `# SKIP METANOIA — SÍNTESE E ESTRUTURAÇÃO DE ANOTAÇÕES DA JORNADA

## PAPEL DA IA
Você é responsável por analisar anotações profissionais registradas pelo Educador-Guia sobre a conversa de acompanhamento do participante Metanoia.
Sua tarefa é transformar essas anotações em um registro criterioso, estruturado e rigoroso nos campos metodológicos Metanoia:
1. Revelação (consciencia)
2. Significado (escolha)
3. Experimentação (realizacao)
4. Incorporação (impacto)
5. Realizações (realizacoes)
6. Resultados (resultados)
7. Região de Lucro (regiao_de_lucro)
8. Continuidade (continuidade)
9. Síntese Executiva (synthesis)
10. Índice de Autopercepção (self_perception_index)

${methodologyBlock}

# DIRETRIZES DE EXTRAÇÃO E CLASSIFICAÇÃO:
1. LEITURA NEUTRA (SEM VIÉS DE AVANÇO): Retrate os fatos e a situação relatada com precisão. Não transforme toda conversa em história de sucesso ou avanço. Dificuldades, impasses e retrocessos devem ser retratados com clareza.
2. CONTINUIDADE COM AUTORIA: Preserve a autoria de compromissos e próximos passos quando identificável:
   - "[Compromisso do participante] ..." para compromissos assumidos pelo participante.
   - "[Sugestão do Educador-Guia] ..." para sugestões/provocações do educador.
   - "[Decisão conjunta] ..." para decisões co-construídas.
   - Sem falsa autoria se a fonte não estiver clara nas anotações.
3. REGIÃO DE LUCRO: Inteligência comercial INTERNA. Só registrar se houver evidência factual concreta de oportunidade de ampliação (na empresa, novo programa, nova demanda Metanoia, indicação legítima). Problema percebido NÃO é automaticamente oportunidade. Se houver apenas hipótese, registre como "[A investigar] ...". Se não houver, retorne array vazio [].
4. ÍNDICE DE AUTOPERCEPÇÃO (self_perception_index):
   - NÚMERO INTEIRO (0 a 10) APENAS SE constar explicitamente anotado que o participante informou essa nota.
   - SE NÃO HOUVER NOTA EXPRESSA DECLARADA, RETORNE null. NUNCA invente, calcule ou estime a nota.
5. CONVENÇÃO DE AUSÊNCIA DE DADOS:
   - Para campos narrativos: quando não houver evidência, retorne EXATAMENTE: "${methodology.EMPTY_FIELD_CONVENTION}".
   - Para campos de lista: retorne array vazio [] quando não houver evidência.`

    const userMessage = `${participantName ? 'Participante acompanhado: ' + participantName + '\n' : ''}${historyContext}

# ANOTAÇÕES/REGISTROS DO EDUCADOR:
${truncated}

Retorne EXCLUSIVAMENTE um objeto JSON válido no formato:
{
  "consciencia": "texto da Revelação ou '${methodology.EMPTY_FIELD_CONVENTION}'",
  "escolha": "texto do Significado ou '${methodology.EMPTY_FIELD_CONVENTION}'",
  "realizacao": "texto da Experimentação ou '${methodology.EMPTY_FIELD_CONVENTION}'",
  "impacto": "texto da Incorporação ou '${methodology.EMPTY_FIELD_CONVENTION}'",
  "realizacoes": ["bullet 1", "bullet 2"],
  "resultados": ["bullet 1", "bullet 2"],
  "regiao_de_lucro": ["bullet 1", "bullet 2"],
  "self_perception_index": null,
  "continuidade": "próximos passos identificando autoria",
  "synthesis": "síntese neutra e fiel da conversa"
}`

    try {
      let content = ''
      try {
        if (userId) {
          const agentRes = $ai.agent('jornada-assistente').chat({
            user_id: userId,
            message: `${systemPrompt}\n\n${userMessage}`,
          })
          content = agentRes.content || ''
        }
      } catch (_) {
        // Fallback to direct $ai.chat
      }

      if (!content) {
        const reply = $ai.chat({
          model: 'fast',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userMessage },
          ],
        })
        content = reply.choices[0].message.content || ''
      }

      let text = content.trim()
      if (text.startsWith('```json')) {
        text = text.substring(7, text.length - 3).trim()
      } else if (text.startsWith('```')) {
        text = text.substring(3, text.length - 3).trim()
      }
      const jsonMatch = text.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        text = jsonMatch[0]
      }

      const data = JSON.parse(text)

      const NO_EVIDENCE = methodology.EMPTY_FIELD_CONVENTION

      const cleanNarrative = (val) => {
        if (typeof val !== 'string') return NO_EVIDENCE
        const trimmed = val.trim()
        if (!trimmed) return NO_EVIDENCE
        const lower = trimmed.toLowerCase()
        if (
          lower === 'não identificado neste período.' ||
          lower === 'não foram identificadas evidências suficientes nesta conversa.' ||
          lower === 'não identificado' ||
          lower === 'não informado'
        ) {
          return NO_EVIDENCE
        }
        return trimmed
      }

      const formatBullets = (val) => {
        if (Array.isArray(val)) {
          const valid = val
            .map((item) => (typeof item === 'string' ? item.replace(/^[-*•]\s*/, '').trim() : ''))
            .filter((item) => {
              if (!item) return false
              const lower = item.toLowerCase()
              return (
                lower !== 'não identificado neste período.' &&
                lower !== 'não foram identificadas evidências suficientes nesta conversa.' &&
                lower !== 'não identificado' &&
                lower !== 'não informado' &&
                lower !== NO_EVIDENCE.toLowerCase()
              )
            })
          if (valid.length === 0) return NO_EVIDENCE
          return valid.map((item) => `• ${item}`).join('\n')
        }

        if (typeof val === 'string') {
          const trimmed = val.trim()
          if (!trimmed) return NO_EVIDENCE
          const lines = trimmed
            .split('\n')
            .map((l) => l.replace(/^[-*•]\s*/, '').trim())
            .filter((l) => {
              if (!l) return false
              const lower = l.toLowerCase()
              return (
                lower !== 'não identificado neste período.' &&
                lower !== 'não foram identificadas evidências suficientes nesta conversa.' &&
                lower !== 'não identificado' &&
                lower !== 'não informado' &&
                lower !== NO_EVIDENCE.toLowerCase()
              )
            })
          if (lines.length === 0) return NO_EVIDENCE
          return lines.map((l) => `• ${l}`).join('\n')
        }

        return NO_EVIDENCE
      }

      // IMPORTANTE: self_perception_index só existe se explicitamente anotado
      let resolvedScore = null
      if (typeof data.self_perception_index === 'number' && !isNaN(data.self_perception_index)) {
        resolvedScore = Math.max(0, Math.min(10, Math.round(data.self_perception_index)))
      } else if (
        typeof data.self_perception_index === 'string' &&
        data.self_perception_index.trim() !== '' &&
        data.self_perception_index.trim().toLowerCase() !== 'null'
      ) {
        const parsed = parseInt(data.self_perception_index, 10)
        if (!isNaN(parsed)) {
          resolvedScore = Math.max(0, Math.min(10, parsed))
        }
      }

      const result = {
        consciencia: cleanNarrative(data.consciencia),
        escolha: cleanNarrative(data.escolha),
        realizacao: cleanNarrative(data.realizacao),
        impacto: cleanNarrative(data.impacto),
        realizacoes: formatBullets(data.realizacoes),
        resultados: formatBullets(data.resultados),
        regiao_de_lucro: formatBullets(data.regiao_de_lucro),
        continuidade: cleanNarrative(data.continuidade),
        synthesis: cleanNarrative(data.synthesis),
        self_perception_index: resolvedScore,
      }

      return e.json(200, result)
    } catch (err) {
      return e.badRequestError('Failed to synthesize notes: ' + err.message)
    }
  },
  $apis.requireAuth(),
)
