migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('users')

    if (!col.fields.getByName('celular')) {
      col.fields.add(new TextField({ name: 'celular' }))
    }

    col.deleteRule = "id = @request.auth.id || @request.auth.role = 'admin'"

    app.save(col)
  },
  (app) => {
    const col = app.findCollectionByNameOrId('users')

    if (col.fields.getByName('celular')) {
      col.fields.removeByName('celular')
    }

    col.deleteRule = 'id = @request.auth.id'

    app.save(col)
  },
)
