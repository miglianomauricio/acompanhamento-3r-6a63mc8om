/**
 * Purga one-shot das participações de teste do Quiz Donodependência.
 *
 * Contexto: o quiz foi validado com registros de teste (03–06/11/2026) e o
 * usuário pediu para zerar a coleção `dono_quiz_participations` antes do uso
 * com clientes reais. A tentativa anterior (rota efêmera + token via env var)
 * não funcionou neste runtime; esta versão NÃO depende de chamada externa,
 * token nem variável de ambiente: roda sozinha uma vez a cada bootstrap.
 *
 * Mecanismo: onBootstrap — no start da aplicação (inclui o reload após o
 * deploy do hook) apaga TODOS os registros da coleção cujo `created` seja
 * anterior ao CORTE fixado abaixo (2026-11-07 00:00 UTC). Registros criados
 * a partir do corte (participações reais) nunca são tocados — o filtro por
 * data torna este hook inócuo para qualquer dado futuro, podendo permanecer
 * no código sem risco.
 *
 * Restrições do runtime respeitadas: sem require(), sem código fora do
 * handler, sem leitura de campos json com record.get().
 */

onBootstrap(function (e) {
  e.next() // continua o bootstrap normal da aplicação

  var CUTOFF = '2026-11-07 00:00:00.000Z'
  try {
    var alvo = e.app
    var registros = alvo.findRecordsByFilter(
      'dono_quiz_participations',
      'created < "' + CUTOFF + '"',
      '',
      0,
      0,
    )
    if (!registros || registros.length === 0) {
      console.log('[dono-quiz-purge] nada a apagar (created < ' + CUTOFF + ')')
      return
    }
    var apagados = 0
    for (var i = 0; i < registros.length; i++) {
      try {
        alvo.delete(registros[i])
        apagados++
      } catch (delErr) {
        console.error(
          '[dono-quiz-purge] falha ao apagar ' +
            registros[i].id +
            ': ' +
            (delErr && delErr.message ? delErr.message : String(delErr)),
        )
      }
    }
    console.log(
      '[dono-quiz-purge] ' +
        apagados +
        ' registro(s) de teste apagado(s) (created < ' +
        CUTOFF +
        ')',
    )
  } catch (err) {
    // Nunca derrubar o bootstrap por causa da purga.
    console.error('[dono-quiz-purge] erro: ' + (err && err.message ? err.message : String(err)))
  }
})
