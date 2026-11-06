// pocketbase/migrations/0198_run_validation_mvp.js
migrate((app) => {
  console.log('[MIG_0198] Iniciando validação do MVP Balanço do Desafio...')

  // =========================================================================
  // ETAPA 1: Publicação da devolutiva Autoform (cwvhho5q3nrcddi)
  // =========================================================================
  const balanceId = 'cwvhho5q3nrcddi'
  const draftId = 'zgoowbjedwfv6ij'

  const dev = app.findRecordById('challenge_devolutivas', draftId)
  const balance = app.findRecordById('challenge_balances', balanceId)

  const adminUser = app.findFirstRecordByFilter('users', "role = 'admin'")

  // Publicar devolutiva
  const publishedAt = new Date().toISOString()
  dev.set('status', 'publicado')
  dev.set('published_at', publishedAt)
  app.save(dev)

  balance.set('status', 'devolutiva_publicada')
  app.save(balance)

  console.log(
    '[MIG_0198] Etapa 1 OK: Devolutiva ' +
      draftId +
      ' publicada no balanço ' +
      balanceId +
      ' por ' +
      adminUser.id,
  )

  // =========================================================================
  // ETAPA 2: Garantir senha do líder para testes de API
  // Líder: loc8qpaagxs0e1w (lider.autoform.kixjjzay@autoform.test)
  // =========================================================================
  try {
    const leaderUser = app.findRecordById('users', 'loc8qpaagxs0e1w')
    leaderUser.setPassword('Skip@Pass')
    leaderUser.set('active', true)
    app.save(leaderUser)
    console.log(
      '[MIG_0198] Líder loc8qpaagxs0e1w ativado com senha Skip@Pass para testes de runtime.',
    )
  } catch (err) {
    console.log('[MIG_0198] Aviso ao configurar líder:', err)
  }
})
