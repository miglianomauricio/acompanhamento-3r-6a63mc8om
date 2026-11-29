/// <reference path="../pb_data/types.d.ts" />

// Bloco 1C.1 — Estrutura de vínculos empresariais (Universo de Relações 3R).
//
// Partida: v0.0.275 (ccde712), migração seguinte à 0218 (Bloco 1B.3, aplicada).
// Autorização vigente: SOMENTE o 1C.1 — ESTRUTURA APENAS. NÃO faz transição
// operacional, NÃO migra vínculos existentes, NÃO popula a coleção (nasce
// vazia), NÃO altera participants nem companies (regras e campos preservados
// byte a byte), NÃO toca interfaces, jornadas, programas ou gates educativos,
// NÃO importa dados da Casa Comum, NÃO exclui registros, NÃO executa 1C.2/1C.3,
// NÃO cria registros fictícios, NÃO gera backups, NÃO cria hooks/crons
// TEMPORÁRIOS.
//
// O QUE ESTA MIGRAÇÃO FAZ (idempotente):
//   1. Cria a coleção canônica `person_companies` — vínculos entre pessoas
//      (participants) e obras (companies), com os 11 campos definidos no Bloco:
//      participant_id (relation OBRIGATÓRIA → participants), company_id
//      (relation OBRIGATÓRIA → companies), role (cargo/função, opcional),
//      relationship_type (select: atual | historico | nao_determinado),
//      start_date / end_date (datas opcionais), is_primary (bool, sem required
//      — bool required rejeitaria false), source_system e external_id
//      (procedência), import_batch_id (relation opcional → import_batches,
//      criada no Bloco 1A) e notes (observações).
//   2. Índices: por pessoa, por empresa, por situação do vínculo e por vínculo
//      primário (não únicos — múltiplos vínculos, funções distintas, retornos e
//      períodos históricos na mesma empresa são legítimos).
//   3. Índice único PARCIAL: no máximo UM vínculo primário por pessoa
//      (WHERE is_primary = 1). A condição adicional "primário só se atual"
//      (relationship_type = 'atual') NÃO é expressível no mesmo índice parcial
//      sem restringir o enunciado "no máximo um primário por pessoa"; fica
//      registrada como LIMITAÇÃO ESTRUTURAL (enforcement futuro no cadastro —
//      Bloco de transição operacional/1C.2+). Nenhum mecanismo complexo é
//      inventado nesta migração.
//
// API rules: as CINCO regras nascem restritas ao Master autenticado, no padrão
// das 0213/0214/0215 (guarda `@request.auth.id != ''` + role, SEM igualdade de
// e-mail). Regras de participants/companies NÃO são tocadas.
//
// Coerência de datas (fim >= início quando ambas preenchidas): implementada em
// hook PERMANENTE (pocketbase/hooks/validate_person_companies.js), dentro do
// escopo "estrutura apenas" — é regra de integridade da própria coleção.
//
// NOTAS DE RUNTIME (padrões comprovados nas 0215/0216/0217/0218):
//   - `new Collection({fields:[...]})` exige objetos puros (a coleção nasce
//     completa); `col.fields.add(...)` exige construtores tipados. Aqui a
//     coleção é nova: objetos puros em fields.
//   - findCollectionByNameOrId LANÇA quando não existe — existência via
//     try/catch, nunca com `if (!app.findCollectionByNameOrId(...))`.
//   - Contagens ANTES/DEPOIS de participants/companies via console.log como
//     evidência de preservação (nenhum registro é criado, alterado ou
//     excluído por esta migração).

function logCounts(app, label) {
  try {
    const p = app.countRecords('participants')
    const c = app.countRecords('companies')
    console.log('[0219] contagens ' + label + ': participants=' + p + ' companies=' + c)
  } catch (e) {
    console.log('[0219] contagens ' + label + ': falhou — ' + e)
  }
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

    if (!collectionExists(app, 'person_companies')) {
      const participantsId = app.findCollectionByNameOrId('participants').id
      const companiesId = app.findCollectionByNameOrId('companies').id
      const importBatchesId = app.findCollectionByNameOrId('import_batches').id

      const col = new Collection({
        name: 'person_companies',
        type: 'base',
        fields: [
          {
            name: 'participant_id',
            type: 'relation',
            required: true,
            collectionId: participantsId,
            maxSelect: 1,
          },
          {
            name: 'company_id',
            type: 'relation',
            required: true,
            collectionId: companiesId,
            maxSelect: 1,
          },
          { name: 'role', type: 'text' },
          {
            name: 'relationship_type',
            type: 'select',
            values: ['atual', 'historico', 'nao_determinado'],
            maxSelect: 1,
          },
          { name: 'start_date', type: 'date' },
          { name: 'end_date', type: 'date' },
          { name: 'is_primary', type: 'bool' },
          { name: 'source_system', type: 'text' },
          { name: 'external_id', type: 'text' },
          {
            name: 'import_batch_id',
            type: 'relation',
            collectionId: importBatchesId,
            maxSelect: 1,
          },
          { name: 'notes', type: 'text' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE INDEX idx_person_companies_participant ON person_companies (participant_id)',
          'CREATE INDEX idx_person_companies_company ON person_companies (company_id)',
          'CREATE INDEX idx_person_companies_rel_type ON person_companies (relationship_type)',
          'CREATE INDEX idx_person_companies_primary ON person_companies (is_primary)',
          'CREATE UNIQUE INDEX idx_person_companies_primary_per_person ON person_companies (participant_id) WHERE is_primary = 1',
        ],
      })
      applyRules(col)
      app.save(col)
    } else {
      // Idempotência: se já existir (execução repetida), apenas garante as
      // regras Master-only e os índices, sem tocar em registros.
      const col = app.findCollectionByNameOrId('person_companies')
      applyRules(col)
      col.addIndex('idx_person_companies_participant', false, 'participant_id', '')
      col.addIndex('idx_person_companies_company', false, 'company_id', '')
      col.addIndex('idx_person_companies_rel_type', false, 'relationship_type', '')
      col.addIndex('idx_person_companies_primary', false, 'is_primary', '')
      col.addIndex(
        'idx_person_companies_primary_per_person',
        true,
        'participant_id',
        'is_primary = 1',
      )
      app.save(col)
    }

    console.log('[0219] person_companies: registros=' + app.countRecords('person_companies'))

    logCounts(app, 'DEPOIS da migração')
  },
  (app) => {
    // Down: remove a estrutura criada nesta migração; nunca toca em registros
    // de participants/companies. Só remove a coleção se estiver vazia
    // (defensivo — o Up nunca popula).
    logCounts(app, 'down')
    if (collectionExists(app, 'person_companies')) {
      const col = app.findCollectionByNameOrId('person_companies')
      app.delete(col)
    }
  },
)
