/**
 * NÚCLEO METODOLÓGICO CENTRAL METANOIA (PROSA & 3R)
 * ===================================================
 * Fonte central, versionada e reutilizável de definições, critérios, guardrails
 * e convenções da Metodologia Metanoia.
 *
 * Versão: 1.0.0
 *
 * MAPEAMENTO DE BANCO DE DADOS (Dívida semântica documentada - Item 10):
 * - consciencia  == Revelação (PROSA)
 * - escolha      == Significado (PROSA)
 * - realizacao   == Experimentação (PROSA)
 * - impacto      == Incorporação (PROSA)
 * - realizacoes  == Realizações (3R)
 * - resultados   == Resultados (3R)
 * - regiao_de_lucro == Região de Lucro (3R - Inteligência Comercial Interna Metanoia)
 * - continuidade == Continuidade da Jornada (com autoria preservada)
 */

var EMPTY_FIELD_CONVENTION = 'Não identificado neste período.'
var EMPTY_FIELD_CONVENTION_LIST = 'Não identificado neste período.'

var METHODOLOGY_CORE = {
  version: '1.0.0',
  emptyConvention: EMPTY_FIELD_CONVENTION,

  // Distinções metodológicas cardinais
  distinctions: [
    'Experimentação ≠ Incorporação: Testar, praticar ou tentar uma ação ainda não constitui incorporação.',
    'Experimentação ≠ Realização: Tentar algo não é o mesmo que ter concluído uma entrega concreta.',
    'Realização ≠ Resultado: A conclusão de uma entrega ou projeto é realização; o efeito mensurável, métrica ou impacto de negócio gerado por ela é resultado.',
    'Intenção ≠ Ação: Planejar, ter vontade ou prometer fazer não é experimentação nem realização.',
    'Correlação ≠ Causalidade: Dois fatos ocorridos concomitantemente não implicam que um causou o outro sem evidência explícita.',
    'Hipótese ≠ Fato: Interpretações ou possibilidades devem ser tratadas como hipóteses, nunca como certezas factuais.',
    'Ausência de evidência ≠ Evidência de ausência: Se a conversa não abordou um aspecto, não significa que ele não exista, apenas que não há dados no período.',
  ],

  // Guardrails transversais
  transversalGuardrails: [
    'REGRA DE OURO CONTRA ALUCINAÇÃO: É terminantemente proibido inventar, extrapolar, supor ou deduzir fatos, decisões, números, métricas, projetos ou ações que não estejam expressamente documentados na evidência.',
    'LACUNA POR AUSÊNCIA: Quando não houver evidência suficiente, JAMAIS preencher a lacuna por inferência ou suposição. Use a convenção padronizada: "' +
      EMPTY_FIELD_CONVENTION +
      '".',
    'NEUTRALIDADE DE LEITURA (SEM VIÉS DE AVANÇO AUTOMÁTICO): Não pressuponha que necessariamente houve progresso ou avanço. A inteligência deve registrar com fidelidade neutra: avanço, manutenção, dificuldade, tensão, tentativa sem resultado perceptível, retrocesso relatado, contradição ou ausência de dados para determinar movimento. Evite positividade artificial e linguagem celebratória automática.',
    'MÉTRICA DECLARADA (self_perception_index): Uma nota ou métrica declarada pelo participante só existe se foi EFETIVAMENTE declarada pelo participante na conversa ou evidência. Se o participante informou explicitamente a nota (0 a 10), registre-a. Se NÃO informou, o campo DEVE permanecer estritamente nulo (null). A IA NUNCA deve estimar, completar, calcular, deduzir ou ponderar uma nota ausente. Não transformar percepção qualitativa em número.',
    'AUTORIA EM CONTINUIDADE: No campo continuidade, preserve a autoria explícita identificada nos registros: (a) compromisso declarado pelo participante; (b) sugestão/provocação do Educador-Guia; (c) decisão construída conjuntamente; ou (d) hipótese sugerida. Se a autoria não puder ser determinada com certeza, relate o próximo passo sem forçar atribuição incorreta.',
    'REGIÃO DE LUCRO: Campo de inteligência comercial INTERNA da Metanoia. Destina-se a identificar possibilidades legítimas de ampliação (dentro da organização, continuidade da jornada, novas necessidades Metanoia, expansão por relacionamento). Guardrail: Necessidade percebida NÃO é automaticamente oportunidade comercial; não converta todo problema ou tensão em oportunidade comercial. Exija evidência concreta que sustente a possibilidade legítima. Se houver apenas indício vago, trate como "possibilidade a investigar". Nunca invente intenção de compra, indicação ou disponibilidade.',
  ],

  // Definições conceituais dos campos
  fields: {
    // PROSA
    revelacao: {
      dbColumn: 'consciencia',
      name: 'Revelação',
      description:
        'O que o participante percebeu sobre si mesmo, sobre a dinâmica do seu negócio ou sobre a sua liderança durante este período (viradas de chave, insights, tomada de consciência, tomada de clareza ou identificação de ângulos mortos/miragens).',
      emptyValue: EMPTY_FIELD_CONVENTION,
    },
    significado: {
      dbColumn: 'escolha',
      name: 'Significado',
      description:
        'As escolhas conscientes, priorizações, decisões de foco, valores reforçados ou diretrizes adotadas pelo participante em resposta àquilo que foi revelado.',
      emptyValue: EMPTY_FIELD_CONVENTION,
    },
    experimentacao: {
      dbColumn: 'realizacao',
      name: 'Experimentação',
      description:
        'Práticas, testes em pequena ou média escala, novas conversas conduzidas, ensaios de liderança ou aplicações práticas concretas que o participante começou a executar no dia a dia (atenção: testes em andamento, não confundir com hábitos consolidados nem com entregas concluídas).',
      emptyValue: EMPTY_FIELD_CONVENTION,
    },
    incorporacao: {
      dbColumn: 'impacto',
      name: 'Incorporação',
      description:
        'Transformações de rotina consolidadas, novos hábitos de liderança estabelecidos no tempo, rituais internalizados ou impactos culturais sustentados percebidos na equipe ou organização (não é teste pontual, é mudança que se firmou).',
      emptyValue: EMPTY_FIELD_CONVENTION,
    },

    // 3R
    realizacoes: {
      dbColumn: 'realizacoes',
      name: 'Realizações (3R)',
      description:
        'Entregas concretas, projetos concluídos, marcos operacionais ou etapas finalizadas pelo participante ou por sua equipe direta (o que foi feito e entregue).',
      format: 'bullets',
      emptyValue: EMPTY_FIELD_CONVENTION,
    },
    resultados: {
      dbColumn: 'resultados',
      name: 'Resultados (3R)',
      description:
        'Efeitos práticos mensuráveis, métricas de negócio, números atingidos, feedbacks explícitos de clientes ou da equipe e ganhos decorrentes das realizações.',
      format: 'bullets',
      emptyValue: EMPTY_FIELD_CONVENTION,
    },
    regiao_de_lucro: {
      dbColumn: 'regiao_de_lucro',
      name: 'Região de Lucro (3R - Inteligência Comercial Interna Metanoia)',
      description:
        'Possibilidades legítimas de ampliação da relação comercial e pedagógica com o cliente a partir das evidências do acompanhamento. Quatro eixos possíveis: 1) Ampliação dentro da organização (outros líderes/áreas); 2) Continuidade da jornada (próximos programas/processos Metanoia pertinentes); 3) Novas necessidades identificadas atendíveis pela Metanoia; 4) Expansão por relacionamento/indicação legítima. Exige evidência factual concreta; nunca invente interesse comercial.',
      format: 'bullets',
      isInternalOnly: true,
      emptyValue: EMPTY_FIELD_CONVENTION,
    },

    // Acompanhamento
    synthesis: {
      dbColumn: 'synthesis',
      name: 'Síntese do Encontro',
      description:
        'Visão concisa, neutra e fiel do que foi tratado no encontro (1 a 2 parágrafos curtos). Não pressuponha progresso: registre com clareza avanços, manutenções, impasses, contradições ou desafios trabalhados.',
      emptyValue: EMPTY_FIELD_CONVENTION,
    },
    continuidade: {
      dbColumn: 'continuidade',
      name: 'Continuidade',
      description:
        'Próximos passos e compromissos acordados. Preserve a autoria explícita: "Compromisso do participante:", "Sugestão/provocação do Educador-Guia:", "Decisão conjunta:" ou "Hipótese de trabalho:". Não misture nem invente autoria.',
      emptyValue: EMPTY_FIELD_CONVENTION,
    },
    self_perception_index: {
      dbColumn: 'self_perception_index',
      name: 'Índice de Autopercepção (0 a 10)',
      description:
        'Nota expressa e declarada pelo participante sobre sua percepção. REGRA ESTRITA: só preencha com número inteiro se o participante tiver informado explicitamente a nota. Caso contrário, mantenha estritamente nulo (null). NUNCA estime ou calcule.',
      type: 'number_or_null',
    },
  },
}

