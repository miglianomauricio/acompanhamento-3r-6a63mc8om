migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('participants')
    if (!col.fields.getByName('avatar')) {
      col.fields.add(
        new FileField({
          name: 'avatar',
          maxSelect: 1,
          maxSize: 5242880,
          mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
        }),
      )
    }
    app.save(col)

    const programsCol = app.findCollectionByNameOrId('programs')
    try {
      app.findFirstRecordByData('programs', 'name', 'Sing.')
    } catch (_) {
      var record = new Record(programsCol)
      record.set('name', 'Sing.')
      app.save(record)
    }
  },
  (app) => {
    const col = app.findCollectionByNameOrId('participants')
    if (col.fields.getByName('avatar')) {
      col.fields.removeByName('avatar')
    }
    app.save(col)

    try {
      var record = app.findFirstRecordByData('programs', 'name', 'Sing.')
      app.delete(record)
    } catch (_) {}
  },
)
