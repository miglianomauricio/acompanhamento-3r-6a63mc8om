// Adiciona o campo `indice` à coleção dono_quiz_participations.
//
// Índice de Donodependência (0–100): média das 3 dimensões normalizadas
// ((soma − 3) / 15 × 100), gravado pelo hook /backend/v1/dono-quiz/finish.
// É o ÚNICO número exibido ao participante (tela final e e-mail) — as
// pontuações por dimensão continuam gravadas e visíveis só no painel interno.
// Backfill idempotente para participações já concluídas.
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('dono_quiz_participations')
    if (!col.fields.getByName('indice')) {
      col.fields.add(new NumberField({ name: 'indice', min: 0, max: 100, onlyInt: false }))
    }
    app.save(col)

    const concluidas = app.findRecordsByFilter(
      'dono_quiz_participations',
      'status = "concluida"',
      '',
      0,
      0,
    )
    for (const rec of concluidas) {
      if (rec.getFloat('indice') !== 0) continue
      const norm = (soma) => ((soma - 3) / 15) * 100
      const indice = Math.round(
        (norm(rec.getFloat('desatencao')) +
          norm(rec.getFloat('desalinhamento')) +
          norm(rec.getFloat('desesperanca'))) /
          3,
      )
      rec.set('indice', indice)
      app.save(rec)
    }
  },
  (app) => {
    const col = app.findCollectionByNameOrId('dono_quiz_participations')
    const f = col.fields.getByName('indice')
    if (f) {
      col.fields.removeByName('indice')
      app.save(col)
    }
  },
)
