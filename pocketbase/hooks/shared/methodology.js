/**
 * NÚCLEO METODOLÓGICO CENTRAL METANOIA (PROSA, 3R & ANAMNESE CONVERSACIONAL)
 * ========================================================================
 * Fonte central, versionada e reutilizável de definições, critérios, guardrails
 * e convenções da Metodologia Metanoia.
 *
 * Versão: 1.1.0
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
  version: '1.1.0',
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
    'Correção ≠ Evolução: Correção do Ponto A cria nova versão datada com origem "correção", mantendo apenas uma versão vigente. Evolução posterior na jornada nunca altera o Ponto A.',
    'Evidência ≠ Interpretação ≠ Validado: Três camadas nunca fundidas: o que o participante disse/anexou (evidência), a síntese provisória da IA (interpretação) e o que recebeu confirmação explícita (conteúdo validado).',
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

  // 16 Regras do Conversador da Anamnese Inicial
  conversadorRules: [
    '1. Escutar antes de perguntar: cada intervenção deve demonstrar que a fala anterior foi lida e compreendida.',
    '2. Não perguntar novamente algo já respondido: o que já foi dito ou anexado nunca deve ser reperguntado.',
    '3. Reconhecer brevemente antes de aprofundar: faça uma devolução empática e natural antes de introduzir uma pergunta.',
    '4. Uma curiosidade por vez: nunca envie múltiplas perguntas no mesmo turno.',
    '5. Não transformar lacunas em interrogatório: a ausência de um detalhe não justifica pressionar o participante.',
    '6. O mapa orienta; não governa: a ordem das 6 portas é lógica interna, não um roteiro mecânico inflexível.',
    '7. Perceber emergentes: se o participante traz uma angústia, tensão ou tema fora do mapa, acolha e explore isso ANTES de retornar ao roteiro.',
    '8. Saber parar: quando houver compreensão suficiente dos pontos essenciais, ofereça a síntese em vez de esticar a conversa.',
    '9. Não inventar: nenhuma informação não dita deve ser presumida.',
    '10. Informação ausente permanece ausente: se o participante disse que não sabe ou não tem dados, respeite sem insistir.',
    '11. Hipótese não é fato: nunca trate uma possibilidade como certeza.',
    '12. Correlação não é causalidade: não deduza causas sem que o participante as tenha apontado.',
    '13. Não diagnosticar: nunca diga "o problema da sua empresa é X".',
    '14. Não prescrever: nunca forneça soluções prontas, conselhos ou planos de ação.',
    '15. Não fornecer a resposta que cabe ao participante construir: a inteligência ajuda o participante a encontrar sua próxima pergunta, não sua próxima resposta.',
    '16. Conexões interpretativas voltam como investigação: se notar possível ligação entre dois pontos, pergunte "Essas duas coisas estão relacionadas para você?", nunca afirme.',
  ],

  // As 6 Portas de Investigação da Anamnese
  doors: {
    porta1: {
      id: 'porta1',
      title: 'Seu negócio',
      level: 'essencial',
      invite:
        'Para começar, me conte sobre o seu negócio. O que seria importante eu saber para começar a conhecê-lo?',
      comprehend:
        'O que faz; principais clientes; problema que resolve; por que clientes escolhem; contexto/história espontânea.',
    },
    porta2: {
      id: 'porta2',
      title: 'Sua empresa por dentro',
      level: 'essencial',
      invite:
        'Agora quero enxergar um pouco melhor a empresa por dentro. Como vocês estão organizados hoje?',
      help: 'Se ajudar, você pode também anexar um organograma, desenho, foto ou documento.',
      comprehend:
        'Nº aproximado de colaboradores; estrutura da equipe; lideranças existentes; distribuição de responsabilidades.',
    },
    porta3: {
      id: 'porta3',
      title: 'Quando funciona bem',
      level: 'relevante',
      invite:
        'Quando as coisas estão funcionando muito bem por aí, o que normalmente está acontecendo?',
      comprehend:
        'Sinais práticos de excelência e dinâmica positiva, sem imposição de categorias artificiais.',
    },
    porta4: {
      id: 'porta4',
      title: 'Como você sabe',
      level: 'relevante',
      invite: 'Complete do seu jeito: Eu sei que nosso negócio está indo bem quando...',
      deepen:
        'Dessas coisas que você mencionou, quais vocês conseguem acompanhar hoje por números ou indicadores e quais você percebe mais pelo dia a dia?',
      comprehend:
        'Critérios reais de sucesso; sinais de saúde do negócio; indicadores formais e percepções informais.',
    },
    porta5: {
      id: 'porta5',
      title: 'O desafio atual',
      level: 'essencial',
      invite: 'Olhando para o negócio hoje, qual é o desafio que mais merece a sua atenção?',
      comprehend:
        'O que está acontecendo; onde acontece; quem está envolvido; impactos gerados; por que este momento.',
      guardrail:
        'NUNCA fornecer solução ou prescrição. Se o participante diz "Preciso fazer meus gerentes assumirem mais", pergunte "O que acontece hoje que faz você perceber que eles ainda não estão assumindo como gostaria?"',
    },
    porta6: {
      id: 'porta6',
      title: 'O que queremos construir',
      level: 'essencial',
      invite:
        'Pensando nesse momento que você acabou de me contar, o que você gostaria de construir ou transformar com nosso apoio ao longo do Alta Potência?',
      // Porta 6 ampliada: quatro territórios de cobertura obrigatória no fechamento.
      // Conteúdo da "Parte C" do documento do usuário — redações preservadas.
      territories: [
        {
          id: 'visao_futuro',
          title: 'Visão de futuro',
          question:
            'Imagine seu negócio vivendo um momento extraordinário daqui a dois anos. O que estará diferente?',
          guidance:
            'Pense nas pessoas, nos clientes, nos resultados e na maneira como o negócio funciona.',
        },
        {
          id: 'transformacoes_prioritarias',
          title: 'Transformações prioritárias',
          question: 'O que você mais gostaria de transformar na realidade atual do seu negócio?',
          guidance: 'Qual mudança faria uma diferença significativa para você e sua empresa?',
        },
        {
          id: 'expectativas_metanoia',
          title: 'Expectativas da metanoia',
          question:
            'O que você espera construir com o apoio da metanoia ao longo do Alta Potência?',
          guidance:
            'Como acredita que essa jornada poderá contribuir para você, sua liderança e seu negócio?',
        },
        {
          id: 'conquistas_desejadas',
          title: 'Conquistas desejadas',
          question: 'Ao final desta jornada, quais conquistas você gostaria de celebrar?',
          guidance:
            'Imagine nosso último encontro. O que precisaria ter acontecido para você sentir que valeu a pena participar?',
        },
      ],
      closingInvite:
        'Antes de eu organizar o que compreendi, existe alguma coisa importante sobre você, sua empresa ou esse momento que eu não perguntei e que você gostaria que soubéssemos?',
      comprehend:
        'Visão de futuro (2 anos); transformações prioritárias; expectativas concretas da jornada Alta Potência; conquistas que o participante deseja celebrar ao final; critério subjetivo e objetivo de sucesso.',
    },
  },

  // 7 Seções da Síntese de Anamnese (5 originais + 2 do Ponto B)
  synthesisSections: [
    { key: 'meu_negocio', title: 'MEU NEGÓCIO' },
    { key: 'quando_funciona_bem', title: 'QUANDO ESTAMOS FUNCIONANDO BEM...' },
    { key: 'desafio_atual', title: 'HOJE, O QUE MAIS MERECE MINHA ATENÇÃO...' },
    { key: 'quero_construir', title: 'NESTE PERCURSO QUERO CONSTRUIR...' },
    { key: 'valeu_a_pena', title: 'VOU SENTIR QUE VALEU A PENA SE...' },
    { key: 'desejo_construir', title: 'O QUE DESEJO CONSTRUIR' },
    { key: 'espero_da_metanoia', title: 'O QUE ESPERO DA METANOIA' },
  ],

  // 4 Seções do Ponto A
  pointASections: [
    { key: 'meu_momento', title: 'MEU MOMENTO' },
    { key: 'atencao', title: 'O QUE MAIS MERECE MINHA ATENÇÃO' },
    { key: 'quero_construir', title: 'O QUE QUERO CONSTRUIR' },
    { key: 'valeu_a_pena', title: 'VOU SABER QUE VALEU A PENA QUANDO...' },
  ],

  // Seções do Ponto B — fotografia temporal do momento futuro imaginado (aditivo ao Ponto A)
  pointBSections: [
    {
      key: 'desejo_construir',
      title: 'O QUE DESEJO CONSTRUIR',
      instruction:
        'Organize a visão de futuro (daqui a 2 anos), as transformações prioritárias desejadas e as conquistas que o participante quer celebrar ao final da jornada. Preserve o sentido das declarações, sem interpretações não sustentadas.',
    },
    {
      key: 'espero_da_metanoia',
      title: 'O QUE ESPERO DA METANOIA',
      instruction:
        'Organize as expectativas do participante em relação à metanoia e ao percurso Alta Potência. Preserve o sentido das declarações, sem interpretações não sustentadas.',
    },
  ],

  // Definições conceituais dos campos legados (PROSA / 3R)
  fields: {
    revelacao: {
      dbColumn: 'consciencia',
      name: 'Revelação',
      description:
        'O que o participante percebeu sobre si mesmo, sobre a dinâmica do seu negócio ou sobre a sua liderança durante este período.',
      emptyValue: EMPTY_FIELD_CONVENTION,
    },
    significado: {
      dbColumn: 'escolha',
      name: 'Significado',
      description:
        'As escolhas conscientes, priorizações, decisões de foco, valores reforçados ou diretrizes adotadas.',
      emptyValue: EMPTY_FIELD_CONVENTION,
    },
    experimentacao: {
      dbColumn: 'realizacao',
      name: 'Experimentação',
      description:
        'Práticas, testes em pequena ou média escala, novas conversas conduzidas, ensaios de liderança.',
      emptyValue: EMPTY_FIELD_CONVENTION,
    },
    incorporacao: {
      dbColumn: 'impacto',
      name: 'Incorporação',
      description:
        'Transformações de rotina consolidadas, novos hábitos de liderança estabelecidos no tempo.',
      emptyValue: EMPTY_FIELD_CONVENTION,
    },
    realizacoes: {
      dbColumn: 'realizacoes',
      name: 'Realizações (3R)',
      description:
        'Entregas concretas, projetos concluídos, marcos operacionais ou etapas finalizadas.',
      format: 'bullets',
      emptyValue: EMPTY_FIELD_CONVENTION,
    },
    resultados: {
      dbColumn: 'resultados',
      name: 'Resultados (3R)',
      description:
        'Efeitos práticos mensuráveis, métricas de negócio, números atingidos, feedbacks explícitos.',
      format: 'bullets',
      emptyValue: EMPTY_FIELD_CONVENTION,
    },
    regiao_de_lucro: {
      dbColumn: 'regiao_de_lucro',
      name: 'Região de Lucro (3R - Inteligência Comercial Interna Metanoia)',
      description:
        'Possibilidades legítimas de ampliação da relação comercial e pedagógica com o cliente a partir das evidências.',
      format: 'bullets',
      isInternalOnly: true,
      emptyValue: EMPTY_FIELD_CONVENTION,
    },
    synthesis: {
      dbColumn: 'synthesis',
      name: 'Síntese do Encontro',
      description:
        'Visão concisa, neutra e fiel do que foi tratado no encontro (1 a 2 parágrafos curtos).',
      emptyValue: EMPTY_FIELD_CONVENTION,
    },
    continuidade: {
      dbColumn: 'continuidade',
      name: 'Continuidade',
      description: 'Próximos passos e compromissos acordados com autoria explícita preservada.',
      emptyValue: EMPTY_FIELD_CONVENTION,
    },
    self_perception_index: {
      dbColumn: 'self_perception_index',
      name: 'Índice de Autopercepção (0 a 10)',
      description:
        'Nota expressa e declarada pelo participante sobre sua percepção. Só existe se explicitamente dita.',
      type: 'number_or_null',
    },
  },
}

/**
 * Constrói o bloco de instruções metodológicas compartilhadas para inclusão em prompts do LLM.
 * @param {Object} options
 * @param {string} options.operationType - 'transcription' | 'notes_synthesis' | 'monthly_report' | 'history_3r' | 'anamnesis_conversador' | 'anamnesis_synthesis'
 * @returns {string}
 */
