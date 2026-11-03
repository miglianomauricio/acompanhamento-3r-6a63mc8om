/**
 * Quiz público Donodependência — fonte autoritativa de pontuação.
 *
 * Rotas:
 *   POST /backend/v1/dono-quiz/start   → cria (ou reusa) a participação da sessão, status 'iniciada'
 *   POST /backend/v1/dono-quiz/finish  → valida respostas, calcula pontuação, marca 'concluida'
 *   POST /backend/v1/dono-quiz/contact → grava contato + consentimento (idempotente por session_token)
 *   GET  /backend/v1/dono-quiz/leads   → AUTENTICADO: lista de quem consentiu + estatísticas completas
 *   POST /backend/v1/dono-quiz/leads/{id}/status → AUTENTICADO: status de relacionamento editável
 *
 * Privacidade (decisão de produto):
 *  - dado completo anônimo (com ou sem contato) → estatísticas/pesquisa
 *  - contato apenas de quem consentiu → painel "Leads"
 * A página pública NUNCA fala com o banco: tudo via estas rotas.
 * Pontuação calculada SOMENTE no servidor (fonte autoritativa).
 *
 * Instrumento fechado (9 afirmativas, todas DIRETAS — concordar = mais
 * donodependência). 3 dimensões, 3 itens cada. Soma por dimensão: 3–18.
 * Destaque = maior pontuação; empate = todas as empatadas.
 *
 * NOTA JSVM: cada callback roda em pool próprio — helpers são declarados DENTRO de cada rota.
 */

routerAdd('POST', '/backend/v1/dono-quiz/start', function (e) {
  function isUtmParam(v, maxLen) {
    return typeof v === 'string' && v.length <= maxLen
  }

  const body = e.requestInfo().body || {}
  const sessionToken = typeof body.session_token === 'string' ? body.session_token.trim() : ''
  if (!sessionToken || sessionToken.length < 8 || sessionToken.length > 64) {
    return e.badRequestError('session_token inválido')
  }

  const utmSource = isUtmParam(body.utm_source, 100) ? body.utm_source : ''
  const utmMedium = isUtmParam(body.utm_medium, 100) ? body.utm_medium : ''
  const utmCampaign = isUtmParam(body.utm_campaign, 120) ? body.utm_campaign : ''

  try {
    var existing = $app.findFirstRecordByFilter(
      'dono_quiz_participations',
      'session_token = "' + sessionToken + '"',
    )
    // Idempotência: devolve a participação já criada para esta sessão
    return e.json(200, { id: existing.id, status: existing.getString('status') })
  } catch (_) {
    // Não existe ainda — cria abaixo
  }

  try {
    const col = $app.findCollectionByNameOrId('dono_quiz_participations')
    const rec = new Record(col)
    rec.set('status', 'iniciada')
    rec.set('session_token', sessionToken)
    rec.set('utm_source', utmSource)
    rec.set('utm_medium', utmMedium)
    rec.set('utm_campaign', utmCampaign)
    $app.save(rec)
    return e.json(200, { id: rec.id, status: rec.getString('status') })
  } catch (err) {
    // Corrida de duas chamadas simultâneas com o mesmo token: o índice único garante um registro.
    // Procura novamente e devolve o existente.
    try {
      var dup = $app.findFirstRecordByFilter(
        'dono_quiz_participations',
        'session_token = "' + sessionToken + '"',
      )
      return e.json(200, { id: dup.id, status: dup.getString('status') })
    } catch (_) {
      return e.json(500, {
        error:
          'Falha ao iniciar a participação: ' + (err && err.message ? err.message : String(err)),
      })
    }
  }
})

