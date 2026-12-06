/**
 * universo_vinculos.js — Universo de Vínculos (Bloco 3.5a, Master-only).
 *
 * Mesmo padrão de universo_pessoas.js / universo_obras.js: a rota exige sessão
 * válida E papel Master ('admin' em users); qualquer outro chamador é negado
 * ANTES de qualquer leitura (não-Master nunca recebe linha, nem "zero").
 *
 *   GET /backend/v1/vinculos/listagem → 401 sem sessão; 403 não-Master;
 *     200 Master com busca/filtro/ordenação/paginação SERVER-SIDE sobre o
 *     universo integral + indicadores calculados sem filtros.
 *   GET /backend/v1/vinculos/opcoes → pessoas e obras para os filtros.
 *
 * Fonte de dados (somente leitura): coleção person_companies — TODOS os
 * registros existentes. Nenhuma relação é inferida: um vínculo é exatamente
 * um registro; campos vazios (role, relationship_type, start_date, end_date)
 * são devolvidos como "" (a página mostra "—").
 *
 * AUTHZ_ENABLED permanece false; nenhuma migração; nenhum registro alterado.
 */

routerAdd(
  'GET',
  '/backend/v1/vinculos/listagem',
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
      const filtroSituacao = q.situacao || ''
      const filtroObra = q.obra || ''
      const filtroPessoa = q.pessoa || ''
      const filtroPrimario = q.primario || ''
      const sort = q.sort || 'pessoa_asc'
      let page = parseInt(q.page || '1', 10)
      let perPage = parseInt(q.perPage || '20', 10)
      if (isNaN(page) || page < 1) page = 1
      if (isNaN(perPage) || perPage < 1 || perPage > 100) perPage = 20

      // ── Universo integral: TODOS os registros de person_companies ──
      const vinculos = $app.findRecordsByFilter('person_companies', 'id != ""', '-created', 0, 0)

      // ── Nomes de pessoas e obras (resolvidos por id; nada inferido) ──
      const pessoasNome = {}
      try {
        const pessoas = $app.findRecordsByFilter('participants', 'id != ""', '-created', 0, 0)
        for (const p of pessoas) pessoasNome[p.id] = p.getString('name')
      } catch (err) {
        console.log('universo_vinculos: participants indisponível: ' + err)
      }
      const obrasNome = {}
      try {
        const obras = $app.findRecordsByFilter('companies', 'id != ""', '-created', 0, 0)
        for (const c of obras) obrasNome[c.id] = c.getString('name')
      } catch (err) {
        console.log('universo_vinculos: companies indisponível: ' + err)
      }

      // ── Montagem dos vínculos (um registro = um vínculo; vazio = "") ──
      const itens = []
      for (const v of vinculos) {
        const pessoaId = v.getString('participant_id')
        const obraId = v.getString('company_id')
        itens.push({
          id: v.id,
          pessoa_id: pessoaId,
          pessoa_nome: pessoaId && pessoasNome[pessoaId] ? pessoasNome[pessoaId] : '',
          obra_id: obraId,
          obra_nome: obraId && obrasNome[obraId] ? obrasNome[obraId] : '',
          funcao: v.getString('role'),
          natureza: v.getString('relationship_type'),
          situacao: v.getString('relationship_type'),
          primario: v.getBool('is_primary'),
          start_date: v.getString('start_date'),
          end_date: v.getString('end_date'),
          created: v.getString('created'),
        })
      }

      // ── Indicadores sobre o universo INTEGRAL (antes dos filtros) ──
      const indicadores = {
        total: itens.length,
        atuais: itens.filter((f) => f.natureza === 'atual').length,
        historicos: itens.filter((f) => f.natureza === 'historico').length,
        nao_determinados: itens.filter((f) => f.natureza !== 'atual' && f.natureza !== 'historico')
          .length,
        primarios: itens.filter((f) => f.primario).length,
      }

      // ── Filtros combináveis (server-side, sobre o universo integral) ──
      let visiveis = itens
      if (busca) {
        const termo = busca.toLowerCase()
        visiveis = visiveis.filter((f) => {
          const campos = [f.pessoa_nome, f.obra_nome, f.funcao, f.natureza]
          return campos.some((c) => c && c.toLowerCase().includes(termo))
        })
      }
      if (filtroSituacao === 'nao_determinado') {
        // "Não determinada": relationship_type vazio OU valor fora do vocabulário.
        visiveis = visiveis.filter((f) => f.natureza !== 'atual' && f.natureza !== 'historico')
      } else if (filtroSituacao) {
        visiveis = visiveis.filter((f) => f.natureza === filtroSituacao)
      }
      if (filtroObra === 'sem_obra') {
        visiveis = visiveis.filter((f) => !f.obra_id)
      } else if (filtroObra) {
        visiveis = visiveis.filter((f) => f.obra_id === filtroObra)
      }
      if (filtroPessoa) {
        visiveis = visiveis.filter((f) => f.pessoa_id === filtroPessoa)
      }
      if (filtroPrimario === 'sim') {
        visiveis = visiveis.filter((f) => f.primario)
      } else if (filtroPrimario === 'nao') {
        visiveis = visiveis.filter((f) => !f.primario)
      }

      // ── Ordenação (server-side) ──
      const normalizar = (s) => (s || '').toLowerCase().trim()
      if (sort === 'pessoa_desc') {
        visiveis.sort((a, b) => normalizar(b.pessoa_nome).localeCompare(normalizar(a.pessoa_nome)))
      } else if (sort === 'obra_asc') {
        visiveis.sort((a, b) => normalizar(a.obra_nome).localeCompare(normalizar(b.obra_nome)))
      } else if (sort === 'recentes') {
        visiveis.sort((a, b) => (a.created < b.created ? 1 : a.created > b.created ? -1 : 0))
      } else if (sort === 'antigos') {
        visiveis.sort((a, b) => (a.created > b.created ? 1 : a.created < b.created ? -1 : 0))
      } else {
        visiveis.sort((a, b) => normalizar(a.pessoa_nome).localeCompare(normalizar(b.pessoa_nome)))
      }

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
        error:
          'Falha ao obter a listagem de vínculos: ' +
          (err && err.message ? err.message : String(err)),
      })
    }
  },
  $apis.requireAuth(),
)

// ── Opções de filtro: pessoas e obras (somente leitura, Master-only) ──
routerAdd(
  'GET',
  '/backend/v1/vinculos/opcoes',
  (e) => {
    // Guarda: 401 sem sessão, 403 não-Master — ANTES de qualquer leitura.
    const auth = e.auth
    if (!auth) return e.json(401, { error: 'Autenticação necessária' })
    if ((auth.getString('role') || '') !== 'admin') {
      return e.json(403, { error: 'Acesso restrito ao Master' })
    }

    const pessoas = []
    try {
      const regs = $app.findRecordsByFilter('participants', 'id != ""', 'name', 0, 0)
      for (const r of regs) pessoas.push({ id: r.id, name: r.getString('name') })
    } catch (err) {
      console.log('universo_vinculos: participants indisponível: ' + err)
    }

    const obras = []
    try {
      const regs = $app.findRecordsByFilter('companies', 'id != ""', 'name', 0, 0)
      for (const r of regs) obras.push({ id: r.id, name: r.getString('name') })
    } catch (err) {
      console.log('universo_vinculos: companies indisponível: ' + err)
    }

    return e.json(200, { pessoas: pessoas, obras: obras })
  },
  $apis.requireAuth(),
)
