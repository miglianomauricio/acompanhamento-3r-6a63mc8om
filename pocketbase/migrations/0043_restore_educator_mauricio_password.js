migrate(
  (app) => {
    // Restaurar a senha da conta mauricio@metanoia.com.br para Skip@Pass e marcar como verified e active
    try {
      const user = app.findAuthRecordByEmail('users', 'mauricio@metanoia.com.br')
      user.setPassword('Skip@Pass')
      user.setVerified(true)
      user.set('active', true)
      app.save(user)
    } catch (err) {
      console.log('Usuário mauricio@metanoia.com.br não encontrado:', err)
    }
  },
  (app) => {
    // Reversão não necessária para restauração de senha
  },
)
