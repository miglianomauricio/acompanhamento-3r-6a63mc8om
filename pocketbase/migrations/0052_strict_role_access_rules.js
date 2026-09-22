/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    // 1. users
    // List/View: admin, educador ou o próprio usuário
    // Create: admin ou educador criando participante
    // Update/Delete: o próprio usuário, admin, ou educador alterando participante
    const users = app.findCollectionByNameOrId('users')
    users.listRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'educador' || id = @request.auth.id"
    users.viewRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'educador' || id = @request.auth.id"
    users.createRule =
      "@request.auth.role = 'admin' || (@request.auth.role = 'educador' && @request.body.role = 'participante')"
    users.updateRule =
      "id = @request.auth.id || @request.auth.role = 'admin' || (@request.auth.role = 'educador' && role = 'participante')"
    users.deleteRule =
      "id = @request.auth.id || @request.auth.role = 'admin' || (@request.auth.role = 'educador' && role = 'participante')"
    app.save(users)

    // 2. participants
    // List/View: admin, educador, ou o próprio participante (por user_id ou email)
    // Create/Update/Delete: admin ou educador
    const participants = app.findCollectionByNameOrId('participants')
    participants.listRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'educador' || user_id = @request.auth.id || email = @request.auth.email"
    participants.viewRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'educador' || user_id = @request.auth.id || email = @request.auth.email"
    participants.createRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
    participants.updateRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
    participants.deleteRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
    app.save(participants)

    // 3. conversations, discoveries, participant_programs, participant_deepen_contents
    // List/View: admin, educador, ou próprio participante vinculado
    // Create/Update/Delete: admin ou educador
    const standardParticipantRead =
      "@request.auth.role = 'admin' || @request.auth.role = 'educador' || (participant_id.user_id = @request.auth.id || participant_id.email = @request.auth.email)"
    const adminOrEducatorWrite = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"

    const conversations = app.findCollectionByNameOrId('conversations')
    conversations.listRule = standardParticipantRead
    conversations.viewRule = standardParticipantRead
    conversations.createRule = adminOrEducatorWrite
    conversations.updateRule = adminOrEducatorWrite
    conversations.deleteRule = adminOrEducatorWrite
    app.save(conversations)

    const discoveries = app.findCollectionByNameOrId('discoveries')
    discoveries.listRule = standardParticipantRead
    discoveries.viewRule = standardParticipantRead
    discoveries.createRule = adminOrEducatorWrite
    discoveries.updateRule = adminOrEducatorWrite
    discoveries.deleteRule = adminOrEducatorWrite
    app.save(discoveries)

    const participantPrograms = app.findCollectionByNameOrId('participant_programs')
    participantPrograms.listRule = standardParticipantRead
    participantPrograms.viewRule = standardParticipantRead
    participantPrograms.createRule = adminOrEducatorWrite
    participantPrograms.updateRule = adminOrEducatorWrite
    participantPrograms.deleteRule = adminOrEducatorWrite
    app.save(participantPrograms)

    const participantDeepenContents = app.findCollectionByNameOrId('participant_deepen_contents')
    participantDeepenContents.listRule = standardParticipantRead
    participantDeepenContents.viewRule = standardParticipantRead
    participantDeepenContents.createRule = adminOrEducatorWrite
    participantDeepenContents.updateRule = adminOrEducatorWrite
    participantDeepenContents.deleteRule = adminOrEducatorWrite
    app.save(participantDeepenContents)

    // 3b. commitments (EXCETO Update: participante também pode atualizar para marcar conclusão)
    const commitments = app.findCollectionByNameOrId('commitments')
    commitments.listRule = standardParticipantRead
    commitments.viewRule = standardParticipantRead
    commitments.createRule = adminOrEducatorWrite
    commitments.updateRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'educador' || (participant_id.user_id = @request.auth.id || participant_id.email = @request.auth.email)"
    commitments.deleteRule = adminOrEducatorWrite
    app.save(commitments)

    // 4. content_access
    // List/View: admin, educador, ou próprio participante vinculado
    // Create/Update: admin, educador, ou próprio participante vinculado
    // Delete: admin ou educador
    const contentAccess = app.findCollectionByNameOrId('content_access')
    contentAccess.listRule = standardParticipantRead
    contentAccess.viewRule = standardParticipantRead
    contentAccess.createRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'educador' || (participant_id.user_id = @request.auth.id || participant_id.email = @request.auth.email)"
    contentAccess.updateRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'educador' || (participant_id.user_id = @request.auth.id || participant_id.email = @request.auth.email)"
    contentAccess.deleteRule = adminOrEducatorWrite
    app.save(contentAccess)

    // 5. contents
    // List/View: admin, educador ou is_available = true
    // Create/Update/Delete: admin ou educador
    const contents = app.findCollectionByNameOrId('contents')
    contents.listRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'educador' || is_available = true"
    contents.viewRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'educador' || is_available = true"
    contents.createRule = adminOrEducatorWrite
    contents.updateRule = adminOrEducatorWrite
    contents.deleteRule = adminOrEducatorWrite
    app.save(contents)

    // 6. programs
    // List/View: qualquer usuário autenticado (@request.auth.id != '')
    // Create/Update/Delete: só admin
    const programs = app.findCollectionByNameOrId('programs')
    programs.listRule = "@request.auth.id != ''"
    programs.viewRule = "@request.auth.id != ''"
    programs.createRule = "@request.auth.role = 'admin'"
    programs.updateRule = "@request.auth.role = 'admin'"
    programs.deleteRule = "@request.auth.role = 'admin'"
    app.save(programs)

    // 7. educator_programs
    // List/View: admin ou o próprio educador vinculado
    // Create/Update/Delete: só admin
    const educatorPrograms = app.findCollectionByNameOrId('educator_programs')
    educatorPrograms.listRule = "@request.auth.role = 'admin' || educador_id = @request.auth.id"
    educatorPrograms.viewRule = "@request.auth.role = 'admin' || educador_id = @request.auth.id"
    educatorPrograms.createRule = "@request.auth.role = 'admin'"
    educatorPrograms.updateRule = "@request.auth.role = 'admin'"
    educatorPrograms.deleteRule = "@request.auth.role = 'admin'"
    app.save(educatorPrograms)

    // 8. companies
    // Todas as regras: admin ou educador (participante sem acesso)
    const companies = app.findCollectionByNameOrId('companies')
    companies.listRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
    companies.viewRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
    companies.createRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
    companies.updateRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
    companies.deleteRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
    app.save(companies)

    // 9. contracts e contract_installments
    // List/View: admin ou educador
    // Create/Update/Delete: só admin
    const contracts = app.findCollectionByNameOrId('contracts')
    contracts.listRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
    contracts.viewRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
    contracts.createRule = "@request.auth.role = 'admin'"
    contracts.updateRule = "@request.auth.role = 'admin'"
    contracts.deleteRule = "@request.auth.role = 'admin'"
    app.save(contracts)

    const contractInstallments = app.findCollectionByNameOrId('contract_installments')
    contractInstallments.listRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
    contractInstallments.viewRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
    contractInstallments.createRule = "@request.auth.role = 'admin'"
    contractInstallments.updateRule = "@request.auth.role = 'admin'"
    contractInstallments.deleteRule = "@request.auth.role = 'admin'"
    app.save(contractInstallments)

    // 10. app_settings
    // Todas as regras: só admin
    const appSettings = app.findCollectionByNameOrId('app_settings')
    appSettings.listRule = "@request.auth.role = 'admin'"
    appSettings.viewRule = "@request.auth.role = 'admin'"
    appSettings.createRule = "@request.auth.role = 'admin'"
    appSettings.updateRule = "@request.auth.role = 'admin'"
    appSettings.deleteRule = "@request.auth.role = 'admin'"
    appSettings.manageRule = null
    app.save(appSettings)
  },
  (app) => {
    // Reverter para as regras anteriores à migration 0052

    // 1. users
    try {
      const users = app.findCollectionByNameOrId('users')
      users.listRule = "@request.auth.id != ''"
      users.viewRule = "@request.auth.id != ''"
      users.createRule =
        "@request.auth.role = 'admin' || (@request.auth.role = 'educador' && @request.body.role = 'participante')"
      users.updateRule =
        "id = @request.auth.id || @request.auth.role = 'admin' || (@request.auth.role = 'educador' && role = 'participante')"
      users.deleteRule =
        "id = @request.auth.id || @request.auth.role = 'admin' || (@request.auth.role = 'educador' && role = 'participante')"
      app.save(users)
    } catch (_) {}

    // 2. participants
    try {
      const participants = app.findCollectionByNameOrId('participants')
      participants.listRule = "@request.auth.id != ''"
      participants.viewRule = "@request.auth.id != ''"
      participants.createRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
      participants.updateRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
      participants.deleteRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
      app.save(participants)
    } catch (_) {}

    // 3. conversations
    try {
      const conversations = app.findCollectionByNameOrId('conversations')
      const convRead =
        "@request.auth.role = 'admin' || @request.auth.role = 'educador' || (@request.auth.role = 'participante' && (participant_id.user_id = @request.auth.id || participant_id.email = @request.auth.email))"
      conversations.listRule = convRead
      conversations.viewRule = convRead
      conversations.createRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
      conversations.updateRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
      conversations.deleteRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
      app.save(conversations)
    } catch (_) {}

    // discoveries
    try {
      const discoveries = app.findCollectionByNameOrId('discoveries')
      const discRead =
        "@request.auth.role = 'admin' || @request.auth.role = 'educador' || (@request.auth.role = 'participante' && (participant_id.user_id = @request.auth.id || participant_id.email = @request.auth.email))"
      discoveries.listRule = discRead
      discoveries.viewRule = discRead
      discoveries.createRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
      discoveries.updateRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
      discoveries.deleteRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
      app.save(discoveries)
    } catch (_) {}

    // participant_programs
    try {
      const participantPrograms = app.findCollectionByNameOrId('participant_programs')
      participantPrograms.listRule = "@request.auth.id != ''"
      participantPrograms.viewRule = "@request.auth.id != ''"
      participantPrograms.createRule =
        "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
      participantPrograms.updateRule =
        "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
      participantPrograms.deleteRule =
        "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
      app.save(participantPrograms)
    } catch (_) {}

    // participant_deepen_contents
    try {
      const participantDeepenContents = app.findCollectionByNameOrId('participant_deepen_contents')
      participantDeepenContents.listRule = "@request.auth.id != ''"
      participantDeepenContents.viewRule = "@request.auth.id != ''"
      participantDeepenContents.createRule =
        "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
      participantDeepenContents.updateRule =
        "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
      participantDeepenContents.deleteRule =
        "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
      app.save(participantDeepenContents)
    } catch (_) {}

    // commitments
    try {
      const commitments = app.findCollectionByNameOrId('commitments')
      const commRead =
        "@request.auth.role = 'admin' || @request.auth.role = 'educador' || (@request.auth.role = 'participante' && (participant_id.user_id = @request.auth.id || participant_id.email = @request.auth.email))"
      commitments.listRule = commRead
      commitments.viewRule = commRead
      commitments.createRule = "@request.auth.id != ''"
      commitments.updateRule =
        "@request.auth.role = 'admin' || @request.auth.role = 'educador' || (@request.auth.role = 'participante' && (participant_id.user_id = @request.auth.id || participant_id.email = @request.auth.email))"
      commitments.deleteRule = "@request.auth.id != ''"
      app.save(commitments)
    } catch (_) {}

    // content_access
    try {
      const contentAccess = app.findCollectionByNameOrId('content_access')
      const caRule =
        "@request.auth.id != '' && (@request.auth.role = 'admin' || @request.auth.role = 'educador' || @request.auth.role = 'lider' || participant_id.user_id = @request.auth.id || participant_id.email = @request.auth.email)"
      contentAccess.listRule = caRule
      contentAccess.viewRule = caRule
      contentAccess.createRule = caRule
      contentAccess.updateRule = caRule
      contentAccess.deleteRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
      app.save(contentAccess)
    } catch (_) {}

    // contents
    try {
      const contents = app.findCollectionByNameOrId('contents')
      contents.listRule = "@request.auth.id != ''"
      contents.viewRule = "@request.auth.id != ''"
      contents.createRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
      contents.updateRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
      contents.deleteRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
      app.save(contents)
    } catch (_) {}

    // programs
    try {
      const programs = app.findCollectionByNameOrId('programs')
      programs.listRule = "@request.auth.id != ''"
      programs.viewRule = "@request.auth.id != ''"
      programs.createRule = "@request.auth.role = 'admin'"
      programs.updateRule = "@request.auth.role = 'admin'"
      programs.deleteRule = "@request.auth.role = 'admin'"
      app.save(programs)
    } catch (_) {}

    // educator_programs
    try {
      const educatorPrograms = app.findCollectionByNameOrId('educator_programs')
      educatorPrograms.listRule = "@request.auth.role = 'admin' || educador_id = @request.auth.id"
      educatorPrograms.viewRule = "@request.auth.role = 'admin' || educador_id = @request.auth.id"
      educatorPrograms.createRule = "@request.auth.role = 'admin'"
      educatorPrograms.updateRule = "@request.auth.role = 'admin'"
      educatorPrograms.deleteRule = "@request.auth.role = 'admin'"
      app.save(educatorPrograms)
    } catch (_) {}

    // companies
    try {
      const companies = app.findCollectionByNameOrId('companies')
      companies.listRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
      companies.viewRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
      companies.createRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
      companies.updateRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
      companies.deleteRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
      app.save(companies)
    } catch (_) {}

    // contracts
    try {
      const contracts = app.findCollectionByNameOrId('contracts')
      contracts.listRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
      contracts.viewRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
      contracts.createRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
      contracts.updateRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
      contracts.deleteRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
      app.save(contracts)
    } catch (_) {}

    // contract_installments
    try {
      const contractInstallments = app.findCollectionByNameOrId('contract_installments')
      contractInstallments.listRule =
        "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
      contractInstallments.viewRule =
        "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
      contractInstallments.createRule =
        "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
      contractInstallments.updateRule =
        "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
      contractInstallments.deleteRule =
        "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
      app.save(contractInstallments)
    } catch (_) {}

    // app_settings
    try {
      const appSettings = app.findCollectionByNameOrId('app_settings')
      appSettings.listRule = "@request.auth.role = 'admin'"
      appSettings.viewRule = "@request.auth.role = 'admin'"
      appSettings.createRule = "@request.auth.role = 'admin'"
      appSettings.updateRule = "@request.auth.role = 'admin'"
      appSettings.deleteRule = "@request.auth.role = 'admin'"
      app.save(appSettings)
    } catch (_) {}
  },
)
