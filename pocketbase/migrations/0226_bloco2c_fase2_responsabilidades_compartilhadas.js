/// <reference path="../pb_data/types.d.ts" />

// Bloco 2C — Fase 2 do isolamento: responsabilidades educativas COMPARTILHADAS.
//
// Partida: v0.0.286 (9a52059), migrações até 0225. Decisão NOVA do usuário
// incorporada: **D-14** (doc. 15 — 15_decisao_d14_responsabilidades_compartilhadas.md).
//
// D-14 (APROVADA pelo usuário): o caso da Júlia (IBRAFER) representa atuação
// educativa COMPARTILHADA entre Maurício e Karine — NÃO inconsistência cadastral.
// A arquitetura passa a suportar:
//   (a) pessoa acompanhada por diferentes educadores em diferentes programas;
//   (b) pessoa acompanhada por múltiplos educadores numa MESMA participação educativa;
//   (c) responsabilidades educativas simultâneas e compartilhadas;
//   (d) autorizações específicas por educador;
//   (e) preservação da autoria individual das intervenções/registros educativos;
//   (f) vigência independente das responsabilidades de cada educador.
// Responsabilidade compartilhada NÃO implica permissões idênticas.
//
// O QUE ESTA MIGRAÇÃO FAZ (estrutura apenas — NENHUM dado é criado ou alterado):
//   1. `responsibility_assignments`:
//      a. NOVO campo opcional `participant_program_id` (relation →
//         participant_programs, maxSelect 1): vínculo da responsabilidade a uma
//         participação educativa ESPECÍFICA — não apenas à pessoa (target_id) ou
//         à obra. Vazio = responsabilidade não contextualizada (legado/comum).
//      b. NOVO valor `coeducador` em `responsibility_type`: responsabilidade
//         educativa COMPARTILHADA/simultânea na mesma participação (caso D-14).
//         `educador` permanece (titular/referência geral). Vigência independente
//         por educador JÁ é garantida pelo modelo de linhas (uma linha por
//         usuário × alvo × participação, com status/start_date/end_date próprios).
//      c. Índices declarados no doc. 12 seção 2.1 mas NUNCA criados pela 0221
//         (a coleção nasceu com indexes: []), mais o índice do novo campo.
//   2. `authorization_grants`:
//      a. NOVO campo opcional `participant_program_id` (relation →
//         participant_programs): permite autorização específica por educador
//         delimitada a uma participação educativa específica (d), sem exigir
//         linha em responsibility_assignments. Complementa `responsibility_id`.
//      b. Índice de consulta reversa por `responsibility_id`.
//   3. Regras Master-only MANTIDAS em ambas (5 operações, padrão 0213/0214):
//      nada é consumido, nada é autorizado automaticamente (D-8).
//
// O QUE ESTA MIGRAÇÃO NÃO FAZ (restrições da autorização):
//   - NÃO altera API rules de participants/companies/participant_programs;
//   - NÃO ativa consumo das coleções (nenhum fluxo as lê ainda — fases seguintes);
//   - NÃO toca gates educativos, rota my-educator ou hooks journey_*;
//   - NÃO corrige a ficha nem a participação da Júlia (não são inconsistências);
//   - NÃO preenche educador_id, NÃO cria usuários, hooks, crons ou registros
//     de teste, NÃO importa dados, NÃO inicia a Fase 3.
//
// NOTAS DE RUNTIME (padrão comprovado):
//   - Modificação de coleção existente usa construtores TIPADOS
//     (new RelationField) via col.fields.add — nunca objetos puros aqui;
//   - findCollectionByNameOrId LANÇA quando não existe;
//   - Contagens de participants/participant_programs/person_companies logadas
//     ANTES e DEPOIS como evidência de que nenhum registro é tocado.

function collectionExists(app, name) {
  try {
    app.findCollectionByNameOrId(name)
    return true
  } catch (_) {
    return false
  }
}

function addIndexSafe(col, name, unique, columnsExpr, whereExpr) {
  // addIndex é idempotente (seguro se o índice já existir).
  try {
    col.addIndex(name, unique, columnsExpr, whereExpr)
  } catch (e) {
    console.log('[0226] índice ' + name + ': já existia ou falhou — ' + e)
  }
}

function logCounts(app, label) {
  try {
    const p = app.countRecords('participants')
    const pp = app.countRecords('participant_programs')
    const pc = app.countRecords('person_companies')
    let ra = 0
    let ag = 0
    try {
      ra = app.countRecords('responsibility_assignments')
      ag = app.countRecords('authorization_grants')
    } catch (_) {
      // coleções ainda não criadas (down executado) — conta como 0
    }
    console.log(
      '[0226] contagens ' +
        label +
        ': participants=' +
        p +
        ' participant_programs=' +
        pp +
        ' person_companies=' +
        pc +
        ' responsibility_assignments=' +
        ra +
        ' authorization_grants=' +
        ag,
    )
  } catch (e) {
    console.log('[0226] contagens ' + label + ': falhou — ' + e)
  }
}

