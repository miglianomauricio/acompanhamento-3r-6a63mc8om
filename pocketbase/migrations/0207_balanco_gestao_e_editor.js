/**
 * Migração 0207 — Suporte a arquivamento/cancelamento em challenge_balances
 * e campo intention em challenge_dimensions ("o que queremos compreender").
 *
 * - challenge_balances.status ganha 'cancelado' e 'arquivado' (preserva histórico completo).
 * - challenge_dimensions ganha 'intention' (texto, maxSize: 2000) para registrar a intenção educativa.
 */
migrate(
  (app) => {
    // 1. Atualizar select de status em challenge_balances
    const balancesCol = app.findCollectionByNameOrId('challenge_balances')
    const statusField = balancesCol.fields.getByName('status')
    if (statusField) {
      statusField.values = [
        'rascunho',
        'coleta_em_andamento',
        'coleta_encerrada',
        'consolidacao_disponivel',
        'curadoria_em_andamento',
        'devolutiva_publicada',
        'cancelado',
        'arquivado',
      ]
    }
    app.save(balancesCol)

    // 2. Adicionar campo 'intention' em challenge_dimensions
    const dimsCol = app.findCollectionByNameOrId('challenge_dimensions')
    const existingIntention = dimsCol.fields.getByName('intention')
    if (!existingIntention) {
      dimsCol.fields.add(
        new Field({
          name: 'intention',
          type: 'text',
          maxSize: 2000,
        }),
      )
      app.save(dimsCol)
    }
  },
  (app) => {
    try {
      const dimsCol = app.findCollectionByNameOrId('challenge_dimensions')
      const f = dimsCol.fields.getByName('intention')
      if (f) {
        dimsCol.fields.removeByName('intention')
        app.save(dimsCol)
      }
    } catch (_) {}
  },
)
