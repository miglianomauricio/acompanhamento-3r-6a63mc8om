/// <reference path="../pb_data/types.d.ts" />
// TEMPORÁRIO (apagar após validação) — Fase 4: remove o registro órfão de teste
// "TESTE RUNTIME 0213" (id k8bfy7ulmko8458) e confirma a integridade dos dados
// legítimos (nenhum outro registro tocado).
//   GET /backend/v1/structured/tmp-v4-cleanup?gate=blc2-w9xT4kR7
// NÃO faz parte do app; arquivo deletado após a validação.

routerAdd('GET', '/backend/v1/structured/tmp-v4-cleanup', (e) => {
  var url = e.request.url
  if (url.indexOf('gate=blc2-w9xT4kR7') === -1) {
    return e.json(403, JSON.stringify({ error: 'gate invalido' }))
  }
  var out = {}
  try {
    var orphans = $app.findRecordsByFilter(
      'structured_applications',
      'title ~ "TESTE RUNTIME 0213"',
      'created',
      10,
      0,
    )
    var removed = []
    for (var i = 0; i < orphans.length; i++) {
      var r = orphans[i]
      removed.push({ id: r.id, title: r.getString('title'), status: r.getString('status') })
      $app.delete(r)
    }
    out.removed = removed

    // integridade: só deve sobrar a aplicação desta validação (a de teste, ainda)
    var all = $app.findRecordsByFilter('structured_applications', '', '-created', 50, 0)
    var restantes = []
    for (var j = 0; j < all.length; j++) {
      restantes.push({
        id: all[j].id,
        title: all[j].getString('title'),
        status: all[j].getString('status'),
      })
    }
    out.restantes = restantes
    console.log('[tmp-v4] ' + JSON.stringify(out))
    return e.json(200, JSON.stringify(out))
  } catch (err) {
    console.log('[tmp-v4][erro] ' + String(err) + ' out=' + JSON.stringify(out))
    return e.json(500, JSON.stringify({ error: String(err), out: out }))
  }
})
