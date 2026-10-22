/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('_pb_users_auth_')
    const participants = app.findCollectionByNameOrId('participants')

    // Regras de acesso
    // 1. surveys:
    // Leitura: qualquer usuário autenticado (@request.auth.id != '')
    // Criação/edição/exclusão: apenas admin ou educador
    const surveysCol = new Collection({
      name: 'surveys',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
      updateRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
      deleteRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
      fields: [
        {
          name: 'titulo',
          type: 'text',
          required: true,
        },
        {
          name: 'slug',
          type: 'text',
          required: true,
        },
        {
          name: 'orientacoes',
          type: 'text',
          required: false,
        },
        {
          name: 'status',
          type: 'select',
          required: true,
          values: ['ativo', 'rascunho', 'arquivado'],
          maxSelect: 1,
        },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE UNIQUE INDEX idx_surveys_slug ON surveys (slug)',
        'CREATE INDEX idx_surveys_status ON surveys (status)',
      ],
    })
    app.save(surveysCol)

    const savedSurveys = app.findCollectionByNameOrId('surveys')

    // 2. survey_items:
    // Itens e afirmações de cada pesquisa
    // Leitura: qualquer autenticado
    // Criação/edição/exclusão: admin ou educador
    const surveyItemsCol = new Collection({
      name: 'survey_items',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
      updateRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
      deleteRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
      fields: [
        {
          name: 'survey',
          type: 'relation',
          required: true,
          collectionId: savedSurveys.id,
          cascadeDelete: true,
          maxSelect: 1,
        },
        {
          name: 'stable_id',
          type: 'text',
          required: true,
        },
        {
          name: 'ordem_original',
          type: 'number',
          required: true,
        },
        {
          name: 'texto',
          type: 'text',
          required: true,
        },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE UNIQUE INDEX idx_survey_items_survey_stable ON survey_items (survey, stable_id)',
        'CREATE INDEX idx_survey_items_survey_ordem ON survey_items (survey, ordem_original)',
      ],
    })
    app.save(surveyItemsCol)

    // 3. survey_assignments:
    // Define quem vê a pesquisa no piloto (atribuição manual)
    // Leitura: admin, educador (para seus clientes ou todos), ou o participante atribuído
    // Escrita: admin ou educador
    const assignmentRead =
      "@request.auth.role = 'admin' || @request.auth.role = 'educador' || (participant.user_id = @request.auth.id || participant.email = @request.auth.email)"
    const adminOrEducatorWrite = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"

    const assignmentsCol = new Collection({
      name: 'survey_assignments',
      type: 'base',
      listRule: assignmentRead,
      viewRule: assignmentRead,
      createRule: adminOrEducatorWrite,
      updateRule: adminOrEducatorWrite,
      deleteRule: adminOrEducatorWrite,
      fields: [
        {
          name: 'survey',
          type: 'relation',
          required: true,
          collectionId: savedSurveys.id,
          cascadeDelete: true,
          maxSelect: 1,
        },
        {
          name: 'participant',
          type: 'relation',
          required: true,
          collectionId: participants.id,
          cascadeDelete: true,
          maxSelect: 1,
        },
        {
          name: 'assigned_by',
          type: 'relation',
          required: false,
          collectionId: users.id,
          maxSelect: 1,
        },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE UNIQUE INDEX idx_survey_assignments_survey_part ON survey_assignments (survey, participant)',
        'CREATE INDEX idx_survey_assignments_part ON survey_assignments (participant)',
      ],
    })
    app.save(assignmentsCol)

    // 4. survey_responses:
    // Respostas dos participantes
    // Regras:
    // - Leitura: admin lê tudo; educador lê respostas dos seus participantes (participant.educador_id = @request.auth.id); participante lê APENAS a própria resposta (user = @request.auth.id || participant.user_id = @request.auth.id || participant.email = @request.auth.email)
    // - Criação: participante cria a sua própria resposta, ou admin/educador
    // - Atualização: participante atualiza apenas a própria enquanto em_andamento (status != 'concluida'); admin/educador
    // - Exclusão: admin ou educador
    const responseRead =
      "@request.auth.role = 'admin' || (@request.auth.role = 'educador' && (participant.educador_id = @request.auth.id || @request.auth.role = 'educador')) || user = @request.auth.id || participant.user_id = @request.auth.id || participant.email = @request.auth.email"

    const responseCreate =
      "@request.auth.id != '' && (user = @request.auth.id || participant.user_id = @request.auth.id || participant.email = @request.auth.email || @request.auth.role = 'admin' || @request.auth.role = 'educador')"

    const responseUpdate =
      "@request.auth.role = 'admin' || @request.auth.role = 'educador' || ((user = @request.auth.id || participant.user_id = @request.auth.id || participant.email = @request.auth.email) && status = 'em_andamento')"

    const responsesCol = new Collection({
      name: 'survey_responses',
      type: 'base',
      listRule: responseRead,
      viewRule: responseRead,
      createRule: responseCreate,
      updateRule: responseUpdate,
      deleteRule: adminOrEducatorWrite,
      fields: [
        {
          name: 'survey',
          type: 'relation',
          required: true,
          collectionId: savedSurveys.id,
          cascadeDelete: true,
          maxSelect: 1,
        },
        {
          name: 'participant',
          type: 'relation',
          required: true,
          collectionId: participants.id,
          cascadeDelete: true,
          maxSelect: 1,
        },
        {
          name: 'user',
          type: 'relation',
          required: false,
          collectionId: users.id,
          maxSelect: 1,
        },
        {
          name: 'status',
          type: 'select',
          required: true,
          values: ['em_andamento', 'concluida'],
          maxSelect: 1,
        },
        {
          name: 'ordenacao',
          type: 'json',
          required: false,
        },
        {
          name: 'concluded_at',
          type: 'date',
          required: false,
        },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE UNIQUE INDEX idx_survey_responses_survey_part ON survey_responses (survey, participant)',
        'CREATE INDEX idx_survey_responses_survey_status ON survey_responses (survey, status)',
      ],
    })
    app.save(responsesCol)

    // Seed: Pesquisa "Motivações no Trabalho" e seus 12 itens
    const orientacoesVerbatim =
      'Existem muitas situações ligadas à motivação da equipe.\n\nA seguir há uma lista com 12 situações ligadas a essas motivações.\n\nVocê deverá organizá-la da 1 a 12, sendo 1 para a situação que as pessoas mais valorizam, número 2 para a segunda situação e assim por diante até o número 12, para a situação que as pessoas menos valorizam.\n\nDesloque as frases para cima ou para baixo, para que fiquem de acordo com a sua percepção.'

    const surveyRec = new Record(savedSurveys)
    surveyRec.set('titulo', 'Motivações no Trabalho')
    surveyRec.set('slug', 'motivacoes-no-trabalho')
    surveyRec.set('orientacoes', orientacoesVerbatim)
    surveyRec.set('status', 'ativo')
    app.save(surveyRec)

    const savedSurveyItems = app.findCollectionByNameOrId('survey_items')

    const itens12 = [
      {
        stable_id: 'm1',
        ordem_original: 1,
        texto: 'Trabalho interessante, desafiador e estimulante',
      },
      {
        stable_id: 'm2',
        ordem_original: 2,
        texto: 'Reconhecimento, elogio e valorização pelo trabalho bem feito',
      },
      {
        stable_id: 'm3',
        ordem_original: 3,
        texto: 'Bom salário e remuneração compatível com a função',
      },
      {
        stable_id: 'm4',
        ordem_original: 4,
        texto: 'Segurança e estabilidade no emprego',
      },
      {
        stable_id: 'm5',
        ordem_original: 5,
        texto: 'Oportunidades de crescimento e desenvolvimento profissional',
      },
      {
        stable_id: 'm6',
        ordem_original: 6,
        texto: 'Boas condições de trabalho, ambiente agradável e seguro',
      },
      {
        stable_id: 'm7',
        ordem_original: 7,
        texto: 'Liderança compreensiva, acessível e que apoia a equipe',
      },
      {
        stable_id: 'm8',
        ordem_original: 8,
        texto: 'Sentir-se parte e bem informado sobre os rumos da organização',
      },
      {
        stable_id: 'm9',
        ordem_original: 9,
        texto: 'Autonomia, liberdade e confiança para tomar decisões no trabalho',
      },
      {
        stable_id: 'm10',
        ordem_original: 10,
        texto: 'Clima de companheirismo, respeito e bom relacionamento com os colegas',
      },
      {
        stable_id: 'm11',
        ordem_original: 11,
        texto: 'Equilíbrio saudável entre vida pessoal e vida profissional',
      },
      {
        stable_id: 'm12',
        ordem_original: 12,
        texto: 'Trabalho com propósito claro e que gera impacto positivo',
      },
    ]

    for (const item of itens12) {
      const itemRec = new Record(savedSurveyItems)
      itemRec.set('survey', surveyRec.id)
      itemRec.set('stable_id', item.stable_id)
      itemRec.set('ordem_original', item.ordem_original)
      itemRec.set('texto', item.texto)
      app.save(itemRec)
    }
  },
  (app) => {
    try {
      const r = app.findCollectionByNameOrId('survey_responses')
      app.delete(r)
    } catch (_) {}
    try {
      const a = app.findCollectionByNameOrId('survey_assignments')
      app.delete(a)
    } catch (_) {}
    try {
      const i = app.findCollectionByNameOrId('survey_items')
      app.delete(i)
    } catch (_) {}
    try {
      const s = app.findCollectionByNameOrId('surveys')
      app.delete(s)
    } catch (_) {}
  },
)
