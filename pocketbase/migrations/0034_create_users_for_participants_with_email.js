migrate(
  (app) => {
    const usersCol = app.findCollectionByNameOrId('_pb_users_auth_')
    const participants = app.findRecordsByFilter(
      'participants',
      "email != '' && (user_id = '' || user_id = null)",
      '',
      0,
      0,
    )

    for (let i = 0; i < participants.length; i++) {
      const p = participants[i]
      const pEmail = (p.getString('email') || '').trim().toLowerCase()
      if (!pEmail) continue

      let userRecord = null

      // Verificar se já existe um usuário com esse e-mail
      try {
        userRecord = app.findAuthRecordByEmail('_pb_users_auth_', pEmail)
      } catch (_) {
        // Usuário não existe, vamos criar
      }

      if (!userRecord) {
        try {
          const newU = new Record(usersCol)
          newU.setEmail(pEmail)
          newU.setPassword('metanoia123')
          newU.setVerified(true)
          newU.set('name', p.getString('name') || '')
          newU.set('celular', p.getString('celular') || '')
          newU.set('birth_date', p.getString('birth_date') || '')
          newU.set('role', 'participante')
          newU.set('active', true)
          app.save(newU)
          userRecord = newU
        } catch (err) {
          console.log('Falha ao criar usuário para ' + pEmail + ': ' + err.message)
        }
      }

      if (userRecord && userRecord.id) {
        try {
          p.set('user_id', userRecord.id)
          // Se o usuário já existia mas faltavam dados, copiar se apropriado
          if (!userRecord.getString('name') && p.getString('name')) {
            userRecord.set('name', p.getString('name'))
            app.save(userRecord)
          }
          app.save(p)
        } catch (err) {
          console.log('Falha ao vincular user_id ao participante ' + p.id + ': ' + err.message)
        }
      }
    }
  },
  (app) => {
    // Reversão opcional: não apaga usuários criados por segurança dos dados
  },
)
