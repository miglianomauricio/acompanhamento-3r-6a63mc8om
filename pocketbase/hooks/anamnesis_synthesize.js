/**
 * Síntese da Anamnese Inicial (5 Seções com Proveniência N:M)
 *
 * Endpoint:
 * POST /backend/v1/anamnesis/synthesize
 *
 * Constrói a síntese organizada a partir das mensagens e anexos da conversa.
 * Cada seção possui conteúdo textual e array de source_refs [{type, id, autor, timestamp, trecho, arquivo, origem}].
 * Salva a nova versão em session.synthesis_versions e atualiza status para 'aguardando_validacao'.
 */

routerAdd(
  'POST',
  '/backend/v1/anamnesis/synthesize',
  (e) => {
    const methodology = require(`${__hooks}/shared/methodology.js`)
    const body = e.requestInfo().body || {}
    const sessionId = body.session_id
    const adjustmentNotes = body.adjustment_notes || ''
    const auth = e.auth

    if (!sessionId) {
      return e.badRequestError('session_id é obrigatório')
    }

    let sessionRec
    try {
      sessionRec = $app.findRecordById('anamnesis_sessions', sessionId)
    } catch (_) {
      return e.notFoundError('Sessão não encontrada')
    }

    const participantId = sessionRec.getString('participant_id')

    // Validar autorização
    if (auth && auth.getString('role') === 'participante') {
      const pRec = $app.findRecordById('participants', participantId)
      if (
        pRec.getString('user_id') !== auth.id &&
        pRec.getString('email') !== auth.getString('email')
      ) {
        return e.forbiddenError('Acesso não autorizado')
      }
    }

    const filter = `session_id = "${sessionId}"`
    const messages = $app.findRecordsByFilter('anamnesis_messages', filter, 'created', 100, 0)

    const rawTranscript = []
    const messageInventory = []
    for (let i = 0; i < messages.length; i++) {
      const m = messages[i]
      const author = m.getString('author') === 'participante' ? 'Participante' : 'Conversador'
      const text = m.getString('corrected_text') || m.getString('text') || ''
      const origin = m.getString('origin')
      const attachments = m.getString('attachments')
      const id = m.id
      const created = m.getString('created')

      messageInventory.push({
        id: id,
        author: author,
        text: text,
        origin: origin,
        hasAttachments: Boolean(attachments),
        timestamp: created,
      })

      rawTranscript.push(
        `[ID: ${id}] (${created}) ${author}: ${text}${attachments ? ' [anexo incluído]' : ''}`,
      )
    }

    const methodologyBlock = methodology.buildMethodologyPromptSection({
      operationType: 'anamnesis_synthesis',
    })

    const systemPrompt = `# GERADOR DE SÍNTESE DE ANAMNESE — METANOIA

Sua tarefa é organizar e devolver o que foi compreendido da conversa inicial com o participante, dividindo estritamente nas 7 seções obrigatórias:
1. "MEU NEGÓCIO"
2. "QUANDO ESTAMOS FUNCIONANDO BEM..."
3. "HOJE, O QUE MAIS MERECE MINHA ATENÇÃO..."
4. "NESTE PERCURSO QUERO CONSTRUIR..."
5. "VOU SENTIR QUE VALEU A PENA SE..."
6. "O QUE DESEJO CONSTRUIR" — visão de futuro (2 anos), transformações prioritárias e conquistas desejadas
7. "O QUE ESPERO DA METANOIA" — expectativas em relação à metanoia e ao percurso Alta Potência

${methodologyBlock}

## REGRAS DE SÍNTESE:
- Use texto claro, objetivo, na primeira ou terceira pessoa respeitando a voz do participante.
- NÃO invente detalhes ausentes. Se uma seção não tiver evidência suficiente, use EXATAMENTE "${methodology.EMPTY_FIELD_CONVENTION}".
- NUNCA proponha soluções para o desafio na seção 3. Apenas descreva o desafio como relatado.
- PROVENIÊNCIA (source_refs): Para cada uma das 7 seções, você deve indicar os IDs das mensagens de onde o conteúdo foi extraído.
- Seções 6 e 7: preserve o sentido das declarações do participante, sem interpretações não sustentadas. Se o participante disse "não sei responder" ou não abordou o território, use o texto de campo vazio.
${adjustmentNotes ? `\n## PEDIDO DE AJUSTE DO PARTICIPANTE:\nO participante solicitou o seguinte ajuste na versão anterior:\n"${adjustmentNotes}"\nLeve em consideração esse ajuste para refinar o texto com máxima precisão.` : ''}

Retorne EXCLUSIVAMENTE um objeto JSON válido no formato:
{
  "meu_negocio": { "texto": "...", "source_msg_ids": ["msg_id_1"] },
  "quando_funciona_bem": { "texto": "...", "source_msg_ids": ["msg_id_2"] },
  "desafio_atual": { "texto": "...", "source_msg_ids": ["msg_id_3"] },
  "quero_construir": { "texto": "...", "source_msg_ids": ["msg_id_4"] },
  "valeu_a_pena": { "texto": "...", "source_msg_ids": ["msg_id_5"] },
  "desejo_construir": { "texto": "...", "source_msg_ids": ["msg_id_6"] },
  "espero_da_metanoia": { "texto": "...", "source_msg_ids": ["msg_id_7"] }
 }`

    const userPrompt = `HISTÓRICO DA CONVERSA:
${rawTranscript.join('\n\n')}

Gere a síntese das 7 seções com os IDs das fontes.`

    let reply = ''
    try {
      const completion = $ai.chat({
        model: 'fast',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      })
      reply = completion.choices[0].message.content || ''
    } catch (err) {
      console.error('[synthesize error]', err)
      return e.badRequestError('Erro ao gerar síntese: ' + err.message)
    }

    let parsed = {}
    try {
      let clean = reply.trim()
      if (clean.startsWith('```json')) clean = clean.substring(7, clean.length - 3).trim()
      else if (clean.startsWith('```')) clean = clean.substring(3, clean.length - 3).trim()
      const m = clean.match(/\{[\s\S]*\}/)
      if (m) clean = m[0]
      parsed = JSON.parse(clean)
    } catch (err) {
      console.error('[synthesize parse error]', reply)
      return e.badRequestError('Falha ao processar resposta JSON da síntese')
    }

    // Helper para montar proveniência estruturada N:M
    const buildSourceRefs = (ids) => {
      const refs = []
      if (!Array.isArray(ids)) return refs
      for (let i = 0; i < ids.length; i++) {
        const id = ids[i]
        const found = messageInventory.find((item) => item.id === id)
        if (found) {
          refs.push({
            type: 'message',
            id: found.id,
            autor: found.author,
            timestamp: found.timestamp,
            trecho: found.text.substring(0, 140),
            origem: found.origin,
          })
        }
      }
      return refs
    }

    const empty = methodology.EMPTY_FIELD_CONVENTION

    const newSynthesisVersion = {
      version_number: 1,
      generated_at: new Date().toISOString(),
      adjustment_notes: adjustmentNotes || null,
      sections: {
        meu_negocio: {
          title: 'MEU NEGÓCIO',
          texto: (parsed.meu_negocio && parsed.meu_negocio.texto) || empty,
          source_refs: buildSourceRefs(parsed.meu_negocio ? parsed.meu_negocio.source_msg_ids : []),
        },
        quando_funciona_bem: {
          title: 'QUANDO ESTAMOS FUNCIONANDO BEM...',
          texto: (parsed.quando_funciona_bem && parsed.quando_funciona_bem.texto) || empty,
          source_refs: buildSourceRefs(
            parsed.quando_funciona_bem ? parsed.quando_funciona_bem.source_msg_ids : [],
          ),
        },
        desafio_atual: {
          title: 'HOJE, O QUE MAIS MERECE MINHA ATENÇÃO...',
          texto: (parsed.desafio_atual && parsed.desafio_atual.texto) || empty,
          source_refs: buildSourceRefs(
            parsed.desafio_atual ? parsed.desafio_atual.source_msg_ids : [],
          ),
        },
        quero_construir: {
          title: 'NESTE PERCURSO QUERO CONSTRUIR...',
          texto: (parsed.quero_construir && parsed.quero_construir.texto) || empty,
          source_refs: buildSourceRefs(
            parsed.quero_construir ? parsed.quero_construir.source_msg_ids : [],
          ),
        },
        valeu_a_pena: {
          title: 'VOU SENTIR QUE VALEU A PENA SE...',
          texto: (parsed.valeu_a_pena && parsed.valeu_a_pena.texto) || empty,
          source_refs: buildSourceRefs(
            parsed.valeu_a_pena ? parsed.valeu_a_pena.source_msg_ids : [],
          ),
        },
        desejo_construir: {
          title: 'O QUE DESEJO CONSTRUIR',
          texto: (parsed.desejo_construir && parsed.desejo_construir.texto) || empty,
          source_refs: buildSourceRefs(
            parsed.desejo_construir ? parsed.desejo_construir.source_msg_ids : [],
          ),
        },
        espero_da_metanoia: {
          title: 'O QUE ESPERO DA METANOIA',
          texto: (parsed.espero_da_metanoia && parsed.espero_da_metanoia.texto) || empty,
          source_refs: buildSourceRefs(
            parsed.espero_da_metanoia ? parsed.espero_da_metanoia.source_msg_ids : [],
          ),
        },
      },
    }

    // Carregar histórico de versões de síntese existentes
    let versions = sessionRec.get('synthesis_versions') || []
    if (typeof versions === 'string') {
      try {
        versions = JSON.parse(versions)
      } catch (_) {
        versions = []
      }
    }
    if (!Array.isArray(versions)) versions = []

    newSynthesisVersion.version_number = versions.length + 1
    versions.push(newSynthesisVersion)

    sessionRec.set('synthesis_versions', versions)
    sessionRec.set('status', 'aguardando_validacao')
    $app.save(sessionRec)

    return e.json(200, {
      version: newSynthesisVersion,
      total_versions: versions.length,
      status: 'aguardando_validacao',
    })
  },
  $apis.requireAuth(),
)
