routerAdd(
  'POST',
  '/backend/v1/synthesize',
  (e) => {
    const body = e.requestInfo().body || {}
    const notes = body.notes
    if (!notes || typeof notes !== 'string') {
      return e.badRequestError('Notes are required')
    }

    const prompt = `Você é um assistente do Educador-Guia da Metanoia.
Abaixo estão anotações brutas de uma conversa com um participante.
Por favor, sintetize as anotações e preencha os 5 pilares da metodologia:
- consciencia (O que o participante passou a perceber?)
- escolha (Que decisão ou posicionamento surgiu?)
- realizacao (O que foi feito de concreto?)
- impacto (O que isso produziu no negócio/cultura?)
- continuidade (Qual o próximo passo?)
- stage (Escolha UM exatamente: sem_aplicacao, consciencia, escolha, experimentacao, realizacao, impacto, evidencia, expansao)

Retorne APENAS um objeto JSON válido contendo as 6 chaves em minúsculo. Nada mais.
Anotações:
${notes}
`

    try {
      const reply = $ai.chat({
        model: 'fast',
        messages: [{ role: 'user', content: prompt }],
      })

      let text = reply.choices[0].message.content.trim()
      if (text.startsWith('```json')) {
        text = text.substring(7, text.length - 3).trim()
      } else if (text.startsWith('```')) {
        text = text.substring(3, text.length - 3).trim()
      }

      const data = JSON.parse(text)
      return e.json(200, data)
    } catch (err) {
      return e.badRequestError('Failed to synthesize notes: ' + err.message)
    }
  },
  $apis.requireAuth(),
)
