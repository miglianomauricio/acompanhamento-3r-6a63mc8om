/**
 * memoria_eventos_guard.js — Proteções da Memória da Metanoia (Bloco 3.5b).
 *
 * Guarda backend da coleção memoria_eventos, aplicado a TODA leitura e
 * gravação (list/view/create/update/delete), vindo de qualquer caminho:
 *
 *   1. MASTER-ONLY ANTES DE QUALQUER LEITURA: 401 sem sessão; 403 com sessão
 *      sem papel Master ('admin' em users) — mesmo padrão dos hooks
 *      universo_relacoes.js / universo_vinculos.js. Nada-Master nunca recebe
 *      linha, nem "zero", nem mensagem de validação.
 *   2. ESTADO DEFAULT 'rascunho' E PUBLICAÇÃO NUNCA AUTOMÁTICA: um evento sem
 *      estado nasce rascunho. A autorização de uma conversa educativa
 *      (is_authorized dos encontros) NÃO autoriza publicação na Memória —
 *      o estado só sai de 'rascunho' por ato humano explícito. O mecanismo de
 *      sugestão/publicação/edição NÃO é implementado nesta rodada; aqui só o
 *      estado existe, com transição controlada (rascunho → validado →
 *      publicado, uma etapa por vez) e 'publicado' como terminal.
 *   3. DUPLICIDADE ORIGEM + NATUREZA (create e update): consulta ANTES de
 *      gravar e nega com 400 claro — já existe evento do MESMO registro de
 *      origem (source_collection + source_id) com a MESMA natureza. Eventos
 *      manuais sem source_id não são afetados. Complementa o índice único
 *      parcial da migração 0235, devolvendo mensagem explícita em vez do erro
 *      genérico de constraint.
 *
 * Não copia conteúdos educativos confidenciais (a coleção guarda
 * título/descrição institucional curados, nunca o conteúdo de origem).
 * Nenhuma migração; AUTHZ_ENABLED intocado. Padrão do projeto: sem require();
 * TODA a lógica inline DENTRO de cada callback (o JSVM do PocketBase executa
 * os callbacks em pool separado — declarações de topo não são acessíveis
 * dentro deles).
 */

routerAdd(
  'POST',
  '/backend/v1/__noop_memoria_eventos_guard',
  (e) => {
    // Handler vazio: este arquivo registra apenas os gatilhos de coleção
    // abaixo. Nenhuma rota HTTP é exposta por este hook. (O Skip Cloud
    // exige que todo arquivo pb_hooks tenha ao menos um handler válido.)
    return e.json(204, {})
  },
  $apis.requireAuth(),
)

// ── 1. Master-only ANTES de qualquer leitura ──
onRecordsListRequest((e) => {
  const auth = e.auth
  if (!auth) return e.json(401, { error: 'Autenticação necessária' })
  if ((auth.getString('role') || '') !== 'admin') {
    return e.json(403, { error: 'Acesso restrito ao Master' })
  }
  return e.next()
}, 'memoria_eventos')

onRecordViewRequest((e) => {
  const auth = e.auth
  if (!auth) return e.json(401, { error: 'Autenticação necessária' })
  if ((auth.getString('role') || '') !== 'admin') {
    return e.json(403, { error: 'Acesso restrito ao Master' })
  }
  return e.next()
}, 'memoria_eventos')

