/// <reference path="../pb_data/types.d.ts" />

// Bloco 1A — Universo de Relações 3R: coleções-base e campos de procedência
//
// Autorização vigente: SOMENTE o Bloco 1A (nada de 1B/1C/1D). Não importa registros
// da Casa Comum, não cria contas, não gera embeddings, não envia notificações,
// não implementa Central de Importações, não cria interface nova, não exclui registros,
// sem vínculos person_companies nem cuidadores (1B/1C), sem profile_assignments (1B).
//
// O QUE ESTA MIGRAÇÃO FAZ (idempotente — pode rodar 2x sem efeito adicional):
//   1. Cria `metanoia_profiles`: biblioteca administrável de perfis Metanoia,
//      restrita ao Master, e registra os 13 nomes históricos (seed idempotente,
//      sem conta de acesso).
//   2. Cria `import_batches` e depois `import_operations` (operations depende
//      de batches): estruturas fundamentais de importação — rastreabilidade,
//      idempotência (operation_key único por lote) e reversão consciente.
//   3. Adiciona campos de identificação externa e procedência em `participants` e
//      `companies`: external_id, source_system, cadastro_origem.
//      NADA de aliases nem cuidador (1B/1C); participants.company_id e
//      participant_programs permanecem como estão (fonte canônica de participação).
//
// NENHUMA API rule existente é alterada: regras de 0213/0214 (guarda
// `@request.auth.id != ''`, sem `@request.auth.email`) permanecem intactas.
// Novas coleções: todas as operações só com Master
//   (@request.auth.id != '' && @request.auth.role = 'admin') — mesmo padrão de
// guarda das 0213/0214, JAMAIS autorização por igualdade de e-mail.
// Registros exclusivamente cadastrais: as novas coleções NÃO entram em
// carteiras/dashboards/filas (nenhum hook/serviço as consulta nesta rodada).
//
// NOTAS DE RUNTIME (lições das rodadas anteriores):
//   - `new Collection({ fields: [...] })` exige objetos puros; passar construtores
//     tipados (new TextField) faz o PocketBase DESCARTAR o array inteiro e a
//     coleção nasce sem campos — origem do erro "unknown field \"name\"" da
//     rodada anterior.
//   - findCollectionByNameOrId LANÇA erro quando não existe — existência é
//     verificada com try/catch, nunca com `if (!app.findCollectionByNameOrId(...))`.
//   - Contagens de participants/companies/participant_programs são registradas via
//     console.log ANTES e DEPOIS das alterações, como evidência de preservação
//     (nenhum registro é criado, alterado ou excluído nestas coleções).

const PROFILE_NAMES = [
  'Lavrador',
  'Metagestor',
  'Metanoico',
  'Negociador',
  'Alumiado',
  'Líder Virtuose',
  'Ceemeador',
  'Cultivador',
  'Jovem',
  'Metarrico',
  'Limiado',
  'Negociador Virtuose',
  'Provocador',
]

function collectionExists(app, name) {
  try {
    app.findCollectionByNameOrId(name)
    return true
  } catch (_) {
    return false
  }
}

function logCounts(app, label) {
  try {
    const p = app.countRecords('participants')
    const c = app.countRecords('companies')
    const pp = app.countRecords('participant_programs')
    console.log(
      '[0215] contagens ' +
        label +
        ': participants=' +
        p +
        ' companies=' +
        c +
        ' participant_programs=' +
        pp,
    )
  } catch (e) {
    console.log('[0215] contagens ' + label + ': falhou — ' + e)
  }
}

function masterRules() {
  return {
    listRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
    viewRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
    createRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
    updateRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
    deleteRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
  }
}

function applyRules(col) {
  const rules = masterRules()
  for (const k in rules) {
    col[k] = rules[k]
  }
}

