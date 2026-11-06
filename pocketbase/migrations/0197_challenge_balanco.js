/**
 * Balanço do Desafio — coleções do MVP do ciclo educativo completo.
 *
 * Coleções:
 * - challenge_balances        — desafio da empresa, ciclo, período, estado, versão do instrumento
 * - challenge_dimensions      — dimensões propostas/validadas pelo educador
 * - challenge_questions       — perguntas por dimensão e por público (líder/colaborador)
 * - challenge_participations  — participação por perspectiva, token de sessão, progresso
 * - challenge_answers         — respostas por pergunta, origem, aprofundamentos, classificação
 * - challenge_consolidations  — leitura preliminar da IA (só educador)
 * - challenge_devolutivas     — devolutiva construída na Curadoria Educativa (rascunho/publicado)
 * - challenge_notes           — anotações privadas do educador (isolamento estrutural)
 *
 * Regras fechadas: participante (líder) NÃO acessa respostas, consolidações,
 * anotações nem devolutivas não publicadas. Colaborador não tem acesso REST algum —
 * só pelas rotas de servidor com token (hooks balanco_*).
 */
migrate(
  (app) => {
    const companiesColId = app.findCollectionByNameOrId('companies').id
    const usersColId = '_pb_users_auth_'
    const participantsColId = app.findCollectionByNameOrId('participants').id

    const educatorRules = {
      listRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
      viewRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
      createRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
      updateRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
      deleteRule: "@request.auth.role = 'admin'",
    }

    // ---------------------------------------------------------------- balances
    const balances = new Collection({
      name: 'challenge_balances',
      type: 'base',
      listRule: educatorRules.listRule,
      viewRule: educatorRules.viewRule,
      createRule: educatorRules.createRule,
      updateRule: educatorRules.updateRule,
      deleteRule: educatorRules.deleteRule,
      fields: [
        {
          name: 'company_id',
          type: 'relation',
          required: true,
          collectionId: companiesColId,
          maxSelect: 1,
        },
        { name: 'challenge_text', type: 'text', required: true, maxSize: 4000 },
        { name: 'transformation_pretendida', type: 'text', maxSize: 4000 },
        { name: 'ciclo', type: 'text', maxSize: 200 },
        { name: 'period_start', type: 'date' },
        { name: 'period_end', type: 'date' },
        {
          name: 'status',
          type: 'select',
          values: [
            'rascunho',
            'coleta_em_andamento',
            'coleta_encerrada',
            'consolidacao_disponivel',
            'curadoria_em_andamento',
            'devolutiva_publicada',
          ],
          maxSelect: 1,
        },
        { name: 'instrument_version', type: 'number', onlyInt: true },
        { name: 'link_token', type: 'text', maxSize: 64 },
        {
          name: 'colaborador_identificacao',
          type: 'select',
          values: ['anonimo', 'opcional', 'obrigatoria'],
          maxSelect: 1,
        },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_chal_bal_company ON challenge_balances (company_id)',
        'CREATE UNIQUE INDEX idx_chal_bal_link_token ON challenge_balances (link_token) WHERE link_token != ""',
      ],
    })
    app.save(balances)
    const balancesColId = balances.id

    // ------------------------------------------------------------- dimensions
    app.save(
      new Collection({
        name: 'challenge_dimensions',
        type: 'base',
        listRule: educatorRules.listRule,
        viewRule: educatorRules.viewRule,
        createRule: educatorRules.createRule,
        updateRule: educatorRules.updateRule,
        deleteRule: educatorRules.deleteRule,
        fields: [
          {
            name: 'balance_id',
            type: 'relation',
            required: true,
            collectionId: balancesColId,
            cascadeDelete: true,
            maxSelect: 1,
          },
          { name: 'title', type: 'text', required: true, maxSize: 500 },
          { name: 'order', type: 'number', onlyInt: true },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE INDEX idx_chal_dim_balance ON challenge_dimensions (balance_id)'],
      }),
    )
    const dimsColId = app.findCollectionByNameOrId('challenge_dimensions').id

    // -------------------------------------------------------------- questions
    app.save(
      new Collection({
        name: 'challenge_questions',
        type: 'base',
        listRule: educatorRules.listRule,
        viewRule: educatorRules.viewRule,
        createRule: educatorRules.createRule,
        updateRule: educatorRules.updateRule,
        deleteRule: educatorRules.deleteRule,
        fields: [
          {
            name: 'balance_id',
            type: 'relation',
            required: true,
            collectionId: balancesColId,
            cascadeDelete: true,
            maxSelect: 1,
          },
          {
            name: 'dimension_id',
            type: 'relation',
            required: true,
            collectionId: dimsColId,
            cascadeDelete: true,
            maxSelect: 1,
          },
          { name: 'audience', type: 'select', values: ['lider', 'colaborador'], maxSelect: 1 },
          { name: 'kind', type: 'select', values: ['estruturada', 'aberta'], maxSelect: 1 },
          { name: 'text', type: 'text', required: true, maxSize: 2000 },
          { name: 'order', type: 'number', onlyInt: true },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE INDEX idx_chal_q_balance ON challenge_questions (balance_id)'],
      }),
    )
    const questionsColId = app.findCollectionByNameOrId('challenge_questions').id
    const participantsColIdResolved = participantsColId

    // ---------------------------------------------------------- participations
    app.save(
      new Collection({
        name: 'challenge_participations',
        type: 'base',
        listRule:
          "@request.auth.role = 'admin' || @request.auth.role = 'educador' || leader_participant_id.user_id = @request.auth.id",
        viewRule:
          "@request.auth.role = 'admin' || @request.auth.role = 'educador' || leader_participant_id.user_id = @request.auth.id",
        createRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
        updateRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
        deleteRule: "@request.auth.role = 'admin'",
        fields: [
          {
            name: 'balance_id',
            type: 'relation',
            required: true,
            collectionId: balancesColId,
            cascadeDelete: true,
            maxSelect: 1,
          },
          { name: 'perspective', type: 'select', values: ['lider', 'colaborador'], maxSelect: 1 },
          {
            name: 'leader_participant_id',
            type: 'relation',
            collectionId: participantsColIdResolved,
            maxSelect: 1,
          },
          { name: 'display_name', type: 'text', maxSize: 200 },
          { name: 'session_token', type: 'text', maxSize: 64 },
          { name: 'status', type: 'select', values: ['em_andamento', 'concluida'], maxSelect: 1 },
          { name: 'progress', type: 'json', maxSize: 20000 },
          { name: 'instrument_version', type: 'number', onlyInt: true },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE INDEX idx_chal_part_balance ON challenge_participations (balance_id)',
          'CREATE INDEX idx_chal_part_token ON challenge_participations (session_token)',
        ],
      }),
    )
    const partsColId = app.findCollectionByNameOrId('challenge_participations').id

    // ---------------------------------------------------------------- answers
    app.save(
      new Collection({
        name: 'challenge_answers',
        type: 'base',
        listRule: educatorRules.listRule,
        viewRule: educatorRules.viewRule,
        createRule: educatorRules.createRule,
        updateRule: educatorRules.updateRule,
        deleteRule: educatorRules.deleteRule,
        fields: [
          {
            name: 'participation_id',
            type: 'relation',
            required: true,
            collectionId: partsColId,
            cascadeDelete: true,
            maxSelect: 1,
          },
          {
            name: 'question_id',
            type: 'relation',
            required: true,
            collectionId: questionsColId,
            cascadeDelete: true,
            maxSelect: 1,
          },
          { name: 'text', type: 'text', maxSize: 20000 },
          { name: 'origin', type: 'select', values: ['digitado', 'ditado'], maxSelect: 1 },
          { name: 'skipped', type: 'bool' },
          { name: 'followups', type: 'json', maxSize: 20000 },
          { name: 'classification', type: 'text', maxSize: 100 },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE INDEX idx_chal_ans_part ON challenge_answers (participation_id)',
          'CREATE INDEX idx_chal_ans_question ON challenge_answers (question_id)',
        ],
      }),
    )

    // --------------------------------------------------------- consolidations
    app.save(
      new Collection({
        name: 'challenge_consolidations',
        type: 'base',
        listRule: educatorRules.listRule,
        viewRule: educatorRules.viewRule,
        createRule: null,
        updateRule: null,
        deleteRule: "@request.auth.role = 'admin'",
        fields: [
          {
            name: 'balance_id',
            type: 'relation',
            required: true,
            collectionId: balancesColId,
            cascadeDelete: true,
            maxSelect: 1,
          },
          { name: 'content', type: 'editor', maxSize: 2000000 },
          { name: 'data', type: 'json', maxSize: 2000000 },
          { name: 'version', type: 'number', onlyInt: true },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE INDEX idx_chal_cons_balance ON challenge_consolidations (balance_id)'],
      }),
    )

    // ------------------------------------------------------------ devolutivas
    app.save(
      new Collection({
        name: 'challenge_devolutivas',
        type: 'base',
        listRule: educatorRules.listRule,
        viewRule: educatorRules.viewRule,
        createRule: educatorRules.createRule,
        updateRule: educatorRules.updateRule,
        deleteRule: "@request.auth.role = 'admin'",
        fields: [
          {
            name: 'balance_id',
            type: 'relation',
            required: true,
            collectionId: balancesColId,
            cascadeDelete: true,
            maxSelect: 1,
          },
          { name: 'blocks', type: 'json', maxSize: 1000000 },
          {
            name: 'images',
            type: 'file',
            maxSelect: 10,
            maxSize: 5242880,
            mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
          },
          { name: 'status', type: 'select', values: ['rascunho', 'publicado'], maxSelect: 1 },
          { name: 'published_at', type: 'date' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE INDEX idx_chal_dev_balance ON challenge_devolutivas (balance_id)'],
      }),
    )

    // ------------------------------------------------------ anotações privadas
    app.save(
      new Collection({
        name: 'challenge_notes',
        type: 'base',
        listRule: educatorRules.listRule,
        viewRule: educatorRules.viewRule,
        createRule: educatorRules.createRule,
        updateRule: educatorRules.updateRule,
        deleteRule: educatorRules.deleteRule,
        fields: [
          {
            name: 'balance_id',
            type: 'relation',
            required: true,
            collectionId: balancesColId,
            cascadeDelete: true,
            maxSelect: 1,
          },
          { name: 'educator_id', type: 'relation', collectionId: usersColId, maxSelect: 1 },
          { name: 'content', type: 'text', maxSize: 100000 },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE INDEX idx_chal_notes_balance ON challenge_notes (balance_id)'],
      }),
    )

    // ------------------------------------------------- Seeds de validação ----
    // Empresas reais de validação (Autoform e Ibrafer) com o texto verbatim do
    // desafio, em rascunho — a interpretação da IA e a ativação são feitas pelo
    // educador no painel. Idempotente: só cria quando não existe.
    const seeds = [
      {
        company: 'Autoform',
        challenge:
          'Transformar nossa comunicação de forma aberta e assertiva, interna e mercado, confiando na qualidade de nossa entrega para obter os resultados combinados.',
      },
      {
        company: 'Ibrafer',
        challenge:
          'Desenvolver a visão empreendedora da liderança, organizando e integrando processos, compartilhando autonomia com a equipe e gerando riquezas.',
      },
    ]
    for (var s = 0; s < seeds.length; s++) {
      var seed = seeds[s]
      var companyId = ''
      try {
        var existingCompany = app.findFirstRecordByData('companies', 'name', seed.company)
        companyId = existingCompany.id
      } catch (_) {
        var companyRecord = new Record(app.findCollectionByNameOrId('companies'))
        companyRecord.set('name', seed.company)
        app.save(companyRecord)
        companyId = companyRecord.id
      }
      var already = app.findRecordsByFilter(
        'challenge_balances',
        'company_id = "' +
          companyId +
          '" && challenge_text ~ "' +
          seed.challenge.substring(0, 30).replace(/"/g, '') +
          '"',
        '',
        1,
        0,
      )
      if (already.length === 0) {
        var balanceRecord = new Record(app.findCollectionByNameOrId('challenge_balances'))
        balanceRecord.set('company_id', companyId)
        balanceRecord.set('challenge_text', seed.challenge)
        balanceRecord.set('status', 'rascunho')
        balanceRecord.set('instrument_version', 1)
        balanceRecord.set('colaborador_identificacao', 'anonimo')
        app.save(balanceRecord)
        console.log('[balanco seed] criado balanço rascunho para ' + seed.company)
      }
    }
  },
  (app) => {
    const names = [
      'challenge_notes',
      'challenge_devolutivas',
      'challenge_consolidations',
      'challenge_answers',
      'challenge_participations',
      'challenge_questions',
      'challenge_dimensions',
      'challenge_balances',
    ]
    for (var i = 0; i < names.length; i++) {
      try {
        app.delete(app.findCollectionByNameOrId(names[i]))
      } catch (_) {}
    }
  },
)
