/**
 * perfil_metanoia_atribuicao.js — Gestão dos Perfis Metanoia (Bloco 3.4d,
 * Master-only).
 *
 * Mesmo padrão dos hooks memoria_eventos_guard.js / universo_vinculos.js:
 * não-Master é negado ANTES de qualquer leitura ou gravação.
 *
 *   GET /backend/v1/pessoas/perfil-atribuicao/{participant_id}
 *     → 401 sem sessão; 403 não-Master; 404 pessoa inexistente;
 *       200 os 13 perfis oficiais + o histórico de atribuições da pessoa.
 *
 *   POST /backend/v1/pessoas/perfil-atribuicao
 *     Body: participant_id, profile_id, assignment_type ('importado' |
 *     'reconhecido'), assignment_date ('YYYY-MM-DD'), assignment_origin,
 *     notes (opcional).
 *     → 401 sem sessão; 403 não-Master; 400 validação/duplicidade;
 *       404 pessoa inexistente; 200 atribuição gravada.
 *
 * Consistência (sem gravação parcial): UM registro em profile_assignments +
 * atualização de participants.metanoia_profile_id. Se a atualização da ficha
 * falhar, a atribuição recém-criada é removida antes de responder — nada
 * fica gravado pela metade. O histórico anterior NUNCA é sobrescrito nem
 * apagado (somente inclusão). Duplicidade: recusada quando o perfil escolhido
 * já é o perfil vigente da pessoa (mesmo participante + mesmo perfil).
 *
 * A gravação é via $app direto (nenhum evento Request dispara — o hook
 * permanente metanoia_profile_assignment.js NÃO cria registro duplicado).
 * Restrições respeitadas: nenhuma participação educativa é concluída, nenhuma
 * equivalência programa⇄perfil é presumida, nenhum perfil é criado, nenhuma
 * migração, nenhum registro real alterado nesta implementação. AUTHZ_ENABLED
 * permanece false.
 */

