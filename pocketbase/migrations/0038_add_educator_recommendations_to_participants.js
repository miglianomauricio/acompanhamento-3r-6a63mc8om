migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('participants')
    if (!col.fields.getByName('educador_recommendations')) {
      col.fields.add(
        new TextField({
          name: 'educador_recommendations',
          required: false,
        }),
      )
      app.save(col)
    }
  },
  (app) => {
    const col = app.findCollectionByNameOrId('participants')
    if (col.fields.getByName('educador_recommendations')) {
      col.fields.removeByName('educador_recommendations')
      app.save(col)
    }
  },
)
