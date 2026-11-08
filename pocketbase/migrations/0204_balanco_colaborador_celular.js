/**
 * Frente B — Entrada pública de colaboradores no Balanço do Desafio.
 *
 * challenge_participations:
 * - campo `celular` (texto, opcional) — dado pessoal do colaborador, visível
 *   APENAS a educadores/admin pelas rotas de servidor (regras de coleção não
 *   dão acesso REST a colaboradores).
 * - `colaborador_identificacao`: 'anonimo' → sem campo de nome; 'opcional' →
 *   nome opcional; 'obrigatoria' → nome exigido no acolhimento.
 */
migrate(
  (app) => {
    const parts = app.findCollectionByNameOrId('challenge_participations')
    if (!parts.fields.getByName('celular')) {
      parts.fields.add(new Field({ name: 'celular', type: 'text', maxSize: 40 }))
      app.save(parts)
    }
  },
  (app) => {
    const parts = app.findCollectionByNameOrId('challenge_participations')
    if (parts.fields.getByName('celular')) {
      parts.fields.removeByName('celular')
      app.save(parts)
    }
  },
)
