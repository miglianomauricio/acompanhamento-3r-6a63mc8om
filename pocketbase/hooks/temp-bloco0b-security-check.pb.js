/// <reference path="../pb_data/types.d.ts" />
// TEMPORÁRIO — Bloco 0B: validação de segurança (leitura anônima E autenticada) via $http.send.
// Nenhuma gravação no banco: apenas GETs e geração de token de leitura de contas existentes.
// REMOVER após a rodada de validação.

cronAdd('bloco0b_security_check', '*/5 * * * *', () => {
  const base = 'https://jornada-de-realizacoes-fcd68.pb.goskip.app'

  const anonPaths = [
    '/api/collections/participants/records',
    '/api/collections/conversations/records?perPage=1',
    '/api/collections/commitments/records?perPage=1',
    '/api/collections/point_a/records?perPage=1',
    '/api/collections/point_b/records?perPage=1',
    '/api/collections/anamnesis_sessions/records?perPage=1',
    '/api/collections/anamnesis_messages/records?perPage=1',
    '/api/collections/discoveries/records?perPage=1',
    '/api/collections/participant_programs/records?perPage=1',
    '/api/collections/participant_deepen_contents/records?perPage=1',
    '/api/collections/content_access/records?perPage=1',
    '/api/collections/companies/records?perPage=1',
    '/backend/v1/structured/apply/0000000000000000',
  ]
  for (const p of anonPaths) {
    try {
      const res = $http.send({ url: base + p, method: 'GET', timeout: 15 })
      let count = -1
      try {
        count = JSON.parse(res.raw).items.length
      } catch (e) {}
      console.log(
        'BLOCO0B-ANON ' + p.split('?')[0] + ' => status=' + res.statusCode + ' items=' + count,
      )
    } catch (err) {
      console.log('BLOCO0B-ANON ' + p.split('?')[0] + ' => ERRO ' + err)
    }
  }

  // Acesso autenticado por API real (token de leitura de contas existentes)
  const authChecks = [
    { label: 'EDUCADOR', role: 'educador' },
    { label: 'ADMIN', role: 'admin' },
    { label: 'PARTICIPANTE', role: 'participante' },
  ]
  for (const check of authChecks) {
    try {
      const user = $app.findFirstRecordByFilter('users', "role='" + check.role + "' && active=true")
      const token = user.newAuthToken()
      const res = $http.send({
        url: base + '/api/collections/participants/records?perPage=200',
        method: 'GET',
        timeout: 15,
        headers: { Authorization: token },
      })
      let ids = []
      try {
        const body = JSON.parse(res.raw)
        ids = (body.items || []).map(function (it) {
          return it.user_id || 'SEM_USER_ID'
        })
      } catch (e) {}
      console.log(
        'BLOCO0B-AUTH ' +
          check.label +
          ' (' +
          user.id +
          ') => status=' +
          res.statusCode +
          ' total_user_ids=' +
          JSON.stringify(ids),
      )
    } catch (err) {
      console.log('BLOCO0B-AUTH ' + check.label + ' => ERRO ' + err)
    }
  }
})
