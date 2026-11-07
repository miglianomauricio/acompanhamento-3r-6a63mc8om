migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('educational_artifacts')
    const typeField = col.fields.getByName('type')
    if (typeField && typeField.values && !typeField.values.includes('desafio_empresa')) {
      typeField.values.push('desafio_empresa')
      typeField.maxSelect = typeField.values.length
      app.save(col)
    }
  },
  (app) => {
    const col = app.findCollectionByNameOrId('educational_artifacts')
    const typeField = col.fields.getByName('type')
    if (typeField && typeField.values && typeField.values.includes('desafio_empresa')) {
      typeField.values = typeField.values.filter((v) => v !== 'desafio_empresa')
      typeField.maxSelect = typeField.values.length
      app.save(col)
    }
  },
)
