migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('users')
    users.updateRule =
      "id = @request.auth.id || @request.auth.role = 'admin' || @request.auth.role = 'lider'"
    app.save(users)

    const participants = app.findCollectionByNameOrId('participants')
    participants.addIndex('idx_participants_program', false, 'program_id', '')
    app.save(participants)

    const conversations = app.findCollectionByNameOrId('conversations')
    conversations.addIndex('idx_conversations_participant_date', false, 'participant_id,date', '')
    app.save(conversations)
  },
  (app) => {
    const users = app.findCollectionByNameOrId('users')
    users.updateRule = 'id = @request.auth.id'
    app.save(users)

    const participants = app.findCollectionByNameOrId('participants')
    participants.removeIndex('idx_participants_program')
    app.save(participants)

    const conversations = app.findCollectionByNameOrId('conversations')
    conversations.removeIndex('idx_conversations_participant_date')
    app.save(conversations)
  },
)
