migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('participants')
    if (!col.fields.getByName('birth_date')) {
      col.fields.add(new DateField({ name: 'birth_date' }))
    }
    if (!col.fields.getByName('celular')) {
      col.fields.add(new TextField({ name: 'celular' }))
    }
    if (!col.fields.getByName('email')) {
      col.fields.add(new EmailField({ name: 'email' }))
    }
    app.save(col)
  },
  (app) => {
    const col = app.findCollectionByNameOrId('participants')
    if (col.fields.getByName('birth_date')) {
      col.fields.removeByName('birth_date')
    }
    if (col.fields.getByName('celular')) {
      col.fields.removeByName('celular')
    }
    if (col.fields.getByName('email')) {
      col.fields.removeByName('email')
    }
    app.save(col)
  },
)
