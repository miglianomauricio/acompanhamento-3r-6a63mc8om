migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('users')
    col.listRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'lider' || id = @request.auth.id"
    col.viewRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'lider' || id = @request.auth.id"
    col.createRule = "@request.auth.role = 'admin' || @request.auth.role = 'lider'"
    app.save(col)
  },
  (app) => {
    const col = app.findCollectionByNameOrId('users')
    col.listRule = 'id = @request.auth.id'
    col.viewRule = 'id = @request.auth.id'
    col.createRule = ''
    app.save(col)
  },
)
