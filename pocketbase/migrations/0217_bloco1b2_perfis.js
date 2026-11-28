/// <reference path="../pb_data/types.d.ts" />

// Bloco 1B — Subentrega 1B.2: vínculo OPCIONAL participante↔perfil Metanoia e
// histórico de atribuição de perfis (profile_assignments).
//
// Partida: v0.0.272 (150af00), migração seguinte à 0216 (Bloco 1B.1, aplicada).
// Autorização vigente: SOMENTE o 1B.2 — NÃO toca companies, NÃO implementa
// person_companies (1C), NÃO importa dados da Casa Comum, NÃO cria contas de
// acesso, NÃO cria interface nova, NÃO gera embeddings, NÃO envia notificações,
// NÃO exclui registros, NÃO classifica automaticamente NENHUM participante
// existente (nenhum metanoia_profile_id é preenchido retroativamente).
//
// O QUE ESTA MIGRAÇÃO FAZ (idempotente — pode rodar 2x sem efeito adicional):
//   1. Seed idempotente dos 13 perfis históricos em metanoia_profiles, com os
//      nomes originais EXATAMENTE como decidido (a 0215 já semeou; aqui é
//      re-verificação por nome — nunca duplica, nunca cria "Sem Perfil", que
//      representa AUSÊNCIA de classificação e não é um registro). Nenhum
//      significado é interpretado ou redefinido; description permanece vazia.
//   2. participants.metanoia_profile_id (relation → metanoia_profiles,
//      OPCIONAL, maxSelect 1): vínculo direto da pessoa com seu perfil
//      Metanoia. NENHUM registro existente é alterado — a relação nasce vazia
//      em todos.
//   3. Nova coleção `profile_assignments`: histórico de atribuição de perfis.
//      Distingue (assignment_type) perfil ORIGINAL importado (procedência
//      histórica, sem responsável conhecido) de perfil RECONHECIDO depois
//      (reconhecimento explícito, com origem e responsável quando aplicável);
//      guarda a data de atribuição quando conhecida (assignment_date), a
//      origem da atribuição (assignment_origin), o responsável (assigned_by,
//      quando aplicável — para origem importada fica vazio) e observações.
//   4. Indexes: (participant_id) e (profile_id) em profile_assignments;
//      metanoia_profile_id em participants.
//
// NENHUMA API rule existente é alterada: as correções 0213/0214 (guarda
// @request.auth.id != '', SEM igualdade de e-mail) permanecem intactas.
// Coleção nova nasce restrita ao Master (@request.auth.id != '' &&
// @request.auth.role = 'admin') — mesmo padrão da 0215, JAMAIS autorização por
// igualdade de e-mail. pessoas exclusivamente cadastrais (sem vínculos
// educativos) não aparecem em carteiras/dashboards/filas/jornadas/gates:
// NENHUM gate é modificado aqui (fonte canônica segue sendo
// participants/participant_programs, decisão Gate AP em vigor).
//
// NOTAS DE RUNTIME (lições 0215/0216, aplicadas OBRIGATORIAMENTE):
//   - `new Collection({fields:[...]})` exige objetos puros; construtores
//     tipados fazem o PocketBase DESCARTAR o array. `col.fields.add` exige
//     construtor tipado (new RelationField), nunca objeto literal.
//   - Verificação de campo existente via forEach helper, nunca chamada
//     lançadora; findCollectionByNameOrId LANÇA quando não existe.
//   - required definido direto no objeto/field, jamais como propriedade
//     separada.
//   - Contagens ANTES/DEPOIS via console.log como evidência de preservação.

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

function logCounts(app, label) {
  try {
    const p = app.countRecords('participants')
    const c = app.countRecords('companies')
    const mp = app.countRecords('metanoia_profiles')
    let pa = 0
    try {
      pa = app.countRecords('profile_assignments')
    } catch (_) {
      pa = -1 // coleção ainda não existe
    }
    console.log(
      '[0217] contagens ' +
        label +
        ': participants=' +
        p +
        ' companies=' +
        c +
        ' metanoia_profiles=' +
        mp +
        ' profile_assignments=' +
        pa,
    )
  } catch (e) {
    console.log('[0217] contagens ' + label + ': falhou — ' + e)
  }
}

