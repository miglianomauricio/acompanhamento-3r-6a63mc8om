routerAdd('POST', '/backend/v1/login', (e) => {
  const body = e.requestInfo().body || {}
  const rawEmail = typeof body.email === 'string' ? body.email : ''
  const email = rawEmail.trim().toLowerCase()
  const password = typeof body.password === 'string' ? body.password : ''

  if (!email || !password) {
    return e.json(400, { error: 'E-mail e senha são obrigatórios.' })
  }

  let user
  try {
    user = $app.findAuthRecordByEmail('users', email)
  } catch (err) {
    return e.json(401, { error: 'Credenciais inválidas.' })
  }

  if (!user.getBool('active')) {
    return e.json(403, { error: 'Sua conta foi desativada. Entre em contato com o administrador.' })
  }

  if (!user.validatePassword(password)) {
    return e.json(401, { error: 'Credenciais inválidas.' })
  }

  return $apis.recordAuthResponse(e, user)
})
