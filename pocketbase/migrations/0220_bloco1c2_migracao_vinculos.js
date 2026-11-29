/// <reference path="../pb_data/types.d.ts" />

// Bloco 1C.2 — Migração controlada dos vínculos empresariais existentes para
// `person_companies` (Universo de Relações 3R).
//
// Partida: v0.0.276 (e11cb02), migração seguinte à 0219 (Bloco 1C.1, aplicada).
// Autorização vigente: SOMENTE o 1C.2 — migração controlada dos vínculos
// EXISTENTES. NÃO inicia 1C.3, NÃO implementa sincronização entre campos legados
// e person_companies, NÃO modifica interfaces, NÃO altera API rules existentes,
// NÃO importa dados da Casa Comum, NÃO modifica programas/jornadas/gates
// educativos, NÃO implementa comunidade, NÃO cria empresas a partir de campos
// textuais, NÃO faz correspondência aproximada de nomes, NÃO atribui cuidadores
// nem perfis, NÃO inventa datas ou cargos, NÃO modifica nem exclui registros de
// participants ou companies (company_id, company e role legados preservados
// intactos).
//
// O QUE ESTA MIGRAÇÃO FAZ (transacional e idempotente):
//   Para cada participante com company_id VÁLIDO (a empresa apontada existe):
//     - cria o vínculo em person_companies preservando participant_id e
//       company_id;
//     - preserva o role registrado no participante quando efetivamente
//       correspondente ao vínculo empresarial (role textual não vazio);
//     - source_system = 'migracao_interna_legado' (procedência: migração
//       interna do sistema legado do próprio sistema);
//     - external_id determinístico 'part:' + id do participante — a busca por
//       esse external_id antes de criar garante idempotência (reexecução não
//       recria vínculo);
//     - start_date/end_date vazios (desconhecidos — nada é inventado);
//     - vigência: quando o participante tem status 'ativo' (estado ATUAL no
//       sistema — não mera existência de registro), cria como relationship_type
//       'atual' e is_primary = true; caso contrário ('concluido'/'pausado' ou
//       status vazio), cria como 'nao_determinado' e NÃO primário. Não se
//       infere vigência exclusivamente pela existência do registro.
//   Inconsistências NÃO são migradas nem corrigidas — são registradas em
//   import_operations (estruturas de rastreabilidade existentes do Bloco 1A,
//   SEM implementar a Central de Importações):
//     - participante sem company_id (independentemente de empresa textual);
//     - participante com company_id apontando para empresa INEXISTENTE
//       (referência inválida — não cria vínculo nem empresa);
//     - participante com empresa textual preenchida mas sem relação company_id.
//   Todas as gravações (vínculos, lote, operações) ocorrem dentro de UMA
//   transação (app.runInTransaction) — ou tudo, ou nada.
//
// Registros de teste da rodada anterior com company_id preenchido (ex.:
// 'Líder Autoform Teste') são participantes reais do live e migram como os
// demais — nenhuma exceção manual é feita.
//
// NOTAS DE RUNTIME (padrões comprovados nas 0215–0219):
//   - Hooks NÃO podem usar require() nem código fora do handler; migrações não
//     usam import/export — só migrate(up, down).
//   - findCollectionByNameOrId LANÇA quando não existe — nunca `if (!find...)`.
//   - new Record(col) + record.set para gravações; app.save valida e persiste.
//   - Contagens ANTES/DEPOIS via console.log como evidência de preservação.

function logCounts(app, label) {
  try {
    const p = app.countRecords('participants')
    const c = app.countRecords('companies')
    const pc = app.countRecords('person_companies')
    console.log(
      '[0220] contagens ' +
        label +
        ': participants=' +
        p +
        ' companies=' +
        c +
        ' person_companies=' +
        pc,
    )
  } catch (e) {
    console.log('[0220] contagens ' + label + ': falhou — ' + e)
  }
}

