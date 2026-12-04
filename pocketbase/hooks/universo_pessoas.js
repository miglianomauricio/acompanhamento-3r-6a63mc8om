/**
 * universo_pessoas.js — Universo de Pessoas (Bloco 3.3, Entrega 2, Master-only).
 *
 * Padrão de universo_relacoes.js: a rota exige sessão válida E papel Master
 * ('admin' em users); qualquer outro chamador é negado ANTES de qualquer
 * leitura (não-Master nunca recebe linha, nem "zero").
 *
 *   GET /backend/v1/pessoas/listagem → 401 sem sessão; 403 não-Master;
 *     200 Master com busca/filtro/ordenação/paginação SERVER-SIDE sobre o
 *     universo integral + indicadores calculados sem filtros.
 *   GET /backend/v1/pessoas/opcoes → perfis Metanoia e obras para os filtros.
 *
 * Fontes de dados (somente leitura):
 *   participants        — fichas cadastrais (TODAS, inclusive sem conta/perfil/obra)
 *   metanoia_profiles   — perfis oficialmente cadastrados (nenhum inventado)
 *   person_companies    — vínculo primário pessoa⇄obra (is_primary=1, 1:1 por
 *                         pessoa; índice único parcial). Fallback legado:
 *                         participants.company_id quando não há vínculo primário.
 *   companies           — obras
 *   participants.cuidador_id — campo existe; resolve o nome na própria coleção.
 *
 * Campo "cuidador" vazio é devolvido como "" (a página mostra "—"), sem inventar.
 * Conteúdos educativos confidenciais (anamnese, descobertas, notas) NÃO são lidos.
 * AUTHZ_ENABLED permanece false; nenhuma migração; nenhum registro alterado.
 */

