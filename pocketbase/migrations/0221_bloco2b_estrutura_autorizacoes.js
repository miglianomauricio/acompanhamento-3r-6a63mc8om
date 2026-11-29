/// <reference path="../pb_data/types.d.ts" />

// Bloco 2B — 2B-2b: ESTRUTURA DE ARMAZENAMENTO DAS AUTORIZAÇÕES.
//
// Partida: v0.0.281 (5b78b5c). Autorização EXCLUSIVA do usuário para esta
// primeira unidade técnica do Bloco 2B (Universo de Relações — Metanoia).
// Decisões institucionais APROVADAS e incorporadas (doc. 11, seção 4.1):
//   D-1  profissionais internos distintos do Master; responsabilidades
//        (educador / cuidador de pessoas / cuidador de obras) independentes
//        e ACUMULÁVEIS; compatibilidade com papéis legados preservada.
//   D-2  cuidador é RESPONSABILIDADE atribuída a um usuário autorizado — não
//        tipo de conta; delimita abrangência, não concede acesso automático.
//   D-5  exportação/importação com autorização INDEPENDENTE da visualização.
//   D-6  extensibilidade preparada para comunidade futura, sem conceder nada.
//   D-7  estrutura relacional por usuário × território × recurso × operação ×
//        abrangência; os 4 territórios NÃO são papéis rígidos.
//   D-8  menor privilégio, negação por padrão, autorização no backend;
//        ninguém concede permissões a si próprio; perfis Metanoia nunca
//        determinam permissões.
//
// O QUE ESTA MIGRAÇÃO FAZ (idempotente):
//   1. Cria `responsibility_assignments` — fonte unificada de ABRANGÊNCIA:
//      quem exerce qual responsabilidade sobre qual alvo (doc. 11, opção B e
//      Fase 4/2B-7). NÃO popula nada: as atribuições existentes
//      (participant_programs.educador_id, participants.educador_id,
//      participants.cuidador_id, companies.cuidador_id) PERMANECEM onde estão,
//      intocadas; a migração para cá é a 2B-7 (ainda não autorizada).
//   2. Cria `authorization_grants` — autorização explícita por usuário ×
//      território × recurso × operação × abrangência, com operação de
//      exportação/importação independente (D-5). Negação por padrão: a
//      ausência de registro NUNCA autoriza.
//
// O QUE ESTA MIGRAÇÃO NÃO FAZ (restrições da autorização):
//   - NÃO altera qualquer API rule de coleção existente;
//   - NÃO cria hooks, crons, rotas ou registros (nem de teste);
//   - NÃO popula autorizações nem atribui responsabilidades;
//   - NÃO liga as coleções novas a NENHUM fluxo: nenhum serviço, página ou
//     regra as consulta — nada fica autorizado por elas nesta rodada;
//   - NÃO usa perfis Metanoia como papéis (D-8).
//
// PROTEÇÃO: ambas nascem Master-only nas 5 operações, padrão 0213/0214
// (guarda @request.auth.id != '' && role = 'admin'; string completa; JAMAIS
// igualdade de e-mail). Anônimo: nada. Não-Master autenticado: nada
// (sem autoatribuição de privilégios — D-8).
//
// NOTAS DE RUNTIME (padrão comprovado 0215–0220):
//   - new Collection({ fields: [...] }) exige OBJETOS PUROS; construtores
//     tipados fazem o PocketBase descartar o array e a coleção nascer sem
//     campos.
//   - findCollectionByNameOrId LANÇA quando não existe — existência é testada
//     com try/catch (collectionExists), nunca com `if (!find...)`.
//   - Contagens de participantes/companies/vínculos são logadas ANTES e
//     DEPOIS como evidência de que nenhum registro é tocado.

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

function logCounts(app, label) {
  try {
    const p = app.countRecords('participants')
    const c = app.countRecords('companies')
    const pp = app.countRecords('participant_programs')
    const pc = app.countRecords('person_companies')
    console.log(
      '[0221] contagens ' +
        label +
        ': participants=' +
        p +
        ' companies=' +
        c +
        ' participant_programs=' +
        pp +
        ' person_companies=' +
        pc,
    )
  } catch (e) {
    console.log('[0221] contagens ' + label + ': falhou — ' + e)
  }
}

