/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    const participants = app.findCollectionByNameOrId('participants')
    const programs = app.findCollectionByNameOrId('programs')
    const users = app.findCollectionByNameOrId('users')

    // 1. Criar a coleção participant_programs (many-to-many)
    let participantPrograms
    try {
      participantPrograms = app.findCollectionByNameOrId('participant_programs')
    } catch (_) {
      participantPrograms = new Collection({
        name: 'participant_programs',
        type: 'base',
        // Regras de acesso alinhadas com participants: qualquer autenticado pode listar/ver;
        // admin e educador podem gerenciar.
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
        updateRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
        deleteRule: "@request.auth.role = 'admin' || @request.auth.role = 'educador'",
        fields: [
          {
            name: 'participant_id',
            type: 'relation',
            collectionId: participants.id,
            required: true,
            maxSelect: 1,
            cascadeDelete: true,
          },
          {
            name: 'program_id',
            type: 'relation',
            collectionId: programs.id,
            required: true,
            maxSelect: 1,
            cascadeDelete: false,
          },
          {
            name: 'educador_id',
            type: 'relation',
            collectionId: users.id,
            required: false,
            maxSelect: 1,
            cascadeDelete: false,
          },
          {
            name: 'status',
            type: 'select',
            required: false,
            values: ['ativo', 'concluido', 'pausado'],
            maxSelect: 1,
          },
          {
            name: 'data_inicio',
            type: 'date',
            required: false,
          },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE UNIQUE INDEX idx_participant_programs_unique ON participant_programs (participant_id, program_id)',
          'CREATE INDEX idx_participant_programs_program ON participant_programs (program_id)',
          'CREATE INDEX idx_participant_programs_educador ON participant_programs (educador_id)',
        ],
      })
      app.save(participantPrograms)
    }

    // 2. Adicionar campo opcional program_id em conversations, discoveries e commitments
    const conversations = app.findCollectionByNameOrId('conversations')
    if (!conversations.fields.getByName('program_id')) {
      conversations.fields.add(
        new RelationField({
          name: 'program_id',
          collectionId: programs.id,
          required: false,
          maxSelect: 1,
        }),
      )
      conversations.addIndex('idx_conversations_program', false, 'program_id', '')
      app.save(conversations)
    }

    const discoveries = app.findCollectionByNameOrId('discoveries')
    if (!discoveries.fields.getByName('program_id')) {
      discoveries.fields.add(
        new RelationField({
          name: 'program_id',
          collectionId: programs.id,
          required: false,
          maxSelect: 1,
        }),
      )
      discoveries.addIndex('idx_discoveries_program', false, 'program_id', '')
      app.save(discoveries)
    }

    const commitments = app.findCollectionByNameOrId('commitments')
    if (!commitments.fields.getByName('program_id')) {
      commitments.fields.add(
        new RelationField({
          name: 'program_id',
          collectionId: programs.id,
          required: false,
          maxSelect: 1,
        }),
      )
      commitments.addIndex('idx_commitments_program', false, 'program_id', '')
      app.save(commitments)
    }

    // 3. Migrar dados existentes:
    // a) Cada participant com program_id válido vira um registro em participant_programs
    // Usamos SQL direto para garantir velocidade e idempotência
    app
      .db()
      .newQuery(`
      INSERT OR IGNORE INTO participant_programs (id, participant_id, program_id, educador_id, status, data_inicio, created, updated)
      SELECT
        substr(lower(hex(randomblob(8))), 1, 15) as id,
        p.id as participant_id,
        p.program_id as program_id,
        p.educador_id as educador_id,
        COALESCE(p.status, 'ativo') as status,
        COALESCE(p.created, datetime('now')) as data_inicio,
        COALESCE(p.created, datetime('now')) as created,
        COALESCE(p.updated, datetime('now')) as updated
      FROM participants p
      WHERE p.program_id IS NOT NULL AND p.program_id != ''
        AND NOT EXISTS (
          SELECT 1 FROM participant_programs pp
          WHERE pp.participant_id = p.id AND pp.program_id = p.program_id
        )
    `)
      .execute()

    // b) conversations ganham o program_id atual do participante caso ainda esteja vazio
    app
      .db()
      .newQuery(`
      UPDATE conversations
      SET program_id = (
        SELECT p.program_id FROM participants p WHERE p.id = conversations.participant_id
      )
      WHERE (program_id IS NULL OR program_id = '')
        AND EXISTS (
          SELECT 1 FROM participants p
          WHERE p.id = conversations.participant_id AND p.program_id IS NOT NULL AND p.program_id != ''
        )
    `)
      .execute()

    // c) discoveries ganham o program_id atual do participante caso ainda esteja vazio
    app
      .db()
      .newQuery(`
      UPDATE discoveries
      SET program_id = (
        SELECT p.program_id FROM participants p WHERE p.id = discoveries.participant_id
      )
      WHERE (program_id IS NULL OR program_id = '')
        AND EXISTS (
          SELECT 1 FROM participants p
          WHERE p.id = discoveries.participant_id AND p.program_id IS NOT NULL AND p.program_id != ''
        )
    `)
      .execute()

    // d) commitments ganham o program_id atual do participante caso ainda esteja vazio
    app
      .db()
      .newQuery(`
      UPDATE commitments
      SET program_id = (
        SELECT p.program_id FROM participants p WHERE p.id = commitments.participant_id
      )
      WHERE (program_id IS NULL OR program_id = '')
        AND EXISTS (
          SELECT 1 FROM participants p
          WHERE p.id = commitments.participant_id AND p.program_id IS NOT NULL AND p.program_id != ''
        )
    `)
      .execute()
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('participant_programs')
      app.delete(col)
    } catch (_) {}

    try {
      const conv = app.findCollectionByNameOrId('conversations')
      const f = conv.fields.getByName('program_id')
      if (f) {
        conv.fields.removeByName('program_id')
        app.save(conv)
      }
    } catch (_) {}

    try {
      const disc = app.findCollectionByNameOrId('discoveries')
      const f = disc.fields.getByName('program_id')
      if (f) {
        disc.fields.removeByName('program_id')
        app.save(disc)
      }
    } catch (_) {}

    try {
      const comm = app.findCollectionByNameOrId('commitments')
      const f = comm.fields.getByName('program_id')
      if (f) {
        comm.fields.removeByName('program_id')
        app.save(comm)
      }
    } catch (_) {}
  },
)
