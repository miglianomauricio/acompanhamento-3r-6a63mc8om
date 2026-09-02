migrate(
  (app) => {
    // 1. participants: permitir que educador crie, atualize e delete participantes de qualquer programa
    const participants = app.findCollectionByNameOrId('participants')
    participants.listRule = "@request.auth.id != ''"
    participants.viewRule = "@request.auth.id != ''"
    participants.createRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
    participants.updateRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
    participants.deleteRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
    app.save(participants)

    // 2. users: permitir que educador crie, atualize e delete usuários com role='participante'
    const users = app.findCollectionByNameOrId('users')
    users.createRule =
      "@request.auth.role = 'admin' || (@request.auth.role = 'educador' && @request.body.role = 'participante')"
    users.updateRule =
      "id = @request.auth.id || @request.auth.role = 'admin' || (@request.auth.role = 'educador' && role = 'participante')"
    users.deleteRule =
      "id = @request.auth.id || @request.auth.role = 'admin' || (@request.auth.role = 'educador' && role = 'participante')"
    app.save(users)
  },
  (app) => {
    const participants = app.findCollectionByNameOrId('participants')
    participants.listRule = "@request.auth.id != ''"
    participants.viewRule = "@request.auth.id != ''"
    participants.createRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'lider' || (@request.auth.role = 'educador' && @collection.educator_programs.educador_id ?= @request.auth.id && @collection.educator_programs.program_id ?= program_id)"
    participants.updateRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'lider' || (@request.auth.role = 'educador' && @collection.educator_programs.educador_id ?= @request.auth.id && @collection.educator_programs.program_id ?= program_id)"
    participants.deleteRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'lider' || (@request.auth.role = 'educador' && @collection.educator_programs.educador_id ?= @request.auth.id && @collection.educator_programs.program_id ?= program_id)"
    app.save(participants)

    const users = app.findCollectionByNameOrId('users')
    users.createRule = "@request.auth.role = 'admin'"
    users.updateRule =
      "id = @request.auth.id || @request.auth.role = 'admin' || (@request.auth.role = 'educador' && @collection.participants.user_id ?= id && @collection.educator_programs.educador_id ?= @request.auth.id && @collection.educator_programs.program_id ?= @collection.participants.program_id)"
    users.deleteRule = "id = @request.auth.id || @request.auth.role = 'admin'"
    app.save(users)
  },
)
