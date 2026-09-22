migrate(
  (app) => {
    // 1. Atualizar o participant phaxisidzh4ikxn (Fernanda Locosque)
    // para vincular ao usuário real wnaqt9w9mbe2sb4 (framos@bioritmo.com.br)
    try {
      const participant = app.findFirstRecordByData('participants', 'id', 'phaxisidzh4ikxn')
      if (participant) {
        participant.set('user_id', 'wnaqt9w9mbe2sb4')
        app.save(participant)
      }
    } catch (err) {
      // Fallback via query direta se necessário
      app
        .db()
        .newQuery(
          "UPDATE participants SET user_id = 'wnaqt9w9mbe2sb4' WHERE id = 'phaxisidzh4ikxn'",
        )
        .execute()
    }

    // 2. Renomear o usuário demo vabd11hrowsk2xk de volta para 'Cliente Demo'
    // Mantendo e-mail participante@metanoia.com.br e senha inalterados
    try {
      const demoUser = app.findFirstRecordByData('users', 'id', 'vabd11hrowsk2xk')
      if (demoUser) {
        demoUser.set('name', 'Cliente Demo')
        app.save(demoUser)
      }
    } catch (err) {
      app
        .db()
        .newQuery("UPDATE users SET name = 'Cliente Demo' WHERE id = 'vabd11hrowsk2xk'")
        .execute()
    }

    // 3. Garantir que o usuário real da Fernanda (wnaqt9w9mbe2sb4, framos@bioritmo.com.br)
    // esteja ativo (active=true) e verificado (verified=true) com role 'participante'
    try {
      const realUser = app.findFirstRecordByData('users', 'id', 'wnaqt9w9mbe2sb4')
      if (realUser) {
        realUser.set('active', true)
        realUser.setVerified(true)
        realUser.set('role', 'participante')
        realUser.set('name', 'Fernanda Locosque')
        app.save(realUser)
      }
    } catch (err) {
      app
        .db()
        .newQuery(
          "UPDATE users SET active = 1, verified = 1, role = 'participante', name = 'Fernanda Locosque' WHERE id = 'wnaqt9w9mbe2sb4'",
        )
        .execute()
    }
  },
  (app) => {
    // Rollback
    try {
      const participant = app.findFirstRecordByData('participants', 'id', 'phaxisidzh4ikxn')
      if (participant) {
        participant.set('user_id', 'vabd11hrowsk2xk')
        app.save(participant)
      }
    } catch (_) {}

    try {
      const demoUser = app.findFirstRecordByData('users', 'id', 'vabd11hrowsk2xk')
      if (demoUser) {
        demoUser.set('name', 'Fernanda Locosque')
        app.save(demoUser)
      }
    } catch (_) {}
  },
)
