migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId('anamnesis_sessions')
    if (!collection.fields.getByName('question_states')) {
      // Estados das perguntas do Raio-X guiado: nao_iniciada | respondida | pulada | adiada.
      // Somente andamento da conversa — nunca qualidade da resposta. Migration aditiva, não destrutiva.
      collection.fields.add(new Field({ name: 'question_states', type: 'json', maxSize: 2000000 }))
      app.save(collection)
    }
  },
  (app) => {
    const collection = app.findCollectionByNameOrId('anamnesis_sessions')
    const field = collection.fields.getByName('question_states')
    if (field) {
      collection.fields.removeByName('question_states')
      app.save(collection)
    }
  },
)
