migrate(
  (app) => {
    try {
      var liderancaPrograms = app.findRecordsByFilter('programs', "name ~ 'Liderança'", '', 100, 0)
      for (var i = 0; i < liderancaPrograms.length; i++) {
        app.delete(liderancaPrograms[i])
      }
    } catch (_) {}

    var renames = {
      'metanoia Alta Potência': 'METANOIA ALTA POTÊNCIA',
      'metanoia Riquezas': 'METANOIA RIQUEZAS',
      'metanoia já é': 'METANOIA DEVIR',
      'metanoia maestria': 'METANOIA MAESTRIA',
    }

    for (var oldName in renames) {
      try {
        var record = app.findFirstRecordByData('programs', 'name', oldName)
        record.set('name', renames[oldName])
        app.save(record)
      } catch (_) {}
    }
  },
  (app) => {
    var renames = {
      'METANOIA ALTA POTÊNCIA': 'metanoia Alta Potência',
      'METANOIA RIQUEZAS': 'metanoia Riquezas',
      'METANOIA DEVIR': 'metanoia já é',
      'METANOIA MAESTRIA': 'metanoia maestria',
    }
    for (var newName in renames) {
      try {
        var record = app.findFirstRecordByData('programs', 'name', newName)
        record.set('name', renames[newName])
        app.save(record)
      } catch (_) {}
    }
  },
)
