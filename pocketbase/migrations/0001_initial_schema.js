migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('users')
    users.fields.add(
      new SelectField({ name: 'role', values: ['educador', 'lider', 'admin'], maxSelect: 1 }),
    )
    users.fields.add(new TextField({ name: 'company_id' }))
    app.save(users)

    const programs = new Collection({
      name: 'programs',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.role = 'admin'",
      updateRule: "@request.auth.role = 'admin'",
      deleteRule: "@request.auth.role = 'admin'",
      fields: [
        { name: 'name', type: 'text', required: true },
        { name: 'description', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
    })
    app.save(programs)

    const participants = new Collection({
      name: 'participants',
      type: 'base',
      listRule:
        "@request.auth.role = 'lider' || educador_id = @request.auth.id || @request.auth.role = 'admin'",
      viewRule:
        "@request.auth.role = 'lider' || educador_id = @request.auth.id || @request.auth.role = 'admin'",
      createRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
      updateRule: "@request.auth.role = 'admin' || educador_id = @request.auth.id",
      deleteRule: "@request.auth.role = 'admin'",
      fields: [
        { name: 'name', type: 'text', required: true },
        { name: 'company', type: 'text' },
        { name: 'role', type: 'text' },
        { name: 'program_id', type: 'relation', collectionId: programs.id, maxSelect: 1 },
        { name: 'team', type: 'text' },
        {
          name: 'educador_id',
          type: 'relation',
          collectionId: users.id,
          maxSelect: 1,
          required: true,
        },
        { name: 'status', type: 'select', values: ['ativo', 'concluido', 'pausado'], maxSelect: 1 },
        { name: 'periodicity_days', type: 'number' },
        { name: 'next_date', type: 'date' },
        { name: 'goals', type: 'text' },
        {
          name: 'stage',
          type: 'select',
          values: [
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
        { name: 'vector', type: 'vector', dimensions: 1536 },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
    })
    app.save(participants)

    const conversations = new Collection({
      name: 'conversations',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        {
          name: 'participant_id',
          type: 'relation',
          collectionId: participants.id,
          maxSelect: 1,
          required: true,
        },
        { name: 'date', type: 'date' },
        { name: 'duration', type: 'number' },
        {
          name: 'format',
          type: 'select',
          values: ['presencial', 'video', 'telefone'],
          maxSelect: 1,
        },
        { name: 'synthesis', type: 'text' },
        { name: 'consciencia', type: 'text' },
        { name: 'escolha', type: 'text' },
        { name: 'realizacao', type: 'text' },
        { name: 'impacto', type: 'text' },
        { name: 'continuidade', type: 'text' },
        { name: 'is_draft', type: 'bool' },
        { name: 'confidential_notes', type: 'text' },
        { name: 'is_authorized', type: 'bool' },
        { name: 'vector', type: 'vector', dimensions: 1536 },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
    })
    app.save(conversations)

    const commitments = new Collection({
      name: 'commitments',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        {
          name: 'participant_id',
          type: 'relation',
          collectionId: participants.id,
          maxSelect: 1,
          required: true,
        },
        { name: 'conversation_id', type: 'relation', collectionId: conversations.id, maxSelect: 1 },
        { name: 'description', type: 'text', required: true },
        { name: 'deadline', type: 'date' },
        {
          name: 'status',
          type: 'select',
          values: ['pendente', 'em_andamento', 'realizado', 'adiado', 'abandonado'],
          maxSelect: 1,
        },
        { name: 'result_expected', type: 'text' },
        { name: 'completion_date', type: 'date' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
    })
    app.save(commitments)
  },
  (app) => {
    app.delete(app.findCollectionByNameOrId('commitments'))
    app.delete(app.findCollectionByNameOrId('conversations'))
    app.delete(app.findCollectionByNameOrId('participants'))
    app.delete(app.findCollectionByNameOrId('programs'))

    const users = app.findCollectionByNameOrId('users')
    users.fields.removeByName('role')
    users.fields.removeByName('company_id')
    app.save(users)
  },
)
