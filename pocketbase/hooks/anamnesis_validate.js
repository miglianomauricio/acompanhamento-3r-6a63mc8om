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
    const methodology = require(`${__hooks}/shared/methodology.js`)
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

    // Carregar versões de síntese
    let versions = sessionRec.get('synthesis_versions') || []
    if (typeof versions === 'string') {
      try {
        versions = JSON.parse(versions)
      } catch (_) {
        versions = []
      }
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
