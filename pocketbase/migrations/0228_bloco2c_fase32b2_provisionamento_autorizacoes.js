/// <reference path="../pb_data/types.d.ts" />

// =============================================================================
// Fase 3.2b.2 — PROVISIONAMENTO CONTROLADO DE AUTORIZAÇÕES (Bloco 2C).
//
// REESCRITA DO ZERO: a tentativa anterior de 0228 (v0.0.289) foi isolada em
// pocketbase/migrations_disabled/ por erro de sintaxe e NÃO é reutilizada.
// Partida: v0.0.290, 0227 aplicada (vigência opcional em authorization_grants),
// coleções responsibility_assignments/authorization_grants VAZIAS (provado).
//
// FONTES REAIS (reconfirmadas no live ANTES de provisionar, sem ids presumidos):
//   - participations/participant_programs ATIVOS lidos no momento do up;
//   - educador canônico = participant_programs.educador_id de cada participação;
//   - Master = o usuário com role 'admin' (live: único, Mauricio Migliano
//     ur6iutdvifla85g); Karine resolvida por e-mail (live: karine@metanoia.com.br);
//   - caso IBRAFER (H1 + D-14): Karine permanece RESPONSÁVEL CANÔNICA (ela já é
//     a educador_id da participação — nada é alterado nela); Mauricio Migliano
//     entra como COEDUCADOR em nova linha vinculada à MESMA participant_program_id.
//     A ficha e a participação da Júlia NÃO são alteradas.
//   - H2: fichas sem conta (user_id vazio) não recebem autorização alguma;
//   - H3: ficha de teste Autoform permanece como está (sem participação ⇒ sem linha);
//   - H4: Renata/Alexandre/Carlos não recebem NADA (só aparecem nos exercícios
//     negativos/temporários, com registros removidos no fim do up).
//
// O QUE O UP FAZ (idempotente; negação por padrão preservada):
//   1. Remove qualquer resíduo marcado de execuções anteriores (marker).
//   2. Cria índices ÚNICOS parciais de deduplicação (status = 'ativa').
//   3. 1 linha de responsabilidade tipo 'educador' por participação educativa
//      ativa (target = ficha da pessoa, participant_program_id preenchido,
//      start_date = data_inicio REAL da participação, end_date vazio — nada
//      inventado), EXCETO quando o educador é o Master (linha sim, grants não —
//      bypass estrutural; doc. 16 G-D).
//   4. 1 linha 'coeducador' do Master na participação canônica da Karine
//      (atuação compartilhada D-14), COM grants (para exercitar o mecanismo).
//   5. Grants G-A (18 recursos/operações da carteira educativa, abrangência
//      'vinculados', ligados à responsabilidade, SEMPRE com
//      participant_program_id preenchido — autorização por participação
//      específica, NUNCA genérica por programa/empresa) e G-C (acesso do
//      participante à própria anamnese, abrangência 'proprio', 2 grants por
//      ficha COM conta). Master não recebe grants. G-B é da rota (nada a criar).
//   6. EXERCITA o mecanismo central (setupAuthorizationCore, Fase 3.1) com os
//      registros provisionados: positivos e negativos, incluindo vigência
//      composta e confidencialidade com registros TEMPORÁRIOS removidos no fim.
//   7. NÃO altera participants, participant_programs, users, API rules, gates,
//      interfaces, hooks ou AUTHZ_ENABLED (permanece false).
//
// NOTAS DE RUNTIME (padrão comprovado): objetos puros em new Collection (não
// usado aqui — nenhuma coleção é criada); sem require(); funções no topo.
// =============================================================================

var PROV_MARKER = '[prov-0228]'

