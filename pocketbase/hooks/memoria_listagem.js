/**
 * memoria_listagem.js — Memória da Metanoia (Bloco 3.5c, Master-only).
 *
 * Mesmo padrão de universo_vinculos.js / universo_pessoas.js: a rota exige
 * sessão válida E papel Master ('admin' em users); qualquer outro chamador é
 * negado ANTES de qualquer leitura (não-Master nunca recebe linha, nem "zero",
 * nem mensagem de validação). Complementa o guarda memoria_eventos_guard.js
 * (que já protege TODA leitura/gravação da coleção via gatilhos de coleção).
 *
 *   GET /backend/v1/memoria/listagem → 401 sem sessão; 403 não-Master;
 *     200 Master com busca/filtro/ordenação/paginação SERVER-SIDE, SOMENTE
 *     registros estado="publicado" + indicadores calculados sem filtros.
 *   GET /backend/v1/memoria/opcoes → pessoas e obras relacionadas a eventos
 *     publicados (para os filtros; sem registros publicados, vêm vazias).
 *
 * Fonte de dados (somente leitura): coleção memoria_eventos (migração 0235).
 * A ordenação é pela DATA REAL do acontecimento (event_date) — nunca pela
 * data de gravação (created). Nada é inferido: campo vazio vira "" (a página
 * mostra "—"). Nenhuma migração; AUTHZ_ENABLED intocado.
 */

routerAdd(
  'GET',
  '/backend/v1/memoria/listagem',
  (e) => {
    // Guarda: 401 sem sessão, 403 não-Master — ANTES de qualquer leitura.
    const auth = e.auth
    if (!auth) return e.json(401, { error: 'Autenticação necessária' })
    if ((auth.getString('role') || '') !== 'admin') {
      return e.json(403, { error: 'Acesso restrito ao Master' })
    }

    try {
      const q = e.requestInfo().query || {}
      const busca = (q.search || '').trim()
      const filtroTerritorio = q.territorio || ''
      const filtroNatureza = q.natureza || ''
      const filtroPessoa = q.pessoa || ''
      const filtroObra = q.obra || ''
      const filtroDe = (q.de || '').trim()
      const filtroAte = (q.ate || '').trim()
      const sort = q.sort || 'recentes'
      const modo = q.modo || 'historia'
      let page = parseInt(q.page || '1', 10)
      let perPage = parseInt(q.perPage || '20', 10)
      if (isNaN(page) || page < 1) page = 1
      if (isNaN(perPage) || perPage < 1 || perPage > 100) perPage = 20

      // ── Universo exibível: SOMENTE eventos publicados ──
      const eventos = $app.findRecordsByFilter(
        'memoria_eventos',
        "estado = 'publicado'",
        '-event_date',
        0,
        0,
      )

      // ── Nomes de pessoas e obras (resolvidos por id; nada inferido) ──
      const pessoasNome = {}
      try {
        const pessoas = $app.findRecordsByFilter('participants', 'id != ""', '-created', 0, 0)
        for (const p of pessoas) pessoasNome[p.id] = p.getString('name')
      } catch (err) {
        console.log('memoria_listagem: participants indisponível: ' + err)
      }
      const obrasNome = {}
      try {
        const obras = $app.findRecordsByFilter('companies', 'id != ""', '-created', 0, 0)
        for (const c of obras) obrasNome[c.id] = c.getString('name')
      } catch (err) {
        console.log('memoria_listagem: companies indisponível: ' + err)
      }

      // ── Montagem dos eventos (um registro = um evento; vazio = "") ──
      // relation multi devolve array; nada é inferido de relações ausentes.
      const itens = []
      for (const ev of eventos) {
        const pessoaIds = ev.getStringArray('pessoas') || []
        const obraIds = ev.getStringArray('obras') || []
        itens.push({
          id: ev.id,
          title: ev.getString('title'),
          description: ev.getString('description'),
          event_date: ev.getString('event_date'),
          territorio: ev.getString('territorio'),
          natureza: ev.getString('natureza'),
          is_marco: ev.getBool('is_marco'),
          pessoas: pessoaIds.map((id) => ({ id: id, nome: pessoasNome[id] || '' })),
          obras: obraIds.map((id) => ({ id: id, nome: obrasNome[id] || '' })),
        })
      }

      // ── Indicadores sobre o universo publicável (antes dos filtros) ──
      const indicadores = {
        publicados: itens.length,
        marcos: itens.filter((f) => f.is_marco).length,
      }

      // ── Filtros combináveis (server-side, sobre o universo publicável) ──
      let visiveis = itens
      if (busca) {
        const termo = busca.toLowerCase()
        visiveis = visiveis.filter((f) => {
          const campos = [f.title, f.description]
          return campos.some((c) => c && c.toLowerCase().includes(termo))
        })
      }
      if (filtroTerritorio) {
        visiveis = visiveis.filter((f) => f.territorio === filtroTerritorio)
      }
      if (filtroNatureza) {
        visiveis = visiveis.filter((f) => f.natureza === filtroNatureza)
      }
      if (filtroPessoa) {
        visiveis = visiveis.filter((f) => f.pessoas.some((p) => p.id === filtroPessoa))
      }
      if (filtroObra) {
        visiveis = visiveis.filter((f) => f.obras.some((o) => o.id === filtroObra))
      }
      if (filtroDe) {
        visiveis = visiveis.filter((f) => f.event_date && f.event_date >= filtroDe)
      }
      if (filtroAte) {
        // Intervalo inclusivo: "até 2024-05-31" cobre o dia inteiro.
        const ate = filtroAte + (filtroAte.length === 10 ? 'T23:59:59.999Z' : '')
        visiveis = visiveis.filter((f) => f.event_date && f.event_date <= ate)
      }
      // Modo "Principais marcos": apenas is_marco=true (mesma linha do tempo).
      if (modo === 'marcos') {
        visiveis = visiveis.filter((f) => f.is_marco)
      }

      // ── Ordenação pela DATA REAL do acontecimento (event_date) ──
      // Eventos sem event_date vão sempre para o fim, em ambos os sentidos.
      const semData = visiveis.filter((f) => !f.event_date)
      const comData = visiveis.filter((f) => f.event_date)
      if (sort === 'antigos') {
        comData.sort((a, b) =>
          a.event_date > b.event_date ? 1 : a.event_date < b.event_date ? -1 : 0,
        )
      } else {
        // Padrão 'recentes': mais recente primeiro.
        comData.sort((a, b) =>
          a.event_date < b.event_date ? 1 : a.event_date > b.event_date ? -1 : 0,
        )
      }
      visiveis = comData.concat(semData)

      // ── Paginação (server-side) ──
      const totalItems = visiveis.length
      const totalPages = Math.max(1, Math.ceil(totalItems / perPage))
      if (page > totalPages) page = totalPages
      const inicio = (page - 1) * perPage
      const paginaItems = visiveis.slice(inicio, inicio + perPage)

      return e.json(200, {
        indicadores: indicadores,
        items: paginaItems,
        page: page,
        perPage: perPage,
        totalItems: totalItems,
        totalPages: totalPages,
      })
    } catch (err) {
      return e.json(500, {
        error: 'Falha ao obter a Memória: ' + (err && err.message ? err.message : String(err)),
      })
    }
  },
  $apis.requireAuth(),
)

