migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('users')
    // manageRule concede permissões administrativas em coleções auth do PocketBase:
    // permite atualizar diretamente o campo 'email' sem exigir envio de e-mail de confirmação / token de troca,
    // e permite aos educadores gerenciar as contas de clientes participantes.
    users.manageRule =
      "@request.auth.role = 'admin' || (@request.auth.role = 'educador' && role = 'participante')"
    app.save(users)
  },
  (app) => {
    const users = app.findCollectionByNameOrId('users')
    users.manageRule = null
    app.save(users)
  },
)
