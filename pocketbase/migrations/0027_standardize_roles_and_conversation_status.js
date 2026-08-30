migrate(
  (app) => {
    // 1. Converter todos os usuários com role = 'lider' para role = 'participante'
    app.db().newQuery("UPDATE users SET role = 'participante' WHERE role = 'lider'").execute()

    // 2. Atualizar o select de roles em 'users' para apenas ['educador', 'admin', 'participante']
    const users = app.findCollectionByNameOrId('users')
    if (users.fields.getByName('role')) {
      users.fields.removeByName('role')
    }
    users.fields.add(
      new SelectField({
        name: 'role',
        values: ['educador', 'admin', 'participante'],
        maxSelect: 1,
      }),
    )
    // Atualizar regras da coleção users para remover 'lider'
    users.updateRule = "id = @request.auth.id || @request.auth.role = 'admin'"
    app.save(users)

    // 3. Adicionar campo 'status' em 'conversations' (valores: 'realizada', 'agendada')
    const convs = app.findCollectionByNameOrId('conversations')
    if (convs.fields.getByName('status')) {
      convs.fields.removeByName('status')
    }
    convs.fields.add(
      new SelectField({
        name: 'status',
        values: ['realizada', 'agendada'],
        maxSelect: 1,
      }),
    )
    // Atualizar conversas existentes para terem status = 'realizada'
    app.save(convs)
    app
      .db()
      .newQuery("UPDATE conversations SET status = 'realizada' WHERE status IS NULL OR status = ''")
      .execute()

    // 4. Atualizar regras de acesso em conversations removendo 'lider'
    convs.listRule =
      "@request.auth.role = 'admin' || (@request.auth.role = 'educador' && @collection.educator_programs.educador_id ?= @request.auth.id && @collection.educator_programs.program_id ?= participant_id.program_id) || (@request.auth.role = 'participante' && (participant_id.user_id = @request.auth.id || participant_id.email = @request.auth.email))"
    convs.viewRule =
      "@request.auth.role = 'admin' || (@request.auth.role = 'educador' && @collection.educator_programs.educador_id ?= @request.auth.id && @collection.educator_programs.program_id ?= participant_id.program_id) || (@request.auth.role = 'participante' && (participant_id.user_id = @request.auth.id || participant_id.email = @request.auth.email))"
    convs.createRule =
      "@request.auth.role = 'admin' || (@request.auth.role = 'educador' && @collection.educator_programs.educador_id ?= @request.auth.id && @collection.educator_programs.program_id ?= participant_id.program_id)"
    convs.updateRule =
      "@request.auth.role = 'admin' || (@request.auth.role = 'educador' && @collection.educator_programs.educador_id ?= @request.auth.id && @collection.educator_programs.program_id ?= participant_id.program_id)"
    convs.deleteRule =
      "@request.auth.role = 'admin' || (@request.auth.role = 'educador' && @collection.educator_programs.educador_id ?= @request.auth.id && @collection.educator_programs.program_id ?= participant_id.program_id)"
    app.save(convs)

    // 5. Atualizar regras de acesso em participants removendo 'lider'
    const participants = app.findCollectionByNameOrId('participants')
    participants.listRule =
      "@request.auth.id != '' && (@request.auth.role = 'admin' || @request.auth.role = 'educador' || user_id = @request.auth.id || email = @request.auth.email)"
    participants.viewRule =
      "@request.auth.id != '' && (@request.auth.role = 'admin' || @request.auth.role = 'educador' || user_id = @request.auth.id || email = @request.auth.email)"
    participants.createRule =
      "@request.auth.role = 'admin' || (@request.auth.role = 'educador' && @collection.educator_programs.educador_id ?= @request.auth.id && @collection.educator_programs.program_id ?= program_id)"
    participants.updateRule =
      "@request.auth.role = 'admin' || (@request.auth.role = 'educador' && @collection.educator_programs.educador_id ?= @request.auth.id && @collection.educator_programs.program_id ?= program_id)"
    participants.deleteRule =
      "@request.auth.role = 'admin' || (@request.auth.role = 'educador' && @collection.educator_programs.educador_id ?= @request.auth.id && @collection.educator_programs.program_id ?= program_id)"
    app.save(participants)

    // 6. Atualizar regras de acesso em commitments removendo 'lider'
    const comms = app.findCollectionByNameOrId('commitments')
    comms.listRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'educador' || (@request.auth.role = 'participante' && (participant_id.user_id = @request.auth.id || participant_id.email = @request.auth.email))"
    comms.viewRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'educador' || (@request.auth.role = 'participante' && (participant_id.user_id = @request.auth.id || participant_id.email = @request.auth.email))"
    comms.updateRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'educador' || (@request.auth.role = 'participante' && (participant_id.user_id = @request.auth.id || participant_id.email = @request.auth.email))"
    app.save(comms)

    // 7. Atualizar regras de acesso em contents removendo 'lider'
    const contents = app.findCollectionByNameOrId('contents')
    contents.createRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
    contents.updateRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
    contents.deleteRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
    app.save(contents)
  },
  (app) => {
    // Reverter
    try {
      const convs = app.findCollectionByNameOrId('conversations')
      if (convs.fields.getByName('status')) {
        convs.fields.removeByName('status')
      }
      app.save(convs)
    } catch (_) {}
  },
)
