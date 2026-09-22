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

    const moreContents = [
      // Podcasts
      {
        title: 'Podcast: A Arte do Alinhamento Estratégico',
        category: 'podcast',
        theme: 'Estratégia',
        description:
          'Conversa prática sobre como alinhar visão executiva, prioridades e metas de expansão.',
        duration: '38 min',
        cover_url: 'https://img.usecurling.com/p/400/400?q=podcast,mic,strategy',
        link_url: 'https://metanoia.com.br/podcast/alinhamento-estrategico',
        program_id: altaPotenciaProgId,
        stage: 'escolha',
        is_featured: false,
        recommendation_reason:
          'Para líderes conectarem estratégia aos rituais de conversa periódica.',
      },
      {
        title: 'Podcast: Diálogos Emblemáticos da Liderança',
        category: 'podcast',
        theme: 'Emblemáticos',
        description:
          'Episódio comentando casos reais e histórias clássicas de liderança sob tensão.',
        duration: '45 min',
        cover_url: 'https://img.usecurling.com/p/400/400?q=podcast,history,leadership',
        link_url: 'https://metanoia.com.br/podcast/dialogos-emblematicos',
        program_id: riquezasProgId,
        stage: 'todos',
        is_featured: false,
        recommendation_reason: 'Inspiração através de casos práticos e históricos.',
      },
      {
        title: 'Podcast: Método Prosa na Prática',
        category: 'podcast',
        theme: 'Método',
        description:
          'Debate aprofundado sobre os 4 verbos da Prosa: Revelação, Significado, Experimentação e Incorporação.',
        duration: '32 min',
        cover_url: 'https://img.usecurling.com/p/400/400?q=microphone,studio,dialogue',
        link_url: 'https://metanoia.com.br/podcast/metodo-prosa',
        program_id: riquezasProgId,
        stage: 'consciencia',
        is_featured: true,
        recommendation_reason: 'Para assimilar o fluxo de escuta e perguntas da metodologia.',
      },
      // Vídeos
      {
        title: 'Vídeo: Filosofia Metanoia & A Alma do Negócio',
        category: 'video',
        theme: 'Filosofia',
        description:
          'Vídeo-ensaio sobre os fundamentos filosóficos que regem as organizações com alma.',
        duration: '21 min',
        cover_url: 'https://img.usecurling.com/p/600/350?q=philosophy,lecture,business',
        link_url: 'https://metanoia.com.br/videos/filosofia-metanoia',
        program_id: altaPotenciaProgId,
        stage: 'consciencia',
        is_featured: false,
        recommendation_reason:
          'Alinhamento essencial sobre valores e intencionalidade corporativa.',
      },
      {
        title: 'Vídeo: Análise Emblemática — Decisões de Alto Risco',
        category: 'video',
        theme: 'Emblemáticos',
        description:
          'Estudo de caso visual sobre momentos históricos em que líderes tiveram que decidir sem precedentes.',
        duration: '26 min',
        cover_url: 'https://img.usecurling.com/p/600/350?q=leadership,documentary,cinema',
        link_url: 'https://metanoia.com.br/videos/decisoes-alto-risco',
        program_id: riquezasProgId,
        stage: 'todos',
        is_featured: false,
        recommendation_reason: 'Desenvolve coragem e clareza para tomadas de decisão complexas.',
      },
      // Audiobooks
      {
        title: 'Audiobook: Método de Execução & 3R',
        category: 'audiobook',
        theme: 'Método',
        description:
          'Capítulos dedicados à metodologia de Realizações, Resultados e Região de Lucro.',
        duration: '35 min',
        cover_url: 'https://img.usecurling.com/p/400/400?q=audiobook,method,chart',
        link_url: 'https://metanoia.com.br/audio/metodo-execucao-3r',
        program_id: riquezasProgId,
        stage: 'realizacao',
        is_featured: true,
        recommendation_reason:
          'Para audição durante deslocamentos, fixando a disciplina de resultados.',
      },
      {
        title: 'Audiobook: Biografias Emblemáticas de Grandes Construtores',
        category: 'audiobook',
        theme: 'Emblemáticos',
        description:
          'A trajetória e as lições de gestores e educadores que deixaram legados perenes.',
        duration: '52 min',
        cover_url: 'https://img.usecurling.com/p/400/400?q=audiobook,history,portrait',
        link_url: 'https://metanoia.com.br/audio/biografias-emblematicas',
        program_id: altaPotenciaProgId,
        stage: 'todos',
        is_featured: false,
        recommendation_reason: 'Lições de tenacidade e visão sistêmica.',
      },
      // Filmes
      {
        title: 'O Jogo da Imitação: O Método Matemático e a Resolução de Problemas',
        category: 'filme',
        theme: 'Método',
        description:
          'Alan Turing e a equipe de Bletchley Park revolucionando a criptografia através do raciocínio lógico e método de testes contínuos.',
        duration: '114 min',
        cover_url: 'https://img.usecurling.com/p/400/600?q=enigma,code,cinema',
        link_url: 'https://www.imdb.com/title/tt2084970/',
        program_id: riquezasProgId,
        stage: 'todos',
        is_featured: false,
        why_watch: 'Como a persistência metodológica e a confiança na lógica superam a incerteza.',
        recommendation_reason:
          'Uma reflexão sobre disciplina analítica, cooperação técnica e propósito inegociável.',
      },
      {
        title: 'A Rede Social: Estratégia de Escala e Disrupção',
        category: 'filme',
        theme: 'Estratégia',
        description:
          'A construção voraz de uma das maiores plataformas digitais do mundo e as tensões entre produto, expansão e relacionamentos.',
        duration: '120 min',
        cover_url: 'https://img.usecurling.com/p/400/600?q=coding,technology,cinema',
        link_url: 'https://www.imdb.com/title/tt1285016/',
        program_id: altaPotenciaProgId,
        stage: 'todos',
        is_featured: false,
        why_watch:
          'Analise os trade-offs entre foco operacional inflexível e manutenção de laços de confiança.',
        recommendation_reason:
          'Para debater visão estratégica, velocidade de execução e ética nas relações.',
      },
      {
        title: 'Sociedade dos Poetas Mortos: Filosofia, Vocação e Autonomia',
        category: 'filme',
        theme: 'Filosofia',
        description:
          'O professor John Keating inspira seus alunos a pensarem por si mesmos e buscarem um propósito autêntico de vida.',
        duration: '128 min',
        cover_url: 'https://img.usecurling.com/p/400/600?q=classroom,vintage,cinema',
        link_url: 'https://www.imdb.com/title/tt0097165/',
        program_id: riquezasProgId,
        stage: 'todos',
        is_featured: false,
        why_watch:
          'Reflexão atemporal sobre o papel do educador como provocador de consciência e coragem.',
        recommendation_reason:
          'Inspirador para educadores e líderes na arte de despertar potencial humano.',
      },
    ]

    for (const c of moreContents) {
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
  (app) => {},
)
