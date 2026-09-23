/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    // 1. Encontrar todas as contas de usuários participantes não verificadas
    const unverifiedUsers = app.findRecordsByFilter(
      'users',
      "role = 'participante' && verified = false",
      '',
      0,
      0,
    )

    let verifiedCount = 0
    for (let i = 0; i < unverifiedUsers.length; i++) {
      const u = unverifiedUsers[i]
      u.setVerified(true)
      app.save(u)
      verifiedCount++
    }
    console.log('Total de contas de participantes verificadas em massa: ' + verifiedCount)

    // 2. Alinhar participantes órfãos
    // Participantes que têm e-mail preenchido mas não têm user_id vinculado
    const participantsWithEmailNoUser = app.findRecordsByFilter(
      'participants',
      "email != '' && (user_id = '' || user_id = null)",
      '',
      0,
      0,
    )

    const usersCol = app.findCollectionByNameOrId('_pb_users_auth_')

    for (let j = 0; j < participantsWithEmailNoUser.length; j++) {
      const p = participantsWithEmailNoUser[j]
      const email = (p.getString('email') || '').trim().toLowerCase()
      if (!email) continue

      let uRecord = null
      try {
        uRecord = app.findAuthRecordByEmail('_pb_users_auth_', email)
      } catch (_) {
        // usuário não existe
      }

      if (!uRecord) {
        try {
          const newU = new Record(usersCol)
          newU.setEmail(email)
          newU.setPassword('metanoia123')
          newU.setVerified(true)
          newU.set('name', p.getString('name') || '')
          newU.set('celular', p.getString('celular') || '')
          newU.set('birth_date', p.getString('birth_date') || '')
          newU.set('role', 'participante')
          newU.set('active', true)
          app.save(newU)
          uRecord = newU
          console.log(
            'Criada conta de acesso para participante: ' + p.getString('name') + ' (' + email + ')',
          )
        } catch (err) {
          console.log('Erro ao criar conta para ' + email + ': ' + err.message)
        }
      } else {
        // Garantir que a conta encontrada esteja verificada
        if (!uRecord.getBool('verified')) {
          uRecord.setVerified(true)
          app.save(uRecord)
        }
      }

      if (uRecord && uRecord.id) {
        p.set('user_id', uRecord.id)
        app.save(p)
        console.log('Vinculado user_id ' + uRecord.id + ' ao participante ' + p.getString('name'))
      }
    }

    // 3. Participantes sem e-mail (ex: Leandro Guerra)
    // Se houver participantes sem e-mail cadastrado, não é possível criar uma conta auth (pois email é campo obrigatório e único).
    // Para esses clientes órfãos de conta, registramos e garantimos integridade para quando o educador/admin inserir o e-mail no formulário.
  },
  (app) => {
    // Reversão não é necessária pois verificação de contas ativas e vinculações preservam integridade.
  },
)
