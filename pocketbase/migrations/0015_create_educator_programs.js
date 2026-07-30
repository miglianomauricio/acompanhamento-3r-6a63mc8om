migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('users')
    const programs = app.findCollectionByNameOrId('programs')

    const educatorPrograms = new Collection({
      name: 'educator_programs',
      type: 'base',
      listRule: "@request.auth.role = 'admin' || educador_id = @request.auth.id",
      viewRule: "@request.auth.role = 'admin' || educador_id = @request.auth.id",
      createRule: "@request.auth.role = 'admin'",
      updateRule: "@request.auth.role = 'admin'",
      deleteRule: "@request.auth.role = 'admin'",
      fields: [
        {
          name: 'educador_id',
          type: 'relation',
          collectionId: users.id,
          maxSelect: 1,
          required: true,
        },
        {
          name: 'program_id',
          type: 'relation',
          collectionId: programs.id,
          maxSelect: 1,
          required: true,
        },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE UNIQUE INDEX idx_educator_programs_unique ON educator_programs (educador_id, program_id)',
      ],
    })
    app.save(educatorPrograms)
  },
  (app) => {
    const col = app.findCollectionByNameOrId('educator_programs')
    app.delete(col)
  },
)
