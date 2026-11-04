/**
 * Migração idempotente para garantir o reset da sessão de anamnese (Raio-X)
 * do participante demo (participante@metanoia.com.br / 4h52ix3b95b0tlf).
 *
 * Preserva 100% dos dados históricos:
 * - Nenhuma mensagem, sessão, point_a ou point_b é excluído.
 * - Sessões ativas são marcadas como 'cancelada' e completed_guided=false.
 * - Registros de point_a e point_b têm vigente=false.
 * - O próximo acesso do participante à /jornada iniciará uma nova conversa guiada do zero.
 */
migrate(
  (app) => {
    try {
      // 1. Localizar o participante demo pelo e-mail ou ID conhecido
      let demoParticipant = null
      try {
        demoParticipant = app.findFirstRecordByFilter(
          'participants',
          'email = "participante@metanoia.com.br" || id = "4h52ix3b95b0tlf"',
        )
      } catch (_) {
        // participante não encontrado
      }

      if (!demoParticipant) {
        console.log('[0191_ensure_reset_demo_participant_raiox] Participante demo não encontrado')
        return
      }

      const participantId = demoParticipant.id

      // 2. Cancelar todas as sessões não canceladas do participante demo
      const sessions = app.findRecordsByFilter(
        'anamnesis_sessions',
        'participant_id = "' + participantId + '" && status != "cancelada"',
        '-created',
        100,
        0,
      )

      for (let i = 0; i < sessions.length; i++) {
        sessions[i].set('status', 'cancelada')
        sessions[i].set('completed_guided', false)
        app.save(sessions[i])
      }

      // 3. Desmarcar vigente em todos os point_a do participante demo
      const pointARecords = app.findRecordsByFilter(
        'point_a',
        'participant_id = "' + participantId + '" && vigente = true',
        '-created',
        100,
        0,
      )
      for (let j = 0; j < pointARecords.length; j++) {
        pointARecords[j].set('vigente', false)
        app.save(pointARecords[j])
      }

      // 4. Desmarcar vigente em todos os point_b do participante demo
      const pointBRecords = app.findRecordsByFilter(
        'point_b',
        'participant_id = "' + participantId + '" && vigente = true',
        '-created',
        100,
        0,
      )
      for (let k = 0; k < pointBRecords.length; k++) {
        pointBRecords[k].set('vigente', false)
        app.save(pointBRecords[k])
      }

      console.log(
        '[0191_ensure_reset_demo_participant_raiox] Reset concluído com sucesso para participant_id: ' +
          participantId,
      )
    } catch (err) {
      console.warn('[0191_ensure_reset_demo_participant_raiox]', err)
    }
  },
  (app) => {
    // Migração de reset não requer rollback destrutivo
  },
)