// G-A: carteira educativa — 18 pares [resource, operation], território 'construcao'.
var GRANT_SPECS = [
  ['participants', 'visualizar'],
  ['participants', 'atualizar'],
  ['conversations', 'visualizar'],
  ['conversations', 'cadastrar'],
  ['conversations', 'atualizar'],
  ['conversations.confidential_notes', 'visualizar'],
  ['commitments', 'visualizar'],
  ['commitments', 'cadastrar'],
  ['commitments', 'atualizar'],
  ['discoveries', 'visualizar'],
  ['discoveries', 'cadastrar'],
  ['discoveries', 'atualizar'],
  ['anamnesis_sessions', 'visualizar'],
  ['anamnesis_sessions', 'atualizar'],
  ['anamnesis_messages', 'visualizar'],
  ['anamnesis_messages', 'cadastrar'],
  ['point_a', 'visualizar'],
  ['point_b', 'visualizar'],
]

function logCounts(app, label) {
  try {
    console.log(
      '[0228] ' +
        label +
        ': responsibility_assignments=' +
        app.countRecords('responsibility_assignments') +
        ' authorization_grants=' +
        app.countRecords('authorization_grants'),
    )
  } catch (e) {
    console.log('[0228] contagens ' + label + ' falhou: ' + e)
  }
}

function findFirstByFilter(app, col, filter) {
  var rows = app.findRecordsByFilter(col, filter, '', 1, 0)
  return rows.length > 0 ? rows[0] : null
}

function recordExists(app, col, filter) {
  return app.findRecordsByFilter(col, filter, '', 1, 0).length > 0
}

function userExists(app, id) {
  try {
    app.findRecordById('users', id)
    return true
  } catch (_) {
    return false
  }
}

function idExists(app, col, id) {
  try {
    app.findRecordById(col, id)
    return true
  } catch (_) {
    return false
  }
}

function addIndexSafe(col, name, unique, columnsExpr, whereExpr) {
  try {
    col.addIndex(name, unique, columnsExpr, whereExpr)
  } catch (e) {
    console.log('[0228] índice ' + name + ': já existia ou falhou — ' + e)
  }
}

function deleteMarked(app, col) {
  var n = 0
  var rows = []
  try {
    rows = app.findRecordsByFilter(col, 'notes ~ "' + PROV_MARKER + '"', '', 1000, 0)
  } catch (_) {
    return 0
  }
  for (var i = 0; i < rows.length; i++) {
    try {
      app.delete(rows[i])
      n++
    } catch (e) {
      console.log('[0228] down: falha ao remover ' + col + '/' + rows[i].id + ' — ' + e)
    }
  }
  return n
}

// Cria uma responsabilidade já validada e deduplicada. Retorna o Record ou null.
function createResponsibility(app, masterId, userId, respType, targetId, ppid, startDate, note) {
  var dedup =
    'user_id = "' +
    userId +
    '" && responsibility_type = "' +
    respType +
    '" && target_id = "' +
    targetId +
    '" && participant_program_id = "' +
    ppid +
    '" && territory = "construcao" && status = "ativa"'
  if (recordExists(app, 'responsibility_assignments', dedup)) return null
  var col = app.findCollectionByNameOrId('responsibility_assignments')
  var r = new Record(col)
  r.set('user_id', userId)
  r.set('responsibility_type', respType)
  r.set('target_type', 'participant')
  r.set('target_id', targetId)
  r.set('territory', 'construcao')
  r.set('status', 'ativa')
  if (startDate !== '') r.set('start_date', startDate)
  if (masterId !== '') r.set('granted_by', masterId)
  r.set('participant_program_id', ppid)
  r.set('notes', PROV_MARKER + ' ' + note)
  app.save(r)
  return r
}

// Cria (deduplicando) os grants G-A de uma responsabilidade. Retorna n. criados.
function createGrantsForResponsibility(app, masterId, userId, respId, ppid, note) {
  var created = 0
  var col = app.findCollectionByNameOrId('authorization_grants')
  for (var i = 0; i < GRANT_SPECS.length; i++) {
    var resource = GRANT_SPECS[i][0]
    var operation = GRANT_SPECS[i][1]
    var dedup =
      'user_id = "' +
      userId +
      '" && territory = "construcao" && resource = "' +
      resource +
      '" && operation = "' +
      operation +
      '" && scope = "vinculados" && participant_program_id = "' +
      ppid +
      '" && status = "ativa"'
    if (recordExists(app, 'authorization_grants', dedup)) continue
    var g = new Record(col)
    g.set('user_id', userId)
    g.set('territory', 'construcao')
    g.set('resource', resource)
    g.set('operation', operation)
    g.set('scope', 'vinculados')
    g.set('responsibility_id', respId)
    g.set('participant_program_id', ppid)
    g.set('status', 'ativa')
    if (masterId !== '') g.set('granted_by', masterId)
    g.set('notes', PROV_MARKER + ' ' + note)
    app.save(g)
    created++
  }
  return created
}

