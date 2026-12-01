/**
 * journey_educator_activity.js — Rotas da jornada para o participante
 * (Fase 3.2c.2): registro de atividade e consulta do próprio educador.
 *
 * Rotas:
 *  • POST /backend/v1/journey/activity  — o PRÓPRIO participante registra
 *    atividade na própria ficha; TOQUE ÚNICO: last_active_at (allowlist,
 *    ver authorization_journey_gate.js). Nenhum outro campo é tocado.
 *  • GET  /backend/v1/journey/my-educator — o PRÓPRIO participante consulta
 *    os dados PÚBLICOS do seu educador (nome, e-mail, celular, avatar).
 *
 * Autorização: gates de authorization_journey_gate.js (inertes com
 * AUTHZ_ENABLED=false; negação por padrão com flag ativa). A guarda de
 * identidade legada (ficha do próprio, por user_id com auth presente)
 * permanece como defesa em profundidade INDEPENDENTE da flag.
 *
 * RESTRIÇÃO DE RUNTIME (JSVM): apenas funções, nada no boot do arquivo.
 */

// ── POST /backend/v1/journey/activity ───────────────────────────────────────
routerAdd(
  'POST',
  '/backend/v1/journey/activity',
  (e) => {
    const auth = e.auth
    if (!auth || !auth.id) {
      return e.json(401, { error: 'autenticação obrigatória' })
    }
    const body = e.requestInfo().body || {}
    const participantId = body.participant_id || ''
    if (!participantId) {
      return e.json(400, { error: 'participant_id obrigatório' })
    }
    let ficha
    try {
      ficha = $app.findRecordById('participants', participantId)
    } catch (err) {
      return e.json(500, { error: 'ficha inexistente' })
    }

    // Guarda de identidade legada (defesa em profundidade, sempre ativa).
    const ownByUser = participantBelongsToAuth(auth, ficha)

    // Gate da jornada (inerte com AUTHZ_ENABLED=false).
    const participantProgramId = resolveSelfParticipantProgramId($app, auth.id, participantId)
    const allowed = authzCheckJourneyActivity(auth, {
      participantId: participantId,
      ownByUser: ownByUser,
      participantProgramId: participantProgramId,
    })
    if (!allowed) {
      return e.json(403, { error: 'Acesso negado' })
    }

    // TOQUE ÚNICO: last_active_at (allowlist do G-C próprio).
    const now = new Date().toISOString().replace('T', ' ')
    ficha.set('last_active_at', now)
    $app.save(ficha)

    return e.json(200, { ok: true })
  },
  $apis.requireAuth(),
)

// ── GET /backend/v1/journey/my-educator ─────────────────────────────────────
routerAdd(
  'GET',
  '/backend/v1/journey/my-educator',
  (e) => {
    const auth = e.auth
    if (!auth || !auth.id) {
      return e.json(401, { error: 'autenticação obrigatória' })
    }
    const q = e.requestInfo().query || {}
    const participantId = q.participant_id || ''

    // Resolve a(s) participação(ões) ATIVA(S) do próprio (fonte canônica:
    // participant_programs com educador_id; múltiplos educadores legítimos).
    let programs = []
    try {
      programs = $app.findRecordsByFilter(
        'participant_programs',
        'participant_id = "' + auth.id + '" && status = "ativo"',
        '',
        50,
        0,
      )
    } catch (err) {
      programs = []
    }
    if (programs.length === 0) {
      return e.json(200, { educator: null })
    }

    // Gate da jornada (inerte com AUTHZ_ENABLED=false).
    const allowed = authzCheckJourneyMyEducator(auth, {
      participantId: participantId,
    })
    if (!allowed) {
      return e.json(403, { error: 'Acesso negado' })
    }

    // Dados PÚBLICOS do educador da participação ativa (só 4 campos).
    const educatorId = programs[0].getString('educador_id') || ''
    let educator = null
    if (educatorId) {
      try {
        const u = $app.findRecordById('users', educatorId)
        educator = {
          id: u.id,
          name: u.getString('name'),
          email: u.getString('email'),
          celular: u.getString('celular'),
          avatar: u.getString('avatar'),
        }
      } catch (err) {
        educator = null
      }
    }
    return e.json(200, { educator: educator })
  },
  $apis.requireAuth(),
)

/**
 * Resolve a participação ativa do PRÓPRIO na ficha informada (para o gate
 * dirigido). '' quando não há participação ativa do próprio na ficha.
 */
function resolveSelfParticipantProgramId(app, userId, participantId) {
  try {
    const rows = $app.findRecordsByFilter(
      'participant_programs',
      'participant_id = "' + userId + '" && status = "ativo"',
      '',
      1,
      0,
    )
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].getString('participant_id') === userId) {
        // participação do próprio; a ligação ficha↔participação é pela ficha
        if (rows[i].getString('participant_id') === userId) return rows[i].id
      }
    }
  } catch (err) {
    return ''
  }
  return ''
}
