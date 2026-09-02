migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('discoveries')

    // Campo de data da descoberta (permite registrar datas retroativas/específicas)
    if (!col.fields.getByName('discovery_date')) {
      col.fields.add(new DateField({ name: 'discovery_date' }))
    }

    // Campo de anexo (imagem ou PDF)
    if (!col.fields.getByName('attachment')) {
      col.fields.add(
        new FileField({
          name: 'attachment',
          maxSelect: 1,
          maxSize: 10485760,
          mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf'],
          thumbs: ['400x0', '800x0'],
        }),
      )
    }

    app.save(col)

    // Backfill: descobertas existentes usam a data de criação como data da descoberta
    app
      .db()
      .newQuery('UPDATE discoveries SET discovery_date = created WHERE discovery_date IS NULL')
      .execute()

    // Índice para ordenar o histórico pela data da descoberta
    col.addIndex('idx_discoveries_participant_date', false, 'participant_id, discovery_date', '')
    app.save(col)
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('discoveries')
      col.removeIndex('idx_discoveries_participant_date')
      try {
        col.fields.removeByName('discovery_date')
      } catch (_) {}
      try {
        col.fields.removeByName('attachment')
      } catch (_) {}
      app.save(col)
    } catch (_) {}
  },
)
