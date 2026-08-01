migrate(
  (app) => {
    try {
      const user = app.findAuthRecordByEmail('users', 'migliano.mauricio@gmail.com')
      if (user.getString('role') === 'admin') return
      user.set('role', 'admin')
      app.save(user)
    } catch (_) {}
  },
  (app) => {
    try {
      const user = app.findAuthRecordByEmail('users', 'migliano.mauricio@gmail.com')
      user.set('role', 'educador')
      app.save(user)
    } catch (_) {}
  },
)
