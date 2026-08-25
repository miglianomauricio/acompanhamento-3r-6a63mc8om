routerAdd(
  'POST',
  '/backend/v1/process-transcription',
  (e) => {
    const body = e.requestInfo().body || {}
    const text = body.text
    const filename = body.filename || ''
    const userId = e.auth ? e.auth.id : ''

    if (!text || typeof text !== 'string' || !text.trim()) {
      return e.badRequestError('Nenhum texto de transcrição fornecido.')
    }

    const maxChars = 35000
    const truncated =
      text.length > maxChars ? text.substring(0, maxChars) + '\n[... transcrição truncada]' : text

    const prompt = `Você é o "jornada-assistente", co-piloto do Educador-Guia da Metanoia / Metodologia 3R e Prosa.
Abaixo está a transcrição de uma reunião de acompanhamento (Google Meet/presencial) com um participante.
Analise detalhadamente a transcrição e extraia os pontos-chave para preencher os campos da metodologia:

1. consciencia: "Revelação: O que o participante escutou e acolheu? O que passou a perceber?"
2. escolha: "Significado / Significação: O que passou a fazer sentido para ele? Que decisão ou posicionamento surgiu?"
3. realizacao: "Experimentação: O que ele já tentou fazer? O que foi feito de concreto?"
4. impacto: "Incorporação: O que se tornou natural? O que isso produziu no negócio ou cultura?"
5. realizacoes: "Realizações (3R): O que foi realizado?"
6. resultados: "Resultados (3R): Quais os resultados obtidos?"
7. regiao_de_lucro: "Região de Lucro (3R): Qual a região de lucro identificada?"
8. self_perception_index: Índice de Percepção de Progresso avaliado na conversa (número inteiro de 0 a 10). Se o participante ou educador mencionou uma nota/escala de progresso de 0 a 10, use-a; caso contrário, faça uma estimativa razoável entre 0 e 10 com base no avanço demonstrado.
9. continuidade: "Continuidade: Qual o próximo passo combinado ou recomendado?"
10. synthesis: "Síntese geral da conversa em 2 a 3 frases objetivas"

Retorne APENAS um objeto JSON válido contendo exatamente essas 10 chaves:
{
  "consciencia": "...",
  "escolha": "...",
  "realizacao": "...",
  "impacto": "...",
  "realizacoes": "...",
  "resultados": "...",
  "regiao_de_lucro": "...",
  "self_perception_index": 7,
  "continuidade": "...",
  "synthesis": "..."
}

Não inclua textos explicativos antes ou depois do JSON. Se um campo não tiver menção na conversa, retorne string vazia "". Para self_perception_index, retorne um número inteiro entre 0 e 10.

Transcrição:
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

      let clean = content.trim()
      if (clean.startsWith('```json')) {
        clean = clean.substring(7, clean.length - 3).trim()
      } else if (clean.startsWith('```')) {
        clean = clean.substring(3, clean.length - 3).trim()
      }
      const jsonMatch = clean.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        clean = jsonMatch[0]
      }

      const data = JSON.parse(clean)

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
      return e.badRequestError('Falha ao processar transcrição com IA: ' + err.message)
    }
  },
  $apis.requireAuth(),
)
