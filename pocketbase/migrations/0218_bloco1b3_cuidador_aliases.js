/// <reference path="../pb_data/types.d.ts" />

// Bloco 1B.3 — Conclusão do cadastro mestre de obras e cuidadores.
//
// Partida: v0.0.274 (8d7ffa6), migração seguinte à 0217.
// Escopo EXCLUSIVO desta migração (idempotente):
//   1. participants.cuidador_id: destino da relação corrigido de participants
//      para users (opcional, sem valor padrão). A arquitetura exige users.
//      Pré-condição verificada no live: nenhum registro tem cuidador_id
//      preenchido. Se a migração encontrar qualquer valor, INTERROMPE esta
//      alteração (throw) e não altera o campo. Índice idx_participants_cuidador
//      é mantido. Nenhum cuidador é atribuído automaticamente.
//   2. companies.cuidador_id: relação opcional → users, sem valor padrão,
//      sem atribuição automática, com índice idx_companies_cuidador.
//   3. companies.aliases: campo json (array de strings) para múltiplos nomes
//      alternativos por obra. Não é populado automaticamente.
//
// NÃO faz: person_companies, profile_assignments, alterações de API rules,
// fusão de empresas, exclusão ou criação de registros, backfill.
// Preserva o nome atual e o índice único idx_companies_name.
//
// Notas de runtime: campos são adicionados com construtores tipados via
// col.fields.add(...) (padrão comprovado das 0215/0216/0217). Existência de
// coleção/campo é verificada sem lançar exceção.

function logCounts(app, label) {
  try {
    const p = app.countRecords('participants')
    const c = app.countRecords('companies')
    console.log('[0218] contagens ' + label + ': participants=' + p + ' companies=' + c)
  } catch (e) {
    console.log('[0218] contagens ' + label + ': falhou — ' + e)
  }
}

function findField(col, fieldName) {
  let found = null
  col.fields.forEach(function (f) {
    if (f.name === fieldName) found = f
  })
  return found
}

function countParticipantsWithCuidador(app) {
  const rows = app.findRecordsByFilter('participants', "cuidador_id != ''", '', 100, 0)
  return rows ? rows.length : 0
}

migrate(
  (app) => {
    logCounts(app, 'ANTES da migração')

    const usersId = '_pb_users_auth_'

    // ---------- 1. participants.cuidador_id → users ----------
    const participants = app.findCollectionByNameOrId('participants')
    const cuidadorField = findField(participants, 'cuidador_id')
    if (cuidadorField && cuidadorField.collectionId !== usersId) {
      const filled = countParticipantsWithCuidador(app)
      if (filled > 0) {
        throw new Error(
          '[0218] INTERROMPIDO: participants.cuidador_id tem ' +
            filled +
            ' valor(es) preenchido(s); alteração de destino não aplicada.',
        )
      }
      // PocketBase não permite trocar collectionId de relação existente:
      // com a guarda acima (zero valores preenchidos), recria-se o campo
      // com o mesmo nome apontando para users, em saves separados.
      const p1 = app.findCollectionByNameOrId('participants')
      p1.removeIndex('idx_participants_cuidador')
      app.save(p1)

      const p2 = app.findCollectionByNameOrId('participants')
      p2.fields.removeByName('cuidador_id')
      app.save(p2)

      const p3 = app.findCollectionByNameOrId('participants')
      p3.fields.add(
        new RelationField({
          name: 'cuidador_id',
          collectionId: usersId,
          maxSelect: 1,
        }),
      )
      app.save(p3)
    }

    // ---------- 2. companies.cuidador_id (→ users, opcional) ----------
    const companies = app.findCollectionByNameOrId('companies')
    if (!findField(companies, 'cuidador_id')) {
      companies.fields.add(
        new RelationField({
          name: 'cuidador_id',
          collectionId: usersId,
          maxSelect: 1,
        }),
      )
      app.save(companies)
    }

    // ---------- 3. companies.aliases (json, array de strings) ----------
    const companiesAfter = app.findCollectionByNameOrId('companies')
    if (!findField(companiesAfter, 'aliases')) {
      companiesAfter.fields.add(
        new JSONField({
          name: 'aliases',
          maxSize: 0,
        }),
      )
      app.save(companiesAfter)
    }

    // ---------- 4. índices ----------
    const companiesIdx = app.findCollectionByNameOrId('companies')
    companiesIdx.addIndex('idx_companies_cuidador', false, 'cuidador_id', '')
    app.save(companiesIdx)

    const participantsIdx = app.findCollectionByNameOrId('participants')
    participantsIdx.addIndex('idx_participants_cuidador', false, 'cuidador_id', '')
    app.save(participantsIdx)

    logCounts(app, 'DEPOIS da migração')
  },
  (app) => {
    // Down: remove o que o Up criou; nunca toca em registros.
    const companies = app.findCollectionByNameOrId('companies')
    for (const fieldName of ['cuidador_id', 'aliases']) {
      try {
        companies.fields.removeByName(fieldName)
      } catch (_) {
        // campo ausente — idempotente
      }
    }
    companies.removeIndex('idx_companies_cuidador')
    app.save(companies)
  },
)