// Guarda: 401 sem sessão, 403 não-Master — ANTES de qualquer leitura.
// (inline: o JSVM executa callbacks em pool separado, sem acesso a
// declarações de nível superior — mesmo padrão de universo_relacoes.js)
routerAdd(
  'GET',
  '/backend/v1/pessoas/listagem',
  (e) => {
    const auth = e.auth
    if (!auth) return e.json(401, { error: 'Autenticação necessária' })
    if ((auth.getString('role') || '') !== 'admin') {
      return e.json(403, { error: 'Acesso restrito ao Master' })
    }

    try {
      const q = e.requestInfo().query || {}
      const busca = (q.search || '').trim()
      const filtroPerfil = q.perfil || ''
      const filtroSituacao = q.situacao || ''
      const filtroConta = q.conta || ''
      const filtroObra = q.obra || ''
      const sort = q.sort || 'nome_asc'
      let page = parseInt(q.page || '1', 10)
      let perPage = parseInt(q.perPage || '20', 10)
      if (isNaN(page) || page < 1) page = 1
      if (isNaN(perPage) || perPage < 1 || perPage > 100) perPage = 20

      // ── Universo integral: TODAS as fichas, inclusive sem conta/perfil/obra ──
      const todas = $app.findRecordsByFilter('participants', 'id != ""', '-created', 0, 0)

      // ── Perfis oficialmente cadastrados ──
      const perfisNome = {}
      try {
        const perfis = $app.findRecordsByFilter('metanoia_profiles', 'id != ""', '-created', 0, 0)
        for (const p of perfis) perfisNome[p.id] = p.getString('name')
      } catch (err) {
        console.log('universo_pessoas: perfis indisponíveis: ' + err)
      }

      // ── Obras ──
      const empresasNome = {}
      try {
        const empresas = $app.findRecordsByFilter('companies', 'id != ""', '-created', 0, 0)
        for (const c of empresas) empresasNome[c.id] = c.getString('name')
      } catch (err) {
        console.log('universo_pessoas: companies indisponíveis: ' + err)
      }

      // ── Vínculo primário pessoa⇄obra (is_primary=1, 1:1 por pessoa) ──
      const obraPrimariaPorPessoa = {}
      try {
        const vinculos = $app.findRecordsByFilter(
          'person_companies',
          'is_primary = 1',
          '-created',
          0,
          0,
        )
        for (const v of vinculos) {
          const pid = v.getString('participant_id')
          const cid = v.getString('company_id')
          if (pid && cid && !obraPrimariaPorPessoa[pid]) obraPrimariaPorPessoa[pid] = cid
        }
      } catch (err) {
        console.log('universo_pessoas: person_companies indisponível: ' + err)
      }

      // ── Nomes de cuidadores (campo cuidador_id referencia participants) ──
      const nomePorId = {}
      for (const p of todas) nomePorId[p.id] = p.getString('name')

      // ── Montagem das fichas (campos cadastrais; nada de conteúdo educativo) ──
      const fichas = []
      for (const p of todas) {
        const userId = p.getString('user_id')
        const perfilId = p.getString('metanoia_profile_id')
        // Vínculo primário canônico; sem vínculo primário, vínculo legado.
        const obraId = obraPrimariaPorPessoa[p.id] || p.getString('company_id')
        const cuidadorId = p.getString('cuidador_id')
        fichas.push({
          id: p.id,
          name: p.getString('name'),
          email: p.getString('email'),
          cargo: p.getString('role'),
          status: p.getString('status'),
          registry_status: p.getString('registry_status'),
          tem_conta: userId !== '',
          perfil_id: perfilId,
          perfil_nome: perfilId && perfisNome[perfilId] ? perfisNome[perfilId] : '',
          cuidador_id: cuidadorId,
          cuidador_nome: cuidadorId && nomePorId[cuidadorId] ? nomePorId[cuidadorId] : '',
          obra_id: obraId,
          obra_nome: obraId && empresasNome[obraId] ? empresasNome[obraId] : '',
          created: p.getString('created'),
        })
      }

      // ── Indicadores sobre o universo INTEGRAL (antes dos filtros) ──
      const indicadores = {
        total: fichas.length,
        com_conta: fichas.filter((f) => f.tem_conta).length,
        sem_conta: fichas.filter((f) => !f.tem_conta).length,
        com_obra: fichas.filter((f) => f.obra_id !== '').length,
        com_perfil: fichas.filter((f) => f.perfil_id !== '').length,
      }

      // ── Filtros combináveis (server-side, sobre o universo integral) ──
      let visiveis = fichas
      if (busca) {
        const termo = busca.toLowerCase()
        visiveis = visiveis.filter((f) => {
          const campos = [f.name, f.email, f.cargo, f.perfil_nome, f.obra_nome, f.cuidador_nome]
          return campos.some((c) => c && c.toLowerCase().includes(termo))
        })
      }
      if (filtroPerfil === 'sem_perfil') {
        visiveis = visiveis.filter((f) => !f.perfil_id)
      } else if (filtroPerfil) {
        visiveis = visiveis.filter((f) => f.perfil_id === filtroPerfil)
      }
      if (filtroSituacao === 'sem_situacao') {
        visiveis = visiveis.filter((f) => !f.status && !f.registry_status)
      } else if (filtroSituacao) {
        visiveis = visiveis.filter(
          (f) => f.status === filtroSituacao || f.registry_status === filtroSituacao,
        )
      }
      if (filtroConta === 'com') {
        visiveis = visiveis.filter((f) => f.tem_conta)
      } else if (filtroConta === 'sem') {
        visiveis = visiveis.filter((f) => !f.tem_conta)
      }
      if (filtroObra === 'sem_obra') {
        visiveis = visiveis.filter((f) => !f.obra_id)
      } else if (filtroObra) {
        visiveis = visiveis.filter((f) => f.obra_id === filtroObra)
      }

      // ── Ordenação (server-side) ──
      const normalizar = (s) => (s || '').toLowerCase().trim()
      if (sort === 'nome_desc') {
        visiveis.sort((a, b) => normalizar(b.name).localeCompare(normalizar(a.name)))
      } else if (sort === 'recentes') {
        visiveis.sort((a, b) => (a.created < b.created ? 1 : a.created > b.created ? -1 : 0))
      } else if (sort === 'antigos') {
        visiveis.sort((a, b) => (a.created > b.created ? 1 : a.created < b.created ? -1 : 0))
      } else {
        visiveis.sort((a, b) => normalizar(a.name).localeCompare(normalizar(b.name)))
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
          'Falha ao obter a listagem de pessoas: ' +
          (err && err.message ? err.message : String(err)),
      })
    }
  },
  $apis.requireAuth(),
)

// ── Opções de filtro: perfis Metanoia e obras (somente leitura, Master-only) ──
routerAdd(
  'GET',
  '/backend/v1/pessoas/opcoes',
  (e) => {
    const auth = e.auth
    if (!auth) return e.json(401, { error: 'Autenticação necessária' })
    if ((auth.getString('role') || '') !== 'admin') {
      return e.json(403, { error: 'Acesso restrito ao Master' })
    }

    const perfis = []
    try {
      const regs = $app.findRecordsByFilter('metanoia_profiles', 'id != ""', 'name', 0, 0)
      for (const r of regs) perfis.push({ id: r.id, name: r.getString('name') })
    } catch (err) {
      console.log('universo_pessoas: perfis indisponíveis: ' + err)
    }

    const obras = []
    try {
      const regs = $app.findRecordsByFilter('companies', 'id != ""', 'name', 0, 0)
      for (const r of regs) obras.push({ id: r.id, name: r.getString('name') })
    } catch (err) {
      console.log('universo_pessoas: companies indisponíveis: ' + err)
    }

    return e.json(200, { perfis: perfis, obras: obras })
  },
  $apis.requireAuth(),
)
