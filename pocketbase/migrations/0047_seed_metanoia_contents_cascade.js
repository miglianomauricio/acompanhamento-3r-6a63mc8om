migrate(
  (app) => {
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

    // 1. Atualizar registros existentes para alinhar com os temas canônicos
    // 'O Poder da Conversa de Valor' -> theme: 'Método' (ou Metodologia)
    try {
      const rec = app.findFirstRecordByData('contents', 'title', 'O Poder da Conversa de Valor')
      rec.set('theme', 'Método')
      app.save(rec)
    } catch (_) {}

    // 'Masterclass: O Princípio da Linha d\'Água' -> theme: 'Método'
    try {
      const rec = app.findFirstRecordByData(
        'contents',
        'title',
        "Masterclass: O Princípio da Linha d'Água",
      )
      rec.set('theme', 'Método')
      app.save(rec)
    } catch (_) {}

    // 'Código de Nobreza em Ambientes Competitivos' -> theme: 'Filosofia'
    try {
      const rec = app.findFirstRecordByData(
        'contents',
        'title',
        'Código de Nobreza em Ambientes Competitivos',
      )
      rec.set('theme', 'Filosofia')
      app.save(rec)
    } catch (_) {}

    // 'Liderança e Intencionalidade no Dia a Dia' -> theme: 'Estratégia'
    try {
      const rec = app.findFirstRecordByData(
        'contents',
        'title',
        'Liderança e Intencionalidade no Dia a Dia',
      )
      rec.set('theme', 'Estratégia')
      app.save(rec)
    } catch (_) {}

    // 'Metanoia Podcast #14: Os Três Verbos da Transformação' -> theme: 'Filosofia'
    try {
      const rec = app.findFirstRecordByData(
        'contents',
        'title',
        'Metanoia Podcast #14: Os Três Verbos da Transformação',
      )
      rec.set('theme', 'Filosofia')
      app.save(rec)
    } catch (_) {}

    // 'Sully: O Herói do Rio Hudson' -> theme: 'Emblemáticos'
    try {
      const rec = app.findFirstRecordByData('contents', 'title', 'Sully: O Herói do Rio Hudson')
      rec.set('theme', 'Emblemáticos')
      app.save(rec)
    } catch (_) {}

    // 2. Adicionar os conteúdos emblemáticos da Metanoia mencionados pelo usuário (Livretes de Metodologia, etc.)
    const additionalContents = [
      {
        title: 'Metaprojeto',
        category: 'livrete',
        theme: 'Método',
        description:
          'Estruturação do metaprojeto como arquétipo de transformação e execução nas organizações.',
        duration: '15 min de leitura',
        cover_url: 'https://img.usecurling.com/p/400/550?q=architecture,minimal,blueprint',
        link_url: 'https://metanoia.com.br/livretes/metaprojeto',
        program_id: riquezasProgId,
        stage: 'escolha',
        is_featured: true,
        recommendation_reason:
          'Fundamental para alinhar os projetos estruturantes da empresa aos princípios Metanoia.',
      },
      {
        title: 'Operação Curiosidade',
        category: 'livrete',
        theme: 'Método',
        description:
          'A arte de fazer perguntas poderosas e investigar a realidade com mente de aprendiz.',
        duration: '18 min de leitura',
        cover_url: 'https://img.usecurling.com/p/400/550?q=compass,minimal,map',
        link_url: 'https://metanoia.com.br/livretes/operacao-curiosidade',
        program_id: altaPotenciaProgId,
        stage: 'consciencia',
        is_featured: true,
        recommendation_reason:
          'Excelente para líderes exercitarem a escuta ativa e o diagnóstico antes da prescrição.',
      },
      {
        title: 'Metaprocesso',
        category: 'livrete',
        theme: 'Método',
        description:
          'Fluxos de trabalho que integram pessoas, propósitos e entregas com fluidez e foco.',
        duration: '20 min de leitura',
        cover_url: 'https://img.usecurling.com/p/400/550?q=process,flow,minimal',
        link_url: 'https://metanoia.com.br/livretes/metaprocesso',
        program_id: riquezasProgId,
        stage: 'experimentacao',
        is_featured: false,
        recommendation_reason: 'Para redesenhar rotinas de valor e reduzir ruídos operacionais.',
      },
      {
        title: 'Planta de Serviço',
        category: 'livrete',
        theme: 'Método',
        description:
          'Mapeamento visual e conceitual de como a organização serve seus clientes e stakeholders.',
        duration: '22 min de leitura',
        cover_url: 'https://img.usecurling.com/p/400/550?q=service,architecture,minimal',
        link_url: 'https://metanoia.com.br/livretes/planta-de-servico',
        program_id: riquezasProgId,
        stage: 'realizacao',
        is_featured: true,
        recommendation_reason:
          'Essencial para enxergar pontos de contato de valor com o cliente final.',
      },
      {
        title: 'Roda do Aprendizado',
        category: 'livrete',
        theme: 'Método',
        description:
          'O ciclo contínuo de reflexão, experimentação e incorporação nas organizações que aprendem.',
        duration: '16 min de leitura',
        cover_url: 'https://img.usecurling.com/p/400/550?q=circle,cycle,learning',
        link_url: 'https://metanoia.com.br/livretes/roda-do-aprendizado',
        program_id: altaPotenciaProgId,
        stage: 'experimentacao',
        is_featured: false,
        recommendation_reason: 'Para institucionalizar a cultura de aprendizado com a prática.',
      },
      {
        title: 'Ilha de Competências',
        category: 'livrete',
        theme: 'Método',
        description:
          'Como mapear, concentrar e irradiar talentos e competências críticas dentro das equipes.',
        duration: '18 min de leitura',
        cover_url: 'https://img.usecurling.com/p/400/550?q=island,lighthouse,minimal',
        link_url: 'https://metanoia.com.br/livretes/ilha-de-competencias',
        program_id: altaPotenciaProgId,
        stage: 'realizacao',
        is_featured: true,
        recommendation_reason:
          'Potencializa a autonomia e o empoderamento das lideranças em suas áreas de domínio.',
      },
      {
        title: "Princípio da Linha d'Água",
        category: 'livrete',
        theme: 'Método',
        description:
          'Livrete síntese sobre os limites de autonomia e segurança na tomada de decisões corporativas.',
        duration: '14 min de leitura',
        cover_url: 'https://img.usecurling.com/p/400/550?q=waterline,ship,ocean',
        link_url: 'https://metanoia.com.br/livretes/principio-da-linha-dagua',
        program_id: riquezasProgId,
        stage: 'escolha',
        is_featured: true,
        recommendation_reason:
          'Leitura rápida para pactuar delegações assertivas e limites de risco.',
      },
      {
        title: 'Conversa de Valor',
        category: 'livrete',
        theme: 'Método',
        description: 'Princípios fundamentais do diálogo transformador no ambiente de trabalho.',
        duration: '15 min de leitura',
        cover_url: 'https://img.usecurling.com/p/400/550?q=conversation,meeting,dialogue',
        link_url: 'https://metanoia.com.br/livretes/conversa-de-valor-metodo',
        program_id: riquezasProgId,
        stage: 'consciencia',
        is_featured: true,
        recommendation_reason: 'Para praticar a escuta acolhedora e a fala propositiva.',
      },
      // Conteúdos para temas Filosofia, Estratégia e Emblemáticos em outras mídias
      {
        title: 'Filosofia da Conversa & Presença',
        category: 'podcast',
        theme: 'Filosofia',
        description:
          'Episódio especial sobre a profundidade do encontro humano e as premissas da Prosa Metanoia.',
        duration: '35 min',
        cover_url: 'https://img.usecurling.com/p/400/400?q=podcast,philosophy,calm',
        link_url: 'https://metanoia.com.br/podcast/filosofia-conversa',
        program_id: riquezasProgId,
        stage: 'consciencia',
        is_featured: false,
        recommendation_reason: 'Reflexão existencial sobre a relação líder-liderado.',
      },
      {
        title: 'Estratégia & Região de Lucro',
        category: 'video',
        theme: 'Estratégia',
        description:
          'Como direcionar a energia da empresa para onde o valor realmente é percebido e remunerado.',
        duration: '24 min',
        cover_url: 'https://img.usecurling.com/p/600/350?q=strategy,chess,minimal',
        link_url: 'https://metanoia.com.br/videos/estrategia-regiao-lucro',
        program_id: altaPotenciaProgId,
        stage: 'realizacao',
        is_featured: true,
        recommendation_reason:
          'Conexão direta com os resultados econômicos e diferenciação no mercado.',
      },
      {
        title: 'Invictus: Liderança, Empatia e Unidade',
        category: 'filme',
        theme: 'Emblemáticos',
        description:
          'A história inspiradora de Nelson Mandela unindo uma nação fragmentada através do esporte e do perdão.',
        duration: '134 min',
        cover_url: 'https://img.usecurling.com/p/400/600?q=stadium,crowd,cinema',
        link_url: 'https://www.imdb.com/title/tt1057500/',
        program_id: altaPotenciaProgId,
        stage: 'todos',
        is_featured: true,
        why_watch:
          'Observe como um líder constrói confiança genuína mesmo com adversários históricos e inspira pelo exemplo.',
        recommendation_reason:
          'Estudo profundo sobre resiliência, liderança por valores e superação coletiva.',
      },
      {
        title: 'O Homem que Mudou o Jogo (Moneyball)',
        category: 'filme',
        theme: 'Emblemáticos',
        description:
          'Como questionar métodos tradicionais e utilizar evidências para remodelar estratégias sob escassez de recursos.',
        duration: '133 min',
        cover_url: 'https://img.usecurling.com/p/400/600?q=baseball,stadium,night',
        link_url: 'https://www.imdb.com/title/tt1210166/',
        program_id: riquezasProgId,
        stage: 'todos',
        is_featured: false,
        why_watch:
          'Excelente case sobre a coragem de romper paradigmas confortáveis para encontrar novos caminhos.',
        recommendation_reason:
          'Para líderes que precisam inovar em cenários de alta competitividade.',
      },
      {
        title: 'A Alma da Empresa & O Propósito que Mobiliza',
        category: 'audiobook',
        theme: 'Filosofia',
        description:
          'Capítulos essenciais sobre a construção do legado e do propósito inegociável nos negócios.',
        duration: '45 min',
        cover_url: 'https://img.usecurling.com/p/400/400?q=soul,audio,light',
        link_url: 'https://metanoia.com.br/audio/alma-empresa',
        program_id: altaPotenciaProgId,
        stage: 'consciencia',
        is_featured: false,
        recommendation_reason: 'Reflexão sobre a essência e o sentido maior do empreendimento.',
      },
      {
        title: 'Arquitetura Estratégica da Nova Economia',
        category: 'audiobook',
        theme: 'Estratégia',
        description:
          'Como transformar modelos de negócios tradicionais em ecossistemas ágeis e sustentáveis.',
        duration: '50 min',
        cover_url: 'https://img.usecurling.com/p/400/400?q=strategy,growth,audio',
        link_url: 'https://metanoia.com.br/audio/arquitetura-estrategica',
        program_id: riquezasProgId,
        stage: 'experimentacao',
        is_featured: false,
        recommendation_reason:
          'Para pensar o posicionamento de longo prazo com inteligência de mercado.',
      },
    ]

    for (const c of additionalContents) {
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
    // Revert opcional
  },
)