routerAdd('POST', '/backend/v1/dono-quiz/finish', function (e) {
  // Instrumento fechado: mesmas 3 dimensões (3 itens cada), TODAS DIRETAS.
  // 1 Desatenção, 2 Desalinhamento, 3 Desesperança,
  // 4 Desatenção, 5 Desalinhamento, 6 Desesperança,
  // 7 Desatenção, 8 Desalinhamento, 9 Desesperança
  var DONO_QUIZ_ITEMS = [
    { n: 1, dimensao: 'desatencao' },
    { n: 2, dimensao: 'desalinhamento' },
    { n: 3, dimensao: 'desesperanca' },
    { n: 4, dimensao: 'desatencao' },
    { n: 5, dimensao: 'desalinhamento' },
    { n: 6, dimensao: 'desesperanca' },
    { n: 7, dimensao: 'desatencao' },
    { n: 8, dimensao: 'desalinhamento' },
    { n: 9, dimensao: 'desesperanca' },
  ]

  const body = e.requestInfo().body || {}
  const sessionToken = typeof body.session_token === 'string' ? body.session_token.trim() : ''
  const respostas = body.respostas

  if (!sessionToken || sessionToken.length < 8 || sessionToken.length > 64) {
    return e.badRequestError('session_token inválido')
  }
  if (!Array.isArray(respostas) || respostas.length !== 9) {
    return e.badRequestError('São necessárias exatamente 9 respostas')
  }
  for (var i = 0; i < respostas.length; i++) {
    var v = respostas[i]
    if (typeof v !== 'number' || Math.floor(v) !== v || v < 1 || v > 6) {
      return e.badRequestError('Resposta inválida na afirmativa ' + (i + 1))
    }
  }

  // Pontuação: todas as afirmativas são diretas → pontos = valor (1–6).
  // Soma por dimensão: 3–18.
  var scores = { desatencao: 0, desalinhamento: 0, desesperanca: 0 }
  var answered = []
  for (var j = 0; j < DONO_QUIZ_ITEMS.length; j++) {
    scores[DONO_QUIZ_ITEMS[j].dimensao] += respostas[j]
    answered.push(respostas[j])
  }

  // Destaque = maior pontuação; EMPATE = todas as empatadas
  var maxScore = Math.max(scores.desatencao, scores.desalinhamento, scores.desesperanca)
  var destaque = []
  var dims = ['desatencao', 'desalinhamento', 'desesperanca']
  for (var d = 0; d < dims.length; d++) {
    if (scores[dims[d]] === maxScore) destaque.push(dims[d])
  }

  try {
    var rec
    try {
      rec = $app.findFirstRecordByFilter(
        'dono_quiz_participations',
        'session_token = "' + sessionToken + '"',
      )
    } catch (_) {
      // Sessão sem /start (usuário pulou direto para o fim): cria o registro aqui
      const col = $app.findCollectionByNameOrId('dono_quiz_participations')
      rec = new Record(col)
      rec.set('session_token', sessionToken)
    }

    rec.set('status', 'concluida')
    rec.set('respostas', JSON.stringify(answered))
    rec.set('desatencao', scores.desatencao)
    rec.set('desalinhamento', scores.desalinhamento)
    rec.set('desesperanca', scores.desesperanca)
    rec.set('dimensoes_destaque', destaque)
    $app.save(rec)

    // Normalização opcional 0–100: ((soma − 3) / 15) × 100 — informativa no resultado
    var norm = {
      desatencao: Math.round(((scores.desatencao - 3) / 15) * 100),
      desalinhamento: Math.round(((scores.desalinhamento - 3) / 15) * 100),
      desesperanca: Math.round(((scores.desesperanca - 3) / 15) * 100),
    }

    return e.json(200, {
      id: rec.id,
      desatencao: scores.desatencao,
      desalinhamento: scores.desalinhamento,
      desesperanca: scores.desesperanca,
      dimensoes_destaque: destaque,
      normalizado: norm,
    })
  } catch (err) {
    return e.json(500, {
      error: 'Falha ao registrar a conclusão: ' + (err && err.message ? err.message : String(err)),
    })
  }
})

