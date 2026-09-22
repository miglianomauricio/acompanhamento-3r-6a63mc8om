migrate(
  (app) => {
    const participantsCol = app.findCollectionByNameOrId('participants')
    const contentsCol = app.findCollectionByNameOrId('contents')
    const usersCol = app.findCollectionByNameOrId('_pb_users_auth_')

    if (!app.hasTable('participant_deepen_contents')) {
      const collection = new Collection({
        name: 'participant_deepen_contents',
        type: 'base',
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
        updateRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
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
            name: 'selected_by',
            type: 'relation',
            collectionId: usersCol.id,
            required: false,
            maxSelect: 1,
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
          'CREATE UNIQUE INDEX idx_participant_deepen_unique ON participant_deepen_contents (participant_id, content_id)',
          'CREATE INDEX idx_participant_deepen_participant ON participant_deepen_contents (participant_id)',
          'CREATE INDEX idx_participant_deepen_content ON participant_deepen_contents (content_id)',
        ],
      })
      app.save(collection)
    }
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('participant_deepen_contents')
      app.delete(col)
    } catch (_) {}
  },
)
