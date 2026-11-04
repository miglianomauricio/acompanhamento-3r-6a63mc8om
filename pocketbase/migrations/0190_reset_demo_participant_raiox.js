/**
 * Migração única idempotente para resetar a sessão do participante demo
 * (4h52ix3b95b0tlf, Cliente Demo) de modo a viabilizar a experimentação imediata
 * do novo fluxo guiado do Raio-X.
 *
 * Preserva 100% dos dados:
 * - Mensagens, registros de point_a e point_b permanecem intactos.
 * - Apenas marca a sessão antiga (pn5ohz13b9uf2rk) como 'cancelada'
 *   e point_a/point_b vigentes como vigente = false.
 */
migrate(
  (app) => {
    try {
      const participantId = '4h52ix3b95b0tlf'

      // Cancelar sessões ativas do participante demo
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

      // Desmarcar vigência do point_a do participante demo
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

      // Desmarcar vigência do point_b do participante demo se houver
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
    } catch (err) {
      // Idempotente: se não encontrar registros ou banco estiver limpo, não quebra
      console.warn('[0190_reset_demo_participant_raiox]', err)
    }
  },
  (app) => {
    // Reversão não é necessária (registros continuam preservados no banco)
  },
)
