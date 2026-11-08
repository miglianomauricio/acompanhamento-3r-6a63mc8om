/**
 * Migração 0205 — Criação da coleção challenge_invites para acompanhamento nominal
 * de colaboradores convidados no Balanço do Desafio.
 *
 * Registros pertencem ao Balanço específico (balance_id).
 * Regras: admin/educador têm acesso total; participantes da jornada e colaboradores
 * anônimos NÃO têm acesso REST algum (celular protegido).
 */
migrate(
  (app) => {
    const balancesCol = app.findCollectionByNameOrId('challenge_balances')
    const balancesColId = balancesCol.id

    const educatorRules = {
      listRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
      viewRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
      createRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
      updateRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
      deleteRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
    }

    const invites = new Collection({
      name: 'challenge_invites',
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
        { name: 'name', type: 'text', required: true, maxSize: 200 },
        { name: 'celular', type: 'text', maxSize: 50 },
        {
          name: 'status',
          type: 'select',
          values: ['aguardando', 'em_andamento', 'concluido', 'correspondencia_pendente'],
          maxSelect: 1,
        },
        {
          name: 'matched_participation_id',
          type: 'relation',
          collectionId: app.findCollectionByNameOrId('challenge_participations').id,
          maxSelect: 1,
        },
        { name: 'match_confirmed', type: 'bool' },
        { name: 'notes', type: 'text', maxSize: 1000 },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_chal_inv_balance ON challenge_invites (balance_id)',
        'CREATE INDEX idx_chal_inv_match ON challenge_invites (matched_participation_id)',
      ],
    })
    app.save(invites)
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('challenge_invites')
      app.delete(col)
    } catch (_) {}
  },
)
