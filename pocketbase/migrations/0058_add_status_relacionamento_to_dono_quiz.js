/**
 * 0058 — Adiciona `status_relacionamento` à coleção `dono_quiz_participations`.
 *
 * Status editável no painel "Leads" (sem disparo automático):
 * novo_contato → contato_iniciado → conversa_realizada → interesse_diagnostico / sem_interesse
 */
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('dono_quiz_participations')
    if (!col.fields.getByName('status_relacionamento')) {
      col.fields.add(
        new SelectField({
          name: 'status_relacionamento',
          values: [
            'novo_contato',
            'contato_iniciado',
            'conversa_realizada',
            'interesse_diagnostico',
            'sem_interesse',
          ],
          maxSelect: 1,
        }),
      )
      app.save(col)
    }
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('dono_quiz_participations')
      if (col.fields.getByName('status_relacionamento')) {
        col.fields.removeByName('status_relacionamento')
        app.save(col)
      }
    } catch (_) {}
  },
)