function findField(col, fieldName) {
  let found = null
  col.fields.forEach(function (f) {
    if (f.name === fieldName) found = f
  })
  return found
}

function collectionExists(app, name) {
  try {
    app.findCollectionByNameOrId(name)
    return true
  } catch (_) {
    return false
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

    // ---------- 1. Seed idempotente dos 13 perfis históricos ----------
    const profilesCol = app.findCollectionByNameOrId('metanoia_profiles')
    let seeded = 0
    const profilesById = {}
    for (const name of PROFILE_NAMES) {
      const existing = app.findRecordsByFilter(
        'metanoia_profiles',
        "name = '" + name.replace(/'/g, "''") + "'",
        'id',
        1,
        0,
      )
      let rec
      if (existing.length === 0) {
        rec = new Record(profilesCol)
        rec.set('name', name)
        rec.set('active', true)
        app.save(rec)
        seeded++
      } else {
        rec = existing[0]
      }
      profilesById[name] = rec.id
    }
    console.log(
      '[0217] metanoia_profiles: ' +
        seeded +
        ' perfis semeados nesta passada (total ' +
        app.countRecords('metanoia_profiles') +
        '); "Sem Perfil" NÃO é criado (representa ausência de classificação)',
    )

    // ---------- 2. participants.metanoia_profile_id (opcional) ----------
    const participantsCol = app.findCollectionByNameOrId('participants')
    let participantsChanged = false
    if (!findField(participantsCol, 'metanoia_profile_id')) {
      participantsCol.fields.add(
        new RelationField({
          name: 'metanoia_profile_id',
          collectionId: app.findCollectionByNameOrId('metanoia_profiles').id,
          maxSelect: 1,
          required: false,
        }),
      )
      participantsChanged = true
    }
    participantsCol.addIndex('idx_participants_metanoia_profile', false, 'metanoia_profile_id', '')
    if (participantsChanged) app.save(participantsCol)

    // ---------- 3. profile_assignments (histórico de atribuição) ----------
    if (!collectionExists(app, 'profile_assignments')) {
      const col = new Collection({
        name: 'profile_assignments',
        type: 'base',
        fields: [
          {
            name: 'participant_id',
            type: 'relation',
            collectionId: app.findCollectionByNameOrId('participants').id,
            required: true,
            maxSelect: 1,
          },
          {
            name: 'profile_id',
            type: 'relation',
            collectionId: app.findCollectionByNameOrId('metanoia_profiles').id,
            required: true,
            maxSelect: 1,
          },
          {
            name: 'assignment_type',
            type: 'select',
            values: ['importado', 'reconhecido'],
            maxSelect: 1,
          },
          { name: 'assignment_date', type: 'date' },
          { name: 'assignment_origin', type: 'text' },
          {
            name: 'assigned_by',
            type: 'relation',
            collectionId: '_pb_users_auth_',
            maxSelect: 1,
          },
          { name: 'notes', type: 'text' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE INDEX idx_profile_assignments_participant ON profile_assignments (participant_id)',
          'CREATE INDEX idx_profile_assignments_profile ON profile_assignments (profile_id)',
        ],
      })
      applyRules(col)
      app.save(col)
    }

    logCounts(app, 'DEPOIS da migração')
  },
  (app) => {
    // Down: remove o que o Up criou (estrutura e seed), sem tocar em nada
    // pré-existente. Nenhum registro de participants/companies é excluído;
    // profile_assignments só nasce nesta migração (se houver registros, é
    // porque o Up criou — nenhum até agora, pois nada foi classificado).
    const col = app.findCollectionByNameOrId('participants')
    try {
      col.fields.removeByName('metanoia_profile_id')
      col.removeIndex('idx_participants_metanoia_profile')
      app.save(col)
    } catch (_) {
      // campo/índice ausentes — idempotente
    }
    if (collectionExists(app, 'profile_assignments')) {
      app.delete(app.findCollectionByNameOrId('profile_assignments'))
    }
    // Seed dos perfis criados por 0215/0217 é mantido (metanoia_profiles é
    // 1A/1B e a 0215 é a origem dos registros; o down desta migração não
    // apaga o que a 0215 criou).
  },
)
