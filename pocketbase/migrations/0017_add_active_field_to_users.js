migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('users')

    if (!col.fields.getByName('active')) {
      col.fields.add(new BoolField({ name: 'active' }))
    }

    app.save(col)

    app.db().newQuery('UPDATE users SET active = 1 WHERE active IS NULL OR active = 0').execute()
  },
  (app) => {
    const col = app.findCollectionByNameOrId('users')
    if (col.fields.getByName('active')) {
      col.fields.removeByName('active')
    }
    app.save(col)
  },
)
