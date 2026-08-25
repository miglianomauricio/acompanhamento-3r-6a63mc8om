routerAdd(
  'POST',
  '/backend/v1/synthesize',
  (e) => {
    const body = e.requestInfo().body || {}
    const notes = body.notes
    const userId = e.auth ? e.auth.id : ''

    if (!notes || typeof notes !== 'string' || !notes.trim()) {
      return e.badRequestError('Notes are required')
    }

    const maxChars = 35000
    const truncated =
      notes.length > maxChars ? notes.substring(0, maxChars) + '\n[... notas truncadas]' : notes

    const prompt = `Você é o "jornada-assistente", co-piloto do Educador-Guia da Metanoia / Metodologia 3R e Prosa.
Abaixo estão anotações brutas ou transcrição de uma conversa com um participante.
Sintetize as anotações e preencha os campos da metodologia:
- consciencia (Revelação: O que o participante escutou e acolheu?)
- escolha (Significado / Significação: O que passou a fazer sentido para ele?)
- realizacao (Experimentação: O que ele já tentou fazer?)
- impacto (Incorporação: O que se tornou natural?)
- continuidade (Qual o próximo passo?)
- realizacoes (Realizações: O que foi realizado?)
- resultados (Resultados: Quais os resultados obtidos?)
- regiao_de_lucro (Região de Lucro: Qual a região de lucro identificada?)
- self_perception_index (Índice de Percepção de Progresso: número inteiro de 0 a 10)
- synthesis (Síntese geral da conversa em 2 a 3 frases)

Retorne APENAS um objeto JSON válido contendo essas chaves.
Anotações:
${truncated}`

    try {
      let content = ''
      try {
        if (userId) {
          const agentRes = $ai.agent('jornada-assistente').chat({
            user_id: userId,
            message: prompt,
          })
          content = agentRes.content || ''
        }
      } catch (_) {
        // Fallback to direct $ai.chat
      }

      if (!content) {
        const reply = $ai.chat({
          model: 'fast',
          messages: [{ role: 'user', content: prompt }],
        })
        content = reply.choices[0].message.content || ''
      }

      let text = content.trim()
      if (text.startsWith('```json')) {
        text = text.substring(7, text.length - 3).trim()
      } else if (text.startsWith('```')) {
        text = text.substring(3, text.length - 3).trim()
      }
      const jsonMatch = text.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        text = jsonMatch[0]
      }

      const data = JSON.parse(text)
      if (typeof data.self_perception_index === 'number') {
        data.self_perception_index = Math.max(
          0,
          Math.min(10, Math.round(data.self_perception_index)),
        )
      } else if (typeof data.self_perception_index === 'string') {
        const parsed = parseInt(data.self_perception_index, 10)
        data.self_perception_index = isNaN(parsed) ? 5 : Math.max(0, Math.min(10, parsed))
      } else {
        data.self_perception_index = 5
      }

      return e.json(200, data)
    } catch (err) {
      return e.badRequestError('Failed to synthesize notes: ' + err.message)
    }
  },
  $apis.requireAuth(),
)
