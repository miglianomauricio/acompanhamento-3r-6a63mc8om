migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('participants')
    col.deleteRule = "@request.auth.role = 'admin' || educador_id = @request.auth.id"
    app.save(col)
  },
  (app) => {
    const col = app.findCollectionByNameOrId('participants')
    col.deleteRule = "@request.auth.role = 'admin'"
    app.save(col)
  },
)
