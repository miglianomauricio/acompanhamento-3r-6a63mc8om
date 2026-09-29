routerAdd(
  'GET',
  '/backend/v1/history/3r-monthly',
  (e) => {
    const methodology = require(`${__hooks}/shared/methodology.js`)
    const auth = e.auth
    const userId = auth ? auth.id : ''
    if (!userId) return e.json(401, { error: 'auth required' })

    const userRole = auth.getString('role')
    const programId = e.request.url.query().get('program_id') || ''
    const participantId = e.request.url.query().get('participant_id') || ''

    try {
      // 1. Determinar participantes elegíveis de acordo com perfil de acesso e parâmetros
      var targetParticipantRecords = []

      if (userRole === 'participante') {
        // Se for participante, ele só tem acesso aos seus próprios dados
        var authEmail = auth.getString('email') || ''
        var myParts = []
        try {
          myParts = $app.findRecordsByFilter(
            'participants',
            'user_id = "' + userId + '" || (email != "" && email = "' + authEmail + '")',
            'name',
            10,
            0,
          )
        } catch (_) {}

        if (myParts && myParts.length > 0) {
          for (var pidx = 0; pidx < myParts.length; pidx++) {
            targetParticipantRecords.push(myParts[pidx])
          }
        }
      } else {
        // Educador ou Admin
        if (participantId) {
          try {
            var singlePart = $app.findRecordById('participants', participantId)
            if (singlePart) {
              targetParticipantRecords.push(singlePart)
            }
          } catch (_) {}
        } else if (programId) {
          // Buscar participantes vinculados ao programa tanto via participant_programs quanto por program_id direto
          var progPartMap = {}
          try {
            var directParts = $app.findRecordsByFilter(
              'participants',
              'program_id = "' + programId + '"',
              'name',
              500,
              0,
            )
            for (var dpi = 0; dpi < directParts.length; dpi++) {
              progPartMap[directParts[dpi].id] = directParts[dpi]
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
              if (pVal && !progPartMap[pVal]) {
                try {
                  var pRecord = $app.findRecordById('participants', pVal)
                  if (pRecord) progPartMap[pVal] = pRecord
                } catch (_) {}
              }
            }
          } catch (_) {}

          var allPartKeys = Object.keys(progPartMap)
          for (var apk = 0; apk < allPartKeys.length; apk++) {
            targetParticipantRecords.push(progPartMap[allPartKeys[apk]])
          }
        }
      }

      if (targetParticipantRecords.length === 0) {
        return e.json(200, { participants: [], months: [] })
      }

      // Ordenar participantes por nome
      targetParticipantRecords.sort(function (a, b) {
        var nameA = (a.getString('name') || '').toLowerCase()
        var nameB = (b.getString('name') || '').toLowerCase()
        return nameA.localeCompare(nameB)
      })

      var targetParticipantIds = []
      for (var tpi = 0; tpi < targetParticipantRecords.length; tpi++) {
        targetParticipantIds.push(targetParticipantRecords[tpi].id)
      }

      // 2. Buscar conversas dos participantes encontrados
      // IMPORTANTE: Se um programId for fornecido, filtrar as conversas apenas desse programa (ou onde c.program_id for o programa selecionado ou vazio se for legado)
      var conversations = []
      var chunkSize = 50
      for (var ci2 = 0; ci2 < targetParticipantIds.length; ci2 += chunkSize) {
        var chunkIds = targetParticipantIds.slice(ci2, ci2 + chunkSize)
        var partFilterPart = chunkIds
          .map(function (id) {
            return 'participant_id = "' + id + '"'
          })
          .join(' || ')

        var convFilter = '(' + partFilterPart + ')'
        if (programId) {
          convFilter += ' && (program_id = "" || program_id = "' + programId + '")'
        }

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
        return e.json(200, { participants: [], months: [] })
      }

      // 3. Agrupar conversas por participante e depois por mês/ano (YYYY-MM)
      // partMonthsData[participantId][monthKey] = { realizacoes: [], resultados: [], regiao_de_lucro: [], conversations_count: n }
      var partConvsMap = {}
      for (var cci2 = 0; cci2 < conversations.length; cci2++) {
        var c = conversations[cci2]
        var pId = c.getString('participant_id')
        if (!pId) continue
        if (!partConvsMap[pId]) partConvsMap[pId] = []
        partConvsMap[pId].push(c)
      }

      var participantsResult = []
      var allOverallMonthsMap = {} // Para retrocompatibilidade com campo `months`

      for (var pri = 0; pri < targetParticipantRecords.length; pri++) {
        var pRec = targetParticipantRecords[pri]
        var currPid = pRec.id
        var pConvs = partConvsMap[currPid] || []
        if (pConvs.length === 0) continue

        var monthsMap = {}
        var monthsOrder = []

        for (var pci = 0; pci < pConvs.length; pci++) {
          var singleConv = pConvs[pci]
          var rawDate = singleConv.getString('date') || ''
          var mKey = ''
          if (rawDate && rawDate.length >= 7) {
            mKey = rawDate.substring(0, 7)
          } else {
            mKey = 'sem-data'
          }

          if (!monthsMap[mKey]) {
            monthsMap[mKey] = {
              key: mKey,
              conversations: [],
            }
            monthsOrder.push(mKey)
          }

          monthsMap[mKey].conversations.push(singleConv)
        }

        // Ordenar cronologicamente: mais antigo -> mais recente
        monthsOrder.sort(function (a, b) {
          if (a === 'sem-data') return 1
          if (b === 'sem-data') return -1
          return a.localeCompare(b)
        })

        // Extrair apenas meses com registros REAIS de 3R
        var validMonthsForParticipant = []
        var partRaw3R = {}

        for (var moi = 0; moi < monthsOrder.length; moi++) {
          var monthKey = monthsOrder[moi]
          var convList = monthsMap[monthKey].conversations

          var realRz = []
          var realRes = []
          var realRl = []

          for (var cli = 0; cli < convList.length; cli++) {
            var itemConv = convList[cli]
            var rzVal = itemConv.getString('realizacoes') || ''
            var resVal = itemConv.getString('resultados') || ''
            var rlVal = itemConv.getString('regiao_de_lucro') || ''

            if (rzVal && rzVal.trim()) {
              var rzLines = rzVal.split('\n')
              for (var rli = 0; rli < rzLines.length; rli++) {
                var rzCl = rzLines[rli].replace(/^[-*•\d.)\]]\s*/, '').trim()
                if (
                  rzCl &&
                  rzCl !== methodology.EMPTY_FIELD_CONVENTION &&
                  rzCl !== 'Não identificado neste período.' &&
                  rzCl !== 'Não informado'
                ) {
                  if (realRz.indexOf(rzCl) === -1) realRz.push(rzCl)
                }
              }
            }

            if (resVal && resVal.trim()) {
              var resLines = resVal.split('\n')
              for (var reli = 0; reli < resLines.length; reli++) {
                var resCl = resLines[reli].replace(/^[-*•\d.)\]]\s*/, '').trim()
                if (
                  resCl &&
                  resCl !== methodology.EMPTY_FIELD_CONVENTION &&
                  resCl !== 'Não identificado neste período.' &&
                  resCl !== 'Não informado'
                ) {
                  if (realRes.indexOf(resCl) === -1) realRes.push(resCl)
                }
              }
            }

            // Região de lucro é inteligência comercial interna Metanoia — nunca exposta ao participante
            if (userRole !== 'participante' && rlVal && rlVal.trim()) {
              var rlLines = rlVal.split('\n')
              for (var rli2 = 0; rli2 < rlLines.length; rli2++) {
                var rlCl = rlLines[rli2].replace(/^[-*•\d.)\]]\s*/, '').trim()
                if (
                  rlCl &&
                  rlCl !== methodology.EMPTY_FIELD_CONVENTION &&
                  rlCl !== 'Não identificado neste período.' &&
                  rlCl !== 'Não informado'
                ) {
                  if (realRl.indexOf(rlCl) === -1) realRl.push(rlCl)
                }
              }
            }
          }

          // REGRA ANTI-INVENÇÃO: Mês sem NENHUM dos três registros não gera estação
          if (realRz.length > 0 || realRes.length > 0 || realRl.length > 0) {
            validMonthsForParticipant.push(monthKey)
            partRaw3R[monthKey] = {
              realizacoes: realRz,
              resultados: realRes,
              regiao_de_lucro: realRl,
              conversations_count: convList.length,
            }
          }
        }

        if (validMonthsForParticipant.length === 0) {
          continue
        }

        // Tentar síntese por IA para este participante, respeitando estritamente os fatos
        var aiSummaryByMonth = {}
        try {
          const methodologyBlock = methodology.buildMethodologyPromptSection({
            operationType: 'history_3r',
          })
          var promptLines = []
          promptLines.push(
            'Você é o auditor e sintetizador da metodologia Metanoia (Educação para Realizações & Resultados • Metodologia Prosa & 3R).',
          )
          promptLines.push(
            'Consolide os 3Rs de cada mês do participante "' +
              pRec.getString('name') +
              '" em bullets curtos e de alto impacto (3 a 5 por card), eliminando repetições e mantendo estritamente a verdade e fidelidade factual.',
          )
          promptLines.push('')
          promptLines.push(methodologyBlock)
          promptLines.push('')
          promptLines.push('CRITÉRIOS ESPECÍFICOS DE HISTÓRICO 3R:')
          promptLines.push(
            '1. Baseie-se ESTRITAMENTE no texto comprovado dos registros fornecidos abaixo.',
          )
          promptLines.push(
            '2. NUNCA invente entregas, projetos, números, métricas ou metas não citadas.',
          )
          promptLines.push(
            '3. Distinções obrigatórias: Realização ≠ Resultado (entrega é realização; efeito/métrica é resultado); Experimentação ≠ Realização; Intenção ≠ Ação.',
          )
          promptLines.push(
            '4. Leitura neutra sem viés de avanço automático: registre manutenções, dificuldades ou desafios sem positividade artificial.',
          )
          promptLines.push(
            '5. Região de Lucro (campo de inteligência comercial interna Metanoia): necessidade percebida NÃO é oportunidade comercial. Indício vago deve ser marcado como "[A investigar]". NUNCA inventar interesse comercial, intenção de compra ou disponibilidade.',
          )
          promptLines.push(
            '6. Se um campo não tiver nenhum dado comprovado naquele mês, retorne array VAZIO [].',
          )
          promptLines.push('7. Retorne APENAS um JSON array puro no seguinte formato:')
          promptLines.push(
            '[{"mes":"YYYY-MM","realizacoes":["bullet 1"],"resultados":["bullet 1"],"regiao_de_lucro":["bullet 1"]}]',
          )
          promptLines.push('')
          promptLines.push('REGISTROS DO PARTICIPANTE:')

          for (var vmi = 0; vmi < validMonthsForParticipant.length; vmi++) {
            var vmKey = validMonthsForParticipant[vmi]
            var rawM = partRaw3R[vmKey]
            promptLines.push('\n=== MÊS: ' + vmKey + ' ===')
            promptLines.push(
              'Realizações: ' +
                (rawM.realizacoes.length > 0 ? rawM.realizacoes.join('; ') : '(nenhuma)'),
            )
            promptLines.push(
              'Resultados: ' +
                (rawM.resultados.length > 0 ? rawM.resultados.join('; ') : '(nenhum)'),
            )
            promptLines.push(
              'Região de Lucro: ' +
                (rawM.regiao_de_lucro.length > 0 ? rawM.regiao_de_lucro.join('; ') : '(nenhuma)'),
            )
          }

          var fullPrompt = promptLines.join('\n')
          var aiResText = ''

          try {
            var chatRes = $ai.chat({
              model: 'fast',
              messages: [
                {
                  role: 'system',
                  content:
                    'Você consolida os 3Rs da Metanoia de forma factual e concisa. Responda APENAS JSON puro sem markdown ou texto adicional.',
                },
                { role: 'user', content: fullPrompt },
              ],
            })
            if (chatRes && chatRes.choices && chatRes.choices.length > 0) {
              aiResText = chatRes.choices[0].message.content || ''
            }
          } catch (_) {}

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
              for (var api2 = 0; api2 < parsed.length; api2++) {
                var pItem = parsed[api2]
                if (pItem && pItem.mes) {
                  aiSummaryByMonth[pItem.mes] = pItem
                }
              }
            }
          }
        } catch (_) {
          // IA falhou; fallback factual será usado automaticamente
        }

        // Montar os meses consolidados finais do participante
        var finalParticipantMonths = []
        for (var fmi = 0; fmi < validMonthsForParticipant.length; fmi++) {
          var fKey = validMonthsForParticipant[fmi]
          var rawObj = partRaw3R[fKey]
          var aiObj = aiSummaryByMonth[fKey]

          var fRz = []
          var fRes = []
          var fRl = []

          // Realizações: apenas se houver dado factual registrado
          if (rawObj.realizacoes.length > 0) {
            if (aiObj && Array.isArray(aiObj.realizacoes) && aiObj.realizacoes.length > 0) {
              fRz = aiObj.realizacoes
                .map(function (s) {
                  return typeof s === 'string' ? s.trim() : ''
                })
                .filter(function (s) {
                  return (
                    s.length > 0 &&
                    s !== methodology.EMPTY_FIELD_CONVENTION &&
                    s !== 'Não identificado neste período.' &&
                    s !== 'Não informado'
                  )
                })
                .slice(0, 5)
            }
            if (fRz.length === 0) {
              fRz = rawObj.realizacoes.slice(0, 5)
            }
          }

          // Resultados: apenas se houver dado factual registrado
          if (rawObj.resultados.length > 0) {
            if (aiObj && Array.isArray(aiObj.resultados) && aiObj.resultados.length > 0) {
              fRes = aiObj.resultados
                .map(function (s) {
                  return typeof s === 'string' ? s.trim() : ''
                })
                .filter(function (s) {
                  return (
                    s.length > 0 &&
                    s !== methodology.EMPTY_FIELD_CONVENTION &&
                    s !== 'Não identificado neste período.' &&
                    s !== 'Não informado'
                  )
                })
                .slice(0, 5)
            }
            if (fRes.length === 0) {
              fRes = rawObj.resultados.slice(0, 5)
            }
          }

          // Região de Lucro: apenas se houver dado factual registrado E o usuário não for participante
          if (userRole !== 'participante' && rawObj.regiao_de_lucro.length > 0) {
            if (aiObj && Array.isArray(aiObj.regiao_de_lucro) && aiObj.regiao_de_lucro.length > 0) {
              fRl = aiObj.regiao_de_lucro
                .map(function (s) {
                  return typeof s === 'string' ? s.trim() : ''
                })
                .filter(function (s) {
                  return (
                    s.length > 0 &&
                    s !== methodology.EMPTY_FIELD_CONVENTION &&
                    s !== 'Não identificado neste período.' &&
                    s !== 'Não informado'
                  )
                })
                .slice(0, 5)
            }
            if (fRl.length === 0) {
              fRl = rawObj.regiao_de_lucro.slice(0, 5)
            }
          }

          // Se após filtros existir ao menos um eixo com bullets
          if (fRz.length > 0 || fRes.length > 0 || fRl.length > 0) {
            var mSummary = {
              key: fKey,
              conversations_count: rawObj.conversations_count,
              realizacoes: fRz,
              resultados: fRes,
              regiao_de_lucro: fRl,
            }
            finalParticipantMonths.push(mSummary)

            // Retrocompatibilidade para months geral
            if (!allOverallMonthsMap[fKey]) {
              allOverallMonthsMap[fKey] = {
                key: fKey,
                conversations_count: 0,
                realizacoes: [],
                resultados: [],
                regiao_de_lucro: [],
              }
            }
            allOverallMonthsMap[fKey].conversations_count += rawObj.conversations_count
            for (var rzi = 0; rzi < fRz.length; rzi++) {
              if (allOverallMonthsMap[fKey].realizacoes.indexOf(fRz[rzi]) === -1) {
                allOverallMonthsMap[fKey].realizacoes.push(fRz[rzi])
              }
            }
            for (var resi = 0; resi < fRes.length; resi++) {
              if (allOverallMonthsMap[fKey].resultados.indexOf(fRes[resi]) === -1) {
                allOverallMonthsMap[fKey].resultados.push(fRes[resi])
              }
            }
            for (var rli3 = 0; rli3 < fRl.length; rli3++) {
              if (allOverallMonthsMap[fKey].regiao_de_lucro.indexOf(fRl[rli3]) === -1) {
                allOverallMonthsMap[fKey].regiao_de_lucro.push(fRl[rli3])
              }
            }
          }
        }

        if (finalParticipantMonths.length > 0) {
          participantsResult.push({
            id: pRec.id,
            name: pRec.getString('name'),
            company: pRec.getString('company') || '',
            role: pRec.getString('role') || '',
            avatar: pRec.getString('avatar') || '',
            status: pRec.getString('status') || 'ativo',
            months: finalParticipantMonths,
          })
        }
      }

      // Ordenar months geral cronologicamente mais antigo -> mais recente
      var overallKeys = Object.keys(allOverallMonthsMap)
      overallKeys.sort(function (a, b) {
        if (a === 'sem-data') return 1
        if (b === 'sem-data') return -1
        return a.localeCompare(b)
      })
      var overallMonthsList = []
      for (var oki = 0; oki < overallKeys.length; oki++) {
        var oKey = overallKeys[oki]
        var oItem = allOverallMonthsMap[oKey]
        overallMonthsList.push({
          key: oKey,
          conversations_count: oItem.conversations_count,
          realizacoes: oItem.realizacoes.slice(0, 5),
          resultados: oItem.resultados.slice(0, 5),
          regiao_de_lucro: oItem.regiao_de_lucro.slice(0, 5),
        })
      }

      return e.json(200, {
        participants: participantsResult,
        months: overallMonthsList,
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
