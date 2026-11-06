/**
 * Migração 0199 — Fundamentos de Dados do Ambiente de Trabalho do Educador Metanoia (Entrega 1 de 6).
 *
 * Criação de 5 coleções e seus vínculos (sem alterar nenhuma coleção existente):
 * 1. cohorts (turma/ciclo)
 * 2. sessions (encontro/experiência)
 * 3. session_attendance (presença N:N)
 * 4. educational_artifacts (construções educativas — Trama, Código de Nobreza, etc. com histórico append-only)
 * 5. interaction_plans (planejamento educativo com vínculos contextuais e N:N)
 *
 * Regras de acesso: restritas a admin e educador.
 * Participante autenticado NÃO acessa nenhuma destas coleções (list/view/create/update/delete fechados).
 */
migrate(
  (app) => {
    const usersColId = '_pb_users_auth_'
    const programsColId = app.findCollectionByNameOrId('programs').id
    const companiesColId = app.findCollectionByNameOrId('companies').id
    const participantsColId = app.findCollectionByNameOrId('participants').id

    const educatorRules = {
      listRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
      viewRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
      createRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
      updateRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
      deleteRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
    }

    // ---------------------------------------------------------------- 1. cohorts
    const cohorts = new Collection({
      name: 'cohorts',
      type: 'base',
      listRule: educatorRules.listRule,
      viewRule: educatorRules.viewRule,
      createRule: educatorRules.createRule,
      updateRule: educatorRules.updateRule,
      deleteRule: educatorRules.deleteRule,
      fields: [
        { name: 'name', type: 'text', required: true, maxSize: 300 },
        {
          name: 'program_id',
          type: 'relation',
          required: true,
          collectionId: programsColId,
          maxSelect: 1,
        },
        {
          name: 'company_id',
          type: 'relation',
          collectionId: companiesColId,
          maxSelect: 1,
        },
        {
          name: 'status',
          type: 'select',
          values: ['ativa', 'encerrada', 'planejada'],
          maxSelect: 1,
        },
        { name: 'start_date', type: 'date' },
        { name: 'end_date', type: 'date' },
        { name: 'notes', type: 'text', maxSize: 10000 },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_cohorts_program ON cohorts (program_id)',
        'CREATE INDEX idx_cohorts_status ON cohorts (status)',
      ],
    })
    app.save(cohorts)
    const cohortsColId = cohorts.id

    // --------------------------------------------------------------- 2. sessions
    const sessions = new Collection({
      name: 'sessions',
      type: 'base',
      listRule: educatorRules.listRule,
      viewRule: educatorRules.viewRule,
      createRule: educatorRules.createRule,
      updateRule: educatorRules.updateRule,
      deleteRule: educatorRules.deleteRule,
      fields: [
        { name: 'title', type: 'text', required: true, maxSize: 300 },
        { name: 'theme', type: 'text', maxSize: 500 },
        { name: 'date', type: 'date' },
        {
          name: 'status',
          type: 'select',
          values: ['planejado', 'realizado', 'cancelado'],
          maxSelect: 1,
        },
        {
          name: 'cohort_id',
          type: 'relation',
          collectionId: cohortsColId,
          maxSelect: 1,
        },
        {
          name: 'program_id',
          type: 'relation',
          collectionId: programsColId,
          maxSelect: 1,
        },
        { name: 'location', type: 'text', maxSize: 300 },
        {
          name: 'modality',
          type: 'select',
          values: ['presencial', 'online', 'hibrido'],
          maxSelect: 1,
        },
        { name: 'notes', type: 'text', maxSize: 20000 },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_sessions_cohort ON sessions (cohort_id)',
        'CREATE INDEX idx_sessions_program ON sessions (program_id)',
        'CREATE INDEX idx_sessions_date ON sessions (date)',
        'CREATE INDEX idx_sessions_status ON sessions (status)',
      ],
    })
    app.save(sessions)
    const sessionsColId = sessions.id

    // ----------------------------------------------------- 3. session_attendance
    const attendance = new Collection({
      name: 'session_attendance',
      type: 'base',
      listRule: educatorRules.listRule,
      viewRule: educatorRules.viewRule,
      createRule: educatorRules.createRule,
      updateRule: educatorRules.updateRule,
      deleteRule: educatorRules.deleteRule,
      fields: [
        {
          name: 'session_id',
          type: 'relation',
          required: true,
          collectionId: sessionsColId,
          cascadeDelete: true,
          maxSelect: 1,
        },
        {
          name: 'participant_id',
          type: 'relation',
          required: true,
          collectionId: participantsColId,
          cascadeDelete: true,
          maxSelect: 1,
        },
        {
          name: 'status',
          type: 'select',
          values: ['confirmado', 'presente', 'ausente', 'reposicao'],
          maxSelect: 1,
        },
        { name: 'is_reposicao', type: 'bool' },
        {
          name: 'origin_cohort_id',
          type: 'relation',
          collectionId: cohortsColId,
          maxSelect: 1,
        },
        { name: 'notes', type: 'text', maxSize: 2000 },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE UNIQUE INDEX idx_attendance_session_part ON session_attendance (session_id, participant_id)',
        'CREATE INDEX idx_attendance_part ON session_attendance (participant_id)',
        'CREATE INDEX idx_attendance_status ON session_attendance (status)',
      ],
    })
    app.save(attendance)

    // ------------------------------------------------- 4. educational_artifacts
    const artifacts = new Collection({
      name: 'educational_artifacts',
      type: 'base',
      listRule: educatorRules.listRule,
      viewRule: educatorRules.viewRule,
      createRule: educatorRules.createRule,
      updateRule: educatorRules.updateRule,
      deleteRule: educatorRules.deleteRule,
      fields: [
        {
          name: 'type',
          type: 'select',
          values: [
            'trama',
            'codigo_nobreza',
            'sintese_encontro',
            'acordo_coletivo',
            'mapa_desafios',
            'outro',
          ],
          maxSelect: 1,
        },
        { name: 'title', type: 'text', required: true, maxSize: 300 },
        { name: 'content', type: 'editor', maxSize: 2000000 },
        { name: 'group_id', type: 'text', required: true, maxSize: 64 },
        { name: 'version', type: 'number', required: true, onlyInt: true },
        { name: 'is_current', type: 'bool' },
        {
          name: 'author_id',
          type: 'relation',
          collectionId: usersColId,
          maxSelect: 1,
        },
        {
          name: 'company_id',
          type: 'relation',
          collectionId: companiesColId,
          maxSelect: 1,
        },
        {
          name: 'program_id',
          type: 'relation',
          collectionId: programsColId,
          maxSelect: 1,
        },
        {
          name: 'cohort_id',
          type: 'relation',
          collectionId: cohortsColId,
          maxSelect: 1,
        },
        {
          name: 'session_id',
          type: 'relation',
          collectionId: sessionsColId,
          maxSelect: 1,
        },
        {
          name: 'participant_id',
          type: 'relation',
          collectionId: participantsColId,
          maxSelect: 1,
        },
        { name: 'changelog', type: 'text', maxSize: 5000 },
        { name: 'metadata', type: 'json', maxSize: 200000 },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_artifacts_group_ver ON educational_artifacts (group_id, version)',
        'CREATE INDEX idx_artifacts_type ON educational_artifacts (type)',
        'CREATE INDEX idx_artifacts_company ON educational_artifacts (company_id)',
        'CREATE INDEX idx_artifacts_program ON educational_artifacts (program_id)',
        'CREATE INDEX idx_artifacts_session ON educational_artifacts (session_id)',
      ],
    })
    app.save(artifacts)

    // ---------------------------------------------------- 5. interaction_plans
    const plans = new Collection({
      name: 'interaction_plans',
      type: 'base',
      listRule: educatorRules.listRule,
      viewRule: educatorRules.viewRule,
      createRule: educatorRules.createRule,
      updateRule: educatorRules.updateRule,
      deleteRule: educatorRules.deleteRule,
      fields: [
        { name: 'title', type: 'text', required: true, maxSize: 300 },
        {
          name: 'company_id',
          type: 'relation',
          collectionId: companiesColId,
          maxSelect: 1,
        },
        {
          name: 'primary_participant_id',
          type: 'relation',
          collectionId: participantsColId,
          maxSelect: 1,
        },
        {
          name: 'primary_program_id',
          type: 'relation',
          collectionId: programsColId,
          maxSelect: 1,
        },
        {
          name: 'primary_session_id',
          type: 'relation',
          collectionId: sessionsColId,
          maxSelect: 1,
        },
        // Vínculos adicionais N:N
        {
          name: 'companies_ids',
          type: 'relation',
          collectionId: companiesColId,
          maxSelect: 50,
        },
        {
          name: 'participants_ids',
          type: 'relation',
          collectionId: participantsColId,
          maxSelect: 100,
        },
        {
          name: 'programs_ids',
          type: 'relation',
          collectionId: programsColId,
          maxSelect: 20,
        },
        {
          name: 'cohorts_ids',
          type: 'relation',
          collectionId: cohortsColId,
          maxSelect: 20,
        },
        {
          name: 'sessions_ids',
          type: 'relation',
          collectionId: sessionsColId,
          maxSelect: 50,
        },
        // Conteúdo educativo
        { name: 'context', type: 'text', maxSize: 20000 },
        { name: 'people_involved', type: 'text', maxSize: 5000 },
        { name: 'educational_intention', type: 'text', maxSize: 20000 },
        { name: 'planned_questions_experiences', type: 'text', maxSize: 30000 },
        { name: 'free_notes', type: 'text', maxSize: 30000 },
        { name: 'what_happened', type: 'text', maxSize: 30000 },
        { name: 'unexpected_discoveries', type: 'text', maxSize: 30000 },
        { name: 'next_movements', type: 'text', maxSize: 20000 },
        {
          name: 'status',
          type: 'select',
          values: ['planejamento', 'realizado', 'cancelado'],
          maxSelect: 1,
        },
        { name: 'planned_date', type: 'date' },
        { name: 'conducted_date', type: 'date' },
        {
          name: 'educator_id',
          type: 'relation',
          collectionId: usersColId,
          maxSelect: 1,
        },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_plans_company ON interaction_plans (company_id)',
        'CREATE INDEX idx_plans_primary_part ON interaction_plans (primary_participant_id)',
        'CREATE INDEX idx_plans_primary_prog ON interaction_plans (primary_program_id)',
        'CREATE INDEX idx_plans_status ON interaction_plans (status)',
      ],
    })
    app.save(plans)
  },
  (app) => {
    const names = [
      'interaction_plans',
      'educational_artifacts',
      'session_attendance',
      'sessions',
      'cohorts',
    ]
    for (var i = 0; i < names.length; i++) {
      try {
        app.delete(app.findCollectionByNameOrId(names[i]))
      } catch (_) {}
    }
  },
)
