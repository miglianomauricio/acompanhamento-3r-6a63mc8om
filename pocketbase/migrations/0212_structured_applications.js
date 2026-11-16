/// <reference path="../pb_data/types.d.ts" />
/**
 * Migração 0212 — Pesquisas Estruturadas (Bloco 2: Aplicações por Obra e resposta pública).
 *
 * Coleções:
 * - structured_applications    — aplicação: Obra + instrumento + versão congelada + ciclo/período + situação + link público
 * - structured_participations  — participação independente por respondente (session_token, sem login)
 * - structured_answers         — resposta por pergunta (texto, escolha/ordenação em json, áudio)
 *
 * Princípios:
 * - Mesmo instrumento pode ser aplicado em Obras/períodos diferentes sem misturar resultados.
 * - Ao iniciar coleta, a versão do instrumento fica congelada na aplicação.
 * - Participação pública sem login via hooks (pocketbase/hooks/structured-applications.pb.js):
 *   públicos só acessam a própria participação pelo session_token.
 * - Nenhuma IA nesta experiência; áudio não é transcrito automaticamente.
 * - A pesquisa "Motivações no Trabalho" (surveys/survey_items) NÃO é tocada.
 */
migrate(
  (app) => {
    var usersColId = '_pb_users_auth_'
    var instrumentsColId = app.findCollectionByNameOrId('structured_instruments').id
    var questionsColId = app.findCollectionByNameOrId('structured_questions').id
    var companiesColId = app.findCollectionByNameOrId('companies').id

    var educatorAll = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"

    // ------------------------------------------------------------ aplicações
    // deleteRule liberado para educador/admin, mas o hook bloqueia exclusão
    // quando há participações (histórico nunca comprometido).
    app.save(
      new Collection({
        name: 'structured_applications',
        type: 'base',
        listRule: educatorAll,
        viewRule: educatorAll,
        createRule: educatorAll,
        updateRule: educatorAll,
        deleteRule: educatorAll,
        fields: [
          {
            name: 'instrument_id',
            type: 'relation',
            required: true,
            collectionId: instrumentsColId,
            cascadeDelete: false,
            maxSelect: 1,
          },
          // Versão congelada no momento da ativação da coleta
          { name: 'instrument_version', type: 'number', onlyInt: true },
          {
            name: 'company_id',
            type: 'relation',
            required: true,
            collectionId: companiesColId,
            cascadeDelete: false,
            maxSelect: 1,
          },
          { name: 'title', type: 'text', required: true, maxSize: 300 },
          { name: 'ciclo_periodo', type: 'text', maxSize: 200 },
          {
            name: 'status',
            type: 'select',
            values: ['rascunho', 'coleta_aberta', 'encerrada'],
            maxSelect: 1,
          },
          { name: 'access_token', type: 'text', maxSize: 100 },
          { name: 'invite_message', type: 'text', maxSize: 4000 },
          { name: 'opened_at', type: 'date' },
          { name: 'closed_at', type: 'date' },
          { name: 'created_by', type: 'relation', collectionId: usersColId, maxSelect: 1 },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE UNIQUE INDEX idx_struct_app_token ON structured_applications (access_token)',
          'CREATE INDEX idx_struct_app_company ON structured_applications (company_id, status)',
          'CREATE INDEX idx_struct_app_instr ON structured_applications (instrument_id)',
        ],
      }),
    )

    // --------------------------------------------------------- participações
    // Criadas/atualizadas apenas pelos hooks públicos (sem login) — regras de
    // escrita fechadas; leitura para o educador (contagens no painel, Bloco 3).
    app.save(
      new Collection({
        name: 'structured_participations',
        type: 'base',
        listRule: educatorAll,
        viewRule: educatorAll,
        createRule: null,
        updateRule: null,
        deleteRule: null,
        fields: [
          {
            name: 'application_id',
            type: 'relation',
            required: true,
            collectionId: app.findCollectionByNameOrId('structured_applications').id,
            cascadeDelete: true,
            maxSelect: 1,
          },
          { name: 'session_token', type: 'text', required: true, maxSize: 100 },
          { name: 'completed', type: 'bool' },
          { name: 'completed_at', type: 'date' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE UNIQUE INDEX idx_struct_part_app_token ON structured_participations (application_id, session_token)',
        ],
      }),
    )
    var participationsColId = app.findCollectionByNameOrId('structured_participations').id

    // ------------------------------------------------------------- respostas
    // session_token é denormalizado aqui para permitir:
    // - viewRule com @request.query.session_token (player de áudio do próprio respondente)
    // - create/update pelo público (hook valida a sessão de fato)
    app.save(
      new Collection({
        name: 'structured_answers',
        type: 'base',
        listRule: educatorAll,
        viewRule: educatorAll + ' || @request.query.session_token = session_token',
        createRule: '@request.query.session_token = session_token',
        updateRule: '@request.query.session_token = session_token',
        deleteRule: educatorAll,
        fields: [
          {
            name: 'participation_id',
            type: 'relation',
            required: true,
            collectionId: participationsColId,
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
          { name: 'session_token', type: 'text', maxSize: 100 },
          { name: 'value_text', type: 'text', maxSize: 20000 },
          { name: 'value_json', type: 'json', maxSize: 100000 },
          {
            name: 'audio_file',
            type: 'file',
            maxSelect: 1,
            maxSize: 26214400,
            mimeTypes: [
              'audio/webm',
              'audio/mp4',
              'audio/mpeg',
              'audio/ogg',
              'audio/wav',
              'audio/aac',
              'audio/x-m4a',
              'video/webm',
            ],
          },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE UNIQUE INDEX idx_struct_ans_part_q ON structured_answers (participation_id, question_id)',
        ],
      }),
    )

    console.log('[0212] Coleções do Bloco 2 criadas (aplicações, participações, respostas).')
  },
  (app) => {
    // Down: remove apenas o que este migration criou (Bloco 1 intocado).
    var names = ['structured_answers', 'structured_participations', 'structured_applications']
    for (var n = 0; n < names.length; n++) {
      try {
        app.delete(app.findCollectionByNameOrId(names[n]))
      } catch (_) {}
    }
  },
)
