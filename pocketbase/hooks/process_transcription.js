routerAdd(
  'POST',
  '/backend/v1/process-transcription',
  (e) => {
    const body = e.requestInfo().body || {}
    const text = body.text
    const filename = body.filename || ''

    if (!text || typeof text !== 'string' || !text.trim()) {
      return e.badRequestError('Não foi possível extrair texto do arquivo. Tente um arquivo .txt.')
    }

    const maxChars = 15000
    const truncated =
      text.length > maxChars ? text.substring(0, maxChars) + '\n[... truncado]' : text

    const prompt = `Você é um assistente do Educador-Guia da Metanoia.
Abaixo está a transcrição de uma reunião com um participante.
Extraia os pontos-chave e preencha os campos da metodologia:
- consciencia (Revelação: O que o participante passou a perceber?)
- escolha (Significação: Que decisão ou posicionamento surgiu?)
- realizacao (Experimentação: O que foi feito de concreto?)
- impacto (Incorporação: O que isso produziu no negócio/cultura?)
- continuidade (Qual o próximo passo?)
- realizacoes (Realizações: O que foi realizado?)
- resultados (Resultados: Quais os resultados obtidos?)
- regiao_de_lucro (Região de Lucro: Qual a região de lucro identificada?)

Retorne APENAS um objeto JSON válido contendo as 8 chaves em minúsculo. Nada mais.
Se um campo não tiver informação suficiente, retorne string vazia.
Transcrição:
${truncated}
`

    try {
      const reply = $ai.chat({
        model: 'fast',
        messages: [{ role: 'user', content: prompt }],
      })

      let content = reply.choices[0].message.content.trim()
      if (content.startsWith('```json')) {
        content = content.substring(7, content.length - 3).trim()
      } else if (content.startsWith('```')) {
        content = content.substring(3, content.length - 3).trim()
      }

      const data = JSON.parse(content)
      return e.json(200, data)
    } catch (err) {
      return e.badRequestError('Falha ao processar transcrição: ' + err.message)
    }
  },
  $apis.requireAuth(),
)
