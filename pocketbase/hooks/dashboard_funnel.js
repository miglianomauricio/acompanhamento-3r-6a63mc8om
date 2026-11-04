/**
 * Dashboard inicial da Metanoia — contagens agregadas para toda a equipe.
 *
 * Rota:
 *   GET /backend/v1/dashboard/funnel → AUTENTICADO (equipe): totais do funil do quiz
 *   e número de clientes com vínculo ATIVO por programa (participant_programs.status='ativo').
 *
 * Só agregados (COUNT/SUM), nunca linhas. Participante/cliente não acessa.
 *
 * NOTA JSVM: cada callback roda em pool próprio — helpers são declarados DENTRO de cada rota.
 */

routerAdd('GET', '/backend/v1/dashboard/funnel', function (e) {
  const auth = e.auth
  if (!auth) return e.json(401, { error: 'Autenticação necessária' })
  const role = auth.getString('role')
  if (role === 'participante' || role === 'cliente') {
    return e.json(403, { error: 'Acesso restrito' })
  }

  try {
    // Funil do quiz: respondentes, preenchimento completo (WhatsApp + e-mail), solicitou retorno
    // (consentimento + WhatsApp — mesma base da lista de Leads).
    const funilRows = arrayOf(new DynamicModel({ total: 0, completo: 0, solicitou: 0 }))
    $app
      .db()
      .newQuery(
        'SELECT COUNT(*) AS total, ' +
          "COALESCE(SUM(CASE WHEN COALESCE(contato, '') <> '' AND COALESCE(email, '') <> '' THEN 1 ELSE 0 END), 0) AS completo, " +
          "COALESCE(SUM(CASE WHEN consentido = 1 AND COALESCE(contato, '') <> '' THEN 1 ELSE 0 END), 0) AS solicitou " +
          'FROM dono_quiz_participations',
      )
      .all(funilRows)
    const funil = funilRows.length > 0 ? funilRows[0] : { total: 0, completo: 0, solicitou: 0 }

    // Clientes distintos com vínculo ativo, por programa (fonte canônica: participant_programs).
    const progRows = arrayOf(new DynamicModel({ program_id: '', program_name: '', total: 0 }))
    $app
      .db()
      .newQuery(
        'SELECT pr.id AS program_id, pr.name AS program_name, COUNT(DISTINCT pp.participant_id) AS total ' +
          'FROM participant_programs pp JOIN programs pr ON pr.id = pp.program_id ' +
          "WHERE pp.status = 'ativo' GROUP BY pr.id, pr.name",
      )
      .all(progRows)
    const programas = []
    for (let i = 0; i < progRows.length; i++) {
      programas.push({
        id: progRows[i].program_id,
        nome: progRows[i].program_name,
        total: progRows[i].total,
      })
    }

    return e.json(200, {
      funil: {
        respondentes: funil.total,
        preenchimento_completo: funil.completo,
        solicitou_retorno: funil.solicitou,
      },
      programas: programas,
    })
  } catch (err) {
    return e.json(500, {
      error: 'Falha ao buscar o dashboard: ' + (err && err.message ? err.message : String(err)),
    })
  }
})
