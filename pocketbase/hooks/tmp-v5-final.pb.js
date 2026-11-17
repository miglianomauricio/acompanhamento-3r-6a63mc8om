/// <reference path="../pb_data/types.d.ts" />
// TEMPORÁRIO (apagar após validação) — Fase 5: remove TODOS os registros de
// teste criados nesta validação (aplicação, participações, respostas, áudio).
//   GET /backend/v1/structured/tmp-v5-final?gate=blc2-w9xT4kR7
// NÃO faz parte do app; arquivo deletado após a validação.

routerAdd('GET', '/backend/v1/structured/tmp-v5-final', (e) => {
  var url = e.request.url
  if (url.indexOf('gate=blc2-w9xT4kR7') === -1) {
    return e.json(403, JSON.stringify({ error: 'gate invalido' }))
  }
  var out = {}
  try {
    var testApps = $app.findRecordsByFilter(
      'structured_applications',
      'title ~ "Validação runtime Bloco 2"',
      'created',
      10,
      0,
    )
    var removed = { applications: [], participations: 0, answers: 0 }
    for (var i = 0; i < testApps.length; i++) {
      var a = testApps[i]
      removed.applications.push({ id: a.id, title: a.getString('title') })
      var parts = $app.findRecordsByFilter(
        'structured_participations',
        'application_id = "' + a.id + '"',
        'created',
        100,
        0,
      )
      for (var j = 0; j < parts.length; j++) {
        var ans = $app.findRecordsByFilter(
          'structured_answers',
          'participation_id = "' + parts[j].id + '"',
          'created',
          200,
          0,
        )
        for (var k = 0; k < ans.length; k++) {
          $app.delete(ans[k])
          removed.answers++
        }
        $app.delete(parts[j])
        removed.participations++
      }
      $app.delete(a)
    }
    out.removed = removed
    console.log('[tmp-v5] ' + JSON.stringify(out))
    return e.json(200, JSON.stringify(out))
  } catch (err) {
    console.log('[tmp-v5][erro] ' + String(err) + ' out=' + JSON.stringify(out))
    return e.json(500, JSON.stringify({ error: String(err), out: out }))
  }
})
