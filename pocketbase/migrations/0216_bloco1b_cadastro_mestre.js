/// <reference path="../pb_data/types.d.ts" />

// Bloco 1B — Subentrega 1B.1 (Cadastro mestre de pessoas): SOMENTE participants.
//
// Partida: v0.0.271 (1cfd6bd), migração seguinte à 0215 (Bloco 1A, aplicada).
// Autorização vigente: SOMENTE o 1B.1 — NÃO toca companies, NÃO cria
// profile_assignments, NÃO implementa person_companies (1C), NÃO importa dados
// da Casa Comum, NÃO cria contas de acesso, NÃO popula metanoia_profiles
// (os 13 perfis do 1A permanecem como estão; "Sem Perfil" NÃO é um registro),
// NÃO gera embeddings, NÃO envia notificações, NÃO exclui registros.
//
// O QUE ESTA MIGRAÇÃO FAZ (idempotente):
//   1. participants.educador_id deixa de ser obrigatório (required=false).
//      NENHUM registro existente é alterado; ninguém ganha ou perde educador.
//      A obrigatoriedade do educador nos fluxos educativos onde já se aplica
//      hoje (formulários e vínculos de participant_programs) é regra de uso do
//      app e permanece intocada — esta migração muda apenas o schema.
//   2. participants.cuidador_id (relation → participants, opcional):
//      educador responsável pelo processo educativo (educador_id) ≠ cuidador da
//      pessoa. NENHUM cuidador é atribuído automaticamente a registros
//      existentes (todos permanecem sem cuidador).
//   3. participants.registry_status (select: registrado | em_validacao |
//      arquivado) — situação ESTRITAMENTE CADASTRAL, independente do campo
//      `status` legado (ativo|concluido|pausado), que é PRESERVADO intacto, e
//      independente das situações de participação educativa. A origem Casa
//      Comum NÃO é usada como situação; NENHUM valor é preenchido
//      retroativamente (registros existentes nascem com registry_status vazio).
//      Preenchimento/uso é decisão de interface/importação futura (fora de
//      escopo) — nesta migração o campo apenas passa a existir.
//   4. Indexes novos em participants: cuidador_id e registry_status.
//
// Com a mudança, passa a existir pessoa cadastrada sem conta de acesso, sem
// empresa, sem programa, sem jornada ativa, sem cuidador, sem educador e sem
// perfil Metanoia — nada disso é exigido no schema (nenhum desses campos é
// required; user_id, company_id, program_id e educador_id permanecem como
// estão, exceto educador_id que se torna opcional).
//
// API rules: NENHUMA regra é alterada — as correções 0213/0214 (guarda
// @request.auth.id != '', SEM igualdade de e-mail) permanecem intactas.
// Cadastros exclusivamente relacionais (sem vínculos educativos/acompanhamento)
// não aparecem automaticamente em carteiras/dashboards/filas/indicadores/
// jornadas/gates: esses fluxos NÃO são alterados aqui e a filtragem continua
// vindo de participants/participant_programs como fonte canônica (decisão Gate
// AP em vigor). Nenhum hook/serviço passa a consultar os campos novos.
//
// NOTAS DE RUNTIME (lições da rodada anterior e da 0215):
//   - `new Collection({fields:[...]})` exige objetos puros; construtores
//     tipados fazem o PocketBase descartar o array. Esta migração não cria
//     coleção nova — só altera a existente com col.fields.add(new ...Field),
//     forma COMPROVADA pela 0215 (erro anterior "could not convert
//     [object Object] to core.Field" vinha de passar objeto puro para
//     col.fields.add em vez de construtor tipado).
//   - findCollectionByNameOrId LANÇA quando não existe — existência via
//     try/catch, nunca com `if (!app.findCollectionByNameOrId(...))`.
//   - Contagens ANTES/DEPOIS via console.log como evidência de preservação
//     (nenhum registro é criado, alterado ou excluído nesta migração).

function logCounts(app, label) {
  try {
    const p = app.countRecords('participants')
    const c = app.countRecords('companies')
    const pp = app.countRecords('participant_programs')
    const mp = app.countRecords('metanoia_profiles')
    console.log(
      '[0216] contagens ' +
        label +
        ': participants=' +
        p +
        ' companies=' +
        c +
        ' participant_programs=' +
        pp +
        ' metanoia_profiles=' +
        mp,
    )
  } catch (e) {
    console.log('[0216] contagens ' + label + ': falhou — ' + e)
  }
}

function findField(col, fieldName) {
  let found = null
  col.fields.forEach(function (f) {
    if (f.name === fieldName) found = f
  })
  return found
}

migrate(
  (app) => {
    logCounts(app, 'ANTES da migração')

    const col = app.findCollectionByNameOrId('participants')

    // ---------- 1. educador_id opcional ----------
    const educadorField = findField(col, 'educador_id')
    if (educadorField && educadorField.required) {
      educadorField.required = false
      app.save(col)
    }

    // ---------- 2. cuidador_id (self-relation, opcional) ----------
    if (!findField(col, 'cuidador_id')) {
      col.fields.add(
        new RelationField({
          name: 'cuidador_id',
          collectionId: app.findCollectionByNameOrId('participants').id,
          maxSelect: 1,
        }),
      )
      app.save(col)
    }

    // ---------- 3. registry_status (cadastral, independente do status legado) ----------
    if (!findField(col, 'registry_status')) {
      col.fields.add(
        new SelectField({
          name: 'registry_status',
          values: ['registrado', 'em_validacao', 'arquivado'],
          maxSelect: 1,
        }),
      )
      app.save(col)
    }

    // ---------- 4. indexes (idempotentes) ----------
    col.addIndex('idx_participants_cuidador', false, 'cuidador_id', '')
    col.addIndex('idx_participants_registry_status', false, 'registry_status', '')
    app.save(col)

    logCounts(app, 'DEPOIS da migração')
  },
  (app) => {
    // Down: remove o que o Up criou; nunca toca em registros.
    const col = app.findCollectionByNameOrId('participants')
    let changed = false
    const educadorField = findField(col, 'educador_id')
    if (educadorField && !educadorField.required) {
      educadorField.required = true
      changed = true
    }
    for (const fieldName of ['cuidador_id', 'registry_status']) {
      try {
        col.fields.removeByName(fieldName)
        changed = true
      } catch (_) {
        // campo ausente — idempotente
      }
    }
    col.removeIndex('idx_participants_cuidador')
    col.removeIndex('idx_participants_registry_status')
    if (changed) app.save(col)
  },
)
