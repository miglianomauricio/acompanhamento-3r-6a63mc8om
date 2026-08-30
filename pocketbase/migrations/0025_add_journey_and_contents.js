migrate(
  (app) => {
    // 1. Atualizar role em users para suportar 'participante'
    const users = app.findCollectionByNameOrId('users')
    if (users.fields.getByName('role')) {
      users.fields.removeByName('role')
    }
    users.fields.add(
      new SelectField({
        name: 'role',
        values: ['educador', 'lider', 'admin', 'participante'],
        maxSelect: 1,
      }),
    )
    app.save(users)

    // 2. Adicionar user_id em participants
    const participants = app.findCollectionByNameOrId('participants')
    if (!participants.fields.getByName('user_id')) {
      participants.fields.add(
        new RelationField({
          name: 'user_id',
          collectionId: '_pb_users_auth_',
          maxSelect: 1,
          cascadeDelete: false,
        }),
      )
    }
    // Atualizar regras de participants:
    // list/view: admin/lider/educador ou se user_id for o autenticado
    participants.listRule =
      "@request.auth.id != '' && (@request.auth.role = 'admin' || @request.auth.role = 'lider' || @request.auth.role = 'educador' || user_id = @request.auth.id || email = @request.auth.email)"
    participants.viewRule =
      "@request.auth.id != '' && (@request.auth.role = 'admin' || @request.auth.role = 'lider' || @request.auth.role = 'educador' || user_id = @request.auth.id || email = @request.auth.email)"
    app.save(participants)

    // 3. Atualizar regras de conversations para permitir visualização pelo participante dono
    const convs = app.findCollectionByNameOrId('conversations')
    convs.listRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'lider' || (@request.auth.role = 'educador' && @collection.educator_programs.educador_id ?= @request.auth.id && @collection.educator_programs.program_id ?= participant_id.program_id) || (@request.auth.role = 'participante' && (participant_id.user_id = @request.auth.id || participant_id.email = @request.auth.email))"
    convs.viewRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'lider' || (@request.auth.role = 'educador' && @collection.educator_programs.educador_id ?= @request.auth.id && @collection.educator_programs.program_id ?= participant_id.program_id) || (@request.auth.role = 'participante' && (participant_id.user_id = @request.auth.id || participant_id.email = @request.auth.email))"
    app.save(convs)

    // 4. Atualizar compromissos (status e regras de acesso/atualização pelo participante)
    const comms = app.findCollectionByNameOrId('commitments')
    if (comms.fields.getByName('status')) {
      comms.fields.removeByName('status')
    }
    comms.fields.add(
      new SelectField({
        name: 'status',
        values: ['agendado', 'em_andamento', 'realizado', 'cancelado'],
        maxSelect: 1,
      }),
    )
    if (!comms.fields.getByName('origin_type')) {
      comms.fields.add(
        new SelectField({
          name: 'origin_type',
          values: ['conversa', 'encontro', 'outro'],
          maxSelect: 1,
        }),
      )
    }

    comms.listRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'lider' || @request.auth.role = 'educador' || (@request.auth.role = 'participante' && (participant_id.user_id = @request.auth.id || participant_id.email = @request.auth.email))"
    comms.viewRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'lider' || @request.auth.role = 'educador' || (@request.auth.role = 'participante' && (participant_id.user_id = @request.auth.id || participant_id.email = @request.auth.email))"
    comms.updateRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'lider' || @request.auth.role = 'educador' || (@request.auth.role = 'participante' && (participant_id.user_id = @request.auth.id || participant_id.email = @request.auth.email))"
    app.save(comms)

    // 5. Criar coleção contents ("Para Aprofundar")
    const programsCol = app.findCollectionByNameOrId('programs')
    const contents = new Collection({
      name: 'contents',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule:
        "@request.auth.role = 'admin' || @request.auth.role = 'educador' || @request.auth.role = 'lider'",
      updateRule:
        "@request.auth.role = 'admin' || @request.auth.role = 'educador' || @request.auth.role = 'lider'",
      deleteRule:
        "@request.auth.role = 'admin' || @request.auth.role = 'educador' || @request.auth.role = 'lider'",
      fields: [
        { name: 'title', type: 'text', required: true },
        {
          name: 'category',
          type: 'select',
          values: ['livrete', 'audiobook', 'podcast', 'video', 'filme'],
          maxSelect: 1,
          required: true,
        },
        { name: 'description', type: 'text' },
        {
          name: 'cover_image',
          type: 'file',
          maxSelect: 1,
          mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
        },
        { name: 'cover_url', type: 'text' },
        { name: 'link_url', type: 'text' },
        { name: 'audio_file', type: 'file', maxSelect: 1 },
        { name: 'duration', type: 'text' },
        { name: 'theme', type: 'text' },
        { name: 'why_watch', type: 'text' },
        {
          name: 'program_id',
          type: 'relation',
          collectionId: programsCol.id,
          maxSelect: 1,
        },
        {
          name: 'stage',
          type: 'select',
          values: [
            'todos',
            'sem_aplicacao',
            'consciencia',
            'escolha',
            'experimentacao',
            'realizacao',
            'impacto',
            'evidencia',
            'expansao',
          ],
          maxSelect: 1,
        },
        { name: 'is_featured', type: 'bool' },
        { name: 'recommendation_reason', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
    })
    app.save(contents)
  },
  (app) => {
    try {
      const contents = app.findCollectionByNameOrId('contents')
      app.delete(contents)
    } catch (_) {}

    const users = app.findCollectionByNameOrId('users')
    if (users.fields.getByName('role')) {
      users.fields.removeByName('role')
    }
    users.fields.add(
      new SelectField({
        name: 'role',
        values: ['educador', 'lider', 'admin'],
        maxSelect: 1,
      }),
    )
    app.save(users)

    const participants = app.findCollectionByNameOrId('participants')
    if (participants.fields.getByName('user_id')) {
      participants.fields.removeByName('user_id')
    }
    participants.listRule = "@request.auth.id != ''"
    participants.viewRule = "@request.auth.id != ''"
    app.save(participants)
  },
)