migrate(
  (app) => {
    logCounts(app, 'ANTES da migração')

    const participantProgramsId = app.findCollectionByNameOrId('participant_programs').id

    // ---------- 1. responsibility_assignments ----------
    const ra = app.findCollectionByNameOrId('responsibility_assignments')

    // 1a. vínculo opcional a participação educativa específica (D-14 a/b/c)
    if (!ra.fields.getByName('participant_program_id')) {
      ra.fields.add(
        new RelationField({
          name: 'participant_program_id',
          collectionId: participantProgramsId,
          required: false,
          maxSelect: 1,
          cascadeDelete: false,
        }),
      )
    }

    // 1b. novo tipo de responsabilidade educativa COMPARTILHADA (D-14 c)
    const rt = ra.fields.getByName('responsibility_type')
    if (rt && rt.values.indexOf('coeducador') === -1) {
      rt.values.push('coeducador')
    }

    // 1c. índices (os do doc. 12, nunca criados pela 0221, + o do novo campo)
    addIndexSafe(ra, 'idx_resp_assign_user', false, 'user_id, responsibility_type, status', '')
    addIndexSafe(ra, 'idx_resp_assign_target', false, 'target_type, target_id, status', '')
    addIndexSafe(ra, 'idx_resp_assign_program', false, 'participant_program_id', '')

    app.save(ra)

    // ---------- 2. authorization_grants ----------
    const ag = app.findCollectionByNameOrId('authorization_grants')

    // 2a. autorização específica por educador delimitada a participação específica (D-14 d)
    if (!ag.fields.getByName('participant_program_id')) {
      ag.fields.add(
        new RelationField({
          name: 'participant_program_id',
          collectionId: participantProgramsId,
          required: false,
          maxSelect: 1,
          cascadeDelete: false,
        }),
      )
    }

    // 2b. consulta reversa por atribuição (grants ← responsibility_assignments)
    addIndexSafe(ag, 'idx_auth_grants_responsibility', false, 'responsibility_id', '')

    app.save(ag)

    // ---------- 3. regras Master-only reafirmadas (nada muda, por evidência) ----------
    const masterRule = "@request.auth.id != '' && @request.auth.role = 'admin'"
    const raCheck = app.findCollectionByNameOrId('responsibility_assignments')
    const agCheck = app.findCollectionByNameOrId('authorization_grants')
    ;[raCheck, agCheck].forEach((col, i) => {
      const label = i === 0 ? 'responsibility_assignments' : 'authorization_grants'
      const ok =
        col.listRule === masterRule &&
        col.viewRule === masterRule &&
        col.createRule === masterRule &&
        col.updateRule === masterRule &&
        col.deleteRule === masterRule
      console.log('[0226] ' + label + ' rules Master-only intactas: ' + ok)
    })

    logCounts(app, 'DEPOIS da migração')
  },
  (app) => {
    // Down: restaura EXATAMENTE o estado pós-0225 (0221 + consolidações):
    //   - remove os campos `participant_program_id` das duas coleções;
    //   - remove o valor `coeducador` de responsibility_type (coleção vazia e
    //     Master-only sem consumo — nenhum registro usa o valor novo; se algum
    //     registro chegasse a usá-lo, o down falharia a favor da segurança);
    //   - remove os índices criados (idx_resp_assign_user, idx_resp_assign_target,
    //     idx_resp_assign_program, idx_auth_grants_responsibility);
    //   - regras Master-only permanecem (jamais alteradas nesta migração).
    // Nenhum registro de participants/participant_programs/person_companies é tocado.
    const ra = app.findCollectionByNameOrId('responsibility_assignments')
    const raProgram = ra.fields.getByName('participant_program_id')
    if (raProgram) {
      ra.fields.removeByName('participant_program_id')
    }
    const rt = ra.fields.getByName('responsibility_type')
    if (rt) {
      const filtered = []
      for (let i = 0; i < rt.values.length; i++) {
        if (rt.values[i] !== 'coeducador') {
          filtered.push(rt.values[i])
        }
      }
      rt.values = filtered
    }
    ra.removeIndex('idx_resp_assign_user')
    ra.removeIndex('idx_resp_assign_target')
    ra.removeIndex('idx_resp_assign_program')
    app.save(ra)

    const ag = app.findCollectionByNameOrId('authorization_grants')
    const agProgram = ag.fields.getByName('participant_program_id')
    if (agProgram) {
      ag.fields.removeByName('participant_program_id')
    }
    ag.removeIndex('idx_auth_grants_responsibility')
    app.save(ag)

    logCounts(app, 'APÓS down (estado pós-0225 restaurado)')
  },
)
