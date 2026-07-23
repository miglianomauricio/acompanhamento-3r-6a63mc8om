migrate(
  (app) => {
    app
      .db()
      .newQuery(
        "UPDATE commitments SET status = 'realizado', completion_date = deadline " +
          "WHERE status = 'agendado' AND deadline IS NOT NULL AND deadline != '' " +
          "AND deadline < datetime('now')",
      )
      .execute()
  },
  (app) => {},
)
