migrate(
  (app) => {
    // 1. Map existing records to new status values
    app
      .db()
      .newQuery("UPDATE commitments SET status = 'agendado' WHERE status = 'pendente'")
      .execute()
    app
      .db()
      .newQuery("UPDATE commitments SET status = 'realizado' WHERE status = 'em_andamento'")
      .execute()
    app
      .db()
      .newQuery("UPDATE commitments SET status = 'cancelado' WHERE status = 'adiado'")
      .execute()
    app
      .db()
      .newQuery("UPDATE commitments SET status = 'cancelado' WHERE status = 'abandonado'")
      .execute()

    // 2. Remove old status field and add new one with updated options
    const col = app.findCollectionByNameOrId('commitments')
    if (col.fields.getByName('status')) {
      col.fields.removeByName('status')
    }
    col.fields.add(
      new SelectField({
        name: 'status',
        values: ['agendado', 'cancelado', 'realizado'],
        maxSelect: 1,
      }),
    )
    app.save(col)
  },
  (app) => {
    const col = app.findCollectionByNameOrId('commitments')
    if (col.fields.getByName('status')) {
      col.fields.removeByName('status')
    }
    col.fields.add(
      new SelectField({
        name: 'status',
        values: ['pendente', 'em_andamento', 'realizado', 'adiado', 'abandonado'],
        maxSelect: 1,
      }),
    )
    app.save(col)
  },
)
