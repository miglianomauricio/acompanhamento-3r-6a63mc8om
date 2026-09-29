/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    const participants = app.findCollectionByNameOrId('participants')
    const programs = app.findCollectionByNameOrId('programs')
    const users = app.findCollectionByNameOrId('_pb_users_auth_')

    // Regras padrão de leitura: Admin, educador vinculado ou próprio participante
    const standardParticipantRead =
      "@request.auth.role = 'admin' || @request.auth.role = 'educador' || (participant_id.user_id = @request.auth.id || participant_id.email = @request.auth.email)"
    const standardParticipantWrite =
      "@request.auth.role = 'admin' || @request.auth.role = 'educador' || (participant_id.user_id = @request.auth.id || participant_id.email = @request.auth.email)"
    const adminOrEducatorWrite = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"

    // 1. anamnesis_sessions
    // Sessão conversacional da experiência inicial
    const sessionsCol = new Collection({
      name: 'anamnesis_sessions',
      type: 'base',
      listRule: standardParticipantRead,
      viewRule: standardParticipantRead,
      createRule: standardParticipantWrite,
      updateRule: standardParticipantWrite,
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
          name: 'user_id',
          type: 'relation',
          required: false,
          collectionId: users.id,
          maxSelect: 1,
        },
        {
          name: 'status',
          type: 'select',
          required: true,
          values: ['em_andamento', 'aguardando_validacao', 'validada', 'cancelada'],
          maxSelect: 1,
        },
        {
          name: 'coverage_internal',
          type: 'json',
          required: false,
        },
        {
          name: 'synthesis_versions',
          type: 'json',
          required: false,
        },
        {
          name: 'confirmed_version',
          type: 'number',
          required: false,
        },
        {
          name: 'validated_at',
          type: 'date',
          required: false,
        },
        {
          name: 'audio_consent_at',
          type: 'date',
          required: false,
        },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_anamnesis_sessions_part_prog ON anamnesis_sessions (participant_id, program_id)',
        'CREATE INDEX idx_anamnesis_sessions_status ON anamnesis_sessions (status)',
      ],
    })
    app.save(sessionsCol)

    const savedSessions = app.findCollectionByNameOrId('anamnesis_sessions')

    // 2. anamnesis_messages
    // Mensagens da conversa com suporte a áudio, transcrição e anexos
    const messagesCol = new Collection({
      name: 'anamnesis_messages',
      type: 'base',
      listRule: standardParticipantRead,
      viewRule: standardParticipantRead,
      createRule: standardParticipantWrite,
      updateRule: standardParticipantWrite,
      deleteRule: adminOrEducatorWrite,
      fields: [
        {
          name: 'session_id',
          type: 'relation',
          required: true,
          collectionId: savedSessions.id,
          cascadeDelete: true,
          maxSelect: 1,
        },
        {
          name: 'participant_id',
          type: 'relation',
          required: true,
          collectionId: participants.id,
          cascadeDelete: true,
          maxSelect: 1,
        },
        {
          name: 'author',
          type: 'select',
          required: true,
          values: ['participante', 'inteligencia'],
          maxSelect: 1,
        },
        {
          name: 'text',
          type: 'text',
          required: false,
        },
        {
          name: 'origin',
          type: 'select',
          required: true,
          values: ['digitado', 'ditado', 'transcrito', 'sistema'],
          maxSelect: 1,
        },
        {
          name: 'corrected_text',
          type: 'text',
          required: false,
        },
        {
          name: 'audio_file',
          type: 'file',
          maxSelect: 1,
          maxSize: 26214400, // 25 MB máx
          mimeTypes: [
            'audio/webm',
            'audio/ogg',
            'audio/mp4',
            'audio/mpeg',
            'audio/wav',
            'audio/x-m4a',
            'audio/aac',
          ],
        },
        {
          name: 'audio_duration',
          type: 'number',
          required: false,
        },
        {
          name: 'transcription_status',
          type: 'select',
          required: true,
          values: ['nao_aplica', 'pendente', 'concluida', 'falha'],
          maxSelect: 1,
        },
        {
          name: 'transcription_raw',
          type: 'text',
          required: false,
        },
        {
          name: 'transcription_error',
          type: 'text',
          required: false,
        },
        {
          name: 'attachments',
          type: 'file',
          maxSelect: 5,
          maxSize: 15728640, // 15 MB cada
          mimeTypes: [
            'image/jpeg',
            'image/png',
            'image/webp',
            'application/pdf',
            'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          ],
        },
        {
          name: 'metadata',
          type: 'json',
          required: false,
        },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_anamnesis_messages_session ON anamnesis_messages (session_id, created)',
        'CREATE INDEX idx_anamnesis_messages_participant ON anamnesis_messages (participant_id)',
      ],
    })
    app.save(messagesCol)

    // 3. point_a
    // Ponto A - fotografia temporal, versão vigente única garantida por hook
    const pointACol = new Collection({
      name: 'point_a',
      type: 'base',
      listRule: standardParticipantRead,
      viewRule: standardParticipantRead,
      createRule: standardParticipantWrite,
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
          collectionId: savedSessions.id,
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
        'CREATE INDEX idx_point_a_part_prog_vigente ON point_a (participant_id, program_id, vigente)',
        'CREATE INDEX idx_point_a_part_versao ON point_a (participant_id, program_id, versao)',
      ],
    })
    app.save(pointACol)
  },
  (app) => {
    try {
      const pointA = app.findCollectionByNameOrId('point_a')
      app.delete(pointA)
    } catch (_) {}
    try {
      const messages = app.findCollectionByNameOrId('anamnesis_messages')
      app.delete(messages)
    } catch (_) {}
    try {
      const sessions = app.findCollectionByNameOrId('anamnesis_sessions')
      app.delete(sessions)
    } catch (_) {}
  },
)
