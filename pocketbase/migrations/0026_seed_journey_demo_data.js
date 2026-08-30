migrate(
  (app) => {
    // 1. Criar usuário de demonstração participante
    const users = app.findCollectionByNameOrId('users')
    let participantUser
    try {
      participantUser = app.findAuthRecordByEmail('users', 'participante@metanoia.com.br')
    } catch (_) {
      participantUser = new Record(users)
      participantUser.setEmail('participante@metanoia.com.br')
      participantUser.setPassword('Skip@Pass')
      participantUser.setVerified(true)
      participantUser.set('name', 'Fernanda Locosque')
      participantUser.set('role', 'participante')
      participantUser.set('active', true)
      app.save(participantUser)
    }

    // 2. Vincular participante Fernanda Locosque (se existir) ao user_id
    try {
      const p = app.findFirstRecordByData('participants', 'name', 'Fernanda Locosque')
      if (p) {
        p.set('user_id', participantUser.id)
        p.set('email', 'participante@metanoia.com.br')
        p.set('stage', 'experimentacao')
        app.save(p)

        // Criar compromissos de exemplo para ela se não houver
        const commsCol = app.findCollectionByNameOrId('commitments')
        const existingComms = app.findRecordsByFilter(
          'commitments',
          'participant_id = "' + p.id + '"',
          '',
          1,
          0,
        )
        if (!existingComms || existingComms.length === 0) {
          const c1 = new Record(commsCol)
          c1.set('participant_id', p.id)
          c1.set(
            'description',
            'Realizar uma conversa individual com cada integrante da equipe antes do próximo encontro para calibrar a trama de valores.',
          )
          c1.set('status', 'em_andamento')
          c1.set('origin_type', 'conversa')
          c1.set('deadline', '2026-09-15 18:00:00.000Z')
          c1.set(
            'result_expected',
            'Mapeamento das percepções da equipe e alinhamento dos 3 verbos essenciais.',
          )
          app.save(c1)

          const c2 = new Record(commsCol)
          c2.set('participant_id', p.id)
          c2.set(
            'description',
            'Finalizar a apresentação de apoio com a síntese do Código de Nobreza.',
          )
          c2.set('status', 'realizado')
          c2.set('origin_type', 'conversa')
          c2.set('completion_date', '2026-08-27 12:00:00.000Z')
          app.save(c2)

          const c3 = new Record(commsCol)
          c3.set('participant_id', p.id)
          c3.set('description', 'Distribuir e tabular a nova pesquisa de qualidade de atendimento.')
          c3.set('status', 'agendado')
          c3.set('origin_type', 'encontro')
          c3.set('deadline', '2026-09-30 18:00:00.000Z')
          app.save(c3)
        }
      }
    } catch (_) {}

    // 3. Vincular participantes existentes que tenham e-mail correspondente ou criar usuário se necessário
    // 4. Seed de conteúdos em "contents"
    const contentsCol = app.findCollectionByNameOrId('contents')
    let riquezasProgId = ''
    let altaPotenciaProgId = ''
    try {
      const pRiquezas = app.findFirstRecordByData('programs', 'name', 'METANOIA RIQUEZAS')
      if (pRiquezas) riquezasProgId = pRiquezas.id
    } catch (_) {}
    try {
      const pAlta = app.findFirstRecordByData('programs', 'name', 'METANOIA ALTA POTÊNCIA')
      if (pAlta) altaPotenciaProgId = pAlta.id
    } catch (_) {}

    const sampleContents = [
      {
        title: 'O Poder da Conversa de Valor',
        category: 'livrete',
        description:
          'Guia fundamental sobre como transformar conversas cotidianas em pontes de confiança, clareza e alinhamento estratégico.',
        cover_url: 'https://img.usecurling.com/p/400/550?q=book,cover,minimal',
        link_url: 'https://metanoia.com.br/livretes/conversa-de-valor',
        duration: '15 min de leitura',
        theme: 'Comunicação e Confiança',
        program_id: riquezasProgId,
        stage: 'consciencia',
        is_featured: true,
        recommendation_reason:
          'Para aprofundar sua reflexão sobre escuta e presença nas conversas com sua equipe.',
      },
      {
        title: 'Liderança e Intencionalidade no Dia a Dia',
        category: 'audiobook',
        description:
          'Reflexões sonoras sobre como passar do microgerenciamento para a liderança de propósito e autonomia.',
        cover_url: 'https://img.usecurling.com/p/400/400?q=headphones,audiobook,minimal',
        link_url: 'https://metanoia.com.br/audio/lideranca-intencional',
        duration: '28 min',
        theme: 'Liderança e Cultura',
        program_id: riquezasProgId,
        stage: 'experimentacao',
        is_featured: true,
        recommendation_reason:
          'Este conteúdo pode ajudá-lo a revisitar questões que apareceram em sua última conversa.',
      },
      {
        title: 'Metanoia Podcast #14: Os Três Verbos da Transformação',
        category: 'podcast',
        description:
          'Neste episódio, exploramos como Acolher, Potencializar e Transformar guiam decisões em momentos de expansão.',
        cover_url: 'https://img.usecurling.com/p/400/400?q=microphone,podcast,studio',
        link_url: 'https://metanoia.com.br/podcast/ep-14',
        duration: '42 min',
        theme: 'Cultura & Valores',
        program_id: altaPotenciaProgId,
        stage: 'experimentacao',
        is_featured: true,
        recommendation_reason:
          'Conecta diretamente com a construção da nova trama e alinhamento de propósito.',
      },
      {
        title: "Masterclass: O Princípio da Linha d'Água",
        category: 'video',
        description:
          "Apresentação em vídeo detalhando a prática da Linha d'Água para delegar autonomia com segurança.",
        cover_url: 'https://img.usecurling.com/p/600/350?q=video,presentation,screen',
        link_url: 'https://metanoia.com.br/videos/linha-dagua',
        duration: '18 min',
        theme: 'Gestão e Autonomia',
        program_id: riquezasProgId,
        stage: 'escolha',
        is_featured: false,
        recommendation_reason:
          'Excelente para estruturar novos combinados e rituais com líderes diretos.',
      },
      {
        title: 'Sully: O Herói do Rio Hudson',
        category: 'filme',
        description:
          'Drama baseado em fatos reais sobre liderança sob pressão extrema, confiança na experiência e coragem na tomada de decisão.',
        cover_url: 'https://img.usecurling.com/p/400/600?q=airplane,cinema,poster',
        link_url: 'https://www.imdb.com/title/tt4047038/',
        duration: '96 min',
        theme: 'Tomada de Decisão & Confiança',
        why_watch:
          'Analise como a clareza de valores e o preparo tácito superam protocolos rígidos quando decisões críticas precisam ser tomadas em segundos.',
        program_id: riquezasProgId,
        stage: 'todos',
        is_featured: true,
        recommendation_reason:
          'Uma inspiração profunda sobre como liderar com serenidade e convicção em cenários de alta exigência.',
      },
      {
        title: 'Código de Nobreza em Ambientes Competitivos',
        category: 'livrete',
        description:
          'Como construir relações de respeito e lealdade mútua dentro das organizações sem perder a velocidade e o resultado.',
        cover_url: 'https://img.usecurling.com/p/400/550?q=reading,notes,paper',
        link_url: 'https://metanoia.com.br/livretes/codigo-de-nobreza',
        duration: '20 min de leitura',
        theme: 'Ética e Relacionamentos',
        program_id: altaPotenciaProgId,
        stage: 'realizacao',
        is_featured: false,
        recommendation_reason: 'Para fortalecer os acordos de convivência e a unidade do time.',
      },
    ]

    for (const c of sampleContents) {
      try {
        app.findFirstRecordByData('contents', 'title', c.title)
      } catch (_) {
        const rec = new Record(contentsCol)
        for (const key of Object.keys(c)) {
          rec.set(key, c[key])
        }
        app.save(rec)
      }
    }
  },
  (app) => {
    // Revert
  },
)