// ── Opções de filtro: pessoas e obras presentes em eventos publicados ──
routerAdd(
  'GET',
  '/backend/v1/memoria/opcoes',
  (e) => {
    // Guarda: 401 sem sessão, 403 não-Master — ANTES de qualquer leitura.
    const auth = e.auth
    if (!auth) return e.json(401, { error: 'Autenticação necessária' })
    if ((auth.getString('role') || '') !== 'admin') {
      return e.json(403, { error: 'Acesso restrito ao Master' })
    }

    // Sem eventos publicados, as opções nascem vazias — nada inventado.
    const pessoas = []
    const obras = []
    try {
      const eventos = $app.findRecordsByFilter('memoria_eventos', "estado = 'publicado'", '', 0, 0)
      const pessoasVistas = {}
      const obrasVistas = {}
      for (const ev of eventos) {
        for (const id of ev.getStringArray('pessoas') || []) {
          if (!pessoasVistas[id]) pessoasVistas[id] = true
        }
        for (const id of ev.getStringArray('obras') || []) {
          if (!obrasVistas[id]) obrasVistas[id] = true
        }
      }
      if (Object.keys(pessoasVistas).length > 0) {
        const regs = $app.findRecordsByFilter('participants', 'id != ""', 'name', 0, 0)
        for (const r of regs) {
          if (pessoasVistas[r.id]) pessoas.push({ id: r.id, name: r.getString('name') })
        }
      }
      if (Object.keys(obrasVistas).length > 0) {
        const regs = $app.findRecordsByFilter('companies', 'id != ""', 'name', 0, 0)
        for (const r of regs) {
          if (obrasVistas[r.id]) obras.push({ id: r.id, name: r.getString('name') })
        }
      }
    } catch (err) {
      console.log('memoria_listagem: opções indisponíveis: ' + err)
    }

    pessoas.sort((a, b) => a.name.localeCompare(b.name))
    obras.sort((a, b) => a.name.localeCompare(b.name))
    return e.json(200, { pessoas: pessoas, obras: obras })
  },
  $apis.requireAuth(),
)
