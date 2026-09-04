routerAdd(
  'POST',
  '/backend/v1/synthesize',
  (e) => {
    const body = e.requestInfo().body || {}
    const notes = body.notes
    const participantId = body.participant_id || ''
    const userId = e.auth ? e.auth.id : ''

    if (!notes || typeof notes !== 'string' || !notes.trim()) {
      return e.badRequestError('Nenhum texto de anotações fornecido.')
    }

    const maxChars = 35000
    const truncated =
      notes.length > maxChars ? notes.substring(0, maxChars) + '\n[... anotações truncadas]' : notes

    // Contexto histórico do participante se disponível
    let historyContext = ''
    let participantName = ''
    if (participantId) {
      try {
        const pRec = $app.findRecordById('participants', participantId)
        if (pRec) {
          participantName = pRec.getString('name') || ''
        }
      } catch (_) {}

      try {
        const pastConvs = $app.findRecordsByFilter(
          'conversations',
          'participant_id = "' + participantId + '"',
          '-date,-created',
          4,
          0,
        )
        if (pastConvs && pastConvs.length > 0) {
          const lines = []
          for (let pi = 0; pi < pastConvs.length; pi++) {
            const pc = pastConvs[pi]
            const d = pc.getString('date') || pc.getString('created') || 'Data anterior'
            lines.push('--- Conversa anterior (' + d + ') ---')
            if (pc.getString('synthesis')) lines.push('Síntese: ' + pc.getString('synthesis'))
            if (pc.getString('consciencia'))
              lines.push('Revelação anterior: ' + pc.getString('consciencia'))
            if (pc.getString('escolha'))
              lines.push('Significado anterior: ' + pc.getString('escolha'))
            if (pc.getString('realizacao'))
              lines.push('Experimentação anterior: ' + pc.getString('realizacao'))
            if (pc.getString('impacto'))
              lines.push('Incorporação anterior: ' + pc.getString('impacto'))
            if (pc.getString('realizacoes'))
              lines.push('Realizações anteriores: ' + pc.getString('realizacoes'))
            if (pc.getString('resultados'))
              lines.push('Resultados anteriores: ' + pc.getString('resultados'))
            if (pc.getString('continuidade'))
              lines.push('Próximos passos combinados: ' + pc.getString('continuidade'))
          }
          if (lines.length > 0) {
            historyContext =
              '\n\n# HISTÓRICO DA JORNADA DO PARTICIPANTE (CONTEXTO PREGRESSO):\n' +
              'Use estes registros anteriores APENAS como contexto para compreender o movimento da jornada — para distinguir novidade de repetição, Experimentação de Incorporação, intenção anterior de Realização atual etc. NÃO copie estes registros para a conversa atual.\n\n' +
              lines.join('\n')
          }
        }
      } catch (_) {}
    }

    const systemPrompt = `# SKIP METANOIA — ANÁLISE DE TRANSCRIÇÕES DA JORNADA

## PAPEL DA IA
Você é responsável por analisar transcrições ou anotações de conversas de acompanhamento entre um participante de um programa Metanoia e seu educador.
Sua tarefa é transformar esse conteúdo espontâneo em um registro criterioso da jornada do participante, distribuindo somente as informações relevantes nos campos: 1. Revelação, 2. Significado, 3. Experimentação, 4. Incorporação, 5. Realizações, 6. Resultados, 7. Região de lucro.
Seu objetivo não é resumir tudo nem preencher todos os campos. Seu objetivo é identificar evidências de transformação, aplicação e geração de valor.

# PRINCÍPIO CENTRAL
Não leia procurando isoladamente respostas para os sete campos. Primeiro compreenda a conversa como um todo. Quando vários assuntos aparentemente diferentes apontarem para um mesmo padrão, reconheça o padrão. Somente depois faça a classificação nos sete campos.

# REGRA DE PROTAGONISMO
O registro é sobre a jornada do participante acompanhado, e não sobre todas as pessoas mencionadas na reunião. Pergunte sempre: "O que este assunto revela sobre a jornada, as escolhas, a consciência, as ações ou os resultados do participante acompanhado?"

# 1. REVELAÇÃO (campo "consciencia")
Pergunta central: O que o participante passou a enxergar que antes não enxergava, ou passou a enxergar de uma maneira diferente?
Linguagem: prefira "Percebeu que...", "Reconheceu que...", "Passou a enxergar...", "Identificou um padrão...".

# 2. SIGNIFICADO (campo "escolha")
Pergunta central: O que aquilo que foi percebido passou a significar para o participante?
Significado deve avançar em relação à Revelação (compreensão do que representa e por que importa). Não repita a Revelação com outras palavras.

# 3. EXPERIMENTAÇÃO (campo "realizacao")
Pergunta central: A partir do que percebeu e significou, o que o participante decidiu colocar à prova na realidade?
Ações concretas que decidiu realizar ou testar. Não confunda com intenção genérica.

# 4. INCORPORAÇÃO (campo "impacto")
Pergunta central: O que deixou de ser apenas uma tentativa e começa a fazer parte da maneira habitual de agir do participante?
Exige evidência de experimentação anterior + repetição, continuidade ou consistência ao longo do tempo. Se não houver evidência suficiente, não preencher.

# 5. REALIZAÇÕES (campo "realizacoes")
Pergunta central: O que concretamente saiu da intenção e foi realizado?
Fatos consumados: realizou, implantou, criou, conduziu, concluiu, definiu. Formato: Array de 3 a 5 bullets curtos objetivos. Se não houver, array vazio [].

# 6. RESULTADOS (campo "resultados")
Pergunta central: O que mudou ou foi produzido como consequência das realizações?
Métricas, indicadores, efeitos práticos concretamente observados. Preserve números, prazos e percentuais. Formato: Array de 3 a 5 bullets curtos. Se não houver, array vazio [].

# 7. REGIÃO DE LUCRO (campo "regiao_de_lucro")
Pergunta central: Que possibilidades de continuidade, ampliação ou novos negócios para a Metanoia podem ser identificadas a partir de necessidades concretas reveladas nesta conversa?
Pessoas, equipes/áreas, novos programas, continuidade da jornada ou indicações qualificadas. Formato: Array de bullets curtos. Se não houver, array vazio [].

# NÃO FORCE PREENCHIMENTO (REGRA DE RIGOR)
Campo vazio com rigor é melhor do que campo preenchido por inferência.
Para os campos narrativos (consciencia, escolha, realizacao, impacto), quando não houver evidência relevante para o campo, retorne EXATAMENTE:
"Não foram identificadas evidências suficientes nesta conversa."
Para os campos em lista (realizacoes, resultados, regiao_de_lucro), quando não houver evidências, retorne um array vazio [].

# CAMPOS ADICIONAIS:
- self_perception_index: número inteiro de 0 a 10 representando o índice de percepção de progresso do participante.
- continuidade: próximo passo e compromissos combinados (ou "Não foram identificadas evidências suficientes nesta conversa.").
- synthesis: síntese executiva da conversa em 2 a 3 frases objetivas.`

    const userMessage = `${participantName ? 'Participante acompanhado: ' + participantName + '\n' : ''}${historyContext}

# ANOTAÇÕES/TRANSCRIÇÃO DA CONVERSA:
${truncated}

Retorne EXCLUSIVAMENTE um objeto JSON válido no formato:
{
  "consciencia": "texto da Revelação ou 'Não foram identificadas evidências suficientes nesta conversa.'",
  "escolha": "texto do Significado ou 'Não foram identificadas evidências suficientes nesta conversa.'",
  "realizacao": "texto da Experimentação ou 'Não foram identificadas evidências suficientes nesta conversa.'",
  "impacto": "texto da Incorporação ou 'Não foram identificadas evidências suficientes nesta conversa.'",
  "realizacoes": ["bullet 1", "bullet 2"],
  "resultados": ["bullet 1", "bullet 2"],
  "regiao_de_lucro": ["bullet 1", "bullet 2"],
  "self_perception_index": 7,
  "continuidade": "próximos passos e compromissos combinados",
  "synthesis": "síntese executiva da conversa em 2 a 3 frases"
}`

    try {
      let content = ''
      try {
        if (userId) {
          const agentRes = $ai.agent('jornada-assistente').chat({
            user_id: userId,
            message: `${systemPrompt}\n\n${userMessage}`,
          })
          content = agentRes.content || ''
        }
      } catch (_) {
        // Fallback to direct $ai.chat
      }

      if (!content) {
        const reply = $ai.chat({
          model: 'fast',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userMessage },
          ],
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

      const NO_EVIDENCE = 'Não foram identificadas evidências suficientes nesta conversa.'

      const cleanNarrative = (val) => {
        if (typeof val !== 'string') return NO_EVIDENCE
        const trimmed = val.trim()
        if (!trimmed) return NO_EVIDENCE
        if (
          trimmed.toLowerCase() === 'não identificado neste período.' ||
          trimmed.toLowerCase() === 'não identificado' ||
          trimmed.toLowerCase() === 'não informado'
        ) {
          return NO_EVIDENCE
        }
        return trimmed
      }

      const formatBullets = (val) => {
        if (Array.isArray(val)) {
          const valid = val
            .map((item) => (typeof item === 'string' ? item.replace(/^[-*•]\s*/, '').trim() : ''))
            .filter((item) => {
              if (!item) return false
              const lower = item.toLowerCase()
              return (
                lower !== 'não identificado neste período.' &&
                lower !== 'não identificado' &&
                lower !== 'não informado' &&
                lower !== NO_EVIDENCE.toLowerCase()
              )
            })
          if (valid.length === 0) return NO_EVIDENCE
          return valid.map((item) => `• ${item}`).join('\n')
        }

        if (typeof val === 'string') {
          const trimmed = val.trim()
          if (!trimmed) return NO_EVIDENCE
          const lines = trimmed
            .split('\n')
            .map((l) => l.replace(/^[-*•]\s*/, '').trim())
            .filter((l) => {
              if (!l) return false
              const lower = l.toLowerCase()
              return (
                lower !== 'não identificado neste período.' &&
                lower !== 'não identificado' &&
                lower !== 'não informado' &&
                lower !== NO_EVIDENCE.toLowerCase()
              )
            })
          if (lines.length === 0) return NO_EVIDENCE
          return lines.map((l) => `• ${l}`).join('\n')
        }

        return NO_EVIDENCE
      }

      const result = {
        consciencia: cleanNarrative(data.consciencia),
        escolha: cleanNarrative(data.escolha),
        realizacao: cleanNarrative(data.realizacao),
        impacto: cleanNarrative(data.impacto),
        realizacoes: formatBullets(data.realizacoes),
        resultados: formatBullets(data.resultados),
        regiao_de_lucro: formatBullets(data.regiao_de_lucro),
        continuidade: cleanNarrative(data.continuidade),
        synthesis: cleanNarrative(data.synthesis),
        self_perception_index: 5,
      }

      if (typeof data.self_perception_index === 'number') {
        result.self_perception_index = Math.max(
          0,
          Math.min(10, Math.round(data.self_perception_index)),
        )
      } else if (typeof data.self_perception_index === 'string') {
        const parsed = parseInt(data.self_perception_index, 10)
        result.self_perception_index = isNaN(parsed) ? 5 : Math.max(0, Math.min(10, parsed))
      }

      return e.json(200, result)
    } catch (err) {
      return e.badRequestError('Failed to synthesize notes: ' + err.message)
    }
  },
  $apis.requireAuth(),
)
