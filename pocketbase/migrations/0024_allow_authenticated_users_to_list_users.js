migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('users')
    col.listRule = "@request.auth.id != ''"
    col.viewRule = "@request.auth.id != ''"
    app.save(col)
  },
  (app) => {
    const col = app.findCollectionByNameOrId('users')
    col.listRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'lider' || id = @request.auth.id"
    col.viewRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'lider' || id = @request.auth.id"
    app.save(col)
  },
)