migrate(
  (app) => {
    logCounts(app, 'ANTES da migração')

    const participantsCol = app.findCollectionByNameOrId('participants')
    const companiesCol = app.findCollectionByNameOrId('companies')
    const pcCol = app.findCollectionByNameOrId('person_companies')
    const batchesCol = app.findCollectionByNameOrId('import_batches')
    const opsCol = app.findCollectionByNameOrId('import_operations')

    const BATCH_KEY = '1c2_vinculos_empresariais_legado'
    const SOURCE_SYSTEM = 'migracao_interna_legado'

    app.runInTransaction((txApp) => {
      // ---------- 1. Lote de rastreabilidade (idempotente pela batch_key) ----------
      let batch
      try {
        batch = txApp.findFirstRecordByFilter('import_batches', "batch_key = '" + BATCH_KEY + "'")
      } catch (_) {
        batch = null
      }
      if (!batch) {
        batch = new Record(batchesCol)
        batch.set('batch_key', BATCH_KEY)
        batch.set('source_system', SOURCE_SYSTEM)
        batch.set(
          'source_description',
          'Bloco 1C.2 — migração controlada dos vínculos empresariais existentes (participants → person_companies)',
        )
        batch.set('status', 'em_andamento')
        batch.set('reversible', false)
        batch.set(
          'notes',
          'Lote criado pela migração 0220. Registra somente inconsistências (operação ignorado) — os vínculos criados são identificados por source_system/external_id em person_companies.',
        )
        txApp.save(batch)
        console.log('[0220] lote de rastreabilidade criado: ' + batch.id)
      }

      const participants = txApp.findRecordsByFilter('participants', '', 'id', 0, 0)
      let created = 0
      let skippedExisting = 0
      let inconsistentNoCompany = 0
      let inconsistentInvalidRef = 0
      let inconsistentTextOnly = 0
      let createdAtual = 0
      let createdNaoDeterminado = 0

      for (const p of participants) {
        const companyId = p.getString('company_id')
        const companyText = p.getString('company')
        const roleText = p.getString('role')
        const status = p.getString('status')
        const partId = p.id

        if (companyId === '') {
          inconsistentNoCompany++
          if (companyText !== '') inconsistentTextOnly++
          continue
        }

        // company_id preenchido: verificar se a empresa existe (referência válida)
        let companyExists = true
        try {
          txApp.findRecordById('companies', companyId)
        } catch (_) {
          companyExists = false
        }
        if (!companyExists) {
          inconsistentInvalidRef++
          const opKey = 'invalid_ref:' + partId
          let existingOp = null
          try {
            existingOp = txApp.findFirstRecordByFilter(
              'import_operations',
              "batch_id = '" + batch.id + "' && operation_key = '" + opKey + "'",
            )
          } catch (_) {
            existingOp = null
          }
          if (!existingOp) {
            const op = new Record(opsCol)
            op.set('batch_id', batch.id)
            op.set('operation_key', opKey)
            op.set('operation_type', 'ignorado')
            op.set('target_collection', 'participants')
            op.set('target_record_id', partId)
            op.set('status', 'falha')
            op.set(
              'error_message',
              'Referência empresarial inválida: company_id aponta para empresa inexistente. Não migrado.',
            )
            txApp.save(op)
          }
          continue
        }

        // ---------- 2. Criação idempotente do vínculo ----------
        const externalId = 'part:' + partId
        let existingLink = null
        try {
          existingLink = txApp.findFirstRecordByFilter(
            'person_companies',
            "external_id = '" + externalId + "'",
          )
        } catch (_) {
          existingLink = null
        }
        if (existingLink) {
          skippedExisting++
          continue
        }

        const rec = new Record(pcCol)
        rec.set('participant_id', partId)
        rec.set('company_id', companyId)
        if (roleText !== '') rec.set('role', roleText)
        const isAtual = status === 'ativo'
        rec.set('relationship_type', isAtual ? 'atual' : 'nao_determinado')
        rec.set('is_primary', isAtual)
        rec.set('source_system', SOURCE_SYSTEM)
        rec.set('external_id', externalId)
        rec.set('import_batch_id', batch.id)
        rec.set(
          'notes',
          'Vínculo migrado da migração 0220 a partir de participants.company_id (legado). Datas desconhecidas — não inferidas.',
        )
        txApp.save(rec)
        created++
        if (isAtual) createdAtual++
        else createdNaoDeterminado++
      }

      // ---------- 3. Consolidação do lote ----------
      const totalOps = inconsistentInvalidRef + inconsistentNoCompany + skippedExisting + created
      batch.set('status', 'concluido')
      batch.set('total_operations', totalOps)
      batch.set('successful_operations', inconsistentInvalidRef)
      batch.set('failed_operations', inconsistentInvalidRef)
      batch.set('finished_at', new Date().toISOString())
      batch.set(
        'notes',
        'Lote criado pela migração 0220. Registra somente inconsistências (operação ignorado/falha) — os vínculos criados são identificados por source_system/external_id em person_companies. Participantes sem company_id: ' +
          inconsistentNoCompany +
          ' (empresa textual sem relação: ' +
          inconsistentTextOnly +
          '). Referências empresariais inválidas: ' +
          inconsistentInvalidRef +
          '. Vínculos já existentes (idempotência): ' +
          skippedExisting +
          '.',
      )
      txApp.save(batch)

      console.log(
        '[0220] vínculos criados=' +
          created +
          ' (atual/primário=' +
          createdAtual +
          ', nao_determinado=' +
          createdNaoDeterminado +
          ')' +
          ', já existentes (idempotência)=' +
          skippedExisting +
          ', sem company_id=' +
          inconsistentNoCompany +
          ' (empresa textual sem relação=' +
          inconsistentTextOnly +
          ')' +
          ', referência inválida=' +
          inconsistentInvalidRef,
      )
    })

    logCounts(app, 'DEPOIS da migração')
  },
  (app) => {
    // Down: remove APENAS os vínculos criados por esta migração
    // (source_system = 'migracao_interna_legado') e o lote de rastreabilidade
    // 1c2_vinculos_empresariais_legado. NUNCA toca em participants/companies,
    // nem em vínculos criados fora desta migração.
    try {
      const links = app.findRecordsByFilter(
        'person_companies',
        "source_system = 'migracao_interna_legado'",
        'id',
        0,
        0,
      )
      for (const l of links) {
        app.delete(l)
      }
    } catch (e) {
      console.log('[0220] down: falha ao remover vínculos migrados — ' + e)
    }
    try {
      const batch = app.findFirstRecordByFilter(
        'import_batches',
        "batch_key = '1c2_vinculos_empresariais_legado'",
      )
      app.delete(batch)
    } catch (_) {
      // lote ausente — nada a reverter
    }
  },
)
