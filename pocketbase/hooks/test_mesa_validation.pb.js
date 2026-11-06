onBootstrap(function (e) {
  e.next()

  try {
    var alvo = e.app
    var adminOrEdu = alvo.findRecordsByFilter(
      'users',
      'role = "admin" || role = "educador"',
      '-created',
      1,
      0,
    )
    if (!adminOrEdu || adminOrEdu.length === 0) {
      console.log('[MESA_TEST_ERROR] Nenhum educador/admin encontrado')
      return
    }
    var testUser = adminOrEdu[0]
    var testUserId = testUser.id

    // ----------------------------------------------------
    // VALIDAÇÃO A — MESA DO LÍDER (Julia Pascowitch ollfqvssgvexgu2)
    // ----------------------------------------------------
    var julia = alvo.findRecordById('participants', 'ollfqvssgvexgu2')
    var juliaName = julia.getString('name')
    var juliaCompany = julia.getString('company')
    var juliaCompanyId = julia.getString('company_id')

    var conversations = alvo.findRecordsByFilter(
      'conversations',
      'participant_id = "ollfqvssgvexgu2"',
      '-date',
      50,
      0,
    )
    var discoveries = alvo.findRecordsByFilter(
      'discoveries',
      'participant_id = "ollfqvssgvexgu2"',
      '-discovery_date',
      50,
      0,
    )
    var participantPrograms = alvo.findRecordsByFilter(
      'participant_programs',
      'participant_id = "ollfqvssgvexgu2"',
      '-created',
      50,
      0,
    )

    // Teste de criação de planejamento na Mesa do Líder
    var testPlanLeader = new Record(alvo.findCollectionByNameOrId('interaction_plans'))
    testPlanLeader.set('author_id', testUserId)
    testPlanLeader.set('primary_context_type', 'person')
    testPlanLeader.set('primary_context_id', 'ollfqvssgvexgu2')
    testPlanLeader.set('participant_ids', JSON.stringify(['ollfqvssgvexgu2']))
    testPlanLeader.set('title', 'Alinhamento Estratégico e Desafio Vital - Teste Validação A')
    testPlanLeader.set(
      'educational_intention',
      'Aprofundar a tomada de consciência sobre os pontos cegos da liderança',
    )
    testPlanLeader.set('status', 'planejado')
    alvo.save(testPlanLeader)

    var savedPlanId = testPlanLeader.id
    var recoveredPlan = alvo.findRecordById('interaction_plans', savedPlanId)

    console.log(
      '[MESA_TEST_VAL_A] ' +
        JSON.stringify({
          ok: juliaName.indexOf('Julia') >= 0 && discoveries.length >= 7 && !!recoveredPlan,
          leaderName: juliaName,
          companyName: juliaCompany,
          companyId: juliaCompanyId,
          conversationsCount: conversations.length,
          discoveriesCount: discoveries.length,
          programsCount: participantPrograms.length,
          recoveredTitle: recoveredPlan.getString('title'),
        }),
    )

    alvo.delete(testPlanLeader)

    // ----------------------------------------------------
    // VALIDAÇÃO B — MESA DO PROGRAMA (Alta Potência)
    // ----------------------------------------------------
    var apProgram = alvo.findRecordById('programs', 'ywiqpkfumve814r')
    var apName = apProgram.getString('name')

    // 1. Criar turma de teste
    var testCohort = new Record(alvo.findCollectionByNameOrId('cohorts'))
    testCohort.set('program_id', apProgram.id)
    testCohort.set('name', 'Turma Teste Runtime AP-2026')
    testCohort.set('status', 'ativa')
    testCohort.set('educator_id', testUserId)
    testCohort.set('start_date', '2026-11-01')
    alvo.save(testCohort)
    var testCohortId = testCohort.id

    // 2. Criar segunda turma para reposição
    var testCohort2 = new Record(alvo.findCollectionByNameOrId('cohorts'))
    testCohort2.set('program_id', apProgram.id)
    testCohort2.set('name', 'Turma B Paralela - Teste Reposicao')
    testCohort2.set('status', 'ativa')
    testCohort2.set('educator_id', testUserId)
    testCohort2.set('start_date', '2026-11-01')
    alvo.save(testCohort2)
    var testCohort2Id = testCohort2.id

    // 3. Encontro 1 na Turma A
    var session1 = new Record(alvo.findCollectionByNameOrId('sessions'))
    session1.set('program_id', apProgram.id)
    session1.set('cohort_id', testCohortId)
    session1.set('educator_id', testUserId)
    session1.set('title', 'Encontro 1: Diagnóstico e Raio-X Coletivo')
    session1.set('theme', 'Ponto A')
    session1.set('date', '2026-11-06 14:00:00.000Z')
    session1.set('modality', 'presencial')
    session1.set('status', 'realizado')
    alvo.save(session1)
    var session1Id = session1.id

    // 4. Encontro 2 na Turma B
    var session2 = new Record(alvo.findCollectionByNameOrId('sessions'))
    session2.set('program_id', apProgram.id)
    session2.set('cohort_id', testCohort2Id)
    session2.set('educator_id', testUserId)
    session2.set('title', 'Encontro 2: Oficina de Reposição Turma B')
    session2.set('theme', 'Reposição')
    session2.set('date', '2026-11-07 14:00:00.000Z')
    session2.set('modality', 'online')
    session2.set('status', 'realizado')
    alvo.save(session2)
    var session2Id = session2.id

    // 5. Presença regular
    var attendance1 = new Record(alvo.findCollectionByNameOrId('session_attendance'))
    attendance1.set('session_id', session1Id)
    attendance1.set('participant_id', 'ollfqvssgvexgu2')
    attendance1.set('status', 'presente')
    attendance1.set('is_reposicao', false)
    alvo.save(attendance1)

    // 6. Presença reposição
    var attendance2 = new Record(alvo.findCollectionByNameOrId('session_attendance'))
    attendance2.set('session_id', session2Id)
    attendance2.set('participant_id', 'ollfqvssgvexgu2')
    attendance2.set('status', 'reposicao')
    attendance2.set('is_reposicao', true)
    attendance2.set('reposicao_origem_session_id', session1Id)
    alvo.save(attendance2)

    // 7. Planejamento de encontro
    var planSession = new Record(alvo.findCollectionByNameOrId('interaction_plans'))
    planSession.set('author_id', testUserId)
    planSession.set('primary_context_type', 'session')
    planSession.set('primary_context_id', session1Id)
    planSession.set('program_id', apProgram.id)
    planSession.set('cohort_id', testCohortId)
    planSession.set('title', 'Planejamento do Encontro 1 AP')
    planSession.set('educational_intention', 'Instigar a responsabilidade autoral nos desafios')
    planSession.set('status', 'planejado')
    alvo.save(planSession)

    var recoveredSessionPlan = alvo.findRecordById('interaction_plans', planSession.id)
    var reposicoesFound = alvo.findRecordsByFilter(
      'session_attendance',
      'is_reposicao = true && participant_id = "ollfqvssgvexgu2"',
      '-created',
      10,
      0,
    )

    console.log(
      '[MESA_TEST_VAL_B] ' +
        JSON.stringify({
          ok:
            !!testCohortId && !!session1Id && !!recoveredSessionPlan && reposicoesFound.length >= 1,
          programName: apName,
          createdCohortId: testCohortId,
          createdSessionId: session1Id,
          reposicaoFlagConfirmada: reposicoesFound[0].getBool('is_reposicao'),
          recoveredSessionPlanTitle: recoveredSessionPlan.getString('title'),
        }),
    )

    // ----------------------------------------------------
    // VALIDAÇÃO C — INTEGRAÇÃO
    // ----------------------------------------------------
    var traceProgram = alvo.findRecordById('programs', session1.getString('program_id'))
    var traceCohort = alvo.findRecordById('cohorts', session1.getString('cohort_id'))
    var traceAttendance = alvo.findRecordsByFilter(
      'session_attendance',
      'session_id = "' + session1.id + '"',
      '-created',
      5,
      0,
    )
    var traceLeader = alvo.findRecordById(
      'participants',
      traceAttendance[0].getString('participant_id'),
    )
    var traceCompany = alvo.findRecordById('companies', traceLeader.getString('company_id'))

    console.log(
      '[MESA_TEST_VAL_C] ' +
        JSON.stringify({
          ok:
            traceProgram.id === apProgram.id &&
            traceCohort.id === testCohortId &&
            traceLeader.id === 'ollfqvssgvexgu2' &&
            traceCompany.id === 'kj8vjifjybs7phb',
          percurso:
            traceProgram.getString('name') +
            ' -> ' +
            traceCohort.getString('name') +
            ' -> ' +
            session1.getString('title') +
            ' -> ' +
            traceLeader.getString('name') +
            ' -> ' +
            traceCompany.getString('name'),
        }),
    )

    // ----------------------------------------------------
    // VALIDAÇÃO D — REGRESSÃO GERAL
    // ----------------------------------------------------
    var ibrafer = alvo.findRecordById('companies', 'kj8vjifjybs7phb')
    var ibraferDupl = alvo.findRecordById('companies', 'a4u49o3n5td3emg')
    var balancoAutoform = alvo.findRecordById('challenge_balances', 'cwvhho5q3nrcddi')
    var artifactsCol = alvo.findCollectionByNameOrId('educational_artifacts')

    console.log(
      '[MESA_TEST_VAL_D] ' +
        JSON.stringify({
          ok:
            !!ibrafer &&
            !!ibraferDupl &&
            ibrafer.id !== ibraferDupl.id &&
            !!balancoAutoform &&
            !!artifactsCol,
          ibraferName: ibrafer.getString('name'),
          ibraferDuplName: ibraferDupl.getString('name'),
          ibraferSeparadaMantida: ibrafer.id !== ibraferDupl.id,
          balancoStatus: balancoAutoform.getString('status'),
          balancoDevolutivaPublicada: balancoAutoform.getBool('devolutiva_published'),
        }),
    )

    // LIMPEZA IMEDIATA
    alvo.delete(attendance1)
    alvo.delete(attendance2)
    alvo.delete(planSession)
    alvo.delete(session1)
    alvo.delete(session2)
    alvo.delete(testCohort)
    alvo.delete(testCohort2)

    console.log('[MESA_TEST_CLEANUP] Todos os dados de teste foram removidos com sucesso.')
  } catch (err) {
    console.error('[MESA_TEST_EXCEPTION] ' + (err && err.message ? err.message : String(err)))
  }
})
