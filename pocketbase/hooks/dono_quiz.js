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
 * DECISÃO DE PRODUTO (participante nunca vê os sabotadores): ao participante
 * (tela final e e-mail) retorna APENAS o Índice de Donodependência — média das
 * 3 dimensões normalizadas (0–100), faixas 0–33 / 34–66 / 67–100. As pontuações
 * por dimensão continuam gravadas no banco e visíveis SÓ no painel /admin/leads
 * e no export CSV. /finish grava também o campo `indice` na participação.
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

  // Destaque = maior pontuação; EMPATE = todas as empatadas (só para o painel
  // interno — o participante nunca vê os nomes das dimensões)
  var maxScore = Math.max(scores.desatencao, scores.desalinhamento, scores.desesperanca)
  var destaque = []
  var dims = ['desatencao', 'desalinhamento', 'desesperanca']
  for (var d = 0; d < dims.length; d++) {
    if (scores[dims[d]] === maxScore) destaque.push(dims[d])
  }

  // Índice de Donodependência (único número mostrado ao participante):
  // média das 3 dimensões normalizadas 0–100, arredondada.
  var indice = Math.round(
    (normDim(scores.desatencao) + normDim(scores.desalinhamento) + normDim(scores.desesperanca)) /
      3,
  )

  function normDim(soma) {
    return ((soma - 3) / 15) * 100
  }
  // (declaração de função içada — chamada acima é válida)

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
    rec.set('indice', indice)
    $app.save(rec)

    // Decisão de produto: a resposta PÚBLICA ao participante contém APENAS o
    // Índice de Donodependência (média das 3 dimensões normalizadas, 0–100).
    // Pontuações por dimensão ficam gravadas no registro e expostas somente
    // pela rota /leads (restrita à equipe) — nunca nesta rota aberta.
    return e.json(200, { id: rec.id, indice: indice })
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
  // Textos e BOTÕES espelham DONO_QUIZ_INDICE_FAIXAS / DONO_QUIZ_WHATSAPP_CTA
  // de src/services/dono-quiz.ts (manter sincronizados). Lança erro em caso
  // de falha — quem chama registra em log.
  // Decisão de produto: o e-mail mostra APENAS o Índice de Donodependência e o
  // texto da faixa — nunca nomes nem pontuações das dimensões (sabotadores).
  //
  // Remetente: fixado como metanoia@metanoia.com.br por decisão explícita do usuário.
  // Permite override opcional via variável de ambiente DONO_QUIZ_SENDER_EMAIL.
  function resolveSender() {
    var viaEnv = $os.getenv('DONO_QUIZ_SENDER_EMAIL')
    if (viaEnv && typeof viaEnv === 'string' && viaEnv.trim()) return viaEnv.trim()
    return 'metanoia@metanoia.com.br'
  }

  function enviarConclusaoPorEmail(rec, destino) {
    // Faixas e textos EXATOS aprovados pelo usuário — usar VERBATIM
    // (espelham DONO_QUIZ_INDICE_FAIXAS de src/services/dono-quiz.ts).
    var WHATS_LINK = 'https://wa.me/551138731953'
    var FAIXAS = [
      {
        min: 0,
        max: 33,
        paragrafos: [
          'Suas respostas revelam um negócio que respira com autonomia — decisões que fluem, operações que sustentam o dia a dia sem depender da presença constante do dono.',
          'Autonomia, porém, não é estado permanente: se cultiva todos os dias. E o próximo degrau é transformá-la em alta potência.',
          'Você se sente realmente livre? A metanoia pode ajudá-lo a conquistar a liberdade verdadeira na vida e nos negócios.',
        ],
        cta: 'conquiste a liberdade',
      },
      {
        min: 34,
        max: 66,
        paragrafos: [
          'Suas respostas revelam um negócio que ainda carrega dependência — e isso tem um custo que aparece no dia a dia: decisões que esperam autorização, crescimento que não acontece.',
          'A dependência é um estado, precisa continuar assim?',
          'Se você deseja alcançar uma liberdade verdadeira na vida e nos negócios a metanoia tem um caminho consistente para essa transformação.',
        ],
        cta: 'caminho para liberdade',
      },
      {
        min: 67,
        max: 100,
        paragrafos: [
          'Suas respostas revelam um negócio que depende do dono para quase tudo — e isso cobra um preço alto: liberdade, descanso e crescimento que avança apenas com a presença constante de quem lidera. Mas, não precisa continuar assim.',
          'Reconhecer esse quadro já é o primeiro passo da transformação.',
          'Para conquistar a liberdade na vida e nos negócios a metanoia propõe um caminho concreto de transformação.',
        ],
        cta: 'sua liberdade',
      },
    ]
    var CABECALHO = 'Índice de donodependência'
    var TITULO = 'O Índice de Donodependência é:'
    var DISCLAIMER =
      'Esta é uma experiência inicial de autopercepção, não um diagnóstico conclusivo.'

    if (rec.getString('status') !== 'concluida') return 'quiz_nao_concluido'

    // Índice de Donodependência: média das 3 dimensões normalizadas (0–100).
    // Gravado na própria participação; recálculo aqui serve a registros antigos
    // (anteriores ao campo indice), para nunca falhar.
    var indice = rec.getInt('indice')
    if (!indice) {
      var sDes = rec.getInt('desatencao')
      var sAli = rec.getInt('desalinhamento')
      var sEsp = rec.getInt('desesperanca')
      indice = Math.round(
        (((sDes - 3) / 15) * 100 + ((sAli - 3) / 15) * 100 + ((sEsp - 3) / 15) * 100) / 3,
      )
    }

    var faixa = FAIXAS[FAIXAS.length - 1]
    for (var f = 0; f < FAIXAS.length; f++) {
      if (indice >= FAIXAS[f].min && indice <= FAIXAS[f].max) {
        faixa = FAIXAS[f]
        break
      }
    }

    // Único número + texto da faixa. Nenhuma dimensão, nome ou pontuação por
    // dimensão aparece no e-mail (decisão de produto).
    var blocosFaixa = ''
    var textoFaixa = ''
    for (var p = 0; p < faixa.paragrafos.length; p++) {
      blocosFaixa +=
        '<p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#44403c;">' +
        faixa.paragrafos[p] +
        '</p>'
      textoFaixa += faixa.paragrafos[p] + '\n\n'
    }

    var nomeParticipante = rec.getString('nome') || ''
    var saudacao = nomeParticipante
      ? '<p style="margin:0 0 16px;font-size:16px;color:#1c1917;">Olá, <strong>' +
        nomeParticipante +
        '</strong>,</p>'
      : ''

    var html =
      '<!DOCTYPE html><html><body style="margin:0;padding:0;background:#fafaf9;font-family:Arial,Helvetica,sans-serif;">' +
      '<div style="max-width:560px;margin:0 auto;padding:24px 16px;text-align:center;">' +
      '<p style="margin:0 0 6px;font-size:12px;font-weight:bold;letter-spacing:2px;text-transform:uppercase;color:#7c3aed;">metanoia · Quiz Donodependência</p>' +
      '<h1 style="margin:0 0 12px;font-size:24px;line-height:1.3;color:#1c1917;font-weight:bold;">' +
      CABECALHO +
      '</h1>' +
      saudacao +
      '<div style="margin:20px 0 10px;">' +
      '<p style="margin:0 0 10px;font-size:15px;font-weight:600;color:#57534e;">' +
      TITULO +
      '</p>' +
      '<span style="display:inline-block;border:2px solid #16a34a;border-radius:14px;padding:16px 34px;background:#ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.04);">' +
      '<span style="font-size:48px;font-weight:bold;color:#1c1917;line-height:1;">' +
      indice +
      '</span>' +
      '<span style="font-size:16px;color:#78716c;">&nbsp;/ 100</span>' +
      '</span>' +
      '</div>' +
      '<div style="border:1px solid #e7e5e4;border-radius:12px;padding:20px;margin-top:16px;text-align:left;background:#ffffff;">' +
      blocosFaixa +
      '</div>' +
      // Botão verde por faixa — abre o WhatsApp da metanoia (551138731953)
      '<div style="margin:24px 0 0;text-align:center;">' +
      '<a href="' +
      WHATS_LINK +
      '" style="display:inline-block;background:#16a34a;color:#ffffff;text-decoration:none;font-weight:bold;font-size:15px;padding:14px 30px;border-radius:8px;box-shadow:0 2px 6px rgba(22,163,74,0.3);">' +
      faixa.cta +
      '</a>' +
      '</div>' +
      '<p style="margin:20px 0 0;font-size:13px;font-style:italic;line-height:1.6;color:#78716c;">' +
      DISCLAIMER +
      '</p>' +
      '<p style="margin:28px 0 0;font-size:12px;color:#a8a29e;">metanoia · Jornadas de Desenvolvimento</p>' +
      '</div></body></html>'

    var texto =
      CABECALHO +
      '\n\n' +
      (nomeParticipante ? 'Olá, ' + nomeParticipante + ',\n\n' : '') +
      TITULO +
      ' ' +
      indice +
      '/100\n\n' +
      textoFaixa +
      '\nWhatsApp (55 11 3873-1953): ' +
      WHATS_LINK +
      ' (' +
      faixa.cta +
      ')\n\n' +
      DISCLAIMER +
      '\n\nmetanoia · Jornadas de Desenvolvimento'

    var remetente = resolveSender()
    var message = new MailerMessage({
      from: { address: remetente, name: 'metanoia' },
      to: [{ address: destino }],
      subject: CABECALHO,
      html: html,
      text: texto,
    })
    // Log ANTES do envio: registra remetente e destino
    console.log(
      '[dono-quiz] envio de conclusão: de=' +
        remetente +
        ' para=' +
        destino +
        ' participacao=' +
        rec.id,
    )
    $app.newMailClient().send(message)
    console.log(
      '[dono-quiz] envio de conclusão entregue ao mailer: de=' +
        remetente +
        ' para=' +
        destino +
        ' participacao=' +
        rec.id,
    )
    return 'enviado'
  }

  const body = e.requestInfo().body || {}
  const sessionToken = typeof body.session_token === 'string' ? body.session_token.trim() : ''
  const canal = body.canal || 'whatsapp'
  const nome = typeof body.nome === 'string' ? body.nome.trim() : ''
  const contato = typeof body.contato === 'string' ? body.contato.trim() : ''
  const email = typeof body.email === 'string' ? body.email.trim() : ''
  const consentiu = body.consentimento === true

  if (!sessionToken || sessionToken.length < 8 || sessionToken.length > 64) {
    return e.badRequestError('session_token inválido')
  }
  if (canal !== 'whatsapp' && canal !== 'email') {
    return e.badRequestError('Canal de contato inválido')
  }
  if (!email && !contato) {
    return e.badRequestError('Informe seu e-mail ou WhatsApp')
  }
  if (email && !isEmail(email)) {
    return e.badRequestError('E-mail inválido')
  }

  var digits = contato ? normalizeWhatsapp(contato) : ''
  if (canal === 'whatsapp' && contato && !digits) {
    return e.badRequestError('Número de WhatsApp inválido')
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

    if (nome) rec.set('nome', nome)
    if (canal) rec.set('canal_contato', canal)
    if (digits) rec.set('contato', digits)
    if (email) rec.set('email', email)
    rec.set('consentido', true)
    rec.set('data_consentimento', new Date().toISOString())
    $app.save(rec)

    // Devolutiva por e-mail — o participante que autorizou o contato também
    // recebe a conclusão por e-mail. Idempotente: nunca reenvia para quem já
    // recebeu (nem reenvia o que falhou — painel decide reenvio manual, e o
    // participante pode reenviar preenchendo o contato de novo).
    var emails = rec.getStringSlice('emails_enviados') || []
    var envioEmail = 'nao_solicitado'
    if (email && emails.indexOf('enviado') === -1) {
      var jaTentou = emails.indexOf('falhou') !== -1
      try {
        envioEmail = enviarConclusaoPorEmail(rec, email)
        emails.push(envioEmail)
        rec.set('emails_enviados', emails)
        $app.save(rec)
        console.log('[dono-quiz] envio de conclusão ' + envioEmail + ' participacao=' + rec.id)
      } catch (mailErr) {
        envioEmail = 'falhou'
        rec.set('emails_enviados', emails.concat(['falhou']))
        $app.save(rec)
        console.error(
          '[dono-quiz] falha no envio de conclusão por e-mail participacao=' +
            rec.id +
            (jaTentou ? ' (reenvio apos falha anterior)' : '') +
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

      // Camada "Leads": APENAS quem consentiu (seja com WhatsApp ou e-mail)
      if (r.getBool('consentido') && (r.getString('contato') || r.getString('email'))) {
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
          canal_contato: r.getString('canal_contato') || (contatoRaw ? 'whatsapp' : 'email'),
          nome: r.getString('nome') || '',
          contato: contatoFormatado,
          email: r.getString('email') || '',
          status_relacionamento: r.getString('status_relacionamento') || 'novo_contato',
          status_quiz: st,
          desatencao: r.getInt('desatencao'),
          desalinhamento: r.getInt('desalinhamento'),
          desesperanca: r.getInt('desesperanca'),
          dimensoes_destaque: r.getStringSlice('dimensoes_destaque') || [],
          indice: Math.round(r.getFloat('indice')),
          emails_enviados: r.getStringSlice('emails_enviados') || [],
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
