/// <reference path="../pb_data/types.d.ts" />
/**
 * Migração 0211 — Pesquisas Estruturadas (Bloco 1: Biblioteca e construtor).
 *
 * Coleções:
 * - structured_instruments         — instrumento (título, descrição, acolhimento, status, versão corrente)
 * - structured_sections            — seções do instrumento (ordenadas)
 * - structured_questions           — perguntas da seção (tipo de resposta, obrigatoriedade configurável)
 * - structured_question_options    — alternativas (escolha única / ordenação)
 * - structured_instrument_versions — versões publicadas (snapshot JSON imutável)
 *
 * Versionamento: ao publicar, grava-se snapshot em structured_instrument_versions e o
 * instrumento passa a current_version >= 1 — a partir daí as regras de API bloqueiam
 * alteração retroativa das seções/perguntas/alternativas (só admin pode, e um novo
 * rascunho deve ser duplicado para uma nova versão).
 *
 * A pesquisa "Motivações no Trabalho" (surveys/survey_items) NÃO é tocada.
 *
 * Seed: instrumento "Balanço do Desafio — Ibrafer | Ciclo 2" (5 seções, 9 perguntas),
 * já publicado como versão 1, sem aplicação vinculada (Bloco 2). Idempotente.
 */
migrate(
  (app) => {
    const usersColId = '_pb_users_auth_'

    // Acesso: educador e admin gerenciam instrumentos (RBAC por role).
    // O bloqueio de edição retroativa de estrutura já publicada é imposto no
    // pb_hook pocketbase/hooks/structured-instruments.pb.js (regras PB não
    // resolvem campos de relações na validação de schema aqui).
    const educatorAll = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
    const structureEditable = educatorAll

    // ------------------------------------------------------------ instrumentos
    const instruments = new Collection({
      name: 'structured_instruments',
      type: 'base',
      listRule: educatorAll,
      viewRule: educatorAll,
      createRule: educatorAll,
      updateRule: educatorAll,
      deleteRule:
        "@request.auth.role = 'admin' || (@request.auth.role = 'educador' && current_version = 0)",
      // Snapshot JSON também exposto para leitura na lista (construtor/prévia)
      fields: [
        { name: 'title', type: 'text', required: true, maxSize: 300 },
        { name: 'description', type: 'text', maxSize: 4000 },
        { name: 'welcome_text', type: 'text', maxSize: 20000 },
        {
          name: 'status',
          type: 'select',
          values: ['rascunho', 'publicado'],
          maxSelect: 1,
        },
        { name: 'current_version', type: 'number', onlyInt: true },
        { name: 'created_by', type: 'relation', collectionId: usersColId, maxSelect: 1 },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE INDEX idx_struct_instr_status ON structured_instruments (status)'],
    })
    app.save(instruments)
    const instrumentsColId = app.findCollectionByNameOrId('structured_instruments').id

    // ---------------------------------------------------------------- seções
    app.save(
      new Collection({
        name: 'structured_sections',
        type: 'base',
        listRule: educatorAll,
        viewRule: educatorAll,
        createRule: structureEditable,
        updateRule: structureEditable,
        deleteRule: structureEditable,
        fields: [
          {
            name: 'instrument_id',
            type: 'relation',
            required: true,
            collectionId: instrumentsColId,
            cascadeDelete: true,
            maxSelect: 1,
          },
          { name: 'title', type: 'text', required: true, maxSize: 500 },
          { name: 'order', type: 'number', onlyInt: true },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE INDEX idx_struct_sec_instr ON structured_sections (instrument_id, `order`)',
        ],
      }),
    )
    const sectionsColId = app.findCollectionByNameOrId('structured_sections').id

    // -------------------------------------------------------------- perguntas
    app.save(
      new Collection({
        name: 'structured_questions',
        type: 'base',
        listRule: educatorAll,
        viewRule: educatorAll,
        createRule: structureEditable,
        updateRule: structureEditable,
        deleteRule: structureEditable,
        fields: [
          {
            name: 'instrument_id',
            type: 'relation',
            required: true,
            collectionId: instrumentsColId,
            cascadeDelete: true,
            maxSelect: 1,
          },
          {
            name: 'section_id',
            type: 'relation',
            required: true,
            collectionId: sectionsColId,
            cascadeDelete: true,
            maxSelect: 1,
          },
          { name: 'text', type: 'text', required: true, maxSize: 4000 },
          { name: 'complementary_text', type: 'text', maxSize: 2000 },
          {
            name: 'answer_type',
            type: 'select',
            values: ['texto_curto', 'texto_longo', 'escolha_unica', 'texto_ou_audio', 'ordenacao'],
            maxSelect: 1,
          },
          { name: 'required', type: 'bool' },
          { name: 'order', type: 'number', onlyInt: true },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE INDEX idx_struct_q_instr ON structured_questions (instrument_id, `order`)',
          'CREATE INDEX idx_struct_q_section ON structured_questions (section_id, `order`)',
        ],
      }),
    )
    const questionsColId = app.findCollectionByNameOrId('structured_questions').id

    // ------------------------------------------------------------ alternativas
    app.save(
      new Collection({
        name: 'structured_question_options',
        type: 'base',
        listRule: educatorAll,
        viewRule: educatorAll,
        createRule: structureEditable,
        updateRule: structureEditable,
        deleteRule: structureEditable,
        fields: [
          {
            name: 'question_id',
            type: 'relation',
            required: true,
            collectionId: questionsColId,
            cascadeDelete: true,
            maxSelect: 1,
          },
          { name: 'text', type: 'text', required: true, maxSize: 1000 },
          { name: 'order', type: 'number', onlyInt: true },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE INDEX idx_struct_opt_question ON structured_question_options (question_id, `order`)',
        ],
      }),
    )

    // ---------------------------------------------------------------- versões
    app.save(
      new Collection({
        name: 'structured_instrument_versions',
        type: 'base',
        listRule: educatorAll,
        viewRule: educatorAll,
        createRule: educatorAll,
        updateRule: null,
        deleteRule: "@request.auth.role = 'admin'",
        fields: [
          {
            name: 'instrument_id',
            type: 'relation',
            required: true,
            collectionId: instrumentsColId,
            cascadeDelete: true,
            maxSelect: 1,
          },
          { name: 'version', type: 'number', onlyInt: true },
          { name: 'snapshot', type: 'json', maxSize: 2000000 },
          { name: 'published_at', type: 'date' },
          { name: 'published_by', type: 'relation', collectionId: usersColId, maxSelect: 1 },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE UNIQUE INDEX idx_struct_ver_instr_ver ON structured_instrument_versions (instrument_id, version)',
        ],
      }),
    )

    // ------------------------------------------------------------- SEED IBRAFER
    // Idempotente: só cria quando o instrumento ainda não existe.
    var ibraferTitle = 'Balanço do Desafio — Ibrafer | Ciclo 2'
    var existingInstr = null
    try {
      existingInstr = app.findFirstRecordByFilter(
        'structured_instruments',
        'title = "' + ibraferTitle + '"',
      )
    } catch (_) {
      existingInstr = null
    }
    if (existingInstr) {
      console.log('[0211] Instrumento Ibrafer já existe — seed pulado (idempotente).')
    } else {
      var welcome =
        'Querido gestor, querida gestora,\n\n' +
        'Nossa trilha de transformação da consciência, elevação das competências e construção da cultura da IBRAFER está em movimento.\n\n' +
        'Tendo em vista o desafio do Ciclo 2 deste movimento na IBRAFER, quero contar com sua contribuição para as questões abaixo que nos ofertarão um balanço até aqui.\n\n' +
        'Para cada questão dissertativa/de evidência, você pode responder por texto ou enviar uma gravação de áudio.\n\n' +
        'Abraço,\nEquipe Metanoia'

      var instrRec = new Record(app.findCollectionByNameOrId('structured_instruments'))
      instrRec.set('title', ibraferTitle)
      instrRec.set(
        'description',
        'Balanço do Ciclo 2 da trilha de transformação da IBRAFER, respondido pelos gestores.',
      )
      instrRec.set('welcome_text', welcome)
      instrRec.set('status', 'publicado')
      instrRec.set('current_version', 1)
      app.save(instrRec)
      var instrId = instrRec.id

      var sections = [
        { title: 'I — Identificação', order: 1 },
        { title: 'II — Desenvolver a Visão Empreendedora da Liderança', order: 2 },
        { title: 'III — Organizar e Integrar Processos', order: 3 },
        { title: 'IV — Compartilhar Autonomia com a Equipe', order: 4 },
        { title: 'V — Gerar Riquezas', order: 5 },
      ]
      var sectionIds = {}
      for (var i = 0; i < sections.length; i++) {
        var secRec = new Record(app.findCollectionByNameOrId('structured_sections'))
        secRec.set('instrument_id', instrId)
        secRec.set('title', sections[i].title)
        secRec.set('order', sections[i].order)
        app.save(secRec)
        sectionIds[sections[i].order] = secRec.id
      }

      var questions = [
        {
          section: 1,
          text: 'Nome do Gestor / Área',
          answer_type: 'texto_curto',
          complementary: '',
        },
        {
          section: 2,
          text: 'A sua visão empreendedora foi desenvolvida ao longo do nosso ciclo 2?',
          answer_type: 'escolha_unica',
          options: ['Sim', 'Não', 'Parcialmente'],
          complementary: '',
        },
        {
          section: 2,
          text: 'Qual fato evidencia a sua resposta?',
          answer_type: 'texto_ou_audio',
          complementary: '',
        },
        {
          section: 3,
          text: 'Os processos foram organizados?',
          answer_type: 'escolha_unica',
          options: ['Sim', 'Não', 'Parcialmente'],
          complementary: '',
        },
        {
          section: 3,
          text: 'Os processos foram integrados?',
          answer_type: 'escolha_unica',
          options: ['Sim', 'Não', 'Parcialmente'],
          complementary: '',
        },
        {
          section: 3,
          text: 'Quais processos evidenciam a sua resposta?',
          answer_type: 'texto_ou_audio',
          complementary: '',
        },
        {
          section: 4,
          text: 'Sobre a autonomia da sua equipe no trabalho:',
          answer_type: 'escolha_unica',
          options: ['Igual', 'Aumentou', 'Diminuiu'],
          complementary: '',
        },
        {
          section: 4,
          text: 'Qual fato evidencia a sua resposta?',
          answer_type: 'texto_ou_audio',
          complementary: '',
        },
        {
          section: 5,
          text: 'Qual as riquezas conquistadas ao longo deste ano que você destaca?',
          answer_type: 'texto_ou_audio',
          complementary:
            '(Considere as riquezas esperadas no corpo, na mente e na alma para a Ibrafer)',
        },
      ]

      var snapshotSections = []
      for (var j = 0; j < questions.length; j++) {
        var q = questions[j]
        var qRec = new Record(app.findCollectionByNameOrId('structured_questions'))
        qRec.set('instrument_id', instrId)
        qRec.set('section_id', sectionIds[q.section])
        qRec.set('text', q.text)
        qRec.set('answer_type', q.answer_type)
        qRec.set('required', false)
        qRec.set('order', j + 1)
        if (q.complementary) qRec.set('complementary_text', q.complementary)
        app.save(qRec)

        var snapOptions = []
        if (q.options) {
          for (var k = 0; k < q.options.length; k++) {
            var optRec = new Record(app.findCollectionByNameOrId('structured_question_options'))
            optRec.set('question_id', qRec.id)
            optRec.set('text', q.options[k])
            optRec.set('order', k + 1)
            app.save(optRec)
            snapOptions.push({ text: q.options[k], order: k + 1 })
          }
        }

        snapshotSections.push({
          title: sections[q.section - 1].title,
          order: sections[q.section - 1].order,
          questions: [
            {
              text: q.text,
              complementary_text: q.complementary || '',
              answer_type: q.answer_type,
              required: false,
              order: j + 1,
              options: snapOptions,
            },
          ],
        })
      }

      // snapshot agrupa por seção (perguntas na ordem)
      var grouped = []
      for (var gi = 0; gi < sections.length; gi++) {
        var qs = []
        for (var gj = 0; gj < snapshotSections.length; gj++) {
          if (snapshotSections[gj].order === sections[gi].order) {
            qs = qs.concat(snapshotSections[gj].questions)
          }
        }
        grouped.push({ title: sections[gi].title, order: sections[gi].order, questions: qs })
      }

      var verRec = new Record(app.findCollectionByNameOrId('structured_instrument_versions'))
      verRec.set('instrument_id', instrId)
      verRec.set('version', 1)
      verRec.set(
        'snapshot',
        JSON.stringify({
          title: ibraferTitle,
          description: instrRec.getString('description'),
          welcome_text: welcome,
          sections: grouped,
        }),
      )
      verRec.set('published_at', new Date().toISOString().replace('T', ' ').replace('Z', 'Z'))
      app.save(verRec)

      console.log('[0211] Instrumento Ibrafer cadastrado e publicado (v1): ID=' + instrId)
    }
  },
  (app) => {
    // Down: remove apenas as coleções criadas aqui (Motivações intocada).
    var names = [
      'structured_instrument_versions',
      'structured_question_options',
      'structured_questions',
      'structured_sections',
      'structured_instruments',
    ]
    for (var n = 0; n < names.length; n++) {
      try {
        app.delete(app.findCollectionByNameOrId(names[n]))
      } catch (_) {}
    }
  },
)
