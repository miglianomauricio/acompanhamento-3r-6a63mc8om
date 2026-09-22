migrate(
  (app) => {
    const contentsCol = app.findCollectionByNameOrId('contents')

    // 1. Normalizar temas existentes no banco: "Método" -> "Metodologia"
    try {
      app
        .db()
        .newQuery("UPDATE contents SET theme = 'Metodologia' WHERE theme = 'Método'")
        .execute()
    } catch (_) {}

    // 2. Normalizar "Emblemático" se houver algum no singular para "Emblemáticos"
    try {
      app
        .db()
        .newQuery("UPDATE contents SET theme = 'Emblemáticos' WHERE theme = 'Emblemático'")
        .execute()
    } catch (_) {}

    // Buscar programas para relacionamento opcional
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

    // Formatos solicitados: podcast, livrete, audiobook, filme, video
    const formats = ['podcast', 'livrete', 'audiobook', 'filme', 'video']

    // Estrutura solicitada pelo usuário
    const catalogByField = {
      Filosofia: [
        {
          title: 'Propósito',
          desc: 'A busca pelo propósito autêntico e a direção estratégica essencial da organização.',
        },
        {
          title: 'Nobreza',
          desc: 'Princípios de nobreza e dignidade nas relações humanas e na liderança.',
        },
        {
          title: 'Habitat',
          desc: 'Construção de ambientes estimulantes onde as pessoas florescem e prosperam.',
        },
        {
          title: 'Gestão Humanizada',
          desc: 'Liderança centrada no ser humano, empatia e compromisso mútuo.',
        },
        {
          title: 'Equipe de alto desempenho',
          desc: 'Desenvolvimento de sinergia, confiança e alta performance coletiva.',
        },
        {
          title: 'Clarear',
          desc: 'A arte de trazer clareza conceitual e eliminar ambiguidades na equipe.',
        },
        {
          title: 'A Economia ao Natural',
          desc: 'Fundamentos da economia consciente, sustentabilidade e valor compartilhado.',
        },
        {
          title: 'A arte de fazer perguntas',
          desc: 'Perguntas poderosas que despertam consciência e ampliam horizontes.',
        },
      ],
      Estratégia: [
        {
          title: 'Balanço de riquezas',
          desc: 'Mapeamento e expansão de todas as riquezas tangíveis e intangíveis do negócio.',
        },
        {
          title: 'Trama do negócio',
          desc: 'A arquitetura estratégica que conecta propósito, diferenciais e execução.',
        },
        {
          title: 'Trama Intenções',
          desc: 'Alinhamento das intenções fundamentais que movem os líderes e o negócio.',
        },
        {
          title: 'Trama Foco',
          desc: 'Foco disciplinado nas prioridades estruturantes de crescimento e solidez.',
        },
        {
          title: 'Trama Diferenciais',
          desc: 'Identificação e fortalecimento dos diferenciais únicos percebidos pelo cliente.',
        },
        {
          title: 'Trama Competências',
          desc: 'Conjunto de capacidades distintivas necessárias para sustentar a estratégia.',
        },
        {
          title: 'Lucro',
          desc: 'A região de lucro como consequência de valor genuíno gerado e sustentado.',
        },
      ],
      Metodologia: [
        {
          title: 'Conversa de valor',
          desc: 'O diálogo transformador que alinha expectativas e desenvolve talentos.',
        },
        {
          title: 'Metaprojeto',
          desc: 'Estruturação de projetos transformadores sob a metodologia Metanoia.',
        },
        {
          title: 'Operação curiosidade',
          desc: 'Investigação profunda da realidade com espírito de aprendiz e escuta ativa.',
        },
        {
          title: 'Metaprocesso',
          desc: 'Fluxos de trabalho integrados, eliminando ruídos operacionais.',
        },
        {
          title: 'Planta de serviço',
          desc: 'Mapeamento detalhado dos pontos de contato e entrega de valor ao cliente.',
        },
        {
          title: 'Roda do aprendizado',
          desc: 'Ciclo contínuo de reflexão, experimentação e consolidação de aprendizados.',
        },
        {
          title: "Princípio da linha d'água",
          desc: 'Clareza de limites de autonomia, segurança e tomada de decisão ágil.',
        },
        {
          title: 'Ilha de competências',
          desc: 'Mapeamento e desenvolvimento de centros de excelência dentro do time.',
        },
      ],
      Emblemáticos: [
        {
          title: 'Olhar Consciente',
          desc: 'Percepção lúcida da realidade, sem filtros limitantes ou pressupostos precipitados.',
        },
        {
          title: 'Olhar Apreciativo',
          desc: 'Capacidade de enxergar potenciais, forças e virtudes nas pessoas e situações.',
        },
        {
          title: 'Olhar Empático',
          desc: 'Conexão genuína com a experiência do outro, acolhendo perspectivas diversas.',
        },
      ],
    }

    // Para cada formato e campo, garantir que os conteúdos existam
    for (const fmt of formats) {
      for (const field of Object.keys(catalogByField)) {
        const titles = catalogByField[field]
        for (const item of titles) {
          let rec = null

          // Tentar encontrar registro com mesmo título e categoria
          try {
            const records = app.findRecordsByFilter(
              'contents',
              `title = "${item.title}" && category = "${fmt}"`,
              '-created',
              1,
              0,
            )
            if (records && records.length > 0) {
              rec = records[0]
            }
          } catch (_) {}

          // Se não encontrou exato por formato, tenta por título sem categoria se for apenas 1 ou atualiza o theme
          if (!rec) {
            try {
              const byTitleOnly = app.findRecordsByFilter(
                'contents',
                `title = "${item.title}"`,
                '-created',
                10,
                0,
              )
              for (const existing of byTitleOnly) {
                // Atualizar o theme para garantir que fique padronizado
                if (existing.getString('theme') !== field) {
                  existing.set('theme', field)
                  app.save(existing)
                }
                if (existing.getString('category') === fmt) {
                  rec = existing
                  break
                }
              }
            } catch (_) {}
          }

          if (rec) {
            // Atualizar theme para o canônico caso diferente
            if (rec.getString('theme') !== field) {
              rec.set('theme', field)
              app.save(rec)
            }
          } else {
            // Criar novo registro
            const newRec = new Record(contentsCol)
            newRec.set('title', item.title)
            newRec.set('category', fmt)
            newRec.set('theme', field)
            newRec.set('description', item.desc)
            newRec.set('stage', 'todos')
            newRec.set('is_featured', false)
            newRec.set(
              'program_id',
              fmt === 'filme' || fmt === 'podcast' ? riquezasProgId : altaPotenciaProgId,
            )

            // Duração estimada por formato
            if (fmt === 'livrete') newRec.set('duration', '15 min de leitura')
            else if (fmt === 'audiobook') newRec.set('duration', '30 min')
            else if (fmt === 'podcast') newRec.set('duration', '35 min')
            else if (fmt === 'video') newRec.set('duration', '20 min')
            else if (fmt === 'filme') newRec.set('duration', '90 min')

            // URL ilustrativa e capa de qualidade
            if (fmt === 'livrete') {
              newRec.set('cover_url', 'https://img.usecurling.com/p/400/550?q=book,reading,minimal')
              newRec.set('link_url', 'https://metanoia.com.br/livretes')
            } else if (fmt === 'audiobook') {
              newRec.set(
                'cover_url',
                'https://img.usecurling.com/p/400/400?q=audiobook,sound,minimal',
              )
              newRec.set('link_url', 'https://metanoia.com.br/audio')
            } else if (fmt === 'podcast') {
              newRec.set('cover_url', 'https://img.usecurling.com/p/400/400?q=podcast,mic,minimal')
              newRec.set('link_url', 'https://metanoia.com.br/podcast')
            } else if (fmt === 'video') {
              newRec.set(
                'cover_url',
                'https://img.usecurling.com/p/600/350?q=video,presentation,minimal',
              )
              newRec.set('link_url', 'https://metanoia.com.br/videos')
            } else if (fmt === 'filme') {
              newRec.set('cover_url', 'https://img.usecurling.com/p/400/600?q=cinema,movie,poster')
              newRec.set('link_url', 'https://metanoia.com.br/filmes')
              newRec.set(
                'why_watch',
                'Obra recomendada para aprofundamento da liderança e dos princípios Metanoia.',
              )
            }

            app.save(newRec)
          }
        }
      }
    }
  },
  (app) => {
    // Revert opcional
  },
)
