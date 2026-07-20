migrate(
  (app) => {
    var programsCol = app.findCollectionByNameOrId('programs')
    var programNames = [
      'metanoia Alta Potência',
      'metanoia Riquezas',
      'metanoia já é',
      'metanoia maestria',
    ]
    var programIds = {}
    for (var i = 0; i < programNames.length; i++) {
      var name = programNames[i]
      try {
        var existing = app.findFirstRecordByData('programs', 'name', name)
        programIds[name] = existing.id
      } catch (_) {
        var record = new Record(programsCol)
        record.set('name', name)
        app.save(record)
        programIds[name] = record.id
      }
    }
    try {
      var p1 = app.findFirstRecordByData('participants', 'name', 'Ana Costa')
      p1.set('program_id', programIds['metanoia Alta Potência'])
      app.save(p1)
    } catch (_) {}
    try {
      var p2 = app.findFirstRecordByData('participants', 'name', 'Bruno Santos')
      p2.set('program_id', programIds['metanoia Riquezas'])
      app.save(p2)
    } catch (_) {}
  },
  (app) => {
    var programNames = [
      'metanoia Alta Potência',
      'metanoia Riquezas',
      'metanoia já é',
      'metanoia maestria',
    ]
    for (var i = 0; i < programNames.length; i++) {
      try {
        var record = app.findFirstRecordByData('programs', 'name', programNames[i])
        app.delete(record)
      } catch (_) {}
    }
  },
)
