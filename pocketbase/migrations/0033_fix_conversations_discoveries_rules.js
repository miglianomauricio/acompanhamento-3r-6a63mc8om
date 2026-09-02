/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId('conversations')

    // Correção da 0032:
    // 1. O papel "participante" volta a ter acesso às PRÓPRIAS conversas
    //    (admin e educador continuam vendo tudo, independente de programa).
    const listRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'educador' || (@request.auth.role = 'participante' && (participant_id.user_id = @request.auth.id || participant_id.email = @request.auth.email))"
    collection.listRule = listRule
    collection.viewRule = listRule

    // 2. Somente admin e educador criam/editam/apagam qualquer conversa.
    const writeRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
    collection.createRule = writeRule
    collection.updateRule = writeRule
    collection.deleteRule = writeRule

    app.save(collection)

    // Coleção discoveries: mesmo problema nas regras de escrita — o educador
    // era filtrado pelo programa do cliente. Libera admin + educador para
    // qualquer cliente (regras de list/view já estão corretas e permanecem).
    const discoveries = app.findCollectionByNameOrId('discoveries')
    const discoveryWriteRule = "@request.auth.role = 'admin' || @request.auth.role = 'educador'"
    discoveries.createRule = discoveryWriteRule
    discoveries.updateRule = discoveryWriteRule
    discoveries.deleteRule = discoveryWriteRule
    app.save(discoveries)
  },
  (app) => {
    // Reverte para o estado anterior às migrations 0032/0033:
    // acesso restrito ao dono do registro (o educador filtrado por programa).
    const conversations = app.findCollectionByNameOrId('conversations')

    const readRule = '@request.auth.id != "" && participant_id.user_id = @request.auth.id'
    conversations.listRule = readRule
    conversations.viewRule = readRule

    const ownerWriteRule = '@request.auth.id != "" && participant_id.user_id = @request.auth.id'
    conversations.createRule = ownerWriteRule
    conversations.updateRule = ownerWriteRule
    conversations.deleteRule = ownerWriteRule
    app.save(conversations)

    const discoveries = app.findCollectionByNameOrId('discoveries')
    const programWriteRule =
      '@request.auth.id != "" && (@collection.educator_programs.educador_id ?= @request.auth.id && @collection.educator_programs.program_id ?= participant_id.program_id)'
    discoveries.createRule = programWriteRule
    discoveries.updateRule = programWriteRule
    discoveries.deleteRule = programWriteRule
    app.save(discoveries)
  },
)
