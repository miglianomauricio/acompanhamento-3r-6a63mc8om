routerAdd(
  'GET',
  '/backend/v1/participants/{id}/report',
  (e) => {
    const id = e.request.pathValue('id')
    const auth = e.auth
    const userId = auth ? auth.id : ''
    if (!userId) return e.unauthorizedError('auth required')

    const userRole = auth.getString('role')

    try {
      var participant = null
      try {
        participant = $app.findRecordById('participants', id)
      } catch (_) {}

      if (!participant) {
        // Tentar encontrar por user_id = id
        try {
          var byUser = $app.findRecordsByFilter('participants', 'user_id = "' + id + '"', '', 1, 0)
          if (byUser && byUser.length > 0) {
            participant = byUser[0]
          }
        } catch (_) {}
      }

      if (!participant) {
        // Tentar encontrar participante por email do usuário correspondente ao ID
        try {
          var userObj = $app.findRecordById('users', id)
          var userEmail = userObj ? userObj.getString('email') : ''
          if (userEmail) {
            var byEmail = $app.findRecordsByFilter(
              'participants',
              'email = "' + userEmail + '"',
              '',
              1,
              0,
            )
            if (byEmail && byEmail.length > 0) {
              participant = byEmail[0]
            }
          }
        } catch (_) {}
      }

      if (!participant) {
        return e.notFoundError('Participante não encontrado')
      }

      var participantRecordId = participant.id

      if (userRole === 'participante') {
        if (
          participant.getString('user_id') !== userId &&
          participant.getString('email') !== auth.getString('email')
        ) {
          return e.forbiddenError('Você não tem permissão para visualizar este relatório.')
        }
      }

      $app.expandRecord(participant, ['program_id', 'educador_id'])

      const program = participant.expanded('program_id')
      const educador = participant.expanded('educador_id')

      // Buscar todos os programas vinculados via participant_programs
      var programNames = []
      try {
        var pps = $app.findRecordsByFilter(
          'participant_programs',
          'participant_id = "' + participantRecordId + '"',
          'created',
          0,
          0,
        )
        for (var pIdx = 0; pIdx < pps.length; pIdx++) {
          $app.expandRecord(pps[pIdx], ['program_id'])
          var expProg = pps[pIdx].expanded('program_id')
          if (expProg) {
            programNames.push(expProg.getString('name'))
          }
        }
      } catch (_) {}

      var resolvedProgramName =
        programNames.length > 0 ? programNames.join(', ') : program ? program.getString('name') : ''

      var avatarName = participant.getString('avatar')
      var avatarUrl = ''
      if (avatarName) {
        avatarUrl = '/api/files/participants/' + participant.id + '/' + avatarName
      }

      const participantData = {
        id: participant.id,
        name: participant.getString('name'),
        role: participant.getString('role'),
        company: participant.getString('company'),
        team: participant.getString('team'),
        status: participant.getString('status'),
        stage: participant.getString('stage'),
        goals: participant.getString('goals'),
        periodicity_days: participant.get('periodicity_days'),
        next_date: participant.getString('next_date'),
        celular: participant.getString('celular'),
        email: participant.getString('email'),
        birth_date: participant.getString('birth_date'),
        avatar: avatarName,
        avatar_url: avatarUrl,
        program_id: participant.getString('program_id'),
        program_name: resolvedProgramName,
        educador_name: educador ? educador.getString('name') : '',
      }

      var conversations = $app.findRecordsByFilter(
        'conversations',
        'participant_id = "' + participantRecordId + '"',
        'date,created',
        0,
        0,
      )

      var convData = []
      for (var i = 0; i < conversations.length; i++) {
        var c = conversations[i]
        convData.push({
          id: c.id,
          date: c.getString('date'),
          duration: c.get('duration'),
          format: c.getString('format'),
          synthesis: c.getString('synthesis'),
          consciencia: c.getString('consciencia'),
          escolha: c.getString('escolha'),
          realizacao: c.getString('realizacao'),
          impacto: c.getString('impacto'),
          continuidade: c.getString('continuidade'),
          self_perception_index: c.get('self_perception_index'),
          realizacoes: c.getString('realizacoes'),
          resultados: c.getString('resultados'),
          regiao_de_lucro: c.getString('regiao_de_lucro'),
          is_draft: c.getBool('is_draft'),
          is_authorized: c.getBool('is_authorized'),
        })
      }

      var commitments = $app.findRecordsByFilter(
        'commitments',
        'participant_id = "' + participantRecordId + '"',
        'deadline',
        0,
        0,
      )

      var commData = []
      for (var j = 0; j < commitments.length; j++) {
        var cm = commitments[j]
        commData.push({
          id: cm.id,
          description: cm.getString('description'),
          deadline: cm.getString('deadline'),
          status: cm.getString('status'),
          result_expected: cm.getString('result_expected'),
          completion_date: cm.getString('completion_date'),
        })
      }

      var prompt = 'Analise a jornada do participante ' + participantData.name
      prompt += ' (cargo: ' + participantData.role + ', empresa: ' + participantData.company
      prompt +=
        ', estagio: ' +
        participantData.stage +
        ', programa: ' +
        participantData.program_name +
        ').\n\n'

      if (convData.length > 0) {
        prompt += 'HISTORICO DE CONVERSAS (' + convData.length + ' no total):\n'
        for (var k = 0; k < convData.length; k++) {
          var cv = convData[k]
          prompt += '\nConversa ' + (k + 1) + ' (' + cv.date + '):\n'
          if (cv.synthesis) prompt += '- Sintese: ' + cv.synthesis + '\n'
          if (cv.consciencia) prompt += '- Revelacao: ' + cv.consciencia + '\n'
          if (cv.escolha) prompt += '- Significacao: ' + cv.escolha + '\n'
          if (cv.realizacao) prompt += '- Experimentacao: ' + cv.realizacao + '\n'
          if (cv.impacto) prompt += '- Incorporacao: ' + cv.impacto + '\n'
          if (cv.realizacoes) prompt += '- Realizacoes: ' + cv.realizacoes + '\n'
          if (cv.resultados) prompt += '- Resultados: ' + cv.resultados + '\n'
          if (cv.regiao_de_lucro) prompt += '- Regiao de Lucro: ' + cv.regiao_de_lucro + '\n'
          if (cv.self_perception_index)
            prompt += '- Indice de Percepcao: ' + cv.self_perception_index + '/10\n'
        }
      } else {
        prompt += 'Nenhuma conversa registrada.\n'
      }

      if (commData.length > 0) {
        prompt += '\nCOMPROMISSOS (' + commData.length + ' no total):\n'
        for (var l = 0; l < commData.length; l++) {
          var co = commData[l]
          prompt +=
            '- ' + co.description + ' (status: ' + co.status + ', prazo: ' + co.deadline + ')\n'
        }
      }

      prompt +=
        '\nCom base nesses dados, identifique padroes de progresso, gargalos e proximos passos.'
      prompt += ' Escreva uma sintese narrativa em portugues, em 3-4 paragrafos.'

      var synthesis = ''
      try {
        var result = $ai.agent('jornada-assistente').chat({
          user_id: userId,
          message: prompt,
        })
        synthesis = (result && result.content) || ''
      } catch (aiErr) {
        // Fallback para $ai.chat se o agente falhar por qualquer motivo
        try {
          var fallbackRes = $ai.chat({
            model: 'fast',
            messages: [{ role: 'user', content: prompt }],
          })
          if (fallbackRes && fallbackRes.choices && fallbackRes.choices.length > 0) {
            synthesis = fallbackRes.choices[0].message.content || ''
          }
        } catch (_) {}

        if (!synthesis) {
          synthesis = 'Síntese com IA temporariamente indisponível.'
        }
      }

      return e.json(200, {
        participant: participantData,
        conversations: convData,
        commitments: commData,
        synthesis: synthesis,
      })
    } catch (err) {
      return e.json(500, { error: 'Falha ao gerar relatorio: ' + err.message })
    }
  },
  $apis.requireAuth(),
)