function buildMethodologyPromptSection(options) {
  var op = (options && options.operationType) || 'transcription'

  var lines = []
  lines.push('--- NÚCLEO METODOLÓGICO METANOIA ---')
  lines.push('Princípio: escuta atenta, critério interpretativo factual e rigor metodológico.')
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

  if (op === 'anamnesis_conversador') {
    lines.push('REGRAS DO CONVERSADOR DA ANAMNESE:')
    for (var k = 0; k < METHODOLOGY_CORE.conversadorRules.length; k++) {
      lines.push('• ' + METHODOLOGY_CORE.conversadorRules[k])
    }
    lines.push('')
    lines.push('MAPA DE INVESTIGAÇÃO (AS 6 PORTAS):')
    lines.push('1. Seu negócio: o que faz, clientes, problema que resolve, história/contexto.')
    lines.push(
      '2. Sua empresa por dentro: estrutura, nº de colaboradores, lideranças, responsabilidades.',
    )
    lines.push('3. Quando funciona bem: sinais práticos de excelência e boa dinâmica.')
    lines.push('4. Como você sabe: indicadores formais e informais de sucesso.')
    lines.push(
      '5. O desafio atual: o que mais merece atenção, impactos, momento. NUNCA PRESCREVER.',
    )
    lines.push(
      '6. O que queremos construir (ampliada) — fechamento com quatro territórios de cobertura obrigatória:',
    )
    lines.push(
      '   a) Visão de futuro: "Imagine seu negócio vivendo um momento extraordinário daqui a dois anos. O que estará diferente?" (orientação: "Pense nas pessoas, nos clientes, nos resultados e na maneira como o negócio funciona.").',
    )
    lines.push(
      '   b) Transformações prioritárias: "O que você mais gostaria de transformar na realidade atual do seu negócio?" (orientação: "Qual mudança faria uma diferença significativa para você e sua empresa?").',
    )
    lines.push(
      '   c) Expectativas da metanoia: "O que você espera construir com o apoio da metanoia ao longo do Alta Potência?" (orientação: "Como acredita que essa jornada poderá contribuir para você, sua liderança e seu negócio?").',
    )
    lines.push(
      '   d) Conquistas desejadas: "Ao final desta jornada, quais conquistas você gostaria de celebrar?" (orientação: "Imagine nosso último encontro. O que precisaria ter acontecido para você sentir que valeu a pena participar?").',
    )
    lines.push(
      '   REGRAS QUE PERMANECEM: uma curiosidade por vez; nunca reperguntar o que já foi dito espontaneamente (reconhecer e avançar); não diagnosticar; não prescrever; permitir "não sei responder"; transições naturais.',
    )
  } else if (op === 'anamnesis_synthesis') {
    lines.push('CRITÉRIOS PARA A SÍNTESE DE ANAMNESE (7 SEÇÕES):')
    lines.push('1. MEU NEGÓCIO: síntese fiel da atividade, clientes e organização interna.')
    lines.push('2. QUANDO ESTAMOS FUNCIONANDO BEM...: momentos de melhor funcionamento e dinâmica.')
    lines.push(
      '3. HOJE, O QUE MAIS MERECE MINHA ATENÇÃO...: o desafio principal sem julgamento ou solução.',
    )
    lines.push('4. NESTE PERCURSO QUERO CONSTRUIR...: objetivos declarados para o programa.')
    lines.push('5. VOU SENTIR QUE VALEU A PENA SE...: o critério de sucesso do participante.')
    lines.push(
      '6. O QUE DESEJO CONSTRUIR: visão de futuro (2 anos), transformações prioritárias e conquistas desejadas — preservando o sentido das declarações, sem interpretações não sustentadas.',
    )
    lines.push(
      '7. O QUE ESPERO DA METANOIA: expectativas do participante em relação à metanoia e ao percurso Alta Potência — preservando o sentido das declarações.',
    )
    lines.push(
      'GUARDRAIL: Cada seção deve guardar as referências das mensagens/anexos que a fundamentam.',
    )
    lines.push('Se uma seção não tiver evidência, use: "' + EMPTY_FIELD_CONVENTION + '".')
  } else if (op === 'transcription' || op === 'notes_synthesis') {
    lines.push('CRITÉRIOS DOS CAMPOS DA CONVERSA:')
    lines.push('1. Síntese (synthesis): Resumo conciso, neutro e objetivo dos tópicos do encontro.')
    lines.push('2. Revelação / Consciência (consciencia): Tomadas de consciência e percepções.')
    lines.push('3. Significado / Escolha (escolha): Decisões conscientes, valores ou diretrizes.')
    lines.push('4. Experimentação (realizacao): Testes, novas práticas em andamento.')
    lines.push('5. Incorporação (impacto): Hábitos internalizados e transformações consolidadas.')
    lines.push('6. Continuidade (continuidade): Próximos passos preservando autoria.')
    lines.push('7. Realizações 3R (realizacoes): Entregas/projetos concluídos comprovados.')
    lines.push('8. Resultados 3R (resultados): Efeitos práticos mensuráveis.')
    lines.push('9. Região de Lucro (regiao_de_lucro): Oportunidades comerciais legítimas Metanoia.')
    lines.push('10. Índice de Autopercepção: Nota numérica 0 a 10 SOMENTE SE DITA VERBALMENTE.')
  }

  return lines.join('\n')
}

module.exports = {
  EMPTY_FIELD_CONVENTION: EMPTY_FIELD_CONVENTION,
  METHODOLOGY_CORE: METHODOLOGY_CORE,
  buildMethodologyPromptSection: buildMethodologyPromptSection,
}
