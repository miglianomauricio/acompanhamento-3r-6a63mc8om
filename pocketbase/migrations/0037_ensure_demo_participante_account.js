migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('users')

    // 1. Garantir que o usuário demo participante@metanoia.com.br existe e está ativo com senha Skip@Pass
    let participantUser
    try {
      participantUser = app.findAuthRecordByEmail('users', 'participante@metanoia.com.br')
    } catch (_) {
      participantUser = new Record(users)
      participantUser.setEmail('participante@metanoia.com.br')
      participantUser.setPassword('Skip@Pass')
      participantUser.setVerified(true)
      participantUser.set('name', 'Fernanda Locosque')
      participantUser.set('role', 'participante')
      participantUser.set('active', true)
      app.save(participantUser)
    }

    if (participantUser) {
      participantUser.setPassword('Skip@Pass')
      participantUser.set('active', true)
      participantUser.set('role', 'participante')
      app.save(participantUser)

      // 2. Vincular participante Fernanda Locosque ao usuário
      try {
        const p = app.findFirstRecordByData('participants', 'name', 'Fernanda Locosque')
        if (p) {
          p.set('user_id', participantUser.id)
          app.save(p)
        }
      } catch (_) {}
    }

    // 3. Garantir que o usuário demo educador/admin migliano.mauricio@gmail.com está ativo com senha Skip@Pass
    try {
      const adminUser = app.findAuthRecordByEmail('users', 'migliano.mauricio@gmail.com')
      adminUser.setPassword('Skip@Pass')
      adminUser.set('active', true)
      app.save(adminUser)
    } catch (_) {}
  },
  (app) => {
    // Revert opcional
  },
)