migrate(
  (app) => {
    logCounts(app, 'ANTES da migração')

    const usersId = '_pb_users_auth_'
    let importBatchesId = ''
    try {
      importBatchesId = app.findCollectionByNameOrId('import_batches').id
    } catch (_) {
      importBatchesId = '' // coleção de fundação ausente — campo fica sem relação
    }

    // ---------- 1. responsibility_assignments (abrangência por atribuição) ----------
    if (!collectionExists(app, 'responsibility_assignments')) {
      const fields = [
        {
          name: 'user_id',
          type: 'relation',
          collectionId: usersId,
          required: true,
          maxSelect: 1,
        },
        {
          name: 'responsibility_type',
          type: 'select',
          required: true,
          values: ['educador', 'cuidador_pessoa', 'cuidador_obra', 'profissional_interno'],
          maxSelect: 1,
        },
        {
          name: 'target_type',
          type: 'select',
          required: true,
          values: ['participant', 'company', 'program', 'institution'],
          maxSelect: 1,
        },
        {
          name: 'target_id',
          type: 'text',
        },
        {
          name: 'territory',
          type: 'select',
          values: ['oportunidades', 'construcao', 'consolidacao', 'cultivo'],
          maxSelect: 1,
        },
        {
          name: 'status',
          type: 'select',
          required: true,
          values: ['ativa', 'encerrada'],
          maxSelect: 1,
        },
        { name: 'start_date', type: 'date' },
        { name: 'end_date', type: 'date' },
        {
          name: 'granted_by',
          type: 'relation',
          collectionId: usersId,
          maxSelect: 1,
        },
      ]
      if (importBatchesId !== '') {
        fields.push({
          name: 'source_batch_id',
          type: 'relation',
          collectionId: importBatchesId,
          maxSelect: 1,
        })
      }
      fields.push({ name: 'notes', type: 'text' })
      fields.push({ name: 'created', type: 'autodate', onCreate: true, onUpdate: false })
      fields.push({ name: 'updated', type: 'autodate', onCreate: true, onUpdate: true })

      const col = new Collection({
        name: 'responsibility_assignments',
        type: 'base',
        fields: fields,
        indexes: [],
      })
      applyRules(col)
      app.save(col)
    }

    // ---------- 2. authorization_grants (autorização explícita) ----------
    if (!collectionExists(app, 'authorization_grants')) {
      const col = new Collection({
        name: 'authorization_grants',
        type: 'base',
        fields: [
          {
            name: 'user_id',
            type: 'relation',
            collectionId: usersId,
            required: true,
            maxSelect: 1,
          },
          {
            name: 'territory',
            type: 'select',
            required: true,
            values: ['oportunidades', 'construcao', 'consolidacao', 'cultivo'],
            maxSelect: 1,
          },
          { name: 'resource', type: 'text', required: true },
          {
            name: 'operation',
            type: 'select',
            required: true,
            values: ['visualizar', 'cadastrar', 'atualizar', 'administrar', 'importar', 'exportar'],
            maxSelect: 1,
          },
          {
            name: 'scope',
            type: 'select',
            required: true,
            values: ['proprio', 'vinculados', 'todos'],
            maxSelect: 1,
          },
          {
            name: 'responsibility_id',
            type: 'relation',
            collectionId: app.findCollectionByNameOrId('responsibility_assignments').id,
            maxSelect: 1,
          },
          {
            name: 'status',
            type: 'select',
            required: true,
            values: ['ativa', 'revogada'],
            maxSelect: 1,
          },
          {
            name: 'granted_by',
            type: 'relation',
            collectionId: usersId,
            maxSelect: 1,
          },
          { name: 'notes', type: 'text' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE INDEX idx_auth_grants_lookup ON authorization_grants (user_id, territory, resource, operation, scope)',
        ],
      })
      applyRules(col)
      app.save(col)
    }

    logCounts(app, 'DEPOIS da migração')
  },
  (app) => {
    // Down: remove INTEIRAMENTE o que o Up criou, na ordem inversa das
    // dependências (grants → assignments). Nenhum registro pré-existente é
    // tocado; nenhuma outra coleção é alterada. Autorizações eventualmente
    // gravadas são excluídas com as coleções (estrutura experimental, sem
    // consumo por fluxos nesta fase).
    if (collectionExists(app, 'authorization_grants')) {
      app.delete(app.findCollectionByNameOrId('authorization_grants'))
    }
    if (collectionExists(app, 'responsibility_assignments')) {
      app.delete(app.findCollectionByNameOrId('responsibility_assignments'))
    }
  },
)
