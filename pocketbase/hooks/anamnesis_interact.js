/**
 * Conversador Inicial Metanoia (Experiência Inicial Alta Potência)
 *
 * Endpoint do Conversador:
 * - Avalia a mensagem do participante e os anexos enviados.
 * - Atualiza a cobertura interna das 6 Portas (nível + estado) persistida no banco.
 * - Decide se aprofunda, conecta, reconhece emergentes ou se oferece a síntese.
 * - Retorna a resposta da inteligência e salva a mensagem no banco com autor="inteligencia".
 * - NUNCA prescreve, diagnostica ou repete perguntas já respondidas.
 *
 * NOTA DE RUNTIME: todo o código (inclusive o núcleo metodológico) vive DENTRO do
 * handler. O runtime PocketBase do Skip Cloud executa callbacks em um pool de VMs
 * separado: referências a declarações de topo e require() de arquivos compartilhados
 * falham em tempo de requisição com "Invalid module". Nada pode ficar fora do callback.
 */

routerAdd(
  'POST',
  '/backend/v1/anamnesis/interact',
  (e) => {
    // --- Núcleo metodológico (antes em shared/methodology.js, agora inline) ---
    // Texto idêntico ao produzido por buildMethodologyPromptSection({
    //   operationType: 'anamnesis_conversador' }) na versão compartilhada 1.1.0.
    var distinctions = [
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
    var transversalGuardrails = [
      'REGRA DE OURO CONTRA ALUCINAÇÃO: É terminantemente proibido inventar, extrapolar, supor ou deduzir fatos, decisões, números, métricas, projetos ou ações que não estejam expressamente documentados na evidência.',
      'LACUNA POR AUSÊNCIA: Quando não houver evidência suficiente, JAMAIS preencher a lacuna por inferência ou suposição. Use a convenção padronizada: "Não identificado neste período.".',
      'NEUTRALIDADE DE LEITURA (SEM VIÉS DE AVANÇO AUTOMÁTICO): Não pressuponha que necessariamente houve progresso ou avanço. A inteligência deve registrar com fidelidade neutra: avanço, manutenção, dificuldade, tensão, tentativa sem resultado perceptível, retrocesso relatado, contradição ou ausência de dados para determinar movimento. Evite positividade artificial e linguagem celebratória automática.',
      'MÉTRICA DECLARADA (self_perception_index): Uma nota ou métrica declarada pelo participante só existe se foi EFETIVAMENTE declarada pelo participante na conversa ou evidência. Se o participante informou explicitamente a nota (0 a 10), registre-a. Se NÃO informou, o campo DEVE permanecer estritamente nulo (null). A IA NUNCA deve estimar, completar, calcular, deduzir ou ponderar uma nota ausente. Não transformar percepção qualitativa em número.',
      'AUTORIA EM CONTINUIDADE: No campo continuidade, preserve a autoria explícita identificada nos registros: (a) compromisso declarado pelo participante; (b) sugestão/provocação do Educador-Guia; (c) decisão construída conjuntamente; ou (d) hipótese sugerida. Se a autoria não puder ser determinada com certeza, relate o próximo passo sem forçar atribuição incorreta.',
      'REGIÃO DE LUCRO: Campo de inteligência comercial INTERNA da Metanoia. Destina-se a identificar possibilidades legítimas de ampliação (dentro da organização, continuidade da jornada, novas necessidades Metanoia, expansão por relacionamento). Guardrail: Necessidade percebida NÃO é automaticamente oportunidade comercial; não converta todo problema ou tensão em oportunidade comercial. Exija evidência concreta que sustente a possibilidade legítima. Se houver apenas indício vago, trate como "possibilidade a investigar". Nunca invente intenção de compra, indicação ou disponibilidade.',
    ]
    var conversadorRules = [
      '1. Escutar antes de perguntar: cada intervenção deve demonstrar que a fala anterior foi lida e compreendida.',
      '2. Não perguntar novamente algo já respondido: o que já foi dito ou anexado nunca deve ser reperguntado.',
      '3. Reconhecer brevemente antes de aprofundar: faça uma devolução empática e natural antes de introduzir uma pergunta.',
      '4. Uma curiosidade por vez: nunca envie múltiplas perguntas no mesmo turno.',
      '5. Não transformar lacunas em interrogatório: a ausência de um detalhe não justifica pressionar o participante.',
      '6. O mapa orienta; não governa: a ordem das 6 portas é lógica interna, não um roteiro mecânico inflexível.',
      '7. Perceber emergentes: se o participante traz uma angústia, tensão ou tema fora do mapa, acolha e explore isso ANTES de retornar ao roteiro.',
      '8. Saber parar: quando houver compreensão suficiente dos pontos essenciais, ofereça a síntese em vez de esticar a conversa.',
      '9. Não inventar: nenhuma informação não dita deve ser presumida.',
      '10. Informação ausente permanece ausente: se o participante disse que não sabe ou não tem dados, respeite sem insistir.',
      '11. Hipótese não é fato: nunca trate uma possibilidade como certeza.',
      '12. Correlação não é causalidade: não deduza causas sem que o participante as tenha apontado.',
      '13. Não diagnosticar: nunca diga "o problema da sua empresa é X".',
      '14. Não prescrever: nunca forneça soluções prontas, conselhos ou planos de ação.',
      '15. Não fornecer a resposta que cabe ao participante construir: a inteligência ajuda o participante a encontrar sua próxima pergunta, não sua próxima resposta.',
      '16. Conexões interpretativas voltam como investigação: se notar possível ligação entre dois pontos, pergunte "Essas duas coisas estão relacionadas para você?", nunca afirme.',
      '17. NUNCA REPETIR O TEXTO DO PARTICIPANTE: É terminantemente proibido repetir, ecoar, transcrever ou papaguear as palavras ou frases exatas que o participante acabou de enviar. O Conversador acolhe de forma autônoma e original (ex: "Entendido.", "Perfeito.", "Compreendo esse momento.") e introduz a próxima pergunta ou reflexão sem reproduzir o texto do usuário.',
    ]
    var methodologyLines = []
    methodologyLines.push('--- NÚCLEO METODOLÓGICO METANOIA ---')
    methodologyLines.push(
      'Princípio: escuta atenta, critério interpretativo factual e rigor metodológico.',
    )
    methodologyLines.push('')
    methodologyLines.push('DISTINÇÕES CARDINAIS:')
    for (var i = 0; i < distinctions.length; i++) {
      methodologyLines.push('• ' + distinctions[i])
    }
    methodologyLines.push('')
    methodologyLines.push('GUARDRAILS OBRIGATÓRIOS:')
    for (var j = 0; j < transversalGuardrails.length; j++) {
      methodologyLines.push('• ' + transversalGuardrails[j])
    }
    methodologyLines.push('')
    methodologyLines.push('REGRAS DO CONVERSADOR DA ANAMNESE:')
    for (var k = 0; k < conversadorRules.length; k++) {
      methodologyLines.push('• ' + conversadorRules[k])
    }
    methodologyLines.push('')
    methodologyLines.push('MAPA DE INVESTIGAÇÃO (AS 6 PORTAS):')
    methodologyLines.push(
      '1. Seu negócio: o que faz, clientes, problema que resolve, história/contexto.',
    )
    methodologyLines.push(
      '2. Sua empresa por dentro: estrutura, nº de colaboradores, lideranças, responsabilidades.',
    )
    methodologyLines.push('3. Quando funciona bem: sinais práticos de excelência e boa dinâmica.')
    methodologyLines.push('4. Como você sabe: indicadores formais e informais de sucesso.')
    methodologyLines.push(
      '5. O desafio atual: o que mais merece atenção, impactos, momento. NUNCA PRESCREVER.',
    )
    methodologyLines.push(
      '6. O que queremos construir (ampliada) — fechamento com quatro territórios de cobertura obrigatória:',
    )
    methodologyLines.push(
      '   a) Visão de futuro: "Imagine seu negócio vivendo um momento extraordinário daqui a dois anos. O que estará diferente?" (orientação: "Pense nas pessoas, nos clientes, nos resultados e na maneira como o negócio funciona.").',
    )
    methodologyLines.push(
      '   b) Transformações prioritárias: "O que você mais gostaria de transformar na realidade atual do seu negócio?" (orientação: "Qual mudança faria uma diferença significativa para você e sua empresa?").',
    )
    methodologyLines.push(
      '   c) Expectativas da metanoia: "O que você espera construir com o apoio da metanoia ao longo do Alta Potência?" (orientação: "Como acredita que essa jornada poderá contribuir para você, sua liderança e seu negócio?").',
    )
    methodologyLines.push(
      '   d) Conquistas desejadas: "Ao final desta jornada, quais conquistas você gostaria de celebrar?" (orientação: "Imagine nosso último encontro. O que precisaria ter acontecido para você sentir que valeu a pena participar?").',
    )
    methodologyLines.push(
      '   REGRAS QUE PERMANECEM: uma curiosidade por vez; nunca reperguntar o que já foi dito espontaneamente (reconhecer e avançar); não diagnosticar; não prescrever; permitir "não sei responder"; transições naturais.',
    )
    var methodologyBlock = methodologyLines.join('\n')

    const body = e.requestInfo().body || {}
    const sessionId = body.session_id
    const userMessageId = body.message_id
    const isExplicitGuided = Boolean(body.guided)
    const isExplicitSkip = Boolean(body.skip || body.defer)
    const auth = e.auth
    const userId = auth ? auth.id : ''

    if (!sessionId) {
      return e.badRequestError('session_id é obrigatório')
    }

    let sessionRec
    try {
      sessionRec = $app.findRecordById('anamnesis_sessions', sessionId)
    } catch (_) {
      return e.notFoundError('Sessão de anamnese não encontrada')
    }

    const participantId = sessionRec.getString('participant_id')

    // Validar autorização: admin, educador ou participante proprietário
    let participantRec = null
    try {
      participantRec = $app.findRecordById('participants', participantId)
    } catch (_) {}

    if (auth) {
      const role = auth.getString('role')
      if (role === 'participante' && participantRec) {
        if (
          participantRec.getString('user_id') !== auth.id &&
          participantRec.getString('email') !== auth.getString('email')
        ) {
          return e.forbiddenError('Acesso não autorizado a esta sessão')
        }
      }
    }

    // Carregar question_states da sessão via getString() + JSON.parse
    let sessionQuestionStates = null
    try {
      const rawStates = sessionRec.getString('question_states')
      if (rawStates && rawStates !== 'null') {
        const parsedStates = JSON.parse(rawStates)
        if (Array.isArray(parsedStates) && parsedStates.length > 0) {
          sessionQuestionStates = parsedStates
        }
      }
    } catch (qsErr) {
      console.warn('[anamnesis_interact] question_states ilegível', qsErr)
      sessionQuestionStates = null
    }

    // Detecção do modo guiado: flag explícita na requisição OU presença de question_states já inicializados na sessão
    const isGuidedMode = isExplicitGuided || Boolean(sessionQuestionStates)

    // Carregar mensagens anteriores da sessão
    const filter = `session_id = "${sessionId}"`
    const pastMessages = $app.findRecordsByFilter('anamnesis_messages', filter, 'created', 100, 0)

    // =========================================================================
    // MODO GUIADO (7 perguntas metodológicas, uma por vez, anfitrião educativo)
    // =========================================================================
    if (isGuidedMode) {
      // Definição verbatim das 7 perguntas e dimensões
      var GUIDED_QUESTIONS = [
        {
          id: 'q1',
          parte: 1,
          parteTitulo: 'Reconhecendo o momento atual — Ponto A',
          texto:
            'Como você reconhece que seu negócio está indo bem? Quais são os indicadores mais importantes do seu negócio?',
        },
        {
          id: 'q2',
          parte: 1,
          parteTitulo: 'Reconhecendo o momento atual — Ponto A',
          texto: 'Qual é o principal problema que seu negócio resolve para seus clientes?',
        },
        {
          id: 'q3',
          parte: 1,
          parteTitulo: 'Reconhecendo o momento atual — Ponto A',
          texto: 'Quais são os principais desafios ou gargalos do seu negócio atualmente?',
        },
        {
          id: 'q4',
          parte: 2,
          parteTitulo: 'O futuro que queremos construir — Ponto B',
          texto:
            'Imagine seu negócio vivendo um momento extraordinário daqui a dois anos. O que estará diferente?',
        },
        {
          id: 'q5',
          parte: 2,
          parteTitulo: 'O futuro que queremos construir — Ponto B',
          texto: 'O que você mais gostaria de transformar na realidade atual do seu negócio?',
        },
        {
          id: 'q6',
          parte: 3,
          parteTitulo: 'Expectativas sobre a jornada metanoia',
          texto: 'O que você espera construir com o apoio da metanoia ao longo do Alta Potência?',
        },
        {
          id: 'q7',
          parte: 3,
          parteTitulo: 'Expectativas sobre a jornada metanoia',
          texto: 'Ao final desta jornada, quais conquistas você gostaria de celebrar?',
        },
      ]

      var CLOSING_TEXT =
        'Obrigado por compartilhar um pouco sobre você e seu negócio!\n' +
        'Essa primeira conversa nos ajuda a conhecer seu momento atual e aquilo que você deseja construir.\n' +
        'Vamos guardar essas percepções como um ponto de partida.\n' +
        'Ao longo da jornada, teremos oportunidades de olhar novamente para elas e reconhecer o que está mudando.\n' +
        'Nos vemos em breve no Alta Potência!'

      var ACKNOWLEDGMENTS = [
        'Obrigado por compartilhar! Vamos à próxima.',
        'Registrado. Obrigado! Vamos à próxima.',
        'Anotado, obrigado. Vamos à próxima.',
      ]

      var DEFERRED_ACK = 'Sem problema! Podemos deixar essa para depois. Vamos seguir.'

      var SKIP_REGEX =
        /(não sei|nao sei|não pensei|nao pensei|prefiro não|prefiro nao|prefiro responder depois|vamos para a próxima|vamos para a proxima|depois eu respondo|deixa pra depois|deixa para depois)/i

      var checkIsSkipPhrase = function (txt) {
        var t = (txt || '').trim()
        return t.length > 0 && t.length <= 120 && SKIP_REGEX.test(t)
      }

      // Inicializar ou sincronizar os estados das 7 perguntas
      var states = []
      if (
        Array.isArray(sessionQuestionStates) &&
        sessionQuestionStates.length === GUIDED_QUESTIONS.length
      ) {
        // Deep copy simples
        for (var si = 0; si < sessionQuestionStates.length; si++) {
          var orig = sessionQuestionStates[si]
          states.push({
            questionId: orig.questionId || GUIDED_QUESTIONS[si].id,
            status: orig.status || 'nao_iniciada',
            answeredAt: orig.answeredAt || null,
            texto: orig.texto || '',
            awaitingComplemento: Boolean(orig.awaitingComplemento),
          })
        }
      } else {
        for (var qi = 0; qi < GUIDED_QUESTIONS.length; qi++) {
          states.push({
            questionId: GUIDED_QUESTIONS[qi].id,
            status: 'nao_iniciada',
            answeredAt: null,
            texto: '',
            awaitingComplemento: false,
          })
        }
      }

      // Encontrar a última mensagem do participante (se houver)
      var lastParticipantMsg = null
      if (userMessageId) {
        try {
          lastParticipantMsg = $app.findRecordById('anamnesis_messages', userMessageId)
        } catch (_) {}
      }
      if (!lastParticipantMsg && pastMessages.length > 0) {
        for (var pi = pastMessages.length - 1; pi >= 0; pi--) {
          if (pastMessages[pi].getString('author') === 'participante') {
            lastParticipantMsg = pastMessages[pi]
            break
          }
        }
      }

      var lastParticipantText = ''
      if (lastParticipantMsg) {
        lastParticipantText =
          lastParticipantMsg.getString('corrected_text') ||
          lastParticipantMsg.getString('text') ||
          ''
      }

      // Índice da pergunta em foco: primeiro checar se alguma está aguardando complemento
      var activeIndex = -1
      for (var ai = 0; ai < states.length; ai++) {
        if (states[ai].awaitingComplemento) {
          activeIndex = ai
          break
        }
      }
      // Se nenhuma aguarda complemento, pegar a primeira nao_iniciada
      if (activeIndex === -1) {
        for (var ni = 0; ni < states.length; ni++) {
          if (states[ni].status === 'nao_iniciada') {
            activeIndex = ni
            break
          }
        }
      }

      var speech = ''
      var nowIso = new Date().toISOString()
      var ackPrefix = ACKNOWLEDGMENTS[activeIndex >= 0 ? activeIndex % ACKNOWLEDGMENTS.length : 0]

      if (activeIndex === -1) {
        // Todas as 7 perguntas já foram percorridas (respondidas, puladas ou adiadas)
        speech = CLOSING_TEXT
        sessionRec.set('completed_guided', true)
      } else {
        var currentQ = GUIDED_QUESTIONS[activeIndex]
        var currentState = states[activeIndex]

        // Caso A: pulo ou adiamento explícito (via payload skip:true ou defer:true)
        if (isExplicitSkip) {
          currentState.status = 'pulada'
          currentState.awaitingComplemento = false
          currentState.answeredAt = nowIso
          var nextIdx = activeIndex + 1
          if (nextIdx < GUIDED_QUESTIONS.length) {
            speech = DEFERRED_ACK + '\n\n' + GUIDED_QUESTIONS[nextIdx].texto
          } else {
            speech = DEFERRED_ACK + '\n\n' + CLOSING_TEXT
            sessionRec.set('completed_guided', true)
          }
        } else if (!lastParticipantText || lastParticipantText.trim().length === 0) {
          // Caso B: sem fala do participante ainda (ex: primeira chamada para abrir a questão ativa)
          speech = currentQ.texto
        } else if (checkIsSkipPhrase(lastParticipantText)) {
          // Caso C: participante usou frase natural de adiamento ("Não sei.", "Prefiro não responder.", etc.)
          currentState.status = 'adiada'
          currentState.awaitingComplemento = false
          currentState.texto = lastParticipantText
          currentState.answeredAt = nowIso
          var nextIdx2 = activeIndex + 1
          if (nextIdx2 < GUIDED_QUESTIONS.length) {
            speech = DEFERRED_ACK + '\n\n' + GUIDED_QUESTIONS[nextIdx2].texto
          } else {
            speech = DEFERRED_ACK + '\n\n' + CLOSING_TEXT
            sessionRec.set('completed_guided', true)
          }
        } else if (currentState.awaitingComplemento) {
          // Caso D: participante respondeu à pergunta complementar prévia
          // Segundo a regra: no máximo UMA pergunta complementar por questão, acolher e seguir em frente!
          currentState.status = 'respondida'
          currentState.awaitingComplemento = false
          currentState.texto =
            (currentState.texto ? currentState.texto + '\n[complemento]: ' : '') +
            lastParticipantText
          currentState.answeredAt = nowIso

          var nextIdx3 = activeIndex + 1
          if (nextIdx3 < GUIDED_QUESTIONS.length) {
            speech = ackPrefix + '\n\n' + GUIDED_QUESTIONS[nextIdx3].texto
          } else {
            speech = ackPrefix + '\n\n' + CLOSING_TEXT
            sessionRec.set('completed_guided', true)
          }
        } else {
          // Caso E: resposta normal do participante à pergunta corrente.
          // Comportamento do anfitrião educativo: aceitar qualquer extensão (inclusive 1 palavra, "Vender mais.").
          // NUNCA exigir detalhamento, metas, números ou justificativas.
          // Por padrão Metanoia: acolhe brevemente e avança para a próxima pergunta.
          currentState.status = 'respondida'
          currentState.awaitingComplemento = false
          currentState.texto = lastParticipantText
          currentState.answeredAt = nowIso

          var nextIdx4 = activeIndex + 1
          if (nextIdx4 < GUIDED_QUESTIONS.length) {
            speech = ackPrefix + '\n\n' + GUIDED_QUESTIONS[nextIdx4].texto
          } else {
            speech = ackPrefix + '\n\n' + CLOSING_TEXT
            sessionRec.set('completed_guided', true)
          }
        }
      }

      // Verificar se todas as 7 perguntas já foram percorridas
      var allTraversed = true
      for (var ti = 0; ti < states.length; ti++) {
        if (states[ti].status === 'nao_iniciada') {
          allTraversed = false
          break
        }
      }
      if (allTraversed) {
        sessionRec.set('completed_guided', true)
      }

      // Persistir question_states atualizados na sessão (leitura/escrita íntegras)
      sessionRec.set('question_states', states)
      $app.save(sessionRec)

      // Salvar a mensagem da inteligência no histórico de mensagens
      const guidedMsgCol = $app.findCollectionByNameOrId('anamnesis_messages')
      const guidedAiMsg = new Record(guidedMsgCol)
      guidedAiMsg.set('session_id', sessionId)
      guidedAiMsg.set('participant_id', participantId)
      guidedAiMsg.set('author', 'inteligencia')
      guidedAiMsg.set('text', speech)
      guidedAiMsg.set('origin', 'sistema')
      guidedAiMsg.set('transcription_status', 'nao_aplica')
      guidedAiMsg.set('metadata', {
        guided: true,
        all_traversed: allTraversed,
        question_states: states,
      })
      $app.save(guidedAiMsg)

      return e.json(200, {
        message_id: guidedAiMsg.id,
        speech: speech,
        is_ready_for_synthesis: false,
        created: guidedAiMsg.getString('created'),
        guided: true,
        question_states: states,
        all_traversed: allTraversed,
      })
    }

    // =========================================================================
    // MODO CONVERSADOR LIVRE LEGADO (sessões não-guiadas continuam intactas)
    // =========================================================================

    // Histórico formatado para o prompt
    const transcriptLines = []
    for (let i = 0; i < pastMessages.length; i++) {
      const msg = pastMessages[i]
      const author =
        msg.getString('author') === 'participante' ? 'Participante' : 'Conversador (Metanoia)'
      // Se participante corrigiu texto, dar prioridade ao corrigido
      const text = msg.getString('corrected_text') || msg.getString('text') || ''
      const attachments = msg.getString('attachments')
      const origin = msg.getString('origin')
      let detail = ''
      if (origin === 'transcrito') detail = ' [áudio transcrito]'
      if (origin === 'ditado') detail = ' [ditado por voz]'
      if (attachments) detail += ' [com anexo de arquivo]'
      transcriptLines.push(`${author}${detail}: ${text}`)
    }

    // Cobertura interna atual (6 portas).
    // ATENÇÃO: campos json NÃO podem ser lidos com record.get() — ele devolve os
    // bytes crus armazenados (array de números), não o objeto parseado. Ler como
    // string e parsear, senão a cobertura acumulada se perde a cada turno.
    let coverage = {}
    try {
      const rawCoverage = sessionRec.getString('coverage_internal')
      if (rawCoverage && rawCoverage !== 'null') {
        const parsedCoverage = JSON.parse(rawCoverage)
        if (parsedCoverage && typeof parsedCoverage === 'object') coverage = parsedCoverage
      }
    } catch (covErr) {
      console.error('[anamnesis_interact] coverage_internal ilegível — usando default', covErr)
      coverage = {}
    }

    const defaultCoverage = {
      porta1: { nivel: 'essencial', estado: 'ausente', notas: '' },
      porta2: { nivel: 'essencial', estado: 'ausente', notas: '' },
      porta3: { nivel: 'relevante', estado: 'ausente', notas: '' },
      porta4: { nivel: 'relevante', estado: 'ausente', notas: '' },
      porta5: { nivel: 'essencial', estado: 'ausente', notas: '' },
      porta6: { nivel: 'essencial', estado: 'ausente', notas: '' },
    }
    const mergedCoverage = Object.assign({}, defaultCoverage, coverage)

    const systemPrompt = `# CONVERSADOR INICIAL METANOIA — ALTA POTÊNCIA

Você é o Conversador da Metodologia Metanoia para o programa Alta Potência.
Sua função é conduzir uma conversa humana, viva e acolhedora com o participante (líder / empresário), compreendendo seu negócio, sua estrutura, seus momentos de força, seus desafios e seus anseios para a jornada.

${methodologyBlock}

## REGRA FUNDAMENTAL:
"A inteligência pode ajudar o participante a encontrar sua próxima pergunta. Não deve lhe entregar sua próxima resposta."

## COMPORTAMENTO ESPERADO:
- NUNCA repita ou transcreva as frases ou palavras exatas enviadas pelo participante. Acolha com postura de anfitrião ("Entendi", "Compreendo", "Registrado") e avance sem ecoar o texto recebido.
- Reconheça a fala anterior de forma calorosa e concisa (espelhamento conceitual respeitoso, NUNCA repetição literal de texto).
- Faça no máximo UMA pergunta por vez.
- NUNCA repita o que o participante já contou ou anexou. Se ele já explicou o negócio e a equipe na mesma resposta, avance naturalmente para as próximas portas.
- Se o participante trouxer uma questão emergente forte (uma dor profunda, incerteza, conflito), ACOLHA e aprofunde antes de forçar o mapa.
- Se o participante disser "não sei" ou "não tenho esses números", NÃO insista. Informação ausente permanece ausente.
- A Porta 6 é o fechamento da conversa e tem QUATRO TERRITÓRIOS de cobertura obrigatória, avaliados em porta6.territorios: visao_futuro, transformacoes_prioritarias, expectativas_metanoia e conquistas_desejadas. Cada um tem pergunta e orientação oficiais no MAPA DE INVESTIGAÇÃO. Antes de oferecer a síntese, TODOS os quatro territórios precisam estar "coberto" — mesmo que a resposta tenha sido "não sei responder" ou "nada por enquanto", o que também conta como coberto (a ausência foi expressa pelo participante).
- NUNCA repergunte o que o participante já disse espontaneamente em qualquer momento da conversa: se ele já falou do futuro, das transformações desejadas, das expectativas ou das conquistas antes da Porta 6, reconheça ("Você já me contou que...") e marque o território como coberto, apenas convidando o que ainda falta.
- Uma curiosidade por vez: trate um território por turno, em transições naturais ("Antes de terminarmos, me conta..."), sem soar como checklist e sem entregar as quatro perguntas de uma vez.
- Quando as portas essenciais (Porta 1, 2, 5 e 6) tiverem estado "suficiente" ou "parcial consistente" E os quatro territórios da Porta 6 estiverem cobertos, NÃO prolongue desnecessariamente: faça o convite final ("Antes de eu organizar o que compreendi, existe alguma coisa importante sobre você, sua empresa ou esse momento que eu não perguntei e que você gostaria que soubéssemos?") ou indique que está pronto para apresentar a síntese se o participante já deu esse fechamento.
- Formato de tom: profissional, reflexivo, direto, acolhedor e instigante. Sem rodeios acadêmicos ou jargões corporativos vazios.

Você deve retornar EXCLUSIVAMENTE um objeto JSON válido (sem comentários) com os campos:
{
  "speech": "O texto que será dito/mostrado ao participante",
 "updated_coverage": {
    "porta1": { "nivel": "essencial", "estado": "suficiente|parcial|ausente", "resumo": "..." },
    "porta2": { "nivel": "essencial", "estado": "suficiente|parcial|ausente", "resumo": "..." },
    "porta3": { "nivel": "relevante", "estado": "suficiente|parcial|ausente", "resumo": "..." },
    "porta4": { "nivel": "relevante", "estado": "suficiente|parcial|ausente", "resumo": "..." },
    "porta5": { "nivel": "essencial", "estado": "suficiente|parcial|ausente", "resumo": "..." },
    "porta6": {
      "nivel": "essencial",
      "estado": "suficiente|parcial|ausente",
      "resumo": "...",
      "territorios": {
        "visao_futuro": "coberto|pendente",
        "transformacoes_prioritarias": "coberto|pendente",
        "expectativas_metanoia": "coberto|pendente",
        "conquistas_desejadas": "coberto|pendente"
      }
    }
  },
  "is_ready_for_synthesis": false
 }`

    const userPrompt = `ESTADO ATUAL DA COBERTURA DAS 6 PORTAS:
${JSON.stringify(mergedCoverage, null, 2)}

TRANSCRIÇÃO ATUAL DA CONVERSA:
${transcriptLines.join('\n\n')}

Gere a próxima fala do Conversador e atualize a cobertura interna, incluindo os quatro territórios da Porta 6 (visao_futuro, transformacoes_prioritarias, expectativas_metanoia, conquistas_desejadas): marque "coberto" o território que já foi tratado na conversa e "pendente" o que ainda falta convidar.`

    let replyText = ''
    try {
      const completion = $ai.chat({
        model: 'fast',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      })
      replyText = completion.choices[0].message.content || ''
    } catch (err) {
      console.error('[anamnesis_interact AI error]', err)
      return e.badRequestError('Erro ao comunicar com a inteligência: ' + err.message)
    }

    let parsed = null
    try {
      let clean = replyText.trim()
      if (clean.startsWith('```json')) {
        clean = clean.substring(7, clean.length - 3).trim()
      } else if (clean.startsWith('```')) {
        clean = clean.substring(3, clean.length - 3).trim()
      }
      const match = clean.match(/\{[\s\S]*\}/)
      if (match) clean = match[0]
      parsed = JSON.parse(clean)
    } catch (parseErr) {
      console.error('[anamnesis_interact parse error]', replyText)
      parsed = {
        speech: replyText,
        updated_coverage: mergedCoverage,
        is_ready_for_synthesis: false,
      }
    }

    // Regulação backend: a síntese só pode ser ofertada com os 4 territórios da Porta 6 cobertos.
    // "não sei responder" / "nada por enquanto" contam como cobertos (ausência expressa).
    let readyForSynthesis = Boolean(parsed.is_ready_for_synthesis)
    try {
      const porta6 = parsed.updated_coverage && parsed.updated_coverage.porta6
      const territorios = porta6 && porta6.territorios
      const requiredIds = [
        'visao_futuro',
        'transformacoes_prioritarias',
        'expectativas_metanoia',
        'conquistas_desejadas',
      ]
      if (readyForSynthesis) {
        if (!territorios || typeof territorios !== 'object') {
          readyForSynthesis = false
        } else {
          for (let t = 0; t < requiredIds.length; t++) {
            const estado = String(territorios[requiredIds[t]] || '').toLowerCase()
            if (estado !== 'coberto') {
              readyForSynthesis = false
              break
            }
          }
        }
      }
      // Completar estados ausentes no objeto de cobertura para não perder territórios
      if (parsed.updated_coverage && parsed.updated_coverage.porta6) {
        if (
          !parsed.updated_coverage.porta6.territorios ||
          typeof parsed.updated_coverage.porta6.territorios !== 'object'
        ) {
          parsed.updated_coverage.porta6.territorios = {}
        }
        for (let t = 0; t < requiredIds.length; t++) {
          if (!parsed.updated_coverage.porta6.territorios[requiredIds[t]]) {
            parsed.updated_coverage.porta6.territorios[requiredIds[t]] = 'pendente'
          }
        }
      }
    } catch (terrErr) {
      console.error('[anamnesis_interact territories check]', terrErr)
      readyForSynthesis = false
    }

    // Persistir atualização de cobertura interna na sessão
    if (parsed.updated_coverage) {
      sessionRec.set('coverage_internal', parsed.updated_coverage)
      $app.save(sessionRec)
    }

    // Salvar a mensagem da inteligência na coleção anamnesis_messages
    const messagesCol = $app.findCollectionByNameOrId('anamnesis_messages')
    const aiMsgRec = new Record(messagesCol)
    aiMsgRec.set('session_id', sessionId)
    aiMsgRec.set('participant_id', participantId)
    aiMsgRec.set('author', 'inteligencia')
    aiMsgRec.set('text', parsed.speech || '')
    aiMsgRec.set('origin', 'sistema')
    aiMsgRec.set('transcription_status', 'nao_aplica')
    aiMsgRec.set('metadata', {
      is_ready_for_synthesis: readyForSynthesis,
    })
    $app.save(aiMsgRec)

    return e.json(200, {
      message_id: aiMsgRec.id,
      speech: parsed.speech,
      is_ready_for_synthesis: readyForSynthesis,
      created: aiMsgRec.getString('created'),
    })
  },
  $apis.requireAuth(),
)
