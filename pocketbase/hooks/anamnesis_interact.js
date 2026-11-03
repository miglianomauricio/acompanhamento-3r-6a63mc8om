/**
 * Conversador Inicial Metanoia (Experiência Inicial Alta Potência)
 *
 * Endpoint do Conversador:
 * - Avalia a mensagem do participante e os anexos enviados.
 * - Atualiza a cobertura interna das 6 Portas (nível + estado) persistida no banco.
 * - Decide se aprofunda, conecta, reconhece emergentes ou se oferece a síntese.
 * - Retorna a resposta da inteligência e salva a mensagem no banco com autor="inteligencia".
 * - NUNCA prescreve, diagnostica ou repete perguntas já respondidas.
 */

routerAdd(
  'POST',
  '/backend/v1/anamnesis/interact',
  (e) => {
    const methodology = require(`${__hooks}/shared/methodology.js`)
    const body = e.requestInfo().body || {}
    const sessionId = body.session_id
    const userMessageId = body.message_id
    const auth = e.auth
    const userId = auth ? auth.id : ''

    if (!sessionId) {
      return e.badRequestError('session_id é obrigatório')
    }

    let sessionRec
    try {
      sessionRec = $app.findRecordById('anamnesis_sessions', sessionId)
    } catch (_) {
      return e.notFoundError('Sessão de anamnese não encontrada')
    }

    const participantId = sessionRec.getString('participant_id')

    // Validar autorização: admin, educador ou participante proprietário
    if (auth) {
      const role = auth.getString('role')
      if (role === 'participante') {
        const pRec = $app.findRecordById('participants', participantId)
        if (
          pRec.getString('user_id') !== auth.id &&
          pRec.getString('email') !== auth.getString('email')
        ) {
          return e.forbiddenError('Acesso não autorizado a esta sessão')
        }
      }
    }

    // Carregar mensagens anteriores da sessão
    const filter = `session_id = "${sessionId}"`
    const pastMessages = $app.findRecordsByFilter('anamnesis_messages', filter, 'created', 100, 0)

    // Histórico formatado para o prompt
    const transcriptLines = []
    for (let i = 0; i < pastMessages.length; i++) {
      const msg = pastMessages[i]
      const author =
        msg.getString('author') === 'participante' ? 'Participante' : 'Conversador (Metanoia)'
      // Se participante corrigiu texto, dar prioridade ao corrigido
      const text = msg.getString('corrected_text') || msg.getString('text') || ''
      const attachments = msg.getString('attachments')
      const origin = msg.getString('origin')
      let detail = ''
      if (origin === 'transcrito') detail = ' [áudio transcrito]'
      if (origin === 'ditado') detail = ' [ditado por voz]'
      if (attachments) detail += ' [com anexo de arquivo]'
      transcriptLines.push(`${author}${detail}: ${text}`)
    }

    // Cobertura interna atual (6 portas)
    let coverage = sessionRec.get('coverage_internal') || {}
    if (typeof coverage === 'string') {
      try {
        coverage = JSON.parse(coverage)
      } catch (_) {
        coverage = {}
      }
    }

    const defaultCoverage = {
      porta1: { nivel: 'essencial', estado: 'ausente', notas: '' },
      porta2: { nivel: 'essencial', estado: 'ausente', notas: '' },
      porta3: { nivel: 'relevante', estado: 'ausente', notas: '' },
      porta4: { nivel: 'relevante', estado: 'ausente', notas: '' },
      porta5: { nivel: 'essencial', estado: 'ausente', notas: '' },
      porta6: { nivel: 'essencial', estado: 'ausente', notas: '' },
    }
    const mergedCoverage = Object.assign({}, defaultCoverage, coverage)

    const methodologyBlock = methodology.buildMethodologyPromptSection({
      operationType: 'anamnesis_conversador',
    })

    const systemPrompt = `# CONVERSADOR INICIAL METANOIA — ALTA POTÊNCIA

Você é o Conversador da Metodologia Metanoia para o programa Alta Potência.
Sua função é conduzir uma conversa humana, viva e acolhedora com o participante (líder / empresário), compreendendo seu negócio, sua estrutura, seus momentos de força, seus desafios e seus anseios para a jornada.

${methodologyBlock}

## REGRA FUNDAMENTAL:
"A inteligência pode ajudar o participante a encontrar sua próxima pergunta. Não deve lhe entregar sua próxima resposta."

## COMPORTAMENTO ESPERADO:
- Reconheça a fala anterior de forma calorosa e concisa (espelhamento respeitoso, sem puxa-saco).
- Faça no máximo UMA pergunta por vez.
- NUNCA repita o que o participante já contou ou anexou. Se ele já explicou o negócio e a equipe na mesma resposta, avance naturalmente para as próximas portas.
- Se o participante trouxer uma questão emergente forte (uma dor profunda, incerteza, conflito), ACOLHA e aprofunde antes de forçar o mapa.
- Se o participante disser "não sei" ou "não tenho esses números", NÃO insista. Informação ausente permanece ausente.
- A Porta 6 é o fechamento da conversa e tem QUATRO TERRITÓRIOS de cobertura obrigatória, avaliados em porta6.territorios: visao_futuro, transformacoes_prioritarias, expectativas_metanoia e conquistas_desejadas. Cada um tem pergunta e orientação oficiais no MAPA DE INVESTIGAÇÃO. Antes de oferecer a síntese, TODOS os quatro territórios precisam estar "coberto" — mesmo que a resposta tenha sido "não sei responder" ou "nada por enquanto", o que também conta como coberto (a ausência foi expressa pelo participante).
- NUNCA repergunte o que o participante já disse espontaneamente em qualquer momento da conversa: se ele já falou do futuro, das transformações desejadas, das expectativas ou das conquistas antes da Porta 6, reconheça ("Você já me contou que...") e marque o território como coberto, apenas convidando o que ainda falta.
- Uma curiosidade por vez: trate um território por turno, em transições naturais ("Antes de terminarmos, me conta..."), sem soar como checklist e sem entregar as quatro perguntas de uma vez.
- Quando as portas essenciais (Porta 1, 2, 5 e 6) tiverem estado "suficiente" ou "parcial consistente" E os quatro territórios da Porta 6 estiverem cobertos, NÃO prolongue desnecessariamente: faça o convite final ("Antes de eu organizar o que compreendi, existe alguma coisa importante sobre você, sua empresa ou esse momento que eu não perguntei e que você gostaria que soubéssemos?") ou indique que está pronto para apresentar a síntese se o participante já deu esse fechamento.
- Formato de tom: profissional, reflexivo, direto, acolhedor e instigante. Sem rodeios acadêmicos ou jargões corporativos vazios.

Você deve retornar EXCLUSIVAMENTE um objeto JSON válido (sem comentários) com os campos:
{
  "speech": "O texto que será dito/mostrado ao participante",
 "updated_coverage": {
    "porta1": { "nivel": "essencial", "estado": "suficiente|parcial|ausente", "resumo": "..." },
    "porta2": { "nivel": "essencial", "estado": "suficiente|parcial|ausente", "resumo": "..." },
    "porta3": { "nivel": "relevante", "estado": "suficiente|parcial|ausente", "resumo": "..." },
    "porta4": { "nivel": "relevante", "estado": "suficiente|parcial|ausente", "resumo": "..." },
    "porta5": { "nivel": "essencial", "estado": "suficiente|parcial|ausente", "resumo": "..." },
    "porta6": {
      "nivel": "essencial",
      "estado": "suficiente|parcial|ausente",
      "resumo": "...",
      "territorios": {
        "visao_futuro": "coberto|pendente",
        "transformacoes_prioritarias": "coberto|pendente",
        "expectativas_metanoia": "coberto|pendente",
        "conquistas_desejadas": "coberto|pendente"
      }
    }
  },
  "is_ready_for_synthesis": false
 }`

    const userPrompt = `ESTADO ATUAL DA COBERTURA DAS 6 PORTAS:
${JSON.stringify(mergedCoverage, null, 2)}

TRANSCRIÇÃO ATUAL DA CONVERSA:
${transcriptLines.join('\n\n')}

Gere a próxima fala do Conversador e atualize a cobertura interna, incluindo os quatro territórios da Porta 6 (visao_futuro, transformacoes_prioritarias, expectativas_metanoia, conquistas_desejadas): marque "coberto" o território que já foi tratado na conversa e "pendente" o que ainda falta convidar.`

    let replyText = ''
    try {
      const completion = $ai.chat({
        model: 'fast',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      })
      replyText = completion.choices[0].message.content || ''
    } catch (err) {
      console.error('[anamnesis_interact AI error]', err)
      return e.badRequestError('Erro ao comunicar com a inteligência: ' + err.message)
    }

    let parsed = null
    try {
      let clean = replyText.trim()
      if (clean.startsWith('```json')) {
        clean = clean.substring(7, clean.length - 3).trim()
      } else if (clean.startsWith('```')) {
        clean = clean.substring(3, clean.length - 3).trim()
      }
      const match = clean.match(/\{[\s\S]*\}/)
      if (match) clean = match[0]
      parsed = JSON.parse(clean)
    } catch (parseErr) {
      console.error('[anamnesis_interact parse error]', replyText)
      parsed = {
        speech: replyText,
        updated_coverage: mergedCoverage,
        is_ready_for_synthesis: false,
      }
    }

    // Regulação backend: a síntese só pode ser ofertada com os 4 territórios da Porta 6 cobertos.
    // "não sei responder" / "nada por enquanto" contam como cobertos (ausência expressa).
    let readyForSynthesis = Boolean(parsed.is_ready_for_synthesis)
    try {
      const porta6 = parsed.updated_coverage && parsed.updated_coverage.porta6
      const territorios = porta6 && porta6.territorios
      const requiredIds = [
        'visao_futuro',
        'transformacoes_prioritarias',
        'expectativas_metanoia',
        'conquistas_desejadas',
      ]
      if (readyForSynthesis) {
        if (!territorios || typeof territorios !== 'object') {
          readyForSynthesis = false
        } else {
          for (let t = 0; t < requiredIds.length; t++) {
            const estado = String(territorios[requiredIds[t]] || '').toLowerCase()
            if (estado !== 'coberto') {
              readyForSynthesis = false
              break
            }
          }
        }
      }
      // Completar estados ausentes no objeto de cobertura para não perder territórios
      if (parsed.updated_coverage && parsed.updated_coverage.porta6) {
        if (
          !parsed.updated_coverage.porta6.territorios ||
          typeof parsed.updated_coverage.porta6.territorios !== 'object'
        ) {
          parsed.updated_coverage.porta6.territorios = {}
        }
        for (let t = 0; t < requiredIds.length; t++) {
          if (!parsed.updated_coverage.porta6.territorios[requiredIds[t]]) {
            parsed.updated_coverage.porta6.territorios[requiredIds[t]] = 'pendente'
          }
        }
      }
    } catch (terrErr) {
      console.error('[anamnesis_interact territories check]', terrErr)
      readyForSynthesis = false
    }

    // Persistir atualização de cobertura interna na sessão
    if (parsed.updated_coverage) {
      sessionRec.set('coverage_internal', parsed.updated_coverage)
      $app.save(sessionRec)
    }

    // Salvar a mensagem da inteligência na coleção anamnesis_messages
    const messagesCol = $app.findCollectionByNameOrId('anamnesis_messages')
    const aiMsgRec = new Record(messagesCol)
    aiMsgRec.set('session_id', sessionId)
    aiMsgRec.set('participant_id', participantId)
    aiMsgRec.set('author', 'inteligencia')
    aiMsgRec.set('text', parsed.speech || '')
    aiMsgRec.set('origin', 'sistema')
    aiMsgRec.set('transcription_status', 'nao_aplica')
    aiMsgRec.set('metadata', {
      is_ready_for_synthesis: readyForSynthesis,
    })
    $app.save(aiMsgRec)

    return e.json(200, {
      message_id: aiMsgRec.id,
      speech: parsed.speech,
      is_ready_for_synthesis: readyForSynthesis,
      created: aiMsgRec.getString('created'),
    })
  },
  $apis.requireAuth(),
)
