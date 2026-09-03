routerAdd(
  'GET',
  '/backend/v1/history/3r-monthly',
  (e) => {
    const auth = e.auth
    const userId = auth ? auth.id : ''
    if (!userId) return e.json(401, { error: 'auth required' })

    const userRole = auth.getString('role')
    const programId = e.request.url.query().get('program_id') || ''
    const participantId = e.request.url.query().get('participant_id') || ''

    try {
      // 1. Determinar participantes elegíveis de acordo com perfil de acesso e parâmetros
      var targetParticipantIds = []

      if (userRole === 'participante') {
        // Se for participante, ele só tem acesso aos seus próprios dados
        var authEmail = auth.getString('email') || ''
        var myParts = []
        try {
          myParts = $app.findRecordsByFilter(
            'participants',
            'user_id = "' + userId + '" || (email != "" && email = "' + authEmail + '")',
            '',
            10,
            0,
          )
        } catch (_) {}

        if (myParts && myParts.length > 0) {
          for (var pidx = 0; pidx < myParts.length; pidx++) {
            targetParticipantIds.push(myParts[pidx].id)
          }
        }
      } else {
        // Educador ou Admin
        if (participantId) {
          targetParticipantIds.push(participantId)
        } else if (programId) {
          // Buscar participantes vinculados ao programa tanto via participant_programs quanto por program_id direto
          var progPartSet = {}
          try {
            var directParts = $app.findRecordsByFilter(
              'participants',
              'program_id = "' + programId + '"',
              '',
              500,
              0,
            )
            for (var dpi = 0; dpi < directParts.length; dpi++) {
              progPartSet[directParts[dpi].id] = true
            }
          } catch (_) {}

          try {
            var pps = $app.findRecordsByFilter(
              'participant_programs',
              'program_id = "' + programId + '"',
              '',
              500,
              0,
            )
            for (var ppi = 0; ppi < pps.length; ppi++) {
              var pVal = pps[ppi].getString('participant_id')
              if (pVal) progPartSet[pVal] = true
            }
          } catch (_) {}

          targetParticipantIds = Object.keys(progPartSet)
        }
      }

      if (targetParticipantIds.length === 0) {
        return e.json(200, { months: [] })
      }

      // 2. Buscar conversas dos participantes encontrados
      // Dividir participantes em chunks para evitar filtros SQL excessivamente longos
      var conversations = []
      var chunkSize = 50
      for (var ci2 = 0; ci2 < targetParticipantIds.length; ci2 += chunkSize) {
        var chunkIds = targetParticipantIds.slice(ci2, ci2 + chunkSize)
        var convFilter = chunkIds
          .map(function (id) {
            return 'participant_id = "' + id + '"'
          })
          .join(' || ')

        try {
          var chunkConvs = $app.findRecordsByFilter(
            'conversations',
            convFilter,
            'date,created',
            1000,
            0,
          )
          if (chunkConvs && chunkConvs.length > 0) {
            for (var cci = 0; cci < chunkConvs.length; cci++) {
              conversations.push(chunkConvs[cci])
            }
          }
        } catch (cErr) {
          console.log(
            'Erro ao buscar conversas chunk: ' +
              (cErr && cErr.message ? cErr.message : String(cErr)),
          )
        }
      }

      if (conversations.length === 0) {
        return e.json(200, { months: [] })
      }

      // 3. Agrupar conversas por mês/ano (YYYY-MM)
      var monthsMap = {}
      var monthsOrder = []

      for (var ci = 0; ci < conversations.length; ci++) {
        var c = conversations[ci]
        var rawDate = c.getString('date') || ''
        var monthKey = ''
        if (rawDate && rawDate.length >= 7) {
          monthKey = rawDate.substring(0, 7)
        } else {
          monthKey = 'sem-data'
        }

        if (!monthsMap[monthKey]) {
          monthsMap[monthKey] = {
            key: monthKey,
            conversations: [],
          }
          monthsOrder.push(monthKey)
        }

        monthsMap[monthKey].conversations.push({
          id: c.id,
          date: rawDate,
          participant_id: c.getString('participant_id'),
          synthesis: c.getString('synthesis'),
          realizacoes: c.getString('realizacoes'),
          resultados: c.getString('resultados'),
          regiao_de_lucro: c.getString('regiao_de_lucro'),
        })
      }

      // Ordenar chaves cronologicamente crescente (mais antigo -> mais recente)
      monthsOrder.sort(function (a, b) {
        if (a === 'sem-data') return 1
        if (b === 'sem-data') return -1
        return a.localeCompare(b)
      })

      // 4. Extrair registros factuais de cada mês e verificar quais têm dados 3R reais
      var monthRaw3R = {}
      var monthsWith3R = []

      for (var mIdx = 0; mIdx < monthsOrder.length; mIdx++) {
        var mKey = monthsOrder[mIdx]
        var mConvs = monthsMap[mKey].conversations

        var realRz = []
        var realRes = []
        var realRl = []

        for (var cIdx2 = 0; cIdx2 < mConvs.length; cIdx2++) {
          var convItem = mConvs[cIdx2]

          if (convItem.realizacoes && convItem.realizacoes.trim()) {
            var rzLines = convItem.realizacoes.split('\n')
            for (var rli = 0; rli < rzLines.length; rli++) {
              var rzCl = rzLines[rli].replace(/^[-*•\d.)\]]\s*/, '').trim()
              if (rzCl && rzCl !== 'Não identificado neste período.' && rzCl !== 'Não informado') {
                if (realRz.indexOf(rzCl) === -1) realRz.push(rzCl)
              }
            }
          }

          if (convItem.resultados && convItem.resultados.trim()) {
            var resLines = convItem.resultados.split('\n')
            for (var reli = 0; reli < resLines.length; reli++) {
              var resCl = resLines[reli].replace(/^[-*•\d.)\]]\s*/, '').trim()
              if (
                resCl &&
                resCl !== 'Não identificado neste período.' &&
                resCl !== 'Não informado'
              ) {
                if (realRes.indexOf(resCl) === -1) realRes.push(resCl)
              }
            }
          }

          if (convItem.regiao_de_lucro && convItem.regiao_de_lucro.trim()) {
            var rlLines = convItem.regiao_de_lucro.split('\n')
            for (var rli2 = 0; rli2 < rlLines.length; rli2++) {
              var rlCl = rlLines[rli2].replace(/^[-*•\d.)\]]\s*/, '').trim()
              if (rlCl && rlCl !== 'Não identificado neste período.' && rlCl !== 'Não informado') {
                if (realRl.indexOf(rlCl) === -1) realRl.push(rlCl)
              }
            }
          }
        }

        // Regra anti-invenção: se o mês não tiver NENHUM registro 3R real, descartamos o mês
        if (realRz.length > 0 || realRes.length > 0 || realRl.length > 0) {
          monthsWith3R.push(mKey)
          monthRaw3R[mKey] = {
            realizacoes: realRz,
            resultados: realRes,
            regiao_de_lucro: realRl,
            conversations_count: mConvs.length,
          }
        }
      }

      if (monthsWith3R.length === 0) {
        return e.json(200, { months: [] })
      }

      // 5. Consolidação por IA (com prompt anti-alucinação estrito apenas para 3Rs)
      var monthlyAiSummary = {}

      try {
        var promptLines = []
        promptLines.push(
          'Você é o auditor e sintetizador da metodologia Metanoia (Educação para Realizações & Resultados • Metodologia Prosa & 3R).',
        )
        promptLines.push(
          'Sua tarefa é consolidar EXCLUSIVAMENTE os 3Rs (Realizações, Resultados e Região de Lucro) das conversas de cada mês em bullets curtos e de alto impacto (3 a 5 por card), eliminando repetições e evidenciando a evolução.',
        )
        promptLines.push('')
        promptLines.push('REGRA DE OURO ANTI-ALUCINAÇÃO (TOLERÂNCIA ZERO):')
        promptLines.push(
          '1. Baseie-se ESTRITAMENTE no texto dos registros de cada mês fornecido abaixo.',
        )
        promptLines.push(
          '2. NUNCA invente, presuma, adivinhe ou extrapole dados, números, realizações ou projetos.',
        )
        promptLines.push(
          '3. Se um campo (realizacoes, resultados ou regiao_de_lucro) não tiver nenhum dado naquele mês, retorne array VAZIO [] para esse campo. NUNCA use "Não identificado neste período." nem mensagens genéricas.',
        )
        promptLines.push(
          '4. Mantenha os bullets curtos, diretos e objetivos (máximo 3 a 5 por card). Elimine duplicatas ou paráfrases do mesmo fato.',
        )
        promptLines.push('')
        promptLines.push('FORMATO DE RESPOSTA OBRIGATÓRIO (JSON array puro):')
        promptLines.push('[')
        promptLines.push('  {')
        promptLines.push('    "mes": "YYYY-MM",')
        promptLines.push('    "realizacoes": ["bullet 1", "bullet 2"],')
        promptLines.push('    "resultados": ["bullet 1"],')
        promptLines.push('    "regiao_de_lucro": ["bullet 1"]')
        promptLines.push('  }')
        promptLines.push(']')
        promptLines.push('')
        promptLines.push('REGISTROS 3R POR MÊS:')

        for (var mi = 0; mi < monthsWith3R.length; mi++) {
          var k = monthsWith3R[mi]
          var raw = monthRaw3R[k]
          promptLines.push('\n=== MÊS: ' + k + ' (' + raw.conversations_count + ' conversas) ===')

          if (raw.realizacoes.length > 0) {
            promptLines.push('Realizações registradas:')
            for (var rzi = 0; rzi < raw.realizacoes.length; rzi++) {
              promptLines.push('  - ' + raw.realizacoes[rzi])
            }
          } else {
            promptLines.push('Realizações registradas: (nenhuma)')
          }

          if (raw.resultados.length > 0) {
            promptLines.push('Resultados registrados:')
            for (var resi = 0; resi < raw.resultados.length; resi++) {
              promptLines.push('  - ' + raw.resultados[resi])
            }
          } else {
            promptLines.push('Resultados registrados: (nenhum)')
          }

          if (raw.regiao_de_lucro.length > 0) {
            promptLines.push('Região de Lucro registrada:')
            for (var rli3 = 0; rli3 < raw.regiao_de_lucro.length; rli3++) {
              promptLines.push('  - ' + raw.regiao_de_lucro[rli3])
            }
          } else {
            promptLines.push('Região de Lucro registrada: (nenhuma)')
          }
        }

        var fullPrompt = promptLines.join('\n')
        var aiResText = ''

        // Tentar primeiro agente nativo
        try {
          if (userId) {
            var agentRes = $ai.agent('jornada-assistente').chat({
              user_id: userId,
              message: fullPrompt,
            })
            if (agentRes && agentRes.content) {
              aiResText = agentRes.content
            }
          }
        } catch (_) {}

        // Fallback para $ai.chat fast
        if (!aiResText) {
          try {
            var chatRes = $ai.chat({
              model: 'fast',
              messages: [
                {
                  role: 'system',
                  content:
                    'Você é um assistente sênior da Metanoia que consolida os 3Rs (Realizações, Resultados e Região de Lucro) de conversas executivas. Responda APENAS com JSON válido sem texto adicional.',
                },
                { role: 'user', content: fullPrompt },
              ],
            })
            if (chatRes && chatRes.choices && chatRes.choices.length > 0) {
              aiResText = chatRes.choices[0].message.content || ''
            }
          } catch (_) {}
        }

        if (aiResText) {
          var cleanJson = aiResText.trim()
          if (cleanJson.indexOf('```') !== -1) {
            cleanJson = cleanJson
              .replace(/^```json\s*/i, '')
              .replace(/^```\s*/i, '')
              .replace(/```\s*$/i, '')
              .trim()
          }
          var parsed = JSON.parse(cleanJson)
          if (Array.isArray(parsed)) {
            for (var pIdx2 = 0; pIdx2 < parsed.length; pIdx2++) {
              var pItem = parsed[pIdx2]
              if (pItem && pItem.mes) {
                monthlyAiSummary[pItem.mes] = pItem
              }
            }
          }
        }
      } catch (aiErr) {
        // Falha na IA - usará fallback factual abaixo
      }

      // 6. Montar lista consolidada final com validação factual estrita
      var finalResultMonths = []

      for (var fIdx = 0; fIdx < monthsWith3R.length; fIdx++) {
        var mKeyFinal = monthsWith3R[fIdx]
        var rawData = monthRaw3R[mKeyFinal]
        var aiData = monthlyAiSummary[mKeyFinal]

        var finalRz = []
        var finalRes = []
        var finalRl = []

        // Validação Realizações: só exibe se havia dados reais
        if (rawData.realizacoes.length > 0) {
          if (aiData && Array.isArray(aiData.realizacoes) && aiData.realizacoes.length > 0) {
            finalRz = aiData.realizacoes
              .map(function (s) {
                return typeof s === 'string' ? s.trim() : ''
              })
              .filter(function (s) {
                return (
                  s.length > 0 && s !== 'Não identificado neste período.' && s !== 'Não informado'
                )
              })
              .slice(0, 5)
          }
          if (finalRz.length === 0) {
            finalRz = rawData.realizacoes.slice(0, 5)
          }
        }

        // Validação Resultados: só exibe se havia dados reais
        if (rawData.resultados.length > 0) {
          if (aiData && Array.isArray(aiData.resultados) && aiData.resultados.length > 0) {
            finalRes = aiData.resultados
              .map(function (s) {
                return typeof s === 'string' ? s.trim() : ''
              })
              .filter(function (s) {
                return (
                  s.length > 0 && s !== 'Não identificado neste período.' && s !== 'Não informado'
                )
              })
              .slice(0, 5)
          }
          if (finalRes.length === 0) {
            finalRes = rawData.resultados.slice(0, 5)
          }
        }

        // Validação Região de Lucro: só exibe se havia dados reais
        if (rawData.regiao_de_lucro.length > 0) {
          if (
            aiData &&
            Array.isArray(aiData.regiao_de_lucro) &&
            aiData.regiao_de_lucro.length > 0
          ) {
            finalRl = aiData.regiao_de_lucro
              .map(function (s) {
                return typeof s === 'string' ? s.trim() : ''
              })
              .filter(function (s) {
                return (
                  s.length > 0 && s !== 'Não identificado neste período.' && s !== 'Não informado'
                )
              })
              .slice(0, 5)
          }
          if (finalRl.length === 0) {
            finalRl = rawData.regiao_de_lucro.slice(0, 5)
          }
        }

        // Se após filtro todos forem vazios, não inclui o mês
        if (finalRz.length > 0 || finalRes.length > 0 || finalRl.length > 0) {
          finalResultMonths.push({
            key: mKeyFinal,
            conversations_count: rawData.conversations_count,
            realizacoes: finalRz,
            resultados: finalRes,
            regiao_de_lucro: finalRl,
          })
        }
      }

      return e.json(200, {
        months: finalResultMonths,
      })
    } catch (err) {
      console.log('ERRO 3R MONTHLY HOOK: ' + (err && err.message ? err.message : String(err)))
      return e.json(500, {
        error:
          'Falha ao consolidar 3Rs mensais: ' + (err && err.message ? err.message : String(err)),
      })
    }
  },
  $apis.requireAuth(),
)
