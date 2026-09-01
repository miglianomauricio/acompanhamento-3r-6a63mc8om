migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('users')
    // Permitir que o próprio usuário atualize seu registro, que admins atualizem qualquer usuário,
    // ou que educadores atualizem usuários vinculados aos programas sob sua gestão
    users.updateRule =
      "id = @request.auth.id || @request.auth.role = 'admin' || (@request.auth.role = 'educador' && @collection.participants.user_id ?= id && @collection.educator_programs.educador_id ?= @request.auth.id && @collection.educator_programs.program_id ?= @collection.participants.program_id)"
    app.save(users)
  },
  (app) => {
    const users = app.findCollectionByNameOrId('users')
    users.updateRule = "id = @request.auth.id || @request.auth.role = 'admin'"
    app.save(users)
  },
)
