migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('participants')
    col.listRule = "@request.auth.id != ''"
    col.viewRule = "@request.auth.id != ''"
    col.createRule = "@request.auth.id != ''"
    col.updateRule = "@request.auth.id != ''"
    col.deleteRule = "@request.auth.id != ''"
    app.save(col)
  },
  (app) => {
    const col = app.findCollectionByNameOrId('participants')
    col.listRule =
      "@request.auth.role = 'lider' || educador_id = @request.auth.id || @request.auth.role = 'admin'"
    col.viewRule =
      "@request.auth.role = 'lider' || educador_id = @request.auth.id || @request.auth.role = 'admin'"
    col.createRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
    col.updateRule = "@request.auth.role = 'admin' || educador_id = @request.auth.id"
    col.deleteRule = "@request.auth.role = 'admin' || educador_id = @request.auth.id"
    app.save(col)
  },
)
