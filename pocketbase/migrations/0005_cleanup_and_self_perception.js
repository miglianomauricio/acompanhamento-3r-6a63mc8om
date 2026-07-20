migrate(
  (app) => {
    // 1. Remove "Cultura em Movimento" program
    try {
      const program = app.findFirstRecordByData('programs', 'name', 'Cultura em Movimento')
      app.delete(program)
    } catch (_) {}

    // 2. Add self_perception_index field to conversations
    const conversations = app.findCollectionByNameOrId('conversations')
    if (!conversations.fields.getByName('self_perception_index')) {
      conversations.fields.add(
        new NumberField({ name: 'self_perception_index', min: 0, max: 10, onlyInt: true }),
      )
      app.save(conversations)
    }
  },
  (app) => {
    // Revert: re-create program and remove field
    const programsCol = app.findCollectionByNameOrId('programs')
    try {
      app.findFirstRecordByData('programs', 'name', 'Cultura em Movimento')
    } catch (_) {
      const record = new Record(programsCol)
      record.set('name', 'Cultura em Movimento')
      app.save(record)
    }

    const conversations = app.findCollectionByNameOrId('conversations')
    if (conversations.fields.getByName('self_perception_index')) {
      conversations.fields.removeByName('self_perception_index')
      app.save(conversations)
    }
  },
)