migrate(
  (app) => {
    logCounts(app, 'ANTES')

    // ---------- 0. limpeza de resíduos de execuções anteriores ----------
    var removed =
      deleteMarked(app, 'authorization_grants') + deleteMarked(app, 'responsibility_assignments')
    if (removed > 0) console.log('[0228] resíduos anteriores removidos: ' + removed)

    // ---------- 1. identidades reais (nenhum id presumido) ----------
    var master = null
    try {
      master = findFirstByFilter(app, 'users', "role = 'admin'")
    } catch (_) {}
    var masterId = master ? master.id : ''
    if (!master) console.log('[0228] AVISO: nenhum usuário role=admin — granted_by ficará vazio')

    var karine = null
    try {
      karine = findFirstByFilter(app, 'users', "email = 'karine@metanoia.com.br'")
    } catch (_) {}
    if (!karine) console.log('[0228] AVISO: Karine não encontrada — coeducador não será criado')

    // ---------- 2. índices únicos parciais de deduplicação ----------
    var raCol = app.findCollectionByNameOrId('responsibility_assignments')
    addIndexSafe(
      raCol,
      'idx_resp_assign_unique_ativa',
      true,
      'user_id, responsibility_type, target_id, participant_program_id, territory',
      "status = 'ativa'",
    )
    app.save(raCol)

    var agCol = app.findCollectionByNameOrId('authorization_grants')
    addIndexSafe(
      agCol,
      'idx_auth_grants_unique_ativa',
      true,
      'user_id, territory, resource, operation, scope, participant_program_id',
      "status = 'ativa'",
    )
    app.save(agCol)

    // ---------- 3. R: uma linha 'educador' por participação ativa ----------
    var pps = app.findRecordsByFilter('participant_programs', "status = 'ativo'", 'created', 500, 0)
    var provisioned = [] // { userId, type, targetId, ppid, hasGrants }
    var nResp = 0
    var nGrants = 0
    var invalidos = 0

    for (var i = 0; i < pps.length; i++) {
      var pp = pps[i]
      var educadorId = pp.getString('educador_id') || ''
      var fichaId = pp.getString('participant_id') || ''
      var ppid = pp.id
      var dataInicio = pp.getString('data_inicio') || ''

      if (educadorId === '' || !userExists(app, educadorId)) {
        console.log('[0228] participação ' + ppid + ': educador_id inválido — PULADA')
        invalidos++
        continue
      }
      if (!idExists(app, 'participants', fichaId)) {
        console.log('[0228] participação ' + ppid + ': participant_id inexistente — PULADA')
        invalidos++
        continue
      }

      var isMasterEducador = master && educadorId === master.id
      var resp = createResponsibility(
        app,
        masterId,
        educadorId,
        'educador',
        fichaId,
        ppid,
        dataInicio,
        'mig 0228 — educador canônico da participação ' + ppid,
      )
      if (resp) nResp++
      provisioned.push({
        userId: educadorId,
        type: 'educador',
        targetId: fichaId,
        ppid: ppid,
        hasGrants: !isMasterEducador,
      })

      if (isMasterEducador) {
        console.log(
          '[0228] participação ' +
            ppid +
            ': educador é o Master — linha criada, grants NÃO (bypass estrutural, doc. 16 G-D)',
        )
        continue
      }
      nGrants += createGrantsForResponsibility(
        app,
        masterId,
        educadorId,
        resp ? resp.id : '',
        ppid,
        'mig 0228 — carteira da participação ' + ppid,
      )
    }

    // ---------- 4. coeducador do Master na participação canônica da Karine (H1/D-14) ----------
    if (master && karine) {
      var kpps = []
      try {
        kpps = app.findRecordsByFilter(
          'participant_programs',
          "status = 'ativo' && educador_id = '" + karine.id + "'",
          'created',
          10,
          0,
        )
      } catch (_) {}
      for (var k = 0; k < kpps.length; k++) {
        var kpp = kpps[k]
        var kFicha = kpp.getString('participant_id') || ''
        if (!idExists(app, 'participants', kFicha)) {
          console.log('[0228] coeducador: participação ' + kpp.id + ' sem ficha válida — PULADA')
          invalidos++
          continue
        }
        var coResp = createResponsibility(
          app,
          masterId,
          master.id,
          'coeducador',
          kFicha,
          kpp.id,
          kpp.getString('data_inicio') || '',
          'mig 0228 — coeducador (D-14/H1) na participação ' +
            kpp.id +
            '; ' +
            'Kine canônica preservada (educador_id intocado)'.replace('Kine', 'Karine'),
        )
        if (coResp) nResp++
        provisioned.push({
          userId: master.id,
          type: 'coeducador',
          targetId: kFicha,
          ppid: kpp.id,
          hasGrants: true,
        })
        nGrants += createGrantsForResponsibility(
          app,
          masterId,
          master.id,
          coResp ? coResp.id : '',
          kpp.id,
          'mig 0228 — carteira compartilhada (coeducador) da participação ' + kpp.id,
        )
      }
    }

    // ---------- 5. G-C: acesso do participante à PRÓPRIA anamnese ----------
    var fichas = app.findRecordsByFilter('participants', "user_id != ''", 'created', 500, 0)
    var agColForGC = app.findCollectionByNameOrId('authorization_grants')
    var gcSpecs = [
      ['anamnesis_sessions', 'visualizar'],
      ['anamnesis_messages', 'cadastrar'],
    ]
    var nGC = 0
    for (var f = 0; f < fichas.length; f++) {
      var ficha = fichas[f]
      var fichaUserId = ficha.getString('user_id') || ''
      if (fichaUserId === '' || !userExists(app, fichaUserId)) {
        console.log('[0228] ficha ' + ficha.id + ': user_id vazio ou inexistente — sem G-C (H2)')
        continue
      }
      var own = []
      try {
        own = app.findRecordsByFilter(
          'participant_programs',
          "status = 'ativo' && participant_id = '" + ficha.id + "'",
          'created',
          5,
          0,
        )
      } catch (_) {}
      var ownPpid = own.length === 1 ? own[0].id : ''
      for (var s = 0; s < gcSpecs.length; s++) {
        var dedupGC =
          'user_id = "' +
          fichaUserId +
          '" && territory = "construcao" && resource = "' +
          gcSpecs[s][0] +
          '" && operation = "' +
          gcSpecs[s][1] +
          '" && scope = "proprio" && participant_program_id = "' +
          ownPpid +
          '" && status = "ativa"'
        if (recordExists(app, 'authorization_grants', dedupGC)) continue
        var gc = new Record(agColForGC)
        gc.set('user_id', fichaUserId)
        gc.set('territory', 'construcao')
        gc.set('resource', gcSpecs[s][0])
        gc.set('operation', gcSpecs[s][1])
        gc.set('scope', 'proprio')
        if (ownPpid !== '') gc.set('participant_program_id', ownPpid)
        gc.set('status', 'ativa')
        if (masterId !== '') gc.set('granted_by', masterId)
        gc.set('notes', PROV_MARKER + ' mig 0228 — G-C própria anamnese (ficha ' + ficha.id + ')')
        app.save(gc)
        nGC++
      }
    }

    logCounts(
      app,
      'APÓS provisionamento (resp +' +
        nResp +
        ' | grants G-A +' +
        nGrants +
        ' | G-C +' +
        nGC +
        ' | inválidos pulados: ' +
        invalidos +
        ')',
    )

    // ---------- 6. EXERCÍCIO do mecanismo central (registros temporários removidos no fim) ----------
    var tempIds = { responsibility_assignments: [], authorization_grants: [] }
    function createTemp(colName, fieldsObj) {
      var col = app.findCollectionByNameOrId(colName)
      var r = new Record(col)
      for (var key in fieldsObj) r.set(key, fieldsObj[key])
      r.set('notes', PROV_MARKER + ' mig 0228 — TEMPORÁRIO de exercício (removido no fim do up)')
      app.save(r)
      tempIds[colName].push(r.id)
      return r
    }
    function removeTemps() {
      for (var colName in tempIds) {
        for (var t = 0; t < tempIds[colName].length; t++) {
          try {
            app.delete(app.findRecordById(colName, tempIds[colName][t]))
          } catch (e) {
            console.log('[0228][exercicio] falha ao remover temporário ' + colName + ' — ' + e)
          }
        }
      }
      tempIds = { responsibility_assignments: [], authorization_grants: [] }
    }
    function exLog(nome, result, esperadoAllow) {
      var got = result.allowed ? 'ALLOW' : 'DENY'
      var ok = result.allowed === esperadoAllow ? 'OK' : 'FALHOU'
      console.log(
        '[0228][exercicio] ' +
          nome +
          ': ' +
          got +
          ' (' +
          result.reason +
          ') esperado=' +
          (esperadoAllow ? 'ALLOW' : 'DENY') +
          ' => ' +
          ok,
      )
    }

    try {
      if (typeof setupAuthorizationCore !== 'function') {
        console.log(
          '[0228][exercicio] PULADO — setupAuthorizationCore indisponível no contexto da migração',
        )
      } else if (typeof $app === 'undefined') {
        console.log('[0228][exercicio] PULADO — $app indisponível no contexto da migração')
      } else {
        var authz = setupAuthorizationCore()
        var base = null
        var outra = null
        var ibrafer = null
        for (var p = 0; p < provisioned.length; p++) {
          var lin = provisioned[p]
          if (!lin.hasGrants) continue
          if (!base) base = lin
          if (ibrafer === null && karine && lin.userId === karine.id) ibrafer = lin
          if (!outra && base && lin.userId !== base.userId) outra = lin
        }
        if (!base || !outra || !ibrafer) {
          console.log(
            '[0228][exercicio] PULADO — linhas de exercício incompletas (base/outra/ibrafer)',
          )
        } else {
          // T1 válido — educador da carteira vê a própria participação
          exLog(
            'T1 grant válido (educador, própria participação)',
            authz.check({
              userId: base.userId,
              isMaster: false,
              territory: 'construcao',
              resource: 'participants',
              operation: 'visualizar',
              requiredScope: 'vinculados',
              targetType: 'participant',
              targetId: base.targetId,
              participantProgramId: base.ppid,
              confidential: false,
            }),
            true,
          )
          // T2 atuação compartilhada — Karine (canônica) e Mauricio Migliano (coeducador)
          exLog(
            'T2a compartilhada — Karine (educador canônico)',
            authz.check({
              userId: ibrafer.userId,
              isMaster: false,
              territory: 'construcao',
              resource: 'participants',
              operation: 'visualizar',
              requiredScope: 'vinculados',
              targetType: 'participant',
              targetId: ibrafer.targetId,
              participantProgramId: ibrafer.ppid,
              confidential: false,
            }),
            true,
          )
          exLog(
            'T2b compartilhada — coeducador (isMaster=false)',
            authz.check({
              userId: master.id,
              isMaster: false,
              territory: 'construcao',
              resource: 'participants',
              operation: 'visualizar',
              requiredScope: 'vinculados',
              targetType: 'participant',
              targetId: ibrafer.targetId,
              participantProgramId: ibrafer.ppid,
              confidential: false,
            }),
            true,
          )
          // T3 operação não concedida
          exLog(
            'T3 operação não concedida (administrar)',
            authz.check({
              userId: base.userId,
              isMaster: false,
              territory: 'construcao',
              resource: 'participants',
              operation: 'administrar',
              requiredScope: 'vinculados',
              targetType: 'participant',
              targetId: base.targetId,
              participantProgramId: base.ppid,
              confidential: false,
            }),
            false,
          )
          // T4 fora da abrangência — grant de outra participação não vale
          exLog(
            'T4 fora da abrangência (participação de outro educador)',
            authz.check({
              userId: base.userId,
              isMaster: false,
              territory: 'construcao',
              resource: 'participants',
              operation: 'visualizar',
              requiredScope: 'vinculados',
              targetType: 'participant',
              targetId: outra.targetId,
              participantProgramId: outra.ppid,
              confidential: false,
            }),
            false,
          )
          // T5 negação por padrão — usuário sem nenhum registro
          exLog(
            'T5 negação por padrão (usuário sem registros)',
            authz.check({
              userId: 'usuario-sem-registros-0228',
              isMaster: false,
              territory: 'construcao',
              resource: 'participants',
              operation: 'visualizar',
              requiredScope: 'vinculados',
              targetType: 'participant',
              targetId: base.targetId,
              participantProgramId: base.ppid,
              confidential: false,
            }),
            false,
          )
          // T6 Master bypass (estrutural)
          exLog(
            'T6 Master bypass (estrutural)',
            authz.check({
              userId: master.id,
              isMaster: true,
              territory: 'construcao',
              resource: 'participants',
              operation: 'visualizar',
              requiredScope: 'vinculados',
              targetType: 'participant',
              targetId: base.targetId,
              participantProgramId: base.ppid,
              confidential: false,
            }),
            true,
          )

          // Renata (H4): sem nenhum grant provisionado — usada nos temporários
          var renata = null
          try {
            renata = findFirstByFilter(app, 'users', "email = 'renata@metanoia.com.br'")
          } catch (_) {}
          if (!renata) {
            console.log('[0228][exercicio] T7/T8/T9 PULADOS — Renata não encontrada')
          } else {
            // Temporários de vigência composta (T7) e confidencialidade (T8/T9)
            var tempResp = createTemp('responsibility_assignments', {
              user_id: renata.id,
              responsibility_type: 'educador',
              target_type: 'participant',
              target_id: base.targetId,
              territory: 'construcao',
              status: 'ativa',
              participant_program_id: base.ppid,
            })
            var tempRespExpirada = createTemp('responsibility_assignments', {
              user_id: renata.id,
              responsibility_type: 'educador',
              target_type: 'participant',
              target_id: base.targetId,
              territory: 'construcao',
              status: 'ativa',
              participant_program_id: base.ppid,
              end_date: '2020-01-01 00:00:00.000Z',
            })

            var gExp = createTemp('authorization_grants', {
              user_id: renata.id,
              territory: 'construcao',
              resource: 'participants',
              operation: 'visualizar',
              scope: 'vinculados',
              responsibility_id: tempResp.id,
              participant_program_id: base.ppid,
              status: 'ativa',
              end_date: '2020-01-01 00:00:00.000Z',
            })
            exLog(
              'T7a vigência composta — grant com end_date expirado',
              authz.check({
                userId: renata.id,
                isMaster: false,
                territory: 'construcao',
                resource: 'participants',
                operation: 'visualizar',
                requiredScope: 'vinculados',
                targetType: 'participant',
                targetId: base.targetId,
                participantProgramId: base.ppid,
                confidential: false,
              }),
              false,
            )

            var gFut = createTemp('authorization_grants', {
              user_id: renata.id,
              territory: 'construcao',
              resource: 'participants',
              operation: 'visualizar',
              scope: 'vinculados',
              responsibility_id: tempResp.id,
              participant_program_id: base.ppid,
              status: 'ativa',
              start_date: '2030-01-01 00:00:00.000Z',
            })
            exLog(
              'T7b vigência composta — grant ainda não iniciado',
              authz.check({
                userId: renata.id,
                isMaster: false,
                territory: 'construcao',
                resource: 'participants',
                operation: 'visualizar',
                requiredScope: 'vinculados',
                targetType: 'participant',
                targetId: base.targetId,
                participantProgramId: base.ppid,
                confidential: false,
              }),
              false,
            )

            // grant NÃO pode estender responsabilidade expirada (composição cumulativa)
            var gExt = createTemp('authorization_grants', {
              user_id: renata.id,
              territory: 'construcao',
              resource: 'participants',
              operation: 'visualizar',
              scope: 'vinculados',
              responsibility_id: tempRespExpirada.id,
              participant_program_id: base.ppid,
              status: 'ativa',
              end_date: '2030-01-01 00:00:00.000Z',
            })
            exLog(
              'T7c grant não estende responsabilidade expirada',
              authz.check({
                userId: renata.id,
                isMaster: false,
                territory: 'construcao',
                resource: 'participants',
                operation: 'visualizar',
                requiredScope: 'vinculados',
                targetType: 'participant',
                targetId: base.targetId,
                participantProgramId: base.ppid,
                confidential: false,
              }),
              false,
            )

            // confidencialidade: grant por abrangência de pessoa SEM participação ⇒ negar
            var gConfNoPpid = createTemp('authorization_grants', {
              user_id: renata.id,
              territory: 'construcao',
              resource: 'conversations.confidential_notes',
              operation: 'visualizar',
              scope: 'vinculados',
              status: 'ativa',
            })
            exLog(
              'T8a confidencialidade — grant de pessoa SEM participação específica',
              authz.check({
                userId: renata.id,
                isMaster: false,
                territory: 'construcao',
                resource: 'conversations.confidential_notes',
                operation: 'visualizar',
                requiredScope: 'vinculados',
                targetType: 'participant',
                targetId: base.targetId,
                participantProgramId: base.ppid,
                confidential: true,
              }),
              false,
            )

            // confidencialidade: grant COM a participação específica ⇒ permitir
            var gConfPpid = createTemp('authorization_grants', {
              user_id: renata.id,
              territory: 'construcao',
              resource: 'conversations.confidential_notes',
              operation: 'visualizar',
              scope: 'vinculados',
              participant_program_id: base.ppid,
              status: 'ativa',
            })
            exLog(
              'T8b confidencialidade — grant COM participação específica',
              authz.check({
                userId: renata.id,
                isMaster: false,
                territory: 'construcao',
                resource: 'conversations.confidential_notes',
                operation: 'visualizar',
                requiredScope: 'vinculados',
                targetType: 'participant',
                targetId: base.targetId,
                participantProgramId: base.ppid,
                confidential: true,
              }),
              true,
            )
          }
        }
      }
    } catch (exErr) {
      console.log('[0228][exercicio] ERRO (provisionamento preservado): ' + exErr)
    } finally {
      removeTemps()
    }

    logCounts(app, 'APÓS exercício (temporários removidos)')
  },
  (app) => {
    // Down: remove EXCLUSIVAMENTE o que o up criou — registros marcados com o
    // PROV_MARKER e os DOIS índices únicos criados aqui. Nenhum outro registro
    // (participants, participant_programs, users, API rules) é tocado.
    var nGrants = deleteMarked(app, 'authorization_grants')
    var nResp = deleteMarked(app, 'responsibility_assignments')

    try {
      var ra = app.findCollectionByNameOrId('responsibility_assignments')
      ra.removeIndex('idx_resp_assign_unique_ativa')
      app.save(ra)
    } catch (e) {
      console.log('[0228] down: índice responsibility_assignments — ' + e)
    }
    try {
      var ag = app.findCollectionByNameOrId('authorization_grants')
      ag.removeIndex('idx_auth_grants_unique_ativa')
      app.save(ag)
    } catch (e) {
      console.log('[0228] down: índice authorization_grants — ' + e)
    }

    console.log('[0228] down concluído: grants=' + nGrants + ' responsabilidades=' + nResp)
    logCounts(app, 'APÓS down')
  },
)
