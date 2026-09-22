migrate(
  (app) => {
    // Lista canônica com case oficial do usuário
    const canonicalMetodologia = [
      { lower: 'conversa de valor', canonical: 'Conversa de valor' },
      { lower: 'metaprojeto', canonical: 'Metaprojeto' },
      { lower: 'operação curiosidade', canonical: 'Operação curiosidade' },
      { lower: 'metaprocesso', canonical: 'Metaprocesso' },
      { lower: 'planta de serviço', canonical: 'Planta de serviço' },
      { lower: 'roda do aprendizado', canonical: 'Roda do aprendizado' },
      { lower: "princípio da linha d'água", canonical: "Princípio da linha d'água" },
      { lower: 'ilha de competências', canonical: 'Ilha de competências' },
    ]

    const formats = ['podcast', 'livrete', 'audiobook', 'filme', 'video']

    for (const fmt of formats) {
      for (const item of canonicalMetodologia) {
        try {
          // Buscar todos os registros correspondentes case-insensitive
          const records = app.findRecordsByFilter(
            'contents',
            `category = "${fmt}" && (theme = "Metodologia" || theme = "Método")`,
            '-created',
            50,
            0,
          )
          const matches = records.filter(
            (r) => r.getString('title').trim().toLowerCase() === item.lower,
          )

          if (matches.length > 1) {
            // Se houver duplicatas geradas pela diferença de maiúscula/minúscula (ex: "Conversa de Valor" vs "Conversa de valor"), manter 1 e unificar o title para o canonical
            const keep = matches[0]
            keep.set('title', item.canonical)
            keep.set('theme', 'Metodologia')
            app.save(keep)

            for (let i = 1; i < matches.length; i++) {
              const toDelete = matches[i]
              // Atualizar eventuais referências em content_access e participant_deepen_contents antes de excluir
              try {
                app
                  .db()
                  .newQuery(
                    'UPDATE content_access SET content_id = {:keepId} WHERE content_id = {:oldId}',
                  )
                  .bind({ keepId: keep.id, oldId: toDelete.id })
                  .execute()
                app
                  .db()
                  .newQuery(
                    'UPDATE participant_deepen_contents SET content_id = {:keepId} WHERE content_id = {:oldId}',
                  )
                  .bind({ keepId: keep.id, oldId: toDelete.id })
                  .execute()
                app.delete(toDelete)
              } catch (_) {}
            }
          } else if (matches.length === 1) {
            matches[0].set('title', item.canonical)
            matches[0].set('theme', 'Metodologia')
            app.save(matches[0])
          }
        } catch (_) {}
      }
    }
  },
  (app) => {},
)
