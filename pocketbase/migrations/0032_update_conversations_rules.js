/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId('conversations')

    // Educador: acesso total (igual ao Admin), independente do programa.
    collection.listRule =
      "@request.auth.id != '' && (@request.auth.role = 'admin' || @request.auth.role = 'educador')"
    collection.viewRule = collection.listRule
    collection.createRule = collection.listRule
    collection.updateRule = collection.listRule
    collection.deleteRule = collection.listRule

    app.save(collection)
  },
  (app) => {
    // Reverter para a regra anterior (somente o dono do registro).
    const collection = app.findCollectionByNameOrId('conversations')
    collection.listRule = '@request.auth.id != "" && participant_id.user_id = @request.auth.id'
    collection.viewRule = collection.listRule
    collection.createRule = collection.listRule
    collection.updateRule = collection.listRule
    collection.deleteRule = collection.listRule
    app.save(collection)
  },
)
