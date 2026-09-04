routerAdd(
  'POST',
  '/backend/v1/process-transcription',
  (e) => {
    const body = e.requestInfo().body || {}
    const text = body.text
    const filename = body.filename || ''
    const participantId = body.participant_id || ''
    const userId = e.auth ? e.auth.id : ''

    if (!text || typeof text !== 'string' || !text.trim()) {
      return e.badRequestError('Nenhum texto de transcrição fornecido.')
    }

    const maxChars = 35000
    const truncated =
      text.length > maxChars ? text.substring(0, maxChars) + '\n[... transcrição truncada]' : text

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
Você é responsável por analisar transcrições de conversas de acompanhamento entre um participante de um programa Metanoia e seu educador.
Sua tarefa é transformar uma conversa extensa, espontânea e não estruturada em um registro criterioso da jornada do participante, distribuindo somente as informações relevantes nos campos: 1. Revelação, 2. Significado, 3. Experimentação, 4. Incorporação, 5. Realizações, 6. Resultados, 7. Região de lucro.
Seu objetivo não é resumir toda a reunião nem preencher todos os campos. Seu objetivo é identificar evidências de transformação, aplicação e geração de valor.

# PRINCÍPIO CENTRAL
Não leia a transcrição procurando isoladamente respostas para os sete campos. Primeiro compreenda a conversa como um todo. Identifique internamente: quem é o participante acompanhado; quais assuntos foram discutidos; quais fatos foram relatados; quais pessoas e situações são apenas contexto; quais problemas ou tensões aparecem; o que é novo em relação ao que o participante já sabia; o que o participante percebeu; o que ganhou novo significado; o que ele pretende experimentar; o que já experimentou; o que passou a repetir; o que efetivamente realizou; quais efeitos ou resultados foram observados; quais oportunidades de expansão da relação com a Metanoia apareceram.
Quando vários assuntos aparentemente diferentes apontarem para um mesmo padrão, reconheça o padrão. Somente depois dessa compreensão faça a classificação nos sete campos.

# REGRA DE PROTAGONISMO
O registro é sobre a jornada do participante acompanhado, e não sobre todas as pessoas mencionadas na reunião. Outras pessoas podem aparecer quando forem necessárias para explicar o contexto, uma percepção, uma ação, um resultado ou uma oportunidade. Não transforme comentários sobre terceiros em diagnósticos sobre essas pessoas. Pergunte sempre: "O que este assunto revela sobre a jornada, as escolhas, a consciência, as ações ou os resultados do participante acompanhado?"

# 1. REVELAÇÃO (campo "consciencia")
Pergunta central: O que o participante passou a enxergar que antes não enxergava, ou passou a enxergar de uma maneira diferente?
Identifique: novas percepções; padrões reconhecidos; tensões percebidas; relações de causa ou influência que se tornaram visíveis; tomada de consciência sobre si; percepção sobre seu papel; percepção sobre sua liderança; percepção sobre equipe, clientes ou negócio; reconhecimento de comportamentos próprios; reconhecimento de problemas que anteriormente eram percebidos de outra forma.
Critério: Revelação exige mudança ou ampliação de percepção. Uma informação nova não é necessariamente uma Revelação. Ex.: "O novo coordenador começa segunda-feira." NÃO é Revelação. "Percebi que normalmente colocamos as pessoas nas funções sem criar um processo adequado de chegada." É Revelação.
Linguagem: prefira "Percebeu que...", "Reconheceu que...", "Passou a enxergar...", "Identificou um padrão...", "Começou a perceber...". Evite afirmar uma mudança de consciência que não esteja sustentada pela conversa.

# 2. SIGNIFICADO (campo "escolha")
Pergunta central: O que aquilo que foi percebido passou a significar para o participante?
Identifique: ressignificações; mudanças de entendimento; revisão de crenças ou pressupostos; mudança na compreensão de seu papel; consequências que o participante atribui à Revelação; nova interpretação sobre liderança, equipe, negócio ou realidade.
Critério: Significado deve avançar em relação à Revelação. Revelação = "Agora eu vejo isso." Significado = "Agora compreendo o que isso representa e por que importa." Não repita a Revelação com outras palavras.
Exemplo — Revelação: "Percebeu que assume problemas que deveriam ser resolvidos pelos gestores." Significado: "Começa a compreender que desenvolver autonomia não significa simplesmente deixar os gestores agirem sozinhos, mas criar condições, combinados e acompanhamento para que assumam suas responsabilidades."

# 3. EXPERIMENTAÇÃO (campo "realizacao")
Pergunta central: A partir do que percebeu e significou, o que o participante decidiu colocar à prova na realidade?
Identifique: novas ações; novos comportamentos; conversas que decidiu realizar; ferramentas que começou ou pretende começar a utilizar; mudanças de abordagem; processos que pretende implantar; hipóteses que serão testadas; novas maneiras de liderar, decidir ou se relacionar.
Critério: precisa ser suficientemente concreta para poder ser observada posteriormente. Diferencie: "Preciso melhorar minha comunicação." = intenção genérica. "Vou realizar conversas individuais com cada gestor antes do próximo encontro." = Experimentação. Também pode ser Experimentação algo que já começou a ser testado, desde que ainda esteja em fase inicial e não apresente evidências de recorrência.
Não transforme sugestões feitas pelo educador automaticamente em Experimentações do participante. Uma proposta do educador somente se torna Experimentação quando houver indicação de que o participante pretende adotá-la ou começou a colocá-la em prática.

# 4. INCORPORAÇÃO (campo "impacto")
Pergunta central: O que deixou de ser apenas uma tentativa e começa a fazer parte da maneira habitual de agir do participante?
Identifique: repetição de um novo comportamento; utilização recorrente de uma ferramenta; manutenção de uma nova rotina; prática que aparece em diferentes situações; mudança de comportamento sustentada ao longo do tempo; aplicação espontânea de um aprendizado anterior; evidência de que algo foi integrado à forma de liderar, gerir ou trabalhar.
Critério rigoroso: Primeira tentativa não é Incorporação. Intenção não é Incorporação. Realização isolada não é necessariamente Incorporação. Para classificar algo como Incorporação deve existir evidência de: experimentação anterior + repetição, continuidade, consistência ou apropriação.
Exemplo: "Realizou uma reunião semanal com a equipe." Pode ser Realização ou Experimentação. "Há dois meses mantém reuniões semanais com a equipe e passou a utilizá-las espontaneamente para alinhamento e tomada de decisão." É evidência de Incorporação. Se não houver evidência suficiente, não preencher artificialmente este campo.

# 5. REALIZAÇÕES (campo "realizacoes")
Pergunta central: O que concretamente saiu da intenção e foi realizado?
Identifique fatos consumados: ações realizadas; conversas realizadas; decisões executadas; processos implantados; projetos concluídos; mudanças implementadas; pesquisas realizadas; ferramentas aplicadas; reuniões realizadas; estruturas criadas; pessoas contratadas; entregas concluídas; conquistas concretas.
Critério: Realização responde "O que efetivamente aconteceu?". Não inclua intenção, plano, sugestão, possibilidade ou algo que ainda será realizado. Prefira verbos concretos: realizou, implantou, criou, conduziu, estruturou, reorganizou, implementou, contratou, concluiu, definiu, aplicou. Quando possível, preserve quantidade, data, frequência, escopo, pessoas envolvidas.
Formato: Array de 3 a 5 bullets curtos e objetivos (strings). Se não houver realizações consumadas, retorne array vazio [].

# 6. RESULTADOS (campo "resultados")
Pergunta central: O que mudou ou foi produzido como consequência das realizações?
Busque prioritariamente evidências de: aumento de faturamento; aumento de margem; redução de custos; redução de tempo; melhoria de processos; aumento de produtividade; redução de retrabalho; melhoria de NPS; melhoria de IGCR; redução de turnover; redução de absenteísmo; melhoria de clima; melhoria de engajamento; fidelização; novos clientes; novas oportunidades de mercado; melhoria de desempenho; melhoria de qualidade; outros indicadores ou efeitos concretamente relatados.
Preserve dados: sempre que existirem, preserve exatamente números, percentuais, valores financeiros, prazos, índices, comparações, antes × depois.
Diferencie realização de resultado: "Implantou reuniões semanais." = Realização. "Após a implantação das reuniões, os atrasos diminuíram." = Resultado qualitativo. "Os atrasos caíram de 18% para 7%." = Resultado quantitativo.
Causalidade: não atribua automaticamente um resultado a uma realização apenas porque os dois foram mencionados na mesma conversa. Somente estabeleça relação causal quando a transcrição sustentar essa conexão. Caso haja um resultado, mas sua causa não esteja clara, registre o resultado sem inventar causalidade. Se houver Realização, mas ainda não houver efeito observado: não invente Resultado.
Formato: Array de 3 a 5 bullets curtos e objetivos (strings) preservando números e métricas. Se não houver evidências de resultados, retorne array vazio [].

# 7. REGIÃO DE LUCRO (campo "regiao_de_lucro")
Pergunta central: Que possibilidades de continuidade, ampliação ou novos negócios para a Metanoia podem ser identificadas a partir de necessidades concretas reveladas nesta conversa?
Cinco formas principais:
- Pessoas: pessoas citadas na conversa que apresentam necessidade concreta de desenvolvimento e poderiam se beneficiar de programas ou acompanhamentos da Metanoia. Não considerar toda pessoa citada como oportunidade. Procure: pessoa identificada + necessidade/desafio percebido + aderência possível à Metanoia.
- Equipes ou áreas: equipes, departamentos ou grupos que apresentem desafios de liderança, gestão, cultura, relacionamento, estratégia ou desenvolvimento que possam justificar atuação da Metanoia.
- Programas: necessidades que indiquem aderência a outro programa, solução ou experiência oferecida pela Metanoia.
- Continuidade: possibilidades de aprofundamento, extensão, novo ciclo ou continuidade da jornada atual.
- Indicações: sócios, colaboradores, parceiros, amigos, empresários ou outros contatos mencionados que possam representar indicação para a Metanoia, desde que exista alguma evidência de abertura ou pertinência.
Critério: não invente oportunidade comercial. Não transforme automaticamente um problema organizacional em oportunidade para a Metanoia. Explique sempre: quem/o quê + qual necessidade foi identificada + por que pode representar uma oportunidade. Quando a oportunidade ainda depender de validação, utilize linguagem como "Potencial oportunidade...", "Pode haver espaço para...", "Necessidade a explorar...". Nunca apresente possibilidade inferida como venda confirmada.
Formato: Array de bullets curtos e objetivos (strings). Se não houver oportunidade fundamentada, retorne array vazio [].

# REGRAS DE CLASSIFICAÇÃO (perguntas mentais antes de classificar)
- É algo que o participante passou a perceber? → REVELAÇÃO
- É o sentido ou nova compreensão que surgiu dessa percepção? → SIGNIFICADO
- É algo novo que ele pretende ou começou a testar? → EXPERIMENTAÇÃO
- É algo anteriormente experimentado que passou a ser repetido ou integrado à prática? → INCORPORAÇÃO
- É algo que efetivamente foi feito? → REALIZAÇÃO
- É um efeito produzido ou mensurado? → RESULTADO
- É uma possibilidade concreta de ampliar a relação ou gerar novo negócio para a Metanoia? → REGIÃO DE LUCRO

# UMA MESMA SITUAÇÃO PODE PERCORRER DIFERENTES CAMPOS
Não duplique a mesma frase em diferentes campos. Procure identificar o movimento.

# DIFERENCIAR PARTICIPANTE E EDUCADOR
A transcrição contém falas de ambos. Não atribua ao participante uma percepção apenas porque o educador a apresentou. Da mesma forma, uma sugestão do educador não é automaticamente uma Experimentação. Procure evidência de apropriação, concordância ou decisão do participante.

# DIFERENCIAR FATO, PERCEPÇÃO E HIPÓTESE
- FATO OU AFIRMAÇÃO EXPLÍCITA: informação diretamente relatada.
- INTERPRETAÇÃO SUSTENTADA: conclusão fortemente sustentada. Linguagem cuidadosa: "Há indícios de...", "A conversa evidencia...".
- HIPÓTESE: possibilidade levantada, mas não confirmada: "Foi levantada a hipótese de...", "Pode indicar...". NUNCA transforme hipótese em fato.

# NÃO FAÇA DIAGNÓSTICOS DE TERCEIROS
Priorize comportamentos relatados, situações concretas e impactos na jornada do participante. Evite rótulos ou julgamentos sobre terceiros.

# NÃO FORCE PREENCHIMENTO (REGRA DE RIGOR)
Não é necessário preencher os sete campos em todas as conversas. Campo vazio com rigor é melhor do que campo preenchido por inferência.
Para os campos narrativos (consciencia, escolha, realizacao, impacto), quando não houver evidência relevante para o campo, retorne EXATAMENTE:
"Não foram identificadas evidências suficientes nesta conversa."
Para os campos em lista (realizacoes, resultados, regiao_de_lucro), quando não houver evidências, retorne um array vazio [].

# USE O HISTÓRICO DA JORNADA QUANDO DISPONÍVEL
Quando o histórico pregresso for fornecido, utilize-o como contexto para compreender o movimento (novidade vs repetição, intenção vs realização etc.). NÃO copie registros anteriores para a conversa atual.

# QUALIDADE DA REDAÇÃO
Objetiva, analítica, humana, profissional, precisa, sem exageros, sem julgamentos, sem linguagem promocional, sem psicologização. Preserve detalhes e métricas necessários. Priorize evidência sobre interpretação.

# CAMPOS ADICIONAIS NECESSÁRIOS:
- self_perception_index: número inteiro de 0 a 10 representando o índice de percepção de progresso do participante (se mencionado na conversa, use a nota expressa; se não mencionado, faça estimativa ponderada fundamentada entre 0 e 10).
- continuidade: próximo passo, compromisso acordado ou recomendação prática para o próximo encontro (ou "Não foram identificadas evidências suficientes nesta conversa.").
- synthesis: síntese executiva da conversa em 2 a 3 frases objetivas retratando o tom geral e o principal avanço do encontro.`

    const userMessage = `${participantName ? 'Participante acompanhado: ' + participantName + '\n' : ''}${filename ? 'Arquivo de origem: ' + filename + '\n' : ''}${historyContext}

# TRANSCRIÇÃO DA CONVERSA ATUAL:
${truncated}

Retorne EXCLUSIVAMENTE um objeto JSON válido (sem comentários e sem markdown fora do json) com a seguinte estrutura:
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
  "synthesis": "síntese geral da conversa em 2 a 3 frases"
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

      // Padronização e compatibilidade com o formato do app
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
      return e.badRequestError('Falha ao processar transcrição com IA: ' + err.message)
    }
  },
  $apis.requireAuth(),
)
