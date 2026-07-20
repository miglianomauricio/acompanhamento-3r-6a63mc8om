migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('users')

    let adminId
    try {
      const admin = app.findAuthRecordByEmail('users', 'migliano.mauricio@gmail.com')
      admin.set('role', 'educador')
      app.save(admin)
      adminId = admin.id
    } catch (_) {
      const record = new Record(users)
      record.setEmail('migliano.mauricio@gmail.com')
      record.setPassword('Skip@Pass')
      record.setVerified(true)
      record.set('name', 'Mauricio Migliano')
      record.set('role', 'educador')
      app.save(record)
      adminId = record.id
    }

    const programsCol = app.findCollectionByNameOrId('programs')
    const prog1 = new Record(programsCol)
    prog1.set('name', 'Liderança Metanoia')
    prog1.set('description', 'Programa focado no desenvolvimento de líderes inspiradores.')
    app.save(prog1)

    const prog2 = new Record(programsCol)
    prog2.set('name', 'Cultura em Movimento')
    app.save(prog2)

    const participantsCol = app.findCollectionByNameOrId('participants')
    const p1 = new Record(participantsCol)
    p1.set('name', 'Ana Costa')
    p1.set('company', 'TechCorp')
    p1.set('role', 'Diretora de Inovação')
    p1.set('program_id', prog1.id)
    p1.set('educador_id', adminId)
    p1.set('status', 'ativo')
    p1.set('periodicity_days', 15)
    p1.set('stage', 'consciencia')
    app.save(p1)

    const p2 = new Record(participantsCol)
    p2.set('name', 'Bruno Santos')
    p2.set('company', 'RetailGroup')
    p2.set('role', 'Gerente Regional')
    p2.set('program_id', prog2.id)
    p2.set('educador_id', adminId)
    p2.set('status', 'ativo')
    p2.set('periodicity_days', 30)
    p2.set('stage', 'realizacao')
    app.save(p2)

    const convCol = app.findCollectionByNameOrId('conversations')
    const c1 = new Record(convCol)
    c1.set('participant_id', p1.id)
    c1.set('date', new Date().toISOString())
    c1.set('duration', 60)
    c1.set('format', 'video')
    c1.set('consciencia', 'Percebeu que a equipe está desmotivada por falta de feedback.')
    c1.set('escolha', 'Decidiu iniciar reuniões individuais semanais.')
    c1.set('continuidade', 'Acompanhar a receptividade da equipe.')
    c1.set('is_draft', false)
    app.save(c1)

    const commCol = app.findCollectionByNameOrId('commitments')
    const com1 = new Record(commCol)
    com1.set('participant_id', p1.id)
    com1.set('conversation_id', c1.id)
    com1.set('description', 'Agendar reuniões 1:1 com todos os diretos')
    com1.set('status', 'pendente')
    app.save(com1)
  },
  (app) => {
    // best effort down
    app.db().newQuery('DELETE FROM commitments').execute()
    app.db().newQuery('DELETE FROM conversations').execute()
    app.db().newQuery('DELETE FROM participants').execute()
    app.db().newQuery('DELETE FROM programs').execute()
  },
)