routerAdd(
  'GET',
  '/backend/v1/pessoas/perfil-atribuicao/{id}',
  (e) => {
    const auth = e.auth
    if (!auth) return e.json(401, { error: 'Autenticação necessária' })
    if ((auth.getString('role') || '') !== 'admin') {
      return e.json(403, { error: 'Acesso restrito ao Master' })
    }

    try {
      const id = e.request.pathValue('id') || ''
      let p
      try {
        p = $app.findRecordById('participants', id)
      } catch (err) {
        return e.json(404, { error: 'Pessoa não encontrada' })
      }

      // Os 13 perfis oficiais (somente ativos — nenhum perfil é criado aqui).
      const perfis = []
      const perfilRegs = $app.findRecordsByFilter(
        'metanoia_profiles',
        'active = true',
        'name',
        0,
        0,
      )
      for (const pr of perfilRegs) {
        perfis.push({
          id: pr.id,
          name: pr.getString('name'),
          description: pr.getString('description'),
        })
      }

      // Histórico de atribuições da pessoa (inclusão somente — nunca alterado).
      const historico = []
      try {
        const regs = $app.findRecordsByFilter(
          'profile_assignments',
          'participant_id = "' + id.replace(/"/g, '') + '"',
          '-assignment_date',
          0,
          0,
        )
        for (const a of regs) {
          const pid = a.getString('profile_id')
          let nome = ''
          let tipo = ''
          let data = a.getString('assignment_date')
          let origem = a.getString('assignment_origin')
          let notas = a.getString('notes')
          let porId = a.getString('assigned_by')
          let porNome = ''
          let criado = a.getString('created')
          if (pid) {
            try {
              const pr = $app.findRecordById('metanoia_profiles', pid)
              nome = pr.getString('name')
            } catch (err) {
              console.log('perfil_metanoia_atribuicao: perfil do histórico indisponível: ' + err)
            }
          }
          if (porId) {
            try {
              const u = $app.findRecordById('users', porId)
              porNome = u.getString('name')
            } catch (err) {
              console.log('perfil_metanoia_atribuicao: autor do histórico indisponível: ' + err)
            }
          }
          if (data.length >= 10) data = data.slice(0, 10)
          if (tipo === '') tipo = a.getString('assignment_type')
          historico.push({
            id: a.id,
            perfil_id: pid,
            perfil_nome: nome,
            assignment_type: tipo,
            assignment_date: data,
            assignment_origin: origem,
            notes: notas,
            assigned_by_id: porId,
            assigned_by_nome: porNome,
            created: criado,
          })
        }
      } catch (err) {
        console.log('perfil_metanoia_atribuicao: histórico indisponível: ' + err)
      }

      return e.json(200, { perfis: perfis, historico: historico })
    } catch (err) {
      return e.json(500, {
        error:
          'Falha ao obter os perfis oficiais: ' + (err && err.message ? err.message : String(err)),
      })
    }
  },
  $apis.requireAuth(),
)

routerAdd(
  'POST',
  '/backend/v1/pessoas/perfil-atribuicao',
  (e) => {
    // Guarda: 401 sem sessão, 403 não-Master — ANTES de qualquer leitura.
    const auth = e.auth
    if (!auth) return e.json(401, { error: 'Autenticação necessária' })
    if ((auth.getString('role') || '') !== 'admin') {
      return e.json(403, { error: 'Somente o Master pode atribuir perfis Metanoia' })
    }

    try {
      const body = e.requestInfo().body || {}
      const participantId = String(body.participant_id || '')
      const profileId = String(body.profile_id || '')
      const tipo = String(body.assignment_type || '')
      const data = String(body.assignment_date || '')
      const origem = String(body.assignment_origin || '').trim()
      const notes = String(body.notes || '')

      if (participantId === '' || profileId === '') {
        return e.json(400, { error: 'Pessoa e perfil são obrigatórios.' })
      }
      if (tipo !== 'importado' && tipo !== 'reconhecido') {
        return e.json(400, {
          error: "Tipo de atribuição inválido: use 'importado' ou 'reconhecido'.",
        })
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) {
        return e.json(400, { error: 'Informe a data real da conquista (AAAA-MM-DD).' })
      }
      if (origem === '') {
        return e.json(400, { error: 'Informe a origem da atribuição.' })
      }

      // ── Pessoa existe? ──
      let p
      try {
        p = $app.findRecordById('participants', participantId)
      } catch (err) {
        return e.json(404, { error: 'Pessoa não encontrada' })
      }

      // ── Perfil oficial existe e está ativo? (nenhum perfil é criado aqui) ──
      let perfil
      try {
        perfil = $app.findRecordById('metanoia_profiles', profileId)
      } catch (err) {
        return e.json(400, { error: 'Perfil Metanoia inexistente.' })
      }
      if (!perfil.getBool('active')) {
        return e.json(400, { error: 'Perfil Metanoia inativo — não pode ser atribuído.' })
      }

      // ── Duplicidade: o perfil escolhido já é o vigente da pessoa ──
      const vigente = p.getString('metanoia_profile_id') || ''
      if (vigente === profileId) {
        return e.json(400, {
          error:
            'Este perfil já é o perfil vigente desta pessoa. O histórico não é regravado: consulte a data de atribuição vigente na própria atribuição registrada.',
        })
      }

      // ── 1. Registro do histórico em profile_assignments ──
      const assignment = new Record($app.findCollectionByNameOrId('profile_assignments'))
      assignment.set('participant_id', participantId)
      assignment.set('profile_id', profileId)
      assignment.set('assignment_type', tipo)
      assignment.set('assignment_date', data + ' 00:00:00.000Z')
      assignment.set('assignment_origin', origem)
      assignment.set('assigned_by', auth.id)
      if (notes !== '') assignment.set('notes', notes)
      try {
        $app.save(assignment)
      } catch (err) {
        return e.json(400, {
          error:
            'Não foi possível registrar a atribuição: ' +
            (err && err.message ? err.message : String(err)),
        })
      }

      // ── 2. Atualização atômica do perfil vigente na ficha ──
      const anteriorVigente = p.getString('metanoia_profile_id') || ''
      try {
        p.set('metanoia_profile_id', profileId)
        $app.save(p)
      } catch (err) {
        // Desfaz a parte gravada — nada fica pela metade.
        try {
          $app.delete(assignment)
        } catch (err3) {
          console.log('perfil_metanoia_atribuicao: falha ao desfazer atribuição parcial: ' + err3)
        }
        return e.json(500, {
          error:
            'A ficha da pessoa não pôde ser atualizada — a atribuição NÃO foi gravada. Tente novamente.',
        })
      }

      console.log(
        '[perfil_metanoia_atribuicao] ' +
          participantId +
          ': ' +
          anteriorVigente +
          ' -> ' +
          profileId +
          ' (' +
          tipo +
          ')',
      )

      return e.json(200, {
        atribuicao: {
          id: assignment.id,
          perfil_id: profileId,
          perfil_nome: perfil.getString('name'),
          assignment_type: tipo,
          assignment_date: data,
          assignment_origin: origem,
          notes: notes,
          assigned_by_id: auth.id,
          assigned_by_nome: auth.getString('name'),
          created: assignment.getString('created'),
        },
        perfil: {
          id: perfil.id,
          name: perfil.getString('name'),
          description: perfil.getString('description'),
        },
      })
    } catch (err) {
      return e.json(500, {
        error:
          'Falha ao atribuir o perfil Metanoia: ' +
          (err && err.message ? err.message : String(err)),
      })
    }
  },
  $apis.requireAuth(),
)

// ── Guarda de coleção: profile_assignments é Master-only em TODA leitura e
//    gravação vinda da API de registros (complementa as API rules). ──
onRecordsListRequest((e) => {
  const auth = e.auth
  if (!auth) return e.json(401, { error: 'Autenticação necessária' })
  if ((auth.getString('role') || '') !== 'admin') {
    return e.json(403, { error: 'Acesso restrito ao Master' })
  }
  return e.next()
}, 'profile_assignments')

onRecordViewRequest((e) => {
  const auth = e.auth
  if (!auth) return e.json(401, { error: 'Autenticação necessária' })
  if ((auth.getString('role') || '') !== 'admin') {
    return e.json(403, { error: 'Acesso restrito ao Master' })
  }
  return e.next()
}, 'profile_assignments')

onRecordCreateRequest((e) => {
  const auth = e.auth
  if (!auth) return e.json(401, { error: 'Autenticação necessária' })
  if ((auth.getString('role') || '') !== 'admin') {
    return e.json(403, { error: 'Somente o Master pode atribuir perfis Metanoia' })
  }
  return e.next()
}, 'profile_assignments')

onRecordUpdateRequest((e) => {
  const auth = e.auth
  if (!auth) return e.json(401, { error: 'Autenticação necessária' })
  if ((auth.getString('role') || '') !== 'admin') {
    return e.json(403, { error: 'Somente o Master pode alterar atribuições de perfil' })
  }
  return e.next()
}, 'profile_assignments')

onRecordDeleteRequest((e) => {
  const auth = e.auth
  if (!auth) return e.json(401, { error: 'Autenticação necessária' })
  if ((auth.getString('role') || '') !== 'admin') {
    return e.json(403, { error: 'Somente o Master pode remover atribuições de perfil' })
  }
  return e.next()
}, 'profile_assignments')

// ── Guarda de coleção: metanoia_profile_id em participants só muda pelo
//    Master. Escritas de educadores (fichas, cadastro) seguem permitidas
//    quando NÃO tocam o perfil. ──
onRecordCreateRequest((e) => {
  const auth = e.auth
  if (!auth) return e.json(401, { error: 'Autenticação necessária' })
  if (
    (auth.getString('role') || '') !== 'admin' &&
    (e.record.getString('metanoia_profile_id') || '') !== ''
  ) {
    return e.json(403, {
      error: 'Somente o Master pode definir o perfil Metanoia de uma pessoa',
    })
  }
  return e.next()
}, 'participants')

onRecordUpdateRequest((e) => {
  const auth = e.auth
  if (!auth) return e.json(401, { error: 'Autenticação necessária' })
  if ((auth.getString('role') || '') !== 'admin') {
    const novo = e.record.getString('metanoia_profile_id') || ''
    const anterior = e.record.original().getString('metanoia_profile_id') || ''
    if (novo !== anterior) {
      return e.json(403, {
        error: 'Somente o Master pode alterar o perfil Metanoia de uma pessoa',
      })
    }
  }
  return e.next()
}, 'participants')
