migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId('anamnesis_sessions')
    if (!collection.fields.getByName('completed_guided')) {
      collection.fields.add(new Field({ name: 'completed_guided', type: 'bool' }))
      app.save(collection)
    }
  },
  (app) => {
    const collection = app.findCollectionByNameOrId('anamnesis_sessions')
    const field = collection.fields.getByName('completed_guided')
    if (field) {
      collection.fields.removeByName('completed_guided')
      app.save(collection)
    }
  },
)
