/**
 * Operação de dados pontual — limpeza dos registros de teste do quiz Donodependência.
 *
 * Rota:
 *   GET /backend/v1/dono-quiz/purge/{token}
 *
 * Apaga TODOS os registros atuais de dono_quiz_participations (7 registros de teste
 * criados entre 03/11 e 06/11, listados e validados antes da exclusão). A coleção
 * fica com 0 registros para o início do uso com clientes reais.
 *
 * Uso único: liberada por token embutido no arquivo (rota efêmera). O arquivo será
 * removido logo após a execução, antes do commit — a rota não sobrevive ao início
 * do uso real.
 */

routerAdd('GET', '/backend/v1/dono-quiz/purge/{token}', function (e) {
  const expected = 'purge7f3k9x2mqd813r'
  const token = e.request.pathValue('token') || ''
  console.log('[dono-quiz-purge] chamada recebida token_len=' + token.length)
  if (token !== expected) {
    return e.json(403, { error: 'Acesso restrito' })
  }

  try {
    const records = $app.findRecordsByFilter('dono_quiz_participations', '', '-created', 500, 0)
    const apagados = []
    for (let i = 0; i < records.length; i++) {
      const r = records[i]
      apagados.push({
        id: r.getString('id'),
        created: r.getString('created'),
        email: r.getString('email'),
        contato: r.getString('contato'),
        indice: r.getInt('indice'),
      })
      $app.delete(r)
    }
    const restantes = $app.findRecordsByFilter('dono_quiz_participations', '', '-created', 500, 0)
    console.log('[dono-quiz-purge] apagados=' + apagados.length + ' restantes=' + restantes.length)
    return e.json(200, {
      apagados: apagados.length,
      detalhe: apagados,
      restantes: restantes.length,
    })
  } catch (err) {
    return e.json(500, {
      error: 'Falha ao limpar os registros: ' + (err && err.message ? err.message : String(err)),
    })
  }
})
