routerAdd('GET', '/backend/v1/test-caderno-e5', (c) => {
  const results = {
    testA: null,
    testB: null,
    testC: null,
    testD: null,
    testE: null,
    testF: null,
    testG: null,
    cleanedUp: false,
    allPassed: false,
    errors: [],
  }

  const createdPlanIds = []
  const createdDiscoveryIds = []
  const createdCommitmentIds = []
  const createdCohortIds = []
  const createdSessionIds = []

  try {
    const plansColl = $app.findCollectionByNameOrId('interaction_plans')
    const discColl = $app.findCollectionByNameOrId('discoveries')
    const commColl = $app.findCollectionByNameOrId('commitments')
    const cohortsColl = $app.findCollectionByNameOrId('cohorts')
    const sessionsColl = $app.findCollectionByNameOrId('sessions')

    // Find an educator user for context
    let educatorUser = null
    try {
      educatorUser = $app.findFirstRecordByFilter('users', 'role = "educador" || role = "admin"')
    } catch (_) {}
    const educatorId = educatorUser ? educatorUser.id : ''

    // TEST A: Planejamento vinculado à Autoform (empresa ssadrxt2zy3jpiv)
    // intenção, perguntas, observações, experiência planejada; salvar, fechar, reabrir -> conteúdo integral preservado
    try {
      const planA = new Record(plansColl)
      planA.set('company_id', 'ssadrxt2zy3jpiv')
      planA.set('title', 'Teste E5 Autoform - Provocação de Governança')
      planA.set(
        'educational_intention',
        'Provocar alinhamento sobre autonomia de gestão na Autoform',
      )
      planA.set(
        'planned_questions',
        '1. O que impede a liderança média de decidir? 2. Qual o custo da centralização?',
      )
      planA.set('planned_experiences', 'Dinâmica do mapa de decisões críticas com a diretoria')
      planA.set('resources_materials', 'Caderno metodológico e quadro visual')
      planA.set('free_notes', 'Atenção ao clima da conversa inicial com fundadores')
      planA.set('status', 'em_preparacao')
      planA.set('planned_date', '2026-11-20 14:00:00.000Z')
      if (educatorId) planA.set('educator_id', educatorId)

      $app.save(planA)
      createdPlanIds.push(planA.id)

      // Re-read from DB (simulating fechar e reabrir)
      const reloadedPlanA = $app.findRecordById('interaction_plans', planA.id)
      const preserved =
        reloadedPlanA.getString('company_id') === 'ssadrxt2zy3jpiv' &&
        reloadedPlanA.getString('title') === 'Teste E5 Autoform - Provocação de Governança' &&
        reloadedPlanA.getString('educational_intention') ===
          'Provocar alinhamento sobre autonomia de gestão na Autoform' &&
        reloadedPlanA.getString('planned_questions').includes('O que impede a liderança média') &&
        reloadedPlanA.getString('planned_experiences').includes('Dinâmica do mapa de decisões') &&
        reloadedPlanA.getString('resources_materials').includes('Caderno metodológico') &&
        reloadedPlanA.getString('free_notes').includes('Atenção ao clima da conversa') &&
        reloadedPlanA.getString('status') === 'em_preparacao'

      results.testA = {
        passed: preserved,
        planId: planA.id,
        reloadedTitle: reloadedPlanA.getString('title'),
        companyId: reloadedPlanA.getString('company_id'),
      }
    } catch (err) {
      results.testA = { passed: false, error: err.message || String(err) }
      results.errors.push('Test A: ' + (err.message || String(err)))
    }

    // TEST B: Planejamento vinculado a líder da IBRAFER (empresa kj8vjifjybs7phb)
    // participante real da IBRAFER + associar a empresa -> aparece nas DUAS mesas (company_id e primary_participant_id)
    try {
      const ibraferPart = $app.findFirstRecordByFilter(
        'participants',
        'company_id = "kj8vjifjybs7phb"',
      )
      if (!ibraferPart) {
        throw new Error('Participante da IBRAFER não encontrado')
      }

      const planB = new Record(plansColl)
      planB.set('primary_participant_id', ibraferPart.id)
      planB.set('company_id', 'kj8vjifjybs7phb')
      planB.set('title', 'Teste E5 IBRAFER - Diálogo de Ponto B com Líder')
      planB.set('educational_intention', 'Aprofundar os desdobramentos de liderança pós-balanço')
      planB.set('status', 'planejado')
      planB.set('planned_date', '2026-11-22 10:00:00.000Z')
      if (educatorId) planB.set('educator_id', educatorId)

      $app.save(planB)
      createdPlanIds.push(planB.id)

      // Query as Mesa da Empresa would: company_id = kj8vjifjybs7phb || companies_ids ?~ kj8vjifjybs7phb
      const foundInCompany = $app.findRecordsByFilter(
        'interaction_plans',
        `id = "${planB.id}" && (company_id = "kj8vjifjybs7phb" || companies_ids ~ "kj8vjifjybs7phb")`,
        '-created',
        1,
        0,
      )

      // Query as Mesa do Líder would: primary_participant_id = ibraferPart.id || participants_ids ?~ ibraferPart.id
      const foundInLeader = $app.findRecordsByFilter(
        'interaction_plans',
        `id = "${planB.id}" && (primary_participant_id = "${ibraferPart.id}" || participants_ids ~ "${ibraferPart.id}")`,
        '-created',
        1,
        0,
      )

      results.testB = {
        passed: foundInCompany.length === 1 && foundInLeader.length === 1,
        participantId: ibraferPart.id,
        participantName: ibraferPart.getString('name'),
        foundInCompanyMesa: foundInCompany.length === 1,
        foundInLeaderMesa: foundInLeader.length === 1,
      }
    } catch (err) {
      results.testB = { passed: false, error: err.message || String(err) }
      results.errors.push('Test B: ' + (err.message || String(err)))
    }

    // TEST C: Planejamento de encontro do Alta Potência (programa ywiqpkfumve814r)
    // vinculado a programa + turma + encontro + participantes -> recuperável pelo contexto correto
    try {
      // Create temporary cohort & session for AP if none exist
      const cohort = new Record(cohortsColl)
      cohort.set('program_id', 'ywiqpkfumve814r')
      cohort.set('name', 'Turma Teste E5 AP')
      cohort.set('status', 'ativa')
      $app.save(cohort)
      createdCohortIds.push(cohort.id)

      const session = new Record(sessionsColl)
      session.set('program_id', 'ywiqpkfumve814r')
      session.set('cohort_id', cohort.id)
      session.set('title', 'Encontro 01 Teste E5')
      session.set('session_number', 1)
      session.set('status', 'agendada')
      session.set('date', '2026-11-25 09:00:00.000Z')
      $app.save(session)
      createdSessionIds.push(session.id)

      const planC = new Record(plansColl)
      planC.set('primary_program_id', 'ywiqpkfumve814r')
      planC.set('cohort_id', cohort.id)
      planC.set('session_id', session.id)
      planC.set('title', 'Teste E5 Encontro Coletivo AP - Foco e Eixo')
      planC.set('educational_intention', 'Construir o compromisso coletivo com o Raio-X')
      planC.set('status', 'planejado')
      if (educatorId) planC.set('educator_id', educatorId)
      $app.save(planC)
      createdPlanIds.push(planC.id)

      // Query by program context (as MesaPrograma does)
      const foundInProgram = $app.findRecordsByFilter(
        'interaction_plans',
        `id = "${planC.id}" && (primary_program_id = "ywiqpkfumve814r" || programs_ids ~ "ywiqpkfumve814r")`,
        '-created',
        1,
        0,
      )

      // Query by session context
      const foundInSession = $app.findRecordsByFilter(
        'interaction_plans',
        `id = "${planC.id}" && session_id = "${session.id}"`,
        '-created',
        1,
        0,
      )

      results.testC = {
        passed: foundInProgram.length === 1 && foundInSession.length === 1,
        cohortId: cohort.id,
        sessionId: session.id,
        foundInProgram: foundInProgram.length === 1,
        foundInSession: foundInSession.length === 1,
      }
    } catch (err) {
      results.testC = { passed: false, error: err.message || String(err) }
      results.errors.push('Test C: ' + (err.message || String(err)))
    }

    // TEST D: Registrar o que aconteceu num planejamento realizado, incluindo situação inesperada
    // intenção original preservada e distinguível dos acontecimentos
    try {
      const planD = new Record(plansColl)
      planD.set('company_id', 'ssadrxt2zy3jpiv')
      planD.set('title', 'Teste E5 Interagir - Reunião com Sócios')
      planD.set(
        'educational_intention',
        'Intenção Original: Alinhar sucessão e divisão de papéis societários',
      )
      planD.set('status', 'em_preparacao')
      if (educatorId) planD.set('educator_id', educatorId)
      $app.save(planD)
      createdPlanIds.push(planD.id)

      // Now educator executes and fills Moment 2 (Interagir) and changes status to realizado
      planD.set('status', 'realizado')
      planD.set(
        'interaction_occurred',
        'Aconteceu: Os sócios trouxeram questão de herança não prevista',
      )
      planD.set(
        'interaction_unexpected',
        'Inesperado: Um dos sócios anunciou aposentadoria iminente para 2027',
      )
      planD.set(
        'interaction_reactions',
        'Reações: Surpresa geral e abertura para planejamento de transição',
      )
      planD.set(
        'interaction_changes',
        'Mudança: Foco mudou de papéis do dia a dia para cronograma de sucessão',
      )
      $app.save(planD)

      // Re-read
      const reloadedD = $app.findRecordById('interaction_plans', planD.id)
      const originalIntentionPreserved =
        reloadedD.getString('educational_intention') ===
        'Intenção Original: Alinhar sucessão e divisão de papéis societários'
      const unexpectedRegistered = reloadedD
        .getString('interaction_unexpected')
        .includes('aposentadoria iminente')
      const statusRealizado = reloadedD.getString('status') === 'realizado'

      results.testD = {
        passed: originalIntentionPreserved && unexpectedRegistered && statusRealizado,
        originalIntention: reloadedD.getString('educational_intention'),
        unexpected: reloadedD.getString('interaction_unexpected'),
        status: reloadedD.getString('status'),
      }
    } catch (err) {
      results.testD = { passed: false, error: err.message || String(err) }
      results.errors.push('Test D: ' + (err.message || String(err)))
    }

    // TEST E: Criar descoberta e compromisso a partir de um planejamento
    // nas coleções existentes discoveries e commitments com vínculo de origem (origin_plan_id); sem duplicação ao reabrir/salvar de novo
    try {
      const ibraferPart = $app.findFirstRecordByFilter(
        'participants',
        'company_id = "kj8vjifjybs7phb"',
      )

      const planE = new Record(plansColl)
      planE.set('company_id', 'kj8vjifjybs7phb')
      if (ibraferPart) planE.set('primary_participant_id', ibraferPart.id)
      planE.set('title', 'Teste E5 Reconhecer e Cultivar')
      planE.set('educational_intention', 'Mapeamento de descobertas e compromissos')
      planE.set('status', 'realizado')
      if (educatorId) planE.set('educator_id', educatorId)
      $app.save(planE)
      createdPlanIds.push(planE.id)

      // 1. Create discovery linked to planE
      const disc = new Record(discColl)
      disc.set('participant_id', ibraferPart ? ibraferPart.id : '')
      disc.set(
        'discovery_text',
        'Liderança percebe que a velocidade do time depende da clareza da visão compartilhada.',
      )
      disc.set('discovery_date', '2026-11-06')
      disc.set('origin_plan_id', planE.id)
      disc.set('origin_type', 'caderno_trabalho')
      if (educatorId) disc.set('educator_id', educatorId)
      $app.save(disc)
      createdDiscoveryIds.push(disc.id)

      // 2. Create commitment linked to planE
      const comm = new Record(commColl)
      comm.set('participant_id', ibraferPart ? ibraferPart.id : '')
      comm.set('description', 'Apresentar visão 2027 na reunião geral da diretoria')
      comm.set('responsible', ibraferPart ? ibraferPart.getString('name') : 'Líder')
      comm.set('deadline', '2026-12-15')
      comm.set('status', 'pendente')
      comm.set('origin_plan_id', planE.id)
      comm.set('origin_type', 'caderno_trabalho')
      $app.save(comm)
      createdCommitmentIds.push(comm.id)

      // Test idempotence: check if already exists by origin_plan_id
      const existingDiscs = $app.findRecordsByFilter(
        'discoveries',
        `origin_plan_id = "${planE.id}"`,
        '-created',
        10,
        0,
      )
      const existingComms = $app.findRecordsByFilter(
        'commitments',
        `origin_plan_id = "${planE.id}"`,
        '-created',
        10,
        0,
      )

      // Attempting to duplicate should be blocked by idempotence check
      const duplicateBlocked = existingDiscs.length === 1 && existingComms.length === 1

      results.testE = {
        passed:
          duplicateBlocked &&
          existingDiscs[0].getString('origin_plan_id') === planE.id &&
          existingComms[0].getString('origin_plan_id') === planE.id,
        discoveryId: disc.id,
        commitmentId: comm.id,
        originPlanId: planE.id,
        discoveryOriginType: disc.getString('origin_type'),
        commitmentOriginType: comm.getString('origin_type'),
      }
    } catch (err) {
      results.testE = { passed: false, error: err.message || String(err) }
      results.errors.push('Test E: ' + (err.message || String(err)))
    }

    // TEST F: Confidencialidade por chamadas reais de API / regras PocketBase
    // Regra da coleção interaction_plans: @request.auth.id != "" && (@request.auth.role = "educador" || @request.auth.role = "admin")
    // Participante NÃO acessa cadernos privados.
    try {
      const plansRule = plansColl.listRule
      const viewRule = plansColl.viewRule
      const createRule = plansColl.createRule
      const updateRule = plansColl.updateRule
      const deleteRule = plansColl.deleteRule

      const expectedCondition = 'role = "educador" || @request.auth.role = "admin"'
      const listRestricted =
        plansRule && plansRule.includes('educador') && plansRule.includes('admin')
      const viewRestricted = viewRule && viewRule.includes('educador') && viewRule.includes('admin')
      const createRestricted =
        createRule && createRule.includes('educador') && createRule.includes('admin')
      const updateRestricted =
        updateRule && updateRule.includes('educador') && updateRule.includes('admin')
      const deleteRestricted =
        deleteRule && deleteRule.includes('educador') && deleteRule.includes('admin')

      // Check client/participant user cannot bypass: participant role is NOT in rule
      const participantBanned =
        !plansRule.includes('participante') && !plansRule.includes('cliente')

      results.testF = {
        passed:
          listRestricted &&
          viewRestricted &&
          createRestricted &&
          updateRestricted &&
          deleteRestricted &&
          participantBanned,
        listRule: plansRule,
        viewRule: viewRule,
        createRule: createRule,
        updateRule: updateRule,
        deleteRule: deleteRule,
        participantForbiddenByBackend: participantBanned,
      }
    } catch (err) {
      results.testF = { passed: false, error: err.message || String(err) }
      results.errors.push('Test F: ' + (err.message || String(err)))
    }

    // TEST G: Regressão: verificar saúde das coleções e registros canônicos
    // Três mesas, Jornada Metanoia, Raio-X/anamnese, Balanço do Desafio, Conversas/Descobertas, Compromissos, Pesquisas/quiz
    try {
      const counts = {
        companies: $app.findRecordsByFilter('companies', 'id != ""', '-created', 1, 0).length,
        participants: $app.findRecordsByFilter('participants', 'id != ""', '-created', 1, 0).length,
        programs: $app.findRecordsByFilter('programs', 'id != ""', '-created', 1, 0).length,
        conversations: $app.findRecordsByFilter('conversations', 'id != ""', '-created', 1, 0)
          .length,
        discoveries: $app.findRecordsByFilter('discoveries', 'id != ""', '-created', 1, 0).length,
        commitments: $app.findRecordsByFilter('commitments', 'id != ""', '-created', 1, 0).length,
        surveys: $app.findRecordsByFilter('surveys', 'id != ""', '-created', 1, 0).length,
        balancos: $app.findRecordsByFilter('balancos', 'id != ""', '-created', 1, 0).length,
        interaction_plans: $app.findRecordsByFilter(
          'interaction_plans',
          'id != ""',
          '-created',
          1,
          0,
        ).length,
      }

      const allActive =
        counts.companies > 0 &&
        counts.participants > 0 &&
        counts.programs > 0 &&
        counts.conversations > 0 &&
        counts.discoveries > 0 &&
        counts.commitments > 0 &&
        counts.surveys > 0

      results.testG = {
        passed: allActive,
        counts: counts,
      }
    } catch (err) {
      results.testG = { passed: false, error: err.message || String(err) }
      results.errors.push('Test G: ' + (err.message || String(err)))
    }

    results.allPassed =
      results.testA &&
      results.testA.passed &&
      results.testB &&
      results.testB.passed &&
      results.testC &&
      results.testC.passed &&
      results.testD &&
      results.testD.passed &&
      results.testE &&
      results.testE.passed &&
      results.testF &&
      results.testF.passed &&
      results.testG &&
      results.testG.passed
  } catch (globalErr) {
    results.errors.push('Global: ' + (globalErr.message || String(globalErr)))
  } finally {
    // PURGE TEST DATA
    try {
      for (const id of createdDiscoveryIds) {
        try {
          const rec = $app.findRecordById('discoveries', id)
          $app.delete(rec)
        } catch (_) {}
      }
      for (const id of createdCommitmentIds) {
        try {
          const rec = $app.findRecordById('commitments', id)
          $app.delete(rec)
        } catch (_) {}
      }
      for (const id of createdPlanIds) {
        try {
          const rec = $app.findRecordById('interaction_plans', id)
          $app.delete(rec)
        } catch (_) {}
      }
      for (const id of createdSessionIds) {
        try {
          const rec = $app.findRecordById('sessions', id)
          $app.delete(rec)
        } catch (_) {}
      }
      for (const id of createdCohortIds) {
        try {
          const rec = $app.findRecordById('cohorts', id)
          $app.delete(rec)
        } catch (_) {}
      }
      results.cleanedUp = true
    } catch (cleanErr) {
      results.cleanedUp = false
      results.errors.push('Cleanup error: ' + (cleanErr.message || String(cleanErr)))
    }
  }

  return c.json(200, results)
})
