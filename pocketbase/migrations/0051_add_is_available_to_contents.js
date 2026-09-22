migrate(
  (app) => {
    const contentsCol = app.findCollectionByNameOrId('contents')
    if (!contentsCol.fields.getByName('is_available')) {
      contentsCol.fields.add(
        new BoolField({
          name: 'is_available',
          required: false,
        }),
      )
      app.save(contentsCol)
    }

    // Inicializar registros existentes como disponíveis (is_available = true)
    try {
      app
        .db()
        .newQuery(
          'UPDATE contents SET is_available = 1 WHERE is_available IS NULL OR is_available = 0',
        )
        .execute()
    } catch (_) {}
  },
  (app) => {
    try {
      const contentsCol = app.findCollectionByNameOrId('contents')
      const field = contentsCol.fields.getByName('is_available')
      if (field) {
        contentsCol.fields.removeByName('is_available')
        app.save(contentsCol)
      }
    } catch (_) {}
  },
)
