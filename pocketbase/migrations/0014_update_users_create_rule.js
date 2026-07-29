migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('users')
    col.createRule = "@request.auth.role = 'admin'"
    app.save(col)
  },
  (app) => {
    const col = app.findCollectionByNameOrId('users')
    col.createRule = "@request.auth.role = 'admin' || @request.auth.role = 'lider'"
    app.save(col)
  },
)
