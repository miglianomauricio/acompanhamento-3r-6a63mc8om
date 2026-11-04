/**
 * Rota administrativa para reiniciar o Raio-X de um participante.
 *
 * POST /backend/v1/anamnesis/reset
 * Body: { participant_id: string, program_id?: string }
 *
 * Regras:
 * - Acesso restrito a administradores (@request.auth.role = 'admin')
 * - Marca como "cancelada" toda sessão de anamnese do participante que não esteja cancelada
 * - Marca qualquer ponto_a ou ponto_b vigente do participante/sessão como vigente = false
 * - NADA é deletado: mensagens, sessões anteriores, point_a e point_b permanecem intactos no banco
 *   (preservação total dos dados históricos requerida pela metodologia)
 */

routerAdd(
  'POST',
  '/backend/v1/anamnesis/reset',
  (e) => {
    const auth = e.auth
    if (!auth) {
      return e.json(401, { error: 'Autenticação necessária' })
    }

    const role = auth.getString('role')
    if (role !== 'admin') {
      return e.json(403, { error: 'Apenas administradores podem reiniciar o Raio-X' })
    }

    const body = e.requestInfo().body || {}
    const participantId = body.participant_id
    const programId = body.program_id

    if (!participantId) {
      return e.badRequestError('participant_id é obrigatório')
    }

    // Verificar se o participante existe
    let participantRec
    try {
      participantRec = $app.findRecordById('participants', participantId)
    } catch (_) {
      return e.notFoundError('Participante não encontrado')
    }

    try {
      // 1. Localizar todas as sessões do participante que não estejam canceladas
      let sessionFilter = 'participant_id = "' + participantId + '" && status != "cancelada"'
      if (programId) {
        sessionFilter += ' && program_id = "' + programId + '"'
      }

      const activeSessions = $app.findRecordsByFilter(
        'anamnesis_sessions',
        sessionFilter,
        '-created',
        100,
        0,
      )

      let cancelledCount = 0
      for (let i = 0; i < activeSessions.length; i++) {
        const s = activeSessions[i]
        s.set('status', 'cancelada')
        s.set('completed_guided', false)
        $app.save(s)
        cancelledCount++
      }

      // 2. Desmarcar vigente em registros de point_a para permitir nova tomada do Raio-X
      let paFilter = 'participant_id = "' + participantId + '" && vigente = true'
      if (programId) {
        paFilter += ' && program_id = "' + programId + '"'
      }
      const activePointARecords = $app.findRecordsByFilter('point_a', paFilter, '-created', 100, 0)
      for (let j = 0; j < activePointARecords.length; j++) {
        activePointARecords[j].set('vigente', false)
        $app.save(activePointARecords[j])
      }

      // 3. Desmarcar vigente em registros de point_b para permitir nova tomada do Raio-X
      let pbFilter = 'participant_id = "' + participantId + '" && vigente = true'
      if (programId) {
        pbFilter += ' && program_id = "' + programId + '"'
      }
      const activePointBRecords = $app.findRecordsByFilter('point_b', pbFilter, '-created', 100, 0)
      for (let k = 0; k < activePointBRecords.length; k++) {
        activePointBRecords[k].set('vigente', false)
        $app.save(activePointBRecords[k])
      }

      $app
        .logger()
        .info(
          '[anamnesis_reset] Raio-X reiniciado com sucesso',
          'participant_id',
          participantId,
          'cancelled_sessions',
          cancelledCount,
          'point_a_deactivated',
          activePointARecords.length,
          'point_b_deactivated',
          activePointBRecords.length,
        )

      return e.json(200, {
        success: true,
        participant_id: participantId,
        cancelled_sessions: cancelledCount,
        point_a_deactivated: activePointARecords.length,
        point_b_deactivated: activePointBRecords.length,
      })
    } catch (err) {
      $app.logger().error('[anamnesis_reset] Erro ao reiniciar', 'error', err.message)
      return e.json(500, {
        error: 'Falha ao reiniciar Raio-X: ' + (err && err.message ? err.message : String(err)),
      })
    }
  },
  $apis.requireAuth(),
)