/**
 * Constrói o bloco de instruções metodológicas compartilhadas para inclusão em prompts do LLM.
 * @param {Object} options
 * @param {string} options.operationType - 'transcription' | 'notes_synthesis' | 'monthly_report' | 'history_3r'
 * @returns {string}
 */
function buildMethodologyPromptSection(options) {
  var op = (options && options.operationType) || 'transcription'

  var lines = []
  lines.push('--- NÚCLEO METODOLÓGICO METANOIA (PROSA & 3R) ---')
  lines.push('Princípio: critério interpretativo único, rigoroso e factual.')
  lines.push('')
  lines.push('DISTINÇÕES CARDINAIS:')
  for (var i = 0; i < METHODOLOGY_CORE.distinctions.length; i++) {
    lines.push('• ' + METHODOLOGY_CORE.distinctions[i])
  }
  lines.push('')
  lines.push('GUARDRAILS OBRIGATÓRIOS:')
  for (var j = 0; j < METHODOLOGY_CORE.transversalGuardrails.length; j++) {
    lines.push('• ' + METHODOLOGY_CORE.transversalGuardrails[j])
  }
  lines.push('')

  if (op === 'transcription' || op === 'notes_synthesis') {
    lines.push('CRITÉRIOS DOS CAMPOS DA CONVERSA:')
    lines.push(
      '1. Síntese (synthesis): Resumo conciso, neutro e objetivo dos tópicos e movimentos do encontro, sem positividade artificial.',
    )
    lines.push(
      '2. Revelação / Consciência (consciencia): Tomadas de consciência, percepções sobre si e sobre o negócio reveladas pelo participante.',
    )
    lines.push(
      '3. Significado / Escolha (escolha): Decisões conscientes, valores ou diretrizes definidos.',
    )
    lines.push(
      '4. Experimentação / Realização prática (realizacao): Testes, novas práticas ou ensaios concretos em andamento.',
    )
    lines.push(
      '5. Incorporação / Impacto (impacto): Hábitos internalizados e impactos culturais consolidados no tempo.',
    )
    lines.push('6. Continuidade (continuidade): Próximos passos identificando a autoria explícita:')
    lines.push('   - Se o participante assumiu: "[Compromisso do participante] ... "')
    lines.push('   - Se o educador sugeriu/provocou: "[Sugestão do Educador-Guia] ... "')
    lines.push('   - Se construído conjuntamente: "[Decisão conjunta] ... "')
    lines.push('   - Se não identificada com certeza: relate a ação sem falsa atribuição.')
    lines.push(
      '7. Realizações 3R (realizacoes): Array de entregas/projetos concluídos comprovados no relato.',
    )
    lines.push(
      '8. Resultados 3R (resultados): Array de métricas, números ou feedback de negócio decorrentes das entregas.',
    )
    lines.push(
      '9. Região de Lucro (regiao_de_lucro): Array de oportunidades comerciais internas da Metanoia (ampliação interna, continuidade da jornada, novas necessidades Metanoia, indicações legítimas). REGRA: Necessidade percebida NÃO é oportunidade comercial automática. Exija evidência concreta.',
    )
    lines.push(
      '10. Índice de Autopercepção (self_perception_index): NÚMERO INTEIRO (0 a 10) SOMENTE SE O PARTICIPANTE TIVER DITO A NOTA EXPLICITAMENTE. Se o participante NÃO declarou nota numérica durante a conversa, este campo DEVE SER null. NUNCA calcule, estime ou invente nota.',
    )
  } else if (op === 'monthly_report') {
    lines.push('CRITÉRIOS DE CONSOLIDAÇÃO MENSAL:')
    lines.push(
      '• Baseie-se ESTRITAMENTE nos registros comprovados das conversas e descobertas do período.',
    )
    lines.push(
      '• Quando um pilar não contiver evidências comprovadas no mês, use EXATAMENTE "' +
        EMPTY_FIELD_CONVENTION +
        '".',
    )
    lines.push(
      '• Para listas (realizacoes, resultados, regiao_de_lucro), se vazias retorne ["' +
        EMPTY_FIELD_CONVENTION +
        '"].',
    )
    lines.push(
      '• Região de Lucro deve conter apenas oportunidades comerciais legítimas sustentadas por evidência do período.',
    )
  } else if (op === 'history_3r') {
    lines.push('CRITÉRIOS DE CONSOLIDAÇÃO HISTÓRICA DOS 3Rs:')
    lines.push(
      '• Baseie-se estritamente nas realizações, resultados e regiões de lucro reais registradas.',
    )
    lines.push('• Elimine redundâncias mantendo a fidelidade factual.')
    lines.push('• Se um card estiver sem dados no período, retorne array vazio [].')
  }

  return lines.join('\n')
}

module.exports = {
  EMPTY_FIELD_CONVENTION: EMPTY_FIELD_CONVENTION,
  METHODOLOGY_CORE: METHODOLOGY_CORE,
  buildMethodologyPromptSection: buildMethodologyPromptSection,
}
