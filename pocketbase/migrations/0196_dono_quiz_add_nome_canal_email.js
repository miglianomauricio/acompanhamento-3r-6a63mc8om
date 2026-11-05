// Adiciona o campo `nome` e expande `canal_contato` na coleção dono_quiz_participations.
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('dono_quiz_participations')
    if (!col.fields.getByName('nome')) {
      col.fields.add(
        new TextField({
          name: 'nome',
          required: false,
        }),
      )
    }
    const canal = col.fields.getByName('canal_contato')
    if (canal && canal.values) {
      if (canal.values.indexOf('email') === -1) {
        canal.values.push('email')
      }
    }
    app.save(col)
  },
  (app) => {
    const col = app.findCollectionByNameOrId('dono_quiz_participations')
    const f = col.fields.getByName('nome')
    if (f) {
      col.fields.removeByName('nome')
      app.save(col)
    }
  },
)
