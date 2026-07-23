migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('conversations')

    if (!col.fields.getByName('realizacoes')) {
      col.fields.add(new TextField({ name: 'realizacoes' }))
    }
    if (!col.fields.getByName('resultados')) {
      col.fields.add(new TextField({ name: 'resultados' }))
    }
    if (!col.fields.getByName('regiao_de_lucro')) {
      col.fields.add(new TextField({ name: 'regiao_de_lucro' }))
    }
    if (!col.fields.getByName('transcricao_file')) {
      col.fields.add(
        new FileField({
          name: 'transcricao_file',
          maxSelect: 1,
          maxSize: 10485760,
          mimeTypes: [
            'text/plain',
            'application/pdf',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          ],
        }),
      )
    }

    app.save(col)
  },
  (app) => {
    const col = app.findCollectionByNameOrId('conversations')
    const fieldsToRemove = ['realizacoes', 'resultados', 'regiao_de_lucro', 'transcricao_file']
    fieldsToRemove.forEach((name) => {
      if (col.fields.getByName(name)) {
        col.fields.removeByName(name)
      }
    })
    app.save(col)
  },
)