migrate(
  (app) => {
    logCounts(app, 'ANTES da migração')

    // ---------- 1. metanoia_profiles ----------
    if (!collectionExists(app, 'metanoia_profiles')) {
      const col = new Collection({
        name: 'metanoia_profiles',
        type: 'base',
        fields: [
          { name: 'name', type: 'text', required: true },
          { name: 'description', type: 'text' },
          { name: 'active', type: 'bool' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE UNIQUE INDEX idx_metanoia_profiles_name ON metanoia_profiles (name)'],
      })
      applyRules(col)
      app.save(col)
    }

    // Seed idempotente dos 13 nomes históricos (sem conta de acesso — apenas
    // registros cadastrais da biblioteca de perfis).
    const profilesCol = app.findCollectionByNameOrId('metanoia_profiles')
    let seeded = 0
    for (const name of PROFILE_NAMES) {
      const existing = app.findRecordsByFilter(
        'metanoia_profiles',
        "name = '" + name.replace(/'/g, "''") + "'",
        'id',
        1,
        0,
      )
      if (existing.length === 0) {
        const rec = new Record(profilesCol)
        rec.set('name', name)
        rec.set('active', true)
        app.save(rec)
        seeded++
      }
    }
    console.log(
      '[0215] metanoia_profiles: ' +
        seeded +
        ' perfis semeados (total ' +
        app.countRecords('metanoia_profiles') +
        ')',
    )

    // ---------- 2. import_batches (antes de operations) ----------
    if (!collectionExists(app, 'import_batches')) {
      const col = new Collection({
        name: 'import_batches',
        type: 'base',
        fields: [
          { name: 'batch_key', type: 'text', required: true },
          { name: 'source_system', type: 'text' },
          { name: 'source_description', type: 'text' },
          {
            name: 'status',
            type: 'select',
            values: ['em_andamento', 'concluido', 'revertido'],
            maxSelect: 1,
          },
          { name: 'created_by', type: 'relation', collectionId: '_pb_users_auth_', maxSelect: 1 },
          { name: 'total_operations', type: 'number', onlyInt: true },
          { name: 'successful_operations', type: 'number', onlyInt: true },
          { name: 'failed_operations', type: 'number', onlyInt: true },
          { name: 'started_at', type: 'date' },
          { name: 'finished_at', type: 'date' },
          { name: 'reversible', type: 'bool' },
          { name: 'reverted_at', type: 'date' },
          { name: 'notes', type: 'text' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE UNIQUE INDEX idx_import_batches_key ON import_batches (batch_key)'],
      })
      applyRules(col)
      app.save(col)
    }

    // ---------- 3. import_operations (depende de import_batches) ----------
    if (!collectionExists(app, 'import_operations')) {
      const col = new Collection({
        name: 'import_operations',
        type: 'base',
        fields: [
          {
            name: 'batch_id',
            type: 'relation',
            collectionId: app.findCollectionByNameOrId('import_batches').id,
            required: true,
            maxSelect: 1,
          },
          { name: 'operation_key', type: 'text', required: true },
          {
            name: 'operation_type',
            type: 'select',
            values: ['criacao', 'atualizacao', 'conciliacao', 'vinculo', 'ignorado'],
            maxSelect: 1,
          },
          { name: 'target_collection', type: 'text', required: true },
          { name: 'target_record_id', type: 'text' },
          {
            name: 'status',
            type: 'select',
            values: ['pendente', 'aplicada', 'falha', 'revertida'],
            maxSelect: 1,
          },
          { name: 'payload', type: 'json', maxSize: 2000000 },
          { name: 'captured_id', type: 'text' },
          { name: 'error_message', type: 'text' },
          { name: 'applied_at', type: 'date' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE UNIQUE INDEX idx_import_operations_key ON import_operations (batch_id, operation_key)',
        ],
      })
      applyRules(col)
      app.save(col)
    }

    // ---------- 4. Campos de identificação externa e procedência ----------
    function addFieldIfMissing(colName, field) {
      const col = app.findCollectionByNameOrId(colName)
      let found = false
      col.fields.forEach(function (f) {
        if (f.name === field.name) found = true
      })
      if (!found) {
        col.fields.add(new TextField({ name: field.name }))
        app.save(col)
      }
    }

    addFieldIfMissing('participants', { name: 'external_id' })
    addFieldIfMissing('participants', { name: 'source_system' })
    addFieldIfMissing('participants', { name: 'cadastro_origem' })
    addFieldIfMissing('companies', { name: 'external_id' })
    addFieldIfMissing('companies', { name: 'source_system' })
    addFieldIfMissing('companies', { name: 'cadastro_origem' })

    logCounts(app, 'DEPOIS da migração')
  },
  (app) => {
    // Down: remove o que o Up criou, sem tocar em nada pré-existente.
    // Não remove registros de participants/companies; os campos de procedência
    // só são removidos das coleções (estrutura), nunca registros.
    for (const name of ['import_operations', 'import_batches', 'metanoia_profiles']) {
      if (collectionExists(app, name)) {
        app.delete(app.findCollectionByNameOrId(name))
      }
    }
    for (const pair of [
      ['participants', ['external_id', 'source_system', 'cadastro_origem']],
      ['companies', ['external_id', 'source_system', 'cadastro_origem']],
    ]) {
      if (!collectionExists(app, pair[0])) continue
      const col = app.findCollectionByNameOrId(pair[0])
      let changed = false
      for (const fieldName of pair[1]) {
        try {
          col.fields.removeByName(fieldName)
          changed = true
        } catch (_) {
          // campo ausente — idempotente
        }
      }
      if (changed) app.save(col)
    }
  },
)
