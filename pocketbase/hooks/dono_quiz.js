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
 * Instrumento fechado (9 afirmativas): direta = valor (1–6); invertida = 7 − valor.
 * Soma por dimensão (3 itens): 3–18. Destaque = maior pontuação; empate = todas as empatadas.
 *
 * VERSIONAMENTO DO INSTRUMENTO (decisão do usuário):
 *   v1 — 9 afirmativas originais, com itens INVERTIDOS (1, 2, 8 e 9).
 *   v2 — 9 afirmativas novas, TODAS DIRETAS (concordar = mais donodependência).
 * Cada participação preserva o quiz_version da época; o /finish pontua conforme
 * a versão informada pelo cliente (padrão v1 para sessões antigas sem versão).
 * Participações antigas NÃO são reescritas — o histórico permanece intacto.
 *
 * NOTA JSVM: cada callback roda em pool próprio — helpers são declarados DENTRO de cada rota.
 */

routerAdd('POST', '/backend/v1/dono-quiz/start', function (e) {
  // Versão do instrumento corrente — grava na criação para que até as
  // participações abandonadas preservem a versão da época. O /finish regrava
  // com a versão efetivamente usada na conclusão.
  var QUIZ_VERSION = 'v2'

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
    rec.set('quiz_version', QUIZ_VERSION)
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
  // Instrumento v1 — ordem e conteúdo da época (dimensão e polaridade por afirmativa).
  // Invertida: "inv" = true.
  // 1 Desatenção INVERTIDA, 2 Desalinhamento INVERTIDA, 3 Desesperança DIRETA,
  // 4 Desatenção DIRETA, 5 Desalinhamento DIRETA, 6 Desesperança DIRETA,
  // 7 Desatenção DIRETA, 8 Desalinhamento INVERTIDA, 9 Desesperança INVERTIDA
  var DONO_QUIZ_ITEMS_V1 = [
    { n: 1, dimensao: 'desatencao', inv: true },
    { n: 2, dimensao: 'desalinhamento', inv: true },
    { n: 3, dimensao: 'desesperanca', inv: false },
    { n: 4, dimensao: 'desatencao', inv: false },
    { n: 5, dimensao: 'desalinhamento', inv: false },
    { n: 6, dimensao: 'desesperanca', inv: false },
    { n: 7, dimensao: 'desatencao', inv: false },
    { n: 8, dimensao: 'desalinhamento', inv: true },
    { n: 9, dimensao: 'desesperanca', inv: true },
  ]

  // Instrumento v2 — mesmas 3 dimensões (3 itens cada), TODAS DIRETAS.
  // 1 Desatenção, 2 Desalinhamento, 3 Desesperança,
  // 4 Desatenção, 5 Desalinhamento, 6 Desesperança,
  // 7 Desatenção, 8 Desalinhamento, 9 Desesperança
  var DONO_QUIZ_ITEMS_V2 = [
    { n: 1, dimensao: 'desatencao', inv: false },
    { n: 2, dimensao: 'desalinhamento', inv: false },
    { n: 3, dimensao: 'desesperanca', inv: false },
    { n: 4, dimensao: 'desatencao', inv: false },
    { n: 5, dimensao: 'desalinhamento', inv: false },
    { n: 6, dimensao: 'desesperanca', inv: false },
    { n: 7, dimensao: 'desatencao', inv: false },
    { n: 8, dimensao: 'desalinhamento', inv: false },
    { n: 9, dimensao: 'desesperanca', inv: false },
  ]

  var QUIZ_VERSIONS = { v1: DONO_QUIZ_ITEMS_V1, v2: DONO_QUIZ_ITEMS_V2 }

  const body = e.requestInfo().body || {}
  const sessionToken = typeof body.session_token === 'string' ? body.session_token.trim() : ''
  const respostas = body.respostas
  const quizVersion = typeof body.quiz_version === 'string' ? body.quiz_version.trim() : ''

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
  // Versão do instrumento: a informada pelo cliente; padrão v1 (sessões antigas
  // que só conheciam o formato original). Desconhecida → erro, nunca pontua errado.
  var version = QUIZ_VERSIONS[quizVersion || 'v1'] ? quizVersion || 'v1' : ''
  if (!version) {
    return e.badRequestError('Versão do quiz desconhecida: ' + quizVersion)
  }
  var DONO_QUIZ_ITEMS = QUIZ_VERSIONS[version]

  // Pontuação: direta = valor; invertida = 7 − valor. Soma por dimensão: 3–18.
  var scores = { desatencao: 0, desalinhamento: 0, desesperanca: 0 }
  var answered = []
  for (var j = 0; j < DONO_QUIZ_ITEMS.length; j++) {
    var item = DONO_QUIZ_ITEMS[j]
    var raw = respostas[j]
    var pts = item.inv ? 7 - raw : raw
    scores[item.dimensao] += pts
    answered.push(raw)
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

    // Grava a versão do instrumento EFETIVAMENTE usada nesta conclusão
    rec.set('quiz_version', version)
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

  const body = e.requestInfo().body || {}
  const sessionToken = typeof body.session_token === 'string' ? body.session_token.trim() : ''
  const canal = body.canal
  const contato = typeof body.contato === 'string' ? body.contato.trim() : ''
  const consentiu = body.consentimento === true

  if (!sessionToken || sessionToken.length < 8 || sessionToken.length > 64) {
    return e.badRequestError('session_token inválido')
  }
  if (canal !== 'whatsapp' && canal !== 'email') {
    return e.badRequestError('Escolha WhatsApp ou e-mail')
  }
  if (!contato) {
    return e.badRequestError('Informe o contato')
  }

  var contatoNormalizado = contato
  if (canal === 'email') {
    if (!isEmail(contato)) return e.badRequestError('E-mail inválido')
  } else {
    var digits = normalizeWhatsapp(contato)
    if (!digits) return e.badRequestError('Número de WhatsApp inválido')
    contatoNormalizado = digits
  }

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
    rec.set('contato', contatoNormalizado)
    rec.set('consentido', true)
    rec.set('data_consentimento', new Date().toISOString())
    $app.save(rec)
    return e.json(200, { ok: true, id: rec.id })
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
        var canal = r.getString('canal_contato')
        var contatoRaw = r.getString('contato')
        var contatoFormatado = contatoRaw
        if (canal === 'whatsapp' && contatoRaw.length >= 10) {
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
          canal_contato: canal,
          contato: contatoFormatado,
          status_relacionamento: r.getString('status_relacionamento') || 'novo_contato',
          quiz_version: r.getString('quiz_version'),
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
