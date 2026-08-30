migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('_pb_users_auth_')
    if (!users.fields.getByName('birth_date')) {
      users.fields.add(new DateField({ name: 'birth_date' }))
    }
    app.save(users)
  },
  (app) => {
    const users = app.findCollectionByNameOrId('_pb_users_auth_')
    if (users.fields.getByName('birth_date')) {
      users.fields.removeByName('birth_date')
    }
    app.save(users)
  },
)
