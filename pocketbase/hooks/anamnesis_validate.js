/**
 * Validação da Síntese e Nascimento do Ponto A
 *
 * Endpoint:
 * POST /backend/v1/anamnesis/validate
 *
 * Payload:
 * {
 *   session_id: string,
 *   version_number: number,
 *   confirmed_content?: object // Se o participante confirmou/ajustou seções diretamente
 * }
 *
 * Somente após a confirmação explícita do participante:
 * 1. Marca a sessão como 'validada', registra validated_at e confirmed_version.
 * 2. Cria o registro oficial na coleção 'point_a' com:
 *    - participant_id, program_id, session_id
 *    - versao (calculada como próxima versão disponível)
 *    - vigente: true (o hook on_point_a_lifecycle desmarca qualquer outra versão anterior)
 *    - origem: 'inicial' ou 'correcao' (se já havia Ponto A prévio para o participante)
 *    - registrado_em: data e hora atual
 *    - content: as 4 seções mapeadas com proveniência N:M preservada.
 */

routerAdd(
  'POST',
  '/backend/v1/anamnesis/validate',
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
    const sessionId = body.session_id
    const versionNumber = body.version_number
    const confirmedContent = body.confirmed_content
    const auth = e.auth

    if (!sessionId) {
      return e.badRequestError('session_id é obrigatório')
    }

    let sessionRec
    try {
      sessionRec = $app.findRecordById('anamnesis_sessions', sessionId)
    } catch (_) {
      return e.notFoundError('Sessão não encontrada')
    }

    const participantId = sessionRec.getString('participant_id')
    const programId = sessionRec.getString('program_id')

    // Validar autorização
    if (auth && auth.getString('role') === 'participante') {
      const pRec = $app.findRecordById('participants', participantId)
      if (
        pRec.getString('user_id') !== auth.id &&
        pRec.getString('email') !== auth.getString('email')
      ) {
        return e.forbiddenError('Acesso não autorizado')
      }
    }

    // Carregar versões de síntese.
    // ATENÇÃO: campos json NÃO podem ser lidos com record.get() — ele devolve os
    // bytes crus armazenados (array de números), não o objeto parseado. Ler como
    // string e parsear.
    let versions = []
    try {
      const rawVersions = sessionRec.getString('synthesis_versions')
      if (rawVersions && rawVersions !== 'null') {
        const parsedVersions = JSON.parse(rawVersions)
        if (Array.isArray(parsedVersions)) versions = parsedVersions
      }
    } catch (verErr) {
      console.error('[anamnesis_validate] synthesis_versions ilegível', verErr)
      versions = []
    }
    if (!Array.isArray(versions) || versions.length === 0) {
      return e.badRequestError('Nenhuma síntese disponível para validação nesta sessão')
    }

    const targetVersion =
      versions.find((v) => v.version_number === versionNumber) || versions[versions.length - 1]

    const validatedSections = confirmedContent || targetVersion.sections

    // Mapear as 5 seções da síntese nas 4 seções oficiais do Ponto A:
    // 1. MEU MOMENTO (combinação de meu_negocio e quando_funciona_bem)
    // 2. O QUE MAIS MERECE MINHA ATENÇÃO (desafio_atual)
    // 3. O QUE QUERO CONSTRUIR (quero_construir)
    // 4. VOU SABER QUE VALEU A PENA QUANDO... (valeu_a_pena)
    const empty = methodology.EMPTY_FIELD_CONVENTION

    const meuNegocio = (validatedSections.meu_negocio && validatedSections.meu_negocio.texto) || ''
    const quandoFunciona =
      (validatedSections.quando_funciona_bem && validatedSections.quando_funciona_bem.texto) || ''
    let momentoTexto = ''
    if (meuNegocio && quandoFunciona) {
      momentoTexto = `${meuNegocio}\n\nQuando as coisas funcionam bem: ${quandoFunciona}`
    } else {
      momentoTexto = meuNegocio || quandoFunciona || empty
    }

    const momentoRefs = []
      .concat((validatedSections.meu_negocio && validatedSections.meu_negocio.source_refs) || [])
      .concat(
        (validatedSections.quando_funciona_bem &&
          validatedSections.quando_funciona_bem.source_refs) ||
          [],
      )

    const pointAContent = {
      sections: {
        meu_momento: {
          title: 'MEU MOMENTO',
          texto: momentoTexto,
          source_refs: momentoRefs,
        },
        atencao: {
          title: 'O QUE MAIS MERECE MINHA ATENÇÃO',
          texto:
            (validatedSections.desafio_atual && validatedSections.desafio_atual.texto) || empty,
          source_refs:
            (validatedSections.desafio_atual && validatedSections.desafio_atual.source_refs) || [],
        },
        quero_construir: {
          title: 'O QUE QUERO CONSTRUIR',
          texto:
            (validatedSections.quero_construir && validatedSections.quero_construir.texto) || empty,
          source_refs:
            (validatedSections.quero_construir && validatedSections.quero_construir.source_refs) ||
            [],
        },
        valeu_a_pena: {
          title: 'VOU SABER QUE VALEU A PENA QUANDO...',
          texto: (validatedSections.valeu_a_pena && validatedSections.valeu_a_pena.texto) || empty,
          source_refs:
            (validatedSections.valeu_a_pena && validatedSections.valeu_a_pena.source_refs) || [],
        },
      },
    }

    // Ponto B: fotografia temporal PRÓPRIA do momento futuro imaginado
    // (visão de 2 anos + transformações prioritárias + conquistas desejadas)
    // e expectativas da metanoia. Registro datado separado do Ponto A,
    // que permanece intocado (fotografia temporal do presente).
    const pointBContent = {
      sections: {
        visao_futuro: {
          title: 'IMAGINE SEU NEGÓCIO VIVENDO UM MOMENTO EXTRAORDINÁRIO DAQUI A DOIS ANOS',
          texto:
            (validatedSections.desejo_construir && validatedSections.desejo_construir.texto) ||
            empty,
          source_refs:
            (validatedSections.desejo_construir &&
              validatedSections.desejo_construir.source_refs) ||
            [],
        },
        transformacoes_prioritarias: {
          title: 'O QUE MAIS GOSTARIA DE TRANSFORMAR NA REALIDADE ATUAL',
          texto:
            (validatedSections.desejo_construir && validatedSections.desejo_construir.texto) ||
            empty,
          source_refs:
            (validatedSections.desejo_construir &&
              validatedSections.desejo_construir.source_refs) ||
            [],
        },
        expectativas_metanoia: {
          title: 'O QUE ESPERO CONSTRUIR COM O APOIO DA METANOIA',
          texto:
            (validatedSections.espero_da_metanoia && validatedSections.espero_da_metanoia.texto) ||
            empty,
          source_refs:
            (validatedSections.espero_da_metanoia &&
              validatedSections.espero_da_metanoia.source_refs) ||
            [],
        },
        conquistas_desejadas: {
          title: 'CONQUISTAS QUE GOSTARIA DE CELEBRAR AO FINAL DA JORNADA',
          texto:
            (validatedSections.desejo_construir && validatedSections.desejo_construir.texto) ||
            empty,
          source_refs:
            (validatedSections.desejo_construir &&
              validatedSections.desejo_construir.source_refs) ||
            [],
        },
      },
    }

    // Verificar se já existia Ponto A anterior para determinar versão e origem ('inicial' ou 'correcao')
    const existingPointAs = $app.findRecordsByFilter(
      'point_a',
      `participant_id = "${participantId}" && program_id = "${programId}"`,
      '-versao',
      100,
      0,
    )

    let nextVersion = 1
    let origem = 'inicial'
    let correcaoDe = ''

    if (existingPointAs && existingPointAs.length > 0) {
      const topRec = existingPointAs[0]
      nextVersion = (topRec.getInt('versao') || 0) + 1
      origem = 'correcao'
      correcaoDe = topRec.id
    }

    const nowIso = new Date().toISOString()

    // 1. Criar novo registro de Point A (vigente=true garantido pelo hook)
    const pointACol = $app.findCollectionByNameOrId('point_a')
    const pointARec = new Record(pointACol)
    pointARec.set('participant_id', participantId)
    pointARec.set('program_id', programId)
    pointARec.set('session_id', sessionId)
    pointARec.set('content', pointAContent)
    pointARec.set('versao', nextVersion)
    pointARec.set('vigente', true)
    pointARec.set('origem', origem)
    if (correcaoDe) pointARec.set('correcao_de', correcaoDe)
    pointARec.set('registrado_em', nowIso)
    $app.save(pointARec)

    // 3. Criar o Ponto B como registro datado PRÓPRIO (separado do Ponto A).
    // Se já existe Ponto B vigente para o participante/programa, este novo é
    // 'correcao' apontando para o anterior; o hook on_point_b_lifecycle garante
    // exatamente um vigente. O Ponto A NÃO é alterado em nenhuma hipótese.
    const existingPointBs = $app.findRecordsByFilter(
      'point_b',
      `participant_id = "${participantId}" && program_id = "${programId}"`,
      '-versao',
      100,
      0,
    )

    let bNextVersion = 1
    let bOrigem = 'inicial'
    let bCorrecaoDe = ''

    if (existingPointBs && existingPointBs.length > 0) {
      const topB = existingPointBs[0]
      bNextVersion = (topB.getInt('versao') || 0) + 1
      bOrigem = 'correcao'
      bCorrecaoDe = topB.id
    }

    const pointBCol = $app.findCollectionByNameOrId('point_b')
    const pointBRec = new Record(pointBCol)
    pointBRec.set('participant_id', participantId)
    pointBRec.set('program_id', programId)
    pointBRec.set('session_id', sessionId)
    pointBRec.set('content', pointBContent)
    pointBRec.set('versao', bNextVersion)
    pointBRec.set('vigente', true)
    pointBRec.set('origem', bOrigem)
    if (bCorrecaoDe) pointBRec.set('correcao_de', bCorrecaoDe)
    pointBRec.set('registrado_em', nowIso)
    $app.save(pointBRec)

    // 4. Atualizar a sessão
    sessionRec.set('status', 'validada')
    sessionRec.set('confirmed_version', targetVersion.version_number)
    sessionRec.set('validated_at', nowIso)
    $app.save(sessionRec)

    return e.json(200, {
      success: true,
      point_a_id: pointARec.id,
      point_b_id: pointBRec.id,
      versao: nextVersion,
      ponto_b_versao: bNextVersion,
      origem: origem,
      registrado_em: nowIso,
      vigente: true,
      content: pointAContent,
      ponto_b_content: pointBContent,
    })
  },
  $apis.requireAuth(),
)
