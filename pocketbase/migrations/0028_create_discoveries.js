migrate(
  (app) => {
    const participants = app.findCollectionByNameOrId('participants')

    const discoveries = new Collection({
      name: 'discoveries',
      type: 'base',
      listRule:
        "@request.auth.role = 'admin' || @request.auth.role = 'educador' || (@request.auth.role = 'participante' && (participant_id.user_id = @request.auth.id || participant_id.email = @request.auth.email))",
      viewRule:
        "@request.auth.role = 'admin' || @request.auth.role = 'educador' || (@request.auth.role = 'participante' && (participant_id.user_id = @request.auth.id || participant_id.email = @request.auth.email))",
      createRule:
        "@request.auth.role = 'admin' || (@request.auth.role = 'educador' && @collection.educator_programs.educador_id ?= @request.auth.id && @collection.educator_programs.program_id ?= participant_id.program_id)",
      updateRule:
        "@request.auth.role = 'admin' || (@request.auth.role = 'educador' && @collection.educator_programs.educador_id ?= @request.auth.id && @collection.educator_programs.program_id ?= participant_id.program_id)",
      deleteRule:
        "@request.auth.role = 'admin' || (@request.auth.role = 'educador' && @collection.educator_programs.educador_id ?= @request.auth.id && @collection.educator_programs.program_id ?= participant_id.program_id)",
      fields: [
        {
          name: 'participant_id',
          type: 'relation',
          collectionId: participants.id,
          maxSelect: 1,
          required: true,
        },
        { name: 'personal_history', type: 'text' },
        { name: 'company_name', type: 'text' },
        { name: 'company_business', type: 'text' },
        { name: 'company_challenge', type: 'text' },
        { name: 'personal_challenge', type: 'text' },
        { name: 'indispensable', type: 'text' },
        { name: 'desires', type: 'text' },
        { name: 'health_restrictions', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_discoveries_participant_created ON discoveries (participant_id, created DESC)',
      ],
    })

    app.save(discoveries)
  },
  (app) => {
    try {
      const discoveries = app.findCollectionByNameOrId('discoveries')
      app.delete(discoveries)
    } catch (_) {}
  },
)
