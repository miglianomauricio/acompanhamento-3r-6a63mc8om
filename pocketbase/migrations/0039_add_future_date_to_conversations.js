migrate(
  (app) => {
    const conversations = app.findCollectionByNameOrId('conversations')
    if (!conversations.fields.getByName('future_date')) {
      conversations.fields.add(
        new DateField({
          name: 'future_date',
        }),
      )
      app.save(conversations)
    }
  },
  (app) => {
    try {
      const conversations = app.findCollectionByNameOrId('conversations')
      if (conversations.fields.getByName('future_date')) {
        conversations.fields.removeByName('future_date')
        app.save(conversations)
      }
    } catch (_) {}
  },
)
