/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    const participants = app.findCollectionByNameOrId('participants')
    if (!participants.fields.getByName('last_active_at')) {
      participants.fields.add(
        new DateField({
          name: 'last_active_at',
          required: false,
        }),
      )
    }

    // Permitir que o participante atualize silenciosamente o seu próprio registro (ex: last_active_at)
    // mantendo admin e educador com permissão total de update.
    participants.updateRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'educador' || user_id = @request.auth.id || email = @request.auth.email"

    app.save(participants)
  },
  (app) => {
    try {
      const participants = app.findCollectionByNameOrId('participants')
      if (participants.fields.getByName('last_active_at')) {
        participants.fields.removeByName('last_active_at')
      }
      participants.updateRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
      app.save(participants)
    } catch (_) {}
  },
)
