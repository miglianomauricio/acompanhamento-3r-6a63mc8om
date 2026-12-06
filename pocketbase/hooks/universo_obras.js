/**
 * universo_obras.js — Universo de Obras (Bloco 3.4, Entrega 1, Master-only).
 *
 * Mesmo padrão de universo_pessoas.js / universo_relacoes.js: a rota exige
 * sessão válida E papel Master ('admin' em users); qualquer outro chamador é
 * negado ANTES de qualquer leitura (não-Master nunca recebe linha, nem "zero").
 *
 *   GET /backend/v1/obras/listagem → 401 sem sessão; 403 não-Master;
 *     200 Master com busca/filtro/ordenação/paginação SERVER-SIDE sobre o
 *     universo integral + indicadores calculados sem filtros.
 *   GET /backend/v1/obras/opcoes → valores de situação existentes (filtro).
 *
 * Fontes de dados (somente leitura):
 *   companies        — TODAS as obras cadastradas, inclusive as sem processos
 *                      educativos ativos (nenhuma filtrada fora).
 *   users            — nome do cuidador (companies.cuidador_id → users).
 *   person_companies — quantidade de pessoas vinculadas e situação derivada do
 *                      CADASTRO de vínculos (relationship_type atual/historico):
 *                        ativa        → existe vínculo "atual"
 *                        historica    → somente vínculos "historico"
 *                        sem_vinculos → nenhum vínculo cadastrado
 *                      A coleção companies não possui campo de situação; nada
 *                      é inventado — a situação é derivada de dados reais.
 *
 * Campo não preenchido é devolvido como "" (a página mostra "—"), sem inventar.
 * Conteúdos educativos confidenciais NÃO são lidos.
 * AUTHZ_ENABLED permanece false; nenhuma migração; nenhum registro alterado.
 */

