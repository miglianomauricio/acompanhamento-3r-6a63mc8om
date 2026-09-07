migrate(
  (app) => {
    const participantsCol = app.findCollectionByNameOrId('participants')
    const contentsCol = app.findCollectionByNameOrId('contents')

    const contentAccess = new Collection({
      name: 'content_access',
      type: 'base',
      listRule:
        "@request.auth.id != '' && (@request.auth.role = 'admin' || @request.auth.role = 'educador' || @request.auth.role = 'lider' || participant_id.user_id = @request.auth.id || participant_id.email = @request.auth.email)",
      viewRule:
        "@request.auth.id != '' && (@request.auth.role = 'admin' || @request.auth.role = 'educador' || @request.auth.role = 'lider' || participant_id.user_id = @request.auth.id || participant_id.email = @request.auth.email)",
      createRule:
        "@request.auth.id != '' && (@request.auth.role = 'admin' || @request.auth.role = 'educador' || @request.auth.role = 'lider' || participant_id.user_id = @request.auth.id || participant_id.email = @request.auth.email)",
      updateRule:
        "@request.auth.id != '' && (@request.auth.role = 'admin' || @request.auth.role = 'educador' || @request.auth.role = 'lider' || participant_id.user_id = @request.auth.id || participant_id.email = @request.auth.email)",
      deleteRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
      fields: [
        {
          name: 'participant_id',
          type: 'relation',
          collectionId: participantsCol.id,
          required: true,
          maxSelect: 1,
          cascadeDelete: true,
        },
        {
          name: 'content_id',
          type: 'relation',
          collectionId: contentsCol.id,
          required: true,
          maxSelect: 1,
          cascadeDelete: true,
        },
        {
          name: 'accessed_at',
          type: 'date',
          required: false,
        },
        {
          name: 'created',
          type: 'autodate',
          onCreate: true,
          onUpdate: false,
        },
        {
          name: 'updated',
          type: 'autodate',
          onCreate: true,
          onUpdate: true,
        },
      ],
      indexes: [
        'CREATE INDEX idx_content_access_participant ON content_access (participant_id)',
        'CREATE INDEX idx_content_access_content ON content_access (content_id)',
        'CREATE INDEX idx_content_access_accessed ON content_access (participant_id, content_id, accessed_at)',
      ],
    })

    app.save(contentAccess)
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('content_access')
      app.delete(col)
    } catch (_) {}
  },
)