routerAdd('POST', '/backend/v1/dono-quiz/contact', function (e) {
  function isEmail(v) {
    if (typeof v !== 'string' || v.length > 120) return false
    var re = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
    return re.test(v)
  }

  // WhatsApp: 10–11 dígitos com DDD (padrão BR), aceitando +55, espaços, traços e parênteses
  function normalizeWhatsapp(v) {
    if (typeof v !== 'string') return ''
    var digits = v.replace(/\D/g, '')
    if (digits.length === 13 && digits.indexOf('55') === 0) digits = digits.slice(2)
    if (digits.length < 10 || digits.length > 11) return ''
    return digits
  }

  // Envio transacional da conclusão do Índice ao e-mail informado.
  // Textos espelham DONO_QUIZ_DEVOLUTIVAS / DONO_QUIZ_RESULT_* de src/services/dono-quiz.ts
  // (manter sincronizados). Lança erro em caso de falha — quem chama registra em log.
  function enviarConclusaoPorEmail(rec, destino) {
    var DEVOLUTIVAS = {
      desatencao: {
        label: 'Desatenção',
        devolutiva:
          'Talvez existam sinais importantes dos clientes, da equipe ou do próprio negócio que não estejam recebendo a atenção necessária.',
        pergunta:
          'O que você pode estar deixando de perceber enquanto está ocupado resolvendo tudo?',
      },
      desalinhamento: {
        label: 'Desalinhamento',
        devolutiva:
          'Talvez decisões, informações e responsabilidades estejam concentradas demais em você, dificultando a autonomia da equipe.',
        pergunta:
          'Quantas decisões ainda precisam passar por você para que o negócio continue funcionando?',
      },
      desesperanca: {
        label: 'Desesperança',
        devolutiva:
          'Talvez as dificuldades estejam reduzindo sua confiança na capacidade de outras pessoas encontrarem soluções e sustentarem resultados.',
        pergunta:
          'O que sua equipe poderia aprender a resolver se você não precisasse intervir tão rapidamente?',
      },
    }
    var TITULO = 'O que pode estar alimentando a Donodependência?'
    var INTRO =
      'Suas respostas oferecem algumas pistas sobre comportamentos que podem estar influenciando a autonomia da sua equipe e o desenvolvimento do seu negócio.'
    var DISCLAIMER =
      'Esta é uma experiência inicial de autopercepção, não um diagnóstico conclusivo.'
    var ORDEM = ['desatencao', 'desalinhamento', 'desesperanca']

    if (rec.getString('status') !== 'concluida') return 'quiz_nao_concluido'

    var scores = {
      desatencao: rec.getInt('desatencao'),
      desalinhamento: rec.getInt('desalinhamento'),
      desesperanca: rec.getInt('desesperanca'),
    }
    var destaque = rec.getStringSlice('dimensoes_destaque') || []
    var norm = {}
    for (var k = 0; k < ORDEM.length; k++) {
      norm[ORDEM[k]] = Math.round(((scores[ORDEM[k]] - 3) / 15) * 100)
    }

    var linhasIndice = ''
    var blocosDevolutiva = ''
    var textoIndice = ''
    var textoDevolutiva = ''
    for (var i = 0; i < ORDEM.length; i++) {
      var dim = ORDEM[i]
      var info = DEVOLUTIVAS[dim]
      linhasIndice +=
        '<tr><td style="padding:8px 0;color:#44403c;font-size:15px;">' +
        info.label +
        '</td><td style="padding:8px 0;text-align:right;color:#1c1917;font-size:15px;font-weight:bold;">' +
        norm[dim] +
        '/100</td></tr>'
      textoIndice += '- ' + info.label + ': ' + norm[dim] + '/100\n'
    }
    for (var j = 0; j < ORDEM.length; j++) {
      var d = ORDEM[j]
      if (destaque.indexOf(d) === -1) continue
      var inf = DEVOLUTIVAS[d]
      blocosDevolutiva +=
        '<div style="border:1px solid #e7e5e4;border-radius:12px;padding:18px;margin-top:14px;">' +
        '<p style="margin:0 0 8px;font-size:12px;font-weight:bold;letter-spacing:2px;text-transform:uppercase;color:#7c3aed;">' +
        inf.label +
        ' (' +
        norm[d] +
        '/100)</p>' +
        '<p style="margin:0;font-size:15px;line-height:1.6;color:#44403c;">' +
        inf.devolutiva +
        '</p>' +
        '<p style="margin:12px 0 0;font-size:15px;line-height:1.6;font-weight:bold;color:#1c1917;">' +
        inf.pergunta +
        '</p></div>'
      textoDevolutiva +=
        '\n' + inf.label + ' (' + norm[d] + '/100)\n' + inf.devolutiva + '\n' + inf.pergunta + '\n'
    }

    var html =
      '<!DOCTYPE html><html><body style="margin:0;padding:0;background:#fafaf9;font-family:Arial,Helvetica,sans-serif;">' +
      '<div style="max-width:560px;margin:0 auto;padding:24px 16px;">' +
      '<p style="margin:0 0 6px;font-size:12px;font-weight:bold;letter-spacing:2px;text-transform:uppercase;color:#7c3aed;">Índice de Donodependência</p>' +
      '<h1 style="margin:0 0 14px;font-size:24px;line-height:1.3;color:#1c1917;">' +
      TITULO +
      '</h1>' +
      '<p style="margin:0;font-size:15px;line-height:1.6;color:#44403c;">' +
      INTRO +
      '</p>' +
      '<table style="width:100%;border-collapse:collapse;margin-top:20px;border-top:1px solid #e7e5e4;border-bottom:1px solid #e7e5e4;">' +
      linhasIndice +
      '</table>' +
      blocosDevolutiva +
      '<p style="margin:20px 0 0;font-size:13px;font-style:italic;line-height:1.6;color:#78716c;">' +
      DISCLAIMER +
      '</p>' +
      '<p style="margin:28px 0 0;font-size:12px;color:#a8a29e;">metanoia · Jornadas de Desenvolvimento</p>' +
      '</div></body></html>'

    var texto =
      TITULO +
      '\n\n' +
      INTRO +
      '\n\n' +
      'Índice por dimensão:\n' +
      textoIndice +
      textoDevolutiva +
      '\n' +
      DISCLAIMER +
      '\n\nmetanoia · Jornadas de Desenvolvimento'

    var message = new MailerMessage({
      from: { address: 'metanoia@metanoia.com.br', name: 'metanoia' },
      to: [{ address: destino }],
      subject: 'Sua conclusão do Índice de Donodependência',
      html: html,
      text: texto,
    })
    $app.newMailClient().send(message)
    return 'enviado'
  }

  const body = e.requestInfo().body || {}
  const sessionToken = typeof body.session_token === 'string' ? body.session_token.trim() : ''
  const canal = body.canal
  const contato = typeof body.contato === 'string' ? body.contato.trim() : ''
  const email = typeof body.email === 'string' ? body.email.trim() : ''
  const consentiu = body.consentimento === true

  if (!sessionToken || sessionToken.length < 8 || sessionToken.length > 64) {
    return e.badRequestError('session_token inválido')
  }
  if (canal !== 'whatsapp') {
    return e.badRequestError('Canal de contato inválido')
  }
  if (!contato) {
    return e.badRequestError('Informe o contato')
  }
  if (email && !isEmail(email)) {
    return e.badRequestError('E-mail inválido')
  }

  var digits = normalizeWhatsapp(contato)
  if (!digits) return e.badRequestError('Número de WhatsApp inválido')

  if (!consentiu) {
    return e.badRequestError('Consentimento obrigatório para registrar o contato')
  }

  try {
    var rec
    try {
      rec = $app.findFirstRecordByFilter(
        'dono_quiz_participations',
        'session_token = "' + sessionToken + '"',
      )
    } catch (_) {
      return e.notFoundError('Participação não encontrada')
    }

    // Idempotência: já informou contato antes → devolve sucesso sem duplicar
    if (rec.getBool('consentido') && rec.getString('contato')) {
      return e.json(200, { ok: true, id: rec.id, ja_enviado: true })
    }

    rec.set('canal_contato', canal)
    rec.set('contato', digits)
    rec.set('email', email)
    rec.set('consentido', true)
    rec.set('data_consentimento', new Date().toISOString())
    $app.save(rec)

    // Devolutiva por e-mail: falha NÃO quebra o fluxo do participante (lead já gravado).
    // Resultado registrado em log (aba "hooks"/"emails" do painel).
    var envioEmail = 'nao_solicitado'
    if (email) {
      try {
        envioEmail = enviarConclusaoPorEmail(rec, email)
        console.log('[dono-quiz] envio de conclusão ' + envioEmail + ' participacao=' + rec.id)
      } catch (mailErr) {
        envioEmail = 'falhou'
        console.error(
          '[dono-quiz] falha no envio de conclusão por e-mail participacao=' +
            rec.id +
            ': ' +
            (mailErr && mailErr.message ? mailErr.message : String(mailErr)),
        )
      }
    }
    return e.json(200, { ok: true, id: rec.id, email_conclusao: envioEmail })
  } catch (err) {
    return e.json(500, {
      error: 'Falha ao registrar o contato: ' + (err && err.message ? err.message : String(err)),
    })
  }
})

