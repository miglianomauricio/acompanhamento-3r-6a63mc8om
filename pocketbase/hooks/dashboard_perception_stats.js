routerAdd(
  'GET',
  '/backend/v1/dashboard/perception-stats',
  (e) => {
    var auth = e.auth
    var userId = auth ? auth.id : ''
    if (!userId) {
      return e.unauthorizedError('Autenticação necessária')
    }

    try {
      // 1. Fetch all participants to map participant_id -> { id, name, company, program_id }
      var participants = $app.findRecordsByFilter('participants', '', 'name', 0, 0)
      var participantMap = {}
      for (var i = 0; i < participants.length; i++) {
        var p = participants[i]
        participantMap[p.id] = {
          id: p.id,
          name: p.getString('name'),
          company: p.getString('company'),
          program_id: p.getString('program_id'),
        }
      }

      // 2. Fetch all conversations with self_perception_index != null
      var rows = []
      try {
        var query = $app
          .db()
          .newQuery(
            'SELECT id, participant_id, program_id, date, self_perception_index FROM conversations WHERE self_perception_index IS NOT NULL',
          )
        rows = query.all()
      } catch (sqlErr) {
        // Fallback to findRecordsByFilter if raw query fails
        var convRecords = $app.findRecordsByFilter(
          'conversations',
          'self_perception_index >= 0',
          '-date',
          0,
          0,
        )
        for (var c = 0; c < convRecords.length; c++) {
          var cr = convRecords[c]
          rows.push({
            id: cr.id,
            participant_id: cr.getString('participant_id'),
            program_id: cr.getString('program_id'),
            date: cr.getString('date'),
            self_perception_index: cr.get('self_perception_index'),
          })
        }
      }

      // 3. Format into a sanitized, aggregated payload containing perception index, program_id, date and participant info
      var perceptionConversations = []
      for (var j = 0; j < rows.length; j++) {
        var r = rows[j]
        var pInfo = participantMap[r.participant_id] || null
        var score =
          typeof r.self_perception_index === 'number'
            ? r.self_perception_index
            : parseFloat(r.self_perception_index)

        if (!isNaN(score) && score >= 0) {
          perceptionConversations.push({
            id: r.id,
            participant_id: r.participant_id,
            program_id: r.program_id || (pInfo ? pInfo.program_id : ''),
            date: r.date,
            self_perception_index: score,
            expand: pInfo
              ? {
                  participant_id: {
                    id: pInfo.id,
                    name: pInfo.name,
                    company: pInfo.company,
                  },
                }
              : undefined,
          })
        }
      }

      return e.json(200, {
        conversations: perceptionConversations,
      })
    } catch (err) {
      return e.json(500, { error: 'Falha ao buscar estatísticas de percepção: ' + err.message })
    }
  },
  $apis.requireAuth(),
)
