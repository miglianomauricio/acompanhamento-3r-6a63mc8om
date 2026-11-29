/**
 * Jornada do Participante — rotas de apoio executadas server-side
 *
 * 1) POST /backend/v1/journey/activity
 *    Toque de atividade: o PRÓPRIO participante atualiza apenas o seu
 *    `last_active_at`. Substitui o PATCH direto em participants (que a regra
 *    de update v0.0.183 bloqueia com 403 para o papel 'participante').
 *
 * 2) GET /backend/v1/journey/my-educator
 *    Devolve ao participante logado APENAS os dados públicos do seu educador
 *    (nome, e-mail e celular). Substitui o GET direto em users (404, pois a
 *    viewRule de users não abre leitura de terceiros para participantes).
 *
 * Nenhuma dessas rotas depende das API rules de list/view de `participants`
 * (usam $app.findRecordById/findRecordsByFilter diretamente, sem passar pelas
 * regras REST), portanto a Fase 1 do isolamento de permissões (migração 0222)
 * não altera seu comportamento.
 *
 * NOTA DE RUNTIME: todo o código vive DENTRO do handler — o runtime PocketBase
 * do Skip Cloud executa callbacks em um pool de VMs separado e require() de
 * arquivos compartilhados falha com "Invalid module".
 */

routerAdd(
  'POST',
  '/backend/v1/journey/activity',
  (e) => {
    const auth = e.auth
    if (!auth) return e.json(401, { error: 'auth required' })

    const body = e.requestInfo().body || {}
    const participantId = body.participant_id || ''
    if (!participantId) return e.badRequestError('participant_id é obrigatório')

    try {
      const pRec = $app.findRecordById('participants', participantId)

      // O participante só pode tocar o próprio registro
      const ownByUser = pRec.getString('user_id') === auth.id
      const ownByEmail =
        pRec.getString('email') !== '' && pRec.getString('email') === auth.getString('email')
      if (!ownByUser && !ownByEmail) {
        return e.json(403, { error: 'Acesso não autorizado' })
      }

      pRec.set('last_active_at', new Date().toISOString())
      $app.save(pRec)

      return e.json(200, { ok: true })
    } catch (err) {
      return e.json(500, {
        error: 'Falha ao registrar atividade: ' + (err && err.message ? err.message : String(err)),
      })
    }
  },
  $apis.requireAuth(),
)

routerAdd(
  'GET',
  '/backend/v1/journey/my-educator',
  (e) => {
    const auth = e.auth
    if (!auth) return e.json(401, { error: 'auth required' })

    try {
      // 1. Localizar o participante do usuário logado (por user_id ou e-mail)
      var participant = null
      try {
        var byUser = $app.findRecordsByFilter(
          'participants',
          'user_id = "' + auth.id + '"',
          '',
          1,
          0,
        )
        if (byUser && byUser.length > 0) participant = byUser[0]
      } catch (_) {}

      if (!participant) {
        var authEmail = auth.getString('email') || ''
        if (authEmail) {
          try {
            var byEmail = $app.findRecordsByFilter(
              'participants',
              'email = "' + authEmail + '"',
              '',
              1,
              0,
            )
            if (byEmail && byEmail.length > 0) participant = byEmail[0]
          } catch (_) {}
        }
      }

      if (!participant) return e.json(404, { error: 'Participante não encontrado' })

      // 2. Resolver o educador: primeiro o vínculo direto do participante,
      //    depois o vínculo ativo em participant_programs (fallback)
      var educator = null
      var eduId = participant.getString('educador_id') || ''

      if (eduId) {
        try {
          educator = $app.findRecordById('users', eduId)
        } catch (_) {}
      }

      if (!educator) {
        try {
          var pps = $app.findRecordsByFilter(
            'participant_programs',
            'participant_id = "' + participant.id + '" && educador_id != ""',
            '-created',
            10,
            0,
          )
          for (var i = 0; i < pps.length && !educator; i++) {
            var candidateId = pps[i].getString('educador_id')
            if (!candidateId) continue
            try {
              educator = $app.findRecordById('users', candidateId)
            } catch (_) {}
          }
        } catch (_) {}
      }

      if (!educator) return e.json(404, { error: 'Educador não encontrado' })

      // 3. Devolver APENAS os dados públicos (nunca o registro completo de users)
      return e.json(200, {
        educator: {
          id: educator.id,
          name: educator.getString('name') || '',
          email: educator.getString('email') || '',
          celular: educator.getString('celular') || '',
          avatar: educator.getString('avatar') || '',
        },
      })
    } catch (err) {
      return e.json(500, {
        error: 'Falha ao resolver educador: ' + (err && err.message ? err.message : String(err)),
      })
    }
  },
  $apis.requireAuth(),
)