routerAdd('GET', '/backend/v1/dono-quiz/leads', function (e) {
  const auth = e.auth
  if (!auth) return e.unauthorizedError('Autenticação necessária')
  const role = auth.getString('role')
  if (role !== 'admin' && role !== 'educador') {
    return e.forbiddenError('Acesso restrito')
  }

  var leads = []
  var stats = {
    total_participacoes: 0,
    iniciadas: 0,
    concluidas: 0,
    taxa_conclusao: 0,
    contatos_consentidos: 0,
    contatos_com_email: 0,
    dimensoes_destaque: { desatencao: 0, desalinhamento: 0, desesperanca: 0 },
    medias_dimensoes: { desatencao: null, desalinhamento: null, desesperanca: null },
    utm: [],
    evolucao: [],
  }

  try {
    var all = $app.findRecordsByFilter('dono_quiz_participations', '', '-created', 0, 0)
    stats.total_participacoes = all.length

    var sumDes = 0
    var sumAli = 0
    var sumEsp = 0
    var concluidas = 0
    var utmMap = {}
    var monthMap = {}

    for (var i = 0; i < all.length; i++) {
      var r = all[i]
      var st = r.getString('status')
      if (st === 'iniciada') stats.iniciadas++
      if (st === 'concluida') {
        stats.concluidas++
        concluidas++
        sumDes += r.getInt('desatencao')
        sumAli += r.getInt('desalinhamento')
        sumEsp += r.getInt('desesperanca')
        var dest = r.getStringSlice('dimensoes_destaque') || []
        for (var d = 0; d < dest.length; d++) {
          if (stats.dimensoes_destaque[dest[d]] !== undefined) stats.dimensoes_destaque[dest[d]]++
        }
      }
      if (r.getBool('consentido')) stats.contatos_consentidos++
      if (r.getBool('consentido') && r.getString('email')) stats.contatos_com_email++

      // Origem UTM (todas as participações, inclusive anônimas)
      var us = r.getString('utm_source') || ''
      if (us) {
        if (!utmMap[us]) utmMap[us] = { source: us, participacoes: 0, concluidas: 0 }
        utmMap[us].participacoes++
        if (st === 'concluida') utmMap[us].concluidas++
      }

      // Evolução mensal (todas as participações)
      var createdStr = r.getString('created') || ''
      if (createdStr.length >= 7) {
        var mKey = createdStr.substring(0, 7)
        if (!monthMap[mKey])
          monthMap[mKey] = { mes: mKey, participacoes: 0, concluidas: 0, contatos: 0 }
        monthMap[mKey].participacoes++
        if (st === 'concluida') monthMap[mKey].concluidas++
        if (r.getBool('consentido')) monthMap[mKey].contatos++
      }

      // Camada "Leads": APENAS quem consentiu
      if (r.getBool('consentido') && r.getString('contato')) {
        var contatoRaw = r.getString('contato')
        var contatoFormatado = contatoRaw
        if (contatoRaw.length >= 10) {
          contatoFormatado =
            '+55 (' +
            contatoRaw.slice(0, 2) +
            ') ' +
            contatoRaw.slice(2, contatoRaw.length - 4) +
            '-' +
            contatoRaw.slice(-4)
        }
        leads.push({
          id: r.id,
          created: r.getString('created'),
          data_consentimento: r.getString('data_consentimento'),
          canal_contato: 'whatsapp',
          contato: contatoFormatado,
          email: r.getString('email') || '',
          status_relacionamento: r.getString('status_relacionamento') || 'novo_contato',
          status_quiz: st,
          desatencao: r.getInt('desatencao'),
          desalinhamento: r.getInt('desalinhamento'),
          desesperanca: r.getInt('desesperanca'),
          dimensoes_destaque: r.getStringSlice('dimensoes_destaque') || [],
          utm_source: r.getString('utm_source') || '',
          utm_medium: r.getString('utm_medium') || '',
          utm_campaign: r.getString('utm_campaign') || '',
        })
      }
    }

    stats.taxa_conclusao =
      stats.total_participacoes > 0 ? Math.round((concluidas / stats.total_participacoes) * 100) : 0
    stats.medias_dimensoes = {
      desatencao: concluidas > 0 ? Math.round((sumDes / concluidas) * 10) / 10 : null,
      desalinhamento: concluidas > 0 ? Math.round((sumAli / concluidas) * 10) / 10 : null,
      desesperanca: concluidas > 0 ? Math.round((sumEsp / concluidas) * 10) / 10 : null,
    }
    stats.utm = Object.keys(utmMap).map(function (k) {
      return utmMap[k]
    })

    var mKeys = Object.keys(monthMap).sort()
    for (var m = 0; m < mKeys.length; m++) stats.evolucao.push(monthMap[mKeys[m]])
  } catch (err) {
    return e.json(500, {
      error: 'Falha ao buscar leads: ' + (err && err.message ? err.message : String(err)),
    })
  }

  return e.json(200, { leads: leads, stats: stats })
})

routerAdd('POST', '/backend/v1/dono-quiz/leads/{id}/status', function (e) {
  const auth = e.auth
  if (!auth) return e.unauthorizedError('Autenticação necessária')
  const role = auth.getString('role')
  if (role !== 'admin' && role !== 'educador') {
    return e.forbiddenError('Acesso restrito')
  }

  var VALID = [
    'novo_contato',
    'contato_iniciado',
    'conversa_realizada',
    'interesse_diagnostico',
    'sem_interesse',
  ]
  var id = e.request.pathValue('id')
  const body = e.requestInfo().body || {}
  var novo = body.status_relacionamento

  if (VALID.indexOf(novo) === -1) {
    return e.badRequestError('Status de relacionamento inválido')
  }

  try {
    var rec = $app.findRecordById('dono_quiz_participations', id)
    if (!rec.getBool('consentido')) {
      return e.forbiddenError('Registro sem consentimento não pode ser gerenciado')
    }
    rec.set('status_relacionamento', novo)
    $app.save(rec)
    return e.json(200, { ok: true, id: rec.id, status_relacionamento: novo })
  } catch (err) {
    return e.json(500, {
      error: 'Falha ao atualizar status: ' + (err && err.message ? err.message : String(err)),
    })
  }
})