// ── 2. Create: nasce rascunho; duplicidade origem+natureza = 400 claro ──
onRecordCreateRequest((e) => {
  const auth = e.auth
  if (!auth) return e.json(401, { error: 'Autenticação necessária' })
  if ((auth.getString('role') || '') !== 'admin') {
    return e.json(403, { error: 'Acesso restrito ao Master' })
  }

  const rec = e.record
  const estado = rec.getString('estado') || ''
  if (estado === '') {
    rec.set('estado', 'rascunho')
  } else if (estado !== 'rascunho' && estado !== 'validado') {
    return e.json(400, {
      error:
        'Um evento nasce como rascunho (ou, no máximo, validado por decisão humana explícita). A publicação na Memória é um ato humano separado — nunca automática, mesmo que a origem seja um encontro autorizado (is_authorized).',
    })
  }

  // Duplicidade — consulta real ANTES de gravar (lógica inline, sem função
  // de topo): mesmo registro de origem com a mesma natureza é negado.
  const sourceCollection = rec.getString('source_collection') || ''
  const sourceId = rec.getString('source_id') || ''
  if (sourceId !== '') {
    const natureza = rec.getString('natureza') || ''
    let filtro =
      "source_collection = '" +
      sourceCollection.replace(/'/g, "''") +
      "' && source_id = '" +
      sourceId.replace(/'/g, "''") +
      "'"
    if (natureza !== '') filtro += " && natureza = '" + natureza.replace(/'/g, "''") + "'"
    const existentes = $app.findRecordsByFilter('memoria_eventos', filtro, '', 0, 0)
    if (existentes.length > 0) {
      return e.json(400, {
        error:
          'Já existe um evento da Memória com a natureza ' +
          (natureza !== '' ? "'" + natureza + "'" : '(sem natureza)') +
          ' para este mesmo registro de origem (' +
          sourceCollection +
          ' / ' +
          sourceId +
          '). Não duplique: atualize o evento existente ou registre o acontecimento com outra natureza.',
      })
    }
  }

  return e.next()
}, 'memoria_eventos')

// ── Update: publicado é terminal; transição uma etapa por vez; duplicidade ──
onRecordUpdateRequest((e) => {
  const auth = e.auth
  if (!auth) return e.json(401, { error: 'Autenticação necessária' })
  if ((auth.getString('role') || '') !== 'admin') {
    return e.json(403, { error: 'Acesso restrito ao Master' })
  }

  const rec = e.record
  const anterior = rec.original()

  if (anterior.getString('estado') === 'publicado' && rec.getString('estado') !== 'publicado') {
    return e.json(400, {
      error:
        'Um evento publicado não volta a rascunho nem é rebaixado: a publicação na Memória é um ato humano definitivo e o histórico é preservado.',
    })
  }

  const de = anterior.getString('estado') || 'rascunho'
  const para = rec.getString('estado') || de
  const ordem = { rascunho: 0, validado: 1, publicado: 2 }
  if ((ordem[para] || 0) - (ordem[de] || 0) > 1) {
    return e.json(400, {
      error:
        "Transição de estado inválida: siga rascunho → validado → publicado, uma etapa por vez (estado atual: '" +
        de +
        "').",
    })
  }

  // Duplicidade — consulta real ANTES de gravar (o próprio id é ignorado).
  const sourceCollection = rec.getString('source_collection') || ''
  const sourceId = rec.getString('source_id') || ''
  if (sourceId !== '') {
    const natureza = rec.getString('natureza') || ''
    let filtro =
      "source_collection = '" +
      sourceCollection.replace(/'/g, "''") +
      "' && source_id = '" +
      sourceId.replace(/'/g, "''") +
      "'"
    if (natureza !== '') filtro += " && natureza = '" + natureza.replace(/'/g, "''") + "'"
    const existentes = $app.findRecordsByFilter('memoria_eventos', filtro, '', 0, 0)
    let duplicado = false
    for (const ex of existentes) {
      if (ex.id !== rec.id) duplicado = true
    }
    if (duplicado) {
      return e.json(400, {
        error:
          'Já existe um evento da Memória com a natureza ' +
          (natureza !== '' ? "'" + natureza + "'" : '(sem natureza)') +
          ' para este mesmo registro de origem (' +
          sourceCollection +
          ' / ' +
          sourceId +
          '). Não duplique: atualize o evento existente ou registre o acontecimento com outra natureza.',
      })
    }
  }

  return e.next()
}, 'memoria_eventos')

// ── Delete: publicado não é apagado pela API ──
onRecordDeleteRequest((e) => {
  const auth = e.auth
  if (!auth) return e.json(401, { error: 'Autenticação necessária' })
  if ((auth.getString('role') || '') !== 'admin') {
    return e.json(403, { error: 'Acesso restrito ao Master' })
  }

  if (e.record.getString('estado') === 'publicado') {
    return e.json(400, {
      error:
        'Um evento publicado não pode ser apagado pela API: a Memória publicada é registro patrimonial. Corrija o conteúdo por edição, se necessário.',
    })
  }

  return e.next()
}, 'memoria_eventos')
