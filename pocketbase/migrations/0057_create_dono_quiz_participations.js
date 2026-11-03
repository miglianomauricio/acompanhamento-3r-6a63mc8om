/**
 * 0057 — Cria a coleção `dono_quiz_participations` (Quiz público Donodependência).
 *
 * Totalmente aditiva: cria apenas a nova coleção, sem tocar em nada existente.
 *
 * Duas camadas de privacidade (decisão de produto):
 *  - dado completo anônimo (todas as participações, com ou sem contato) → estatísticas/pesquisa
 *  - contato apenas de quem consentiu → painel "Leads"
 *
 * API rules: SEM acesso público (nenhuma leitura/escrita direta do browser).
 * Tudo passa pelas rotas de backend /backend/v1/dono-quiz* (pb_hooks).
 */
migrate(
  (app) => {
    if (app.hasTable('dono_quiz_participations')) {
      return
    }

    const collection = new Collection({
      name: 'dono_quiz_participations',
      type: 'base',
      // Nenhuma regra pública: só superusuário via API direta.
      // A página pública usa exclusivamente as rotas /backend/v1/dono-quiz*.
      listRule: null,
      viewRule: null,
      createRule: null,
      updateRule: null,
      deleteRule: null,
      fields: [
        {
          name: 'quiz_version',
          type: 'text',
          required: true,
          max: 20,
        },
        {
          // 9 respostas, valores 1–6, na ordem das afirmativas do instrumento
          name: 'respostas',
          type: 'json',
          maxSize: 2000,
        },
        {
          name: 'desatencao',
          type: 'number',
          onlyInt: true,
          min: 0,
          max: 18,
        },
        {
          name: 'desalinhamento',
          type: 'number',
          onlyInt: true,
          min: 0,
          max: 18,
        },
        {
          name: 'desesperanca',
          type: 'number',
          onlyInt: true,
          min: 0,
          max: 18,
        },
        {
          // Array de dimensões empatadas na pontuação máxima (pode ter 1, 2 ou 3)
          name: 'dimensoes_destaque',
          type: 'select',
          values: ['desatencao', 'desalinhamento', 'desesperanca'],
          maxSelect: 3,
        },
        {
          name: 'status',
          type: 'select',
          values: ['iniciada', 'concluida'],
          required: true,
          maxSelect: 1,
        },
        {
          name: 'canal_contato',
          type: 'select',
          values: ['whatsapp', 'email'],
          maxSelect: 1,
        },
        {
          name: 'contato',
          type: 'text',
          max: 120,
        },
        {
          name: 'consentido',
          type: 'bool',
        },
        {
          name: 'data_consentimento',
          type: 'date',
        },
        {
          name: 'utm_source',
          type: 'text',
          max: 100,
        },
        {
          name: 'utm_medium',
          type: 'text',
          max: 100,
        },
        {
          name: 'utm_campaign',
          type: 'text',
          max: 120,
        },
        {
          // Idempotência: um registro por sessão de quiz (evita duplicidade por cliques/retries)
          name: 'session_token',
          type: 'text',
          required: true,
          max: 64,
        },
        {
          name: 'created',
          type: 'autodate',
          onCreate: true,
          onUpdate: false,
        },
        {
          name: 'updated',
          type: 'autodate',
          onCreate: true,
          onUpdate: true,
        },
      ],
      indexes: [
        'CREATE UNIQUE INDEX idx_dono_quiz_session_token ON dono_quiz_participations (session_token)',
        'CREATE INDEX idx_dono_quiz_status ON dono_quiz_participations (status)',
        'CREATE INDEX idx_dono_quiz_consentido ON dono_quiz_participations (consentido)',
        'CREATE INDEX idx_dono_quiz_created ON dono_quiz_participations (created)',
      ],
    })
    app.save(collection)
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('dono_quiz_participations')
      app.delete(col)
    } catch (_) {}
  },
)