routerAdd(
  'GET',
  '/backend/v1/obras/listagem',
  (e) => {
    const auth = e.auth
    if (!auth) return e.json(401, { error: 'Autenticação necessária' })
    if ((auth.getString('role') || '') !== 'admin') {
      return e.json(403, { error: 'Acesso restrito ao Master' })
    }

    try {
      const q = e.requestInfo().query || {}
      const busca = (q.search || '').trim()
      const filtroSituacao = q.situacao || ''
      const filtroCuidador = q.cuidador || ''
      const filtroPessoas = q.pessoas || ''
      const sort = q.sort || 'nome_asc'
      let page = parseInt(q.page || '1', 10)
      let perPage = parseInt(q.perPage || '20', 10)
      if (isNaN(page) || page < 1) page = 1
      if (isNaN(perPage) || perPage < 1 || perPage > 100) perPage = 20

      // ── Universo integral: TODAS as obras cadastradas ──
      const todas = $app.findRecordsByFilter('companies', 'id != ""', '-created', 0, 0)

      // ── Nomes dos cuidadores (companies.cuidador_id → users) ──
      const usuariosNome = {}
      try {
        const usuarios = $app.findRecordsByFilter('users', 'id != ""', '-created', 0, 0)
        for (const u of usuarios) usuariosNome[u.id] = u.getString('name')
      } catch (err) {
        console.log('universo_obras: users indisponíveis: ' + err)
      }

      // ── Pessoas vinculadas + insumo da situação (cadastro de vínculos) ──
      const pessoasPorObra = {}
      const atuaisPorObra = {}
      try {
        const vinculos = $app.findRecordsByFilter('person_companies', 'id != ""', '-created', 0, 0)
        for (const v of vinculos) {
          const cid = v.getString('company_id')
          if (!cid) continue
          pessoasPorObra[cid] = (pessoasPorObra[cid] || 0) + 1
          if (v.getString('relationship_type') === 'atual') {
            atuaisPorObra[cid] = (atuaisPorObra[cid] || 0) + 1
          }
        }
      } catch (err) {
        console.log('universo_obras: person_companies indisponível: ' + err)
      }

      const ROTULO_SITUACAO = {
        ativa: 'Ativa',
        historica: 'Somente histórico',
        sem_vinculos: 'Sem vínculos',
      }

      // ── Montagem das obras (campos cadastrais; nada de conteúdo educativo) ──
      const obras = []
      for (const c of todas) {
        const cuidadorId = c.getString('cuidador_id')
        const total = pessoasPorObra[c.id] || 0
        const atuais = atuaisPorObra[c.id] || 0
        const situacao = atuais > 0 ? 'ativa' : total > 0 ? 'historica' : 'sem_vinculos'
        obras.push({
          id: c.id,
          name: c.getString('name'),
          razao_social: c.getString('razao_social'),
          contact: c.getString('contact'),
          cuidador_id: cuidadorId,
          cuidador_nome: cuidadorId && usuariosNome[cuidadorId] ? usuariosNome[cuidadorId] : '',
          pessoas_vinculadas: total,
          situacao: situacao,
          situacao_rotulo: ROTULO_SITUACAO[situacao],
          created: c.getString('created'),
        })
      }

      // ── Indicadores sobre o universo INTEGRAL (antes dos filtros) ──
      const indicadores = {
        total: obras.length,
        ativas: obras.filter((o) => o.situacao === 'ativa').length,
        historicas: obras.filter((o) => o.situacao === 'historica').length,
        sem_vinculos: obras.filter((o) => o.situacao === 'sem_vinculos').length,
        sem_cuidador: obras.filter((o) => !o.cuidador_id).length,
      }

      // ── Filtros combináveis (server-side, sobre o universo integral) ──
      let visiveis = obras
      if (busca) {
        const termo = busca.toLowerCase()
        visiveis = visiveis.filter((o) => {
          const campos = [o.name, o.razao_social, o.contact, o.cuidador_nome]
          return campos.some((c) => c && c.toLowerCase().includes(termo))
        })
      }
      if (filtroSituacao) {
        visiveis = visiveis.filter((o) => o.situacao === filtroSituacao)
      }
      if (filtroCuidador === 'com') {
        visiveis = visiveis.filter((o) => !!o.cuidador_id)
      } else if (filtroCuidador === 'sem') {
        visiveis = visiveis.filter((o) => !o.cuidador_id)
      }
      if (filtroPessoas === 'com') {
        visiveis = visiveis.filter((o) => o.pessoas_vinculadas > 0)
      } else if (filtroPessoas === 'sem') {
        visiveis = visiveis.filter((o) => o.pessoas_vinculadas === 0)
      }

      // ── Ordenação (server-side) ──
      const normalizar = (s) => (s || '').toLowerCase().trim()
      if (sort === 'nome_desc') {
        visiveis.sort((a, b) => normalizar(b.name).localeCompare(normalizar(a.name)))
      } else if (sort === 'pessoas_desc') {
        visiveis.sort((a, b) => b.pessoas_vinculadas - a.pessoas_vinculadas)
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
          'Falha ao obter a listagem de obras: ' + (err && err.message ? err.message : String(err)),
      })
    }
  },
  $apis.requireAuth(),
)

// ── Opções de filtro: situações existentes, derivadas do cadastro de vínculos ──
routerAdd(
  'GET',
  '/backend/v1/obras/opcoes',
  (e) => {
    const auth = e.auth
    if (!auth) return e.json(401, { error: 'Autenticação necessária' })
    if ((auth.getString('role') || '') !== 'admin') {
      return e.json(403, { error: 'Acesso restrito ao Master' })
    }

    return e.json(200, {
      situacoes: [
        { valor: 'ativa', rotulo: 'Ativa' },
        { valor: 'historica', rotulo: 'Somente histórico' },
        { valor: 'sem_vinculos', rotulo: 'Sem vínculos' },
      ],
    })
  },
  $apis.requireAuth(),
)
