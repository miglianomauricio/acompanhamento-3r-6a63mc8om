/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    // Migração ADITIVA: cria a coleção point_b (fotografia temporal do momento
    // futuro imaginado + expectativas + conquistas). Nenhuma coleção ou campo
    // existente é alterado — Ponto A permanece intacto.
    const participants = app.findCollectionByNameOrId('participants')
    const programs = app.findCollectionByNameOrId('programs')
    const sessions = app.findCollectionByNameOrId('anamnesis_sessions')

    const standardParticipantRead =
      "@request.auth.role = 'admin' || @request.auth.role = 'educador' || (participant_id.user_id = @request.auth.id || participant_id.email = @request.auth.email)"
    const adminOrEducatorWrite = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"

    const pointBCol = new Collection({
      name: 'point_b',
      type: 'base',
      listRule: standardParticipantRead,
      viewRule: standardParticipantRead,
      createRule: standardParticipantRead,
      updateRule: adminOrEducatorWrite,
      deleteRule: adminOrEducatorWrite,
      fields: [
        {
          name: 'participant_id',
          type: 'relation',
          required: true,
          collectionId: participants.id,
          cascadeDelete: true,
          maxSelect: 1,
        },
        {
          name: 'program_id',
          type: 'relation',
          required: true,
          collectionId: programs.id,
          maxSelect: 1,
        },
        {
          name: 'session_id',
          type: 'relation',
          required: false,
          collectionId: sessions.id,
          maxSelect: 1,
        },
        {
          name: 'content',
          type: 'json',
          required: true,
        },
        {
          name: 'versao',
          type: 'number',
          required: true,
        },
        {
          name: 'vigente',
          type: 'bool',
        },
        {
          name: 'origem',
          type: 'select',
          required: true,
          values: ['inicial', 'correcao'],
          maxSelect: 1,
        },
        {
          name: 'correcao_de',
          type: 'text',
          required: false,
        },
        {
          name: 'registrado_em',
          type: 'date',
          required: true,
        },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_point_b_part_prog_vigente ON point_b (participant_id, program_id, vigente)',
        'CREATE INDEX idx_point_b_part_versao ON point_b (participant_id, program_id, versao)',
      ],
    })
    app.save(pointBCol)
  },
  (app) => {
    try {
      const pointB = app.findCollectionByNameOrId('point_b')
      app.delete(pointB)
    } catch (_) {}
  },
)
