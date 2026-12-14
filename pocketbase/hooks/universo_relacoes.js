/**
 * universo_relacoes.js — CompanhIA MVP 0.1 — Universo de Relações simplificado.
 *
 * Rota ÚNICA, Master-only, com ações nomeadas no corpo:
 *   POST /backend/v1/universo/acao
 *     { tipo: 'listar_pessoas' | 'listar_obras' | 'totais'
 *       | 'criar_pessoa' | 'criar_obra' | 'obter_pessoa' | 'obter_obra'
 *       | 'buscar_pessoas_obra' | 'vincular_pessoas' | 'criar_pessoa_vinculo'
 *       | 'desvincular' | 'atualizar_anotacoes' }
 *
 * Guarda em DUAS camadas: 401 sem sessão; 403 não-Master — ANTES de qualquer
 * leitura. Mesmo padrão das rotas de Bloco 3 (universo_pessoas.js, mesa_obra.js).
 *
 * Modelo de dados (aditivo; 35 pessoas = participants, 35 obras = companies):
 *   PESSOA (participants): name; email; celular; situacao (ativo|inativo,
 *     padrão ativo); anotacoes (texto longo ÚNICO); processo/educador texto
 *     livre; criado_em (autodate existente).
 *   OBRA (companies): name; segmento; cidade; responsavel; situacao
 *     (ativa|inativa, padrão ativa); anotacoes (texto longo ÚNICO — os 4
 *     alicerces com títulos dentro do texto); criado_em (autodate existente).
 *   VÍNCULO (person_companies): participant_id + company_id obrigatórios;
 *     role (Líder/Colaborador/Sócio/Outro, padrão Colaborador);
 *     start_date (início, padrão hoje); end_date (fim_em, nulo enquanto
 *     ativo). Desvincular preenche end_date — NUNCA DELETE físico.
 *
 * Migração aditiva 0235_companhia_mvp01 cria os campos novos opcionais e o
 * índice único parcial (no máximo UM vínculo ativo por pessoa+obra).
 */

routerAdd(
  'POST',
  '/backend/v1/universo/acao',
  (e) => {
    const auth = e.auth
    if (!auth) return e.json(401, { ok: false, erro: 'Autenticação necessária' })
    if ((auth.getString('role') || '') !== 'admin') {
      return e.json(403, { ok: false, erro: 'Acesso restrito ao Master' })
    }

    let corpo = {}
    try {
      corpo = e.requestInfo().body || {}
    } catch (err) {
      return e.json(400, { ok: false, erro: 'Corpo da requisição inválido' })
    }
    const tipo = String(corpo.tipo || '')

    // ── Utilitários ──────────────────────────────────────────────────────
    const normalizar = (s) =>
      (s || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')

    const dataCurta = (iso) => (iso ? String(iso).slice(0, 10) : '')

    const hojeISO = () => new Date().toISOString().slice(0, 10)

    const emailValido = (s) => !s || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)

    const celularValido = (s) => {
      if (!s) return true
      const d = String(s).replace(/\D/g, '')
      return d.length === 10 || d.length === 11
    }

    const PAPEIS = ['Líder', 'Colaborador', 'Sócio', 'Outro']
    const papelOk = (p) => !p || PAPEIS.includes(p)

    const erro = (msg, status) => e.json(status || 400, { ok: false, erro: msg })

    try {
      // ═══════════════════════ LISTAGENS E TOTAIS ═══════════════════════

      if (tipo === 'listar_pessoas') {
        const busca = normalizar(String(corpo.busca || '').trim())
        let page = parseInt(corpo.page || '1', 10) || 1
        let perPage = parseInt(corpo.perPage || '25', 10) || 25
        if (perPage < 1 || perPage > 100) perPage = 25

        const todas = $app.findRecordsByFilter('participants', 'id != ""', '-created', 0, 0)

        // Vínculos (person_companies) e obras para a coluna "Obra".
        const nomeObra = {}
        try {
          const obras = $app.findRecordsByFilter('companies', 'id != ""', '-created', 0, 0)
          for (const c of obras) nomeObra[c.id] = c.getString('name')
        } catch (err) {
          console.log('mvp listar_pessoas: companies: ' + err)
        }
        // vínculos ativos por pessoa: [{obra_id, papel}]
        const vinculosPorPessoa = {}
        try {
          const vinculos = $app.findRecordsByFilter(
            'person_companies',
            'end_date = ""',
            '-created',
            0,
            0,
          )
          for (const v of vinculos) {
            const pid = v.getString('participant_id')
            if (!pid) continue
            if (!vinculosPorPessoa[pid]) vinculosPorPessoa[pid] = []
            vinculosPorPessoa[pid].push({
              obra_id: v.getString('company_id'),
              papel: v.getString('role'),
            })
          }
        } catch (err) {
          console.log('mvp listar_pessoas: person_companies: ' + err)
        }

        const items = []
        for (const p of todas) {
          const vs = vinculosPorPessoa[p.id] || []
          const principal = vs[0] || null
          items.push({
            id: p.id,
            name: p.getString('name'),
            email: p.getString('email'),
            celular: p.getString('celular'),
            situacao: p.getString('situacao') || 'ativo',
            obra_id: principal ? principal.obra_id : '',
            obra_nome: principal && nomeObra[principal.obra_id] ? nomeObra[principal.obra_id] : '',
            obras_extras: Math.max(0, vs.length - 1),
            papel: principal ? principal.papel : '',
          })
        }

        let visiveis = items
        if (busca) {
          visiveis = visiveis.filter((f) =>
            [f.name, f.email, f.celular].some((c) => c && normalizar(c).includes(busca)),
          )
        }
        visiveis.sort((a, b) => normalizar(a.name).localeCompare(normalizar(b.name), 'pt-BR'))

        const totalItems = visiveis.length
        const totalPages = Math.max(1, Math.ceil(totalItems / perPage))
        if (page > totalPages) page = totalPages
        const inicio = (page - 1) * perPage

        return e.json(200, {
          ok: true,
          items: visiveis.slice(inicio, inicio + perPage),
          totalItems: totalItems,
          totalPages: totalPages,
          page: page,
        })
      }

      if (tipo === 'listar_obras') {
        const busca = normalizar(String(corpo.busca || '').trim())
        let page = parseInt(corpo.page || '1', 10) || 1
        let perPage = parseInt(corpo.perPage || '25', 10) || 25
        if (perPage < 1 || perPage > 100) perPage = 25

        const todas = $app.findRecordsByFilter('companies', 'id != ""', '-created', 0, 0)

        // Vínculos ativos por obra (contagem) e responsável = papel Líder ativo.
        const ativosPorObra = {}
        const liderPorObra = {}
        try {
          const vinculos = $app.findRecordsByFilter(
            'person_companies',
            'end_date = ""',
            '-created',
            0,
            0,
          )
          for (const v of vinculos) {
            const cid = v.getString('company_id')
            if (!cid) continue
            if (!ativosPorObra[cid]) ativosPorObra[cid] = 0
            ativosPorObra[cid] = ativosPorObra[cid] + 1
            if (v.getString('role') === 'Líder' && !liderPorObra[cid]) {
              const pid = v.getString('participant_id')
              try {
                const pessoa = $app.findRecordById('participants', pid)
                liderPorObra[cid] = pessoa.getString('name')
              } catch (err) {
                // pessoa inexistente: responsável permanece vazio
              }
            }
          }
        } catch (err) {
          console.log('mvp listar_obras: person_companies: ' + err)
        }

        const items = []
        for (const c of todas) {
          const cid = c.id
          items.push({
            id: cid,
            name: c.getString('name'),
            responsavel: c.getString('responsavel') || liderPorObra[cid] || '',
            pessoas_ativas: ativosPorObra[cid] || 0,
            situacao: c.getString('situacao') || 'ativa',
          })
        }

        let visiveis = items
        if (busca) {
          visiveis = visiveis.filter((f) => f.name && normalizar(f.name).includes(busca))
        }
        visiveis.sort((a, b) => normalizar(a.name).localeCompare(normalizar(b.name), 'pt-BR'))

        const totalItems = visiveis.length
        const totalPages = Math.max(1, Math.ceil(totalItems / perPage))
        if (page > totalPages) page = totalPages
        const inicio = (page - 1) * perPage

        return e.json(200, {
          ok: true,
          items: visiveis.slice(inicio, inicio + perPage),
          totalItems: totalItems,
          totalPages: totalPages,
          page: page,
        })
      }

      if (tipo === 'totais') {
        const pessoas = $app.countRecords('participants')
        const obras = $app.countRecords('companies')
        return e.json(200, { ok: true, pessoas: pessoas, obras: obras })
      }

      // ═══════════════════════ CADASTROS ════════════════════════════════

      if (tipo === 'criar_pessoa') {
        const nome = String(corpo.nome || '').trim()
        if (!nome) return erro('O nome da pessoa é obrigatório')
        const email = String(corpo.email || '').trim()
        const celular = String(corpo.celular || '').trim()
        if (!emailValido(email)) return erro('E-mail inválido')
        if (!celularValido(celular))
          return erro('Celular inválido — use DDD + número (10 ou 11 dígitos)')
        const papel = String(corpo.papel || '').trim()
        if (!papelOk(papel)) return erro('Papel inválido')

        const col = $app.findCollectionByNameOrId('participants')
        const rec = new Record(col)
        rec.set('name', nome)
        if (email) rec.set('email', email)
        if (celular) rec.set('celular', celular)
        rec.set('situacao', corpo.situacao === 'inativo' ? 'inativo' : 'ativo')
        if (corpo.anotacoes) rec.set('anotacoes', String(corpo.anotacoes))
        if (corpo.processo) rec.set('processo', String(corpo.processo))
        if (corpo.educador) rec.set('educador_txt', String(corpo.educador))
        $app.save(rec)
        return e.json(200, { ok: true, id: rec.id })
      }

      if (tipo === 'criar_obra') {
        const nome = String(corpo.nome || '').trim()
        if (!nome) return erro('O nome da obra é obrigatório')
        // companies.name é único — nome repetido é erro claro, não 500.
        try {
          const existente = $app.findFirstRecordByFilter('companies', 'name = {:n}', { n: nome })
          if (existente) return erro('Já existe uma obra com este nome')
        } catch (err) {
          // sem duplicata: segue
        }

        const col = $app.findCollectionByNameOrId('companies')
        const rec = new Record(col)
        rec.set('name', nome)
        if (corpo.segmento) rec.set('segmento', String(corpo.segmento))
        if (corpo.cidade) rec.set('cidade', String(corpo.cidade))
        if (corpo.responsavel) rec.set('responsavel', String(corpo.responsavel))
        rec.set('situacao', corpo.situacao === 'inativa' ? 'inativa' : 'ativa')
        if (corpo.anotacoes) rec.set('anotacoes', String(corpo.anotacoes))
        $app.save(rec)
        return e.json(200, { ok: true, id: rec.id })
      }

      // ═══════════════════════ FICHAS ═══════════════════════════════════

      if (tipo === 'obter_pessoa') {
        const id = String(corpo.id || '')
        if (!id) return erro('Identificador da pessoa ausente')
        let p
        try {
          p = $app.findRecordById('participants', id)
        } catch (err) {
          return e.json(404, { ok: false, erro: 'Pessoa não encontrada' })
        }

        const vinculos = []
        try {
          const vs = $app.findRecordsByFilter(
            'person_companies',
            'participant_id = {:p} && end_date = ""',
            '-created',
            0,
            0,
            { p: id },
          )
          for (const v of vs) {
            const cid = v.getString('company_id')
            let obraNome = ''
            try {
              obraNome = $app.findRecordById('companies', cid).getString('name')
            } catch (err) {
              obraNome = ''
            }
            vinculos.push({
              id: v.id,
              obra_id: cid,
              obra_nome: obraNome,
              papel: v.getString('role'),
              inicio_em: dataCurta(v.getString('start_date')),
            })
          }
        } catch (err) {
          console.log('mvp obter_pessoa: vínculos: ' + err)
        }

        return e.json(200, {
          ok: true,
          ficha: {
            id: p.id,
            nome: p.getString('name'),
            email: p.getString('email'),
            celular: p.getString('celular'),
            processo: p.getString('processo'),
            educador: p.getString('educador_txt'),
            situacao: p.getString('situacao') || 'ativo',
            anotacoes: p.getString('anotacoes'),
            vinculos: vinculos,
          },
        })
      }

      if (tipo === 'obter_obra') {
        const id = String(corpo.id || '')
        if (!id) return erro('Identificador da obra ausente')
        let c
        try {
          c = $app.findRecordById('companies', id)
        } catch (err) {
          return e.json(404, { ok: false, erro: 'Obra não encontrada' })
        }

        const pessoas = []
        try {
          const vs = $app.findRecordsByFilter(
            'person_companies',
            'company_id = {:c} && end_date = ""',
            '-created',
            0,
            0,
            { c: id },
          )
          for (const v of vs) {
            const pid = v.getString('participant_id')
            let nome = ''
            try {
              nome = $app.findRecordById('participants', pid).getString('name')
            } catch (err) {
              nome = ''
            }
            pessoas.push({
              vinculo_id: v.id,
              pessoa_id: pid,
              nome: nome,
              papel: v.getString('role'),
              inicio_em: dataCurta(v.getString('start_date')),
            })
          }
          pessoas.sort((a, b) => normalizar(a.nome).localeCompare(normalizar(b.nome), 'pt-BR'))
        } catch (err) {
          console.log('mvp obter_obra: vínculos: ' + err)
        }

        return e.json(200, {
          ok: true,
          ficha: {
            id: c.id,
            nome: c.getString('name'),
            segmento: c.getString('segmento'),
            cidade: c.getString('cidade'),
            responsavel: c.getString('responsavel'),
            situacao: c.getString('situacao') || 'ativa',
            anotacoes: c.getString('anotacoes'),
            pessoas: pessoas,
          },
        })
      }

      // ═══════════════════ FLUXO "ADICIONAR PESSOAS" ════════════════════

      if (tipo === 'buscar_pessoas_obra') {
        const obraId = String(corpo.obra_id || '')
        const busca = normalizar(String(corpo.busca || '').trim())
        if (!obraId) return erro('Obra ausente')

        // Pessoas com vínculo ATIVO nesta obra — etiqueta "já vinculada".
        const ativas = {}
        try {
          const vs = $app.findRecordsByFilter(
            'person_companies',
            'company_id = {:c} && end_date = ""',
            '-created',
            0,
            0,
            { c: obraId },
          )
          for (const v of vs) {
            ativas[v.getString('participant_id')] = v.getString('role')
          }
        } catch (err) {
          console.log('mvp buscar_pessoas_obra: vínculos ativos: ' + err)
        }

        const todas = $app.findRecordsByFilter('participants', 'id != ""', '-created', 0, 0)
        const items = []
        for (const p of todas) {
          items.push({
            id: p.id,
            name: p.getString('name'),
            email: p.getString('email'),
            celular: p.getString('celular'),
            situacao: p.getString('situacao') || 'ativo',
            papel_atual: ativas[p.id] || '',
            ja_vinculada: !!ativas[p.id],
          })
        }

        let visiveis = items
        if (busca) {
          visiveis = visiveis.filter((f) =>
            [f.name, f.email, f.celular].some((c2) => c2 && normalizar(c2).includes(busca)),
          )
        }
        visiveis.sort((a, b) => normalizar(a.name).localeCompare(normalizar(b.name), 'pt-BR'))
        return e.json(200, { ok: true, items: visiveis })
      }

      if (tipo === 'vincular_pessoas') {
        const obraId = String(corpo.obra_id || '')
        if (!obraId) return erro('Obra ausente')
        try {
          $app.findRecordById('companies', obraId)
        } catch (err) {
          return e.json(404, { ok: false, erro: 'Obra não encontrada' })
        }
        const lista = Array.isArray(corpo.vinculos) ? corpo.vinculos : []
        if (lista.length === 0) return erro('Nenhuma pessoa selecionada')

        const criados = []
        for (const item of lista) {
          const pid = String(item.pessoa_id || '')
          if (!pid) return erro('Pessoa ausente em um dos vínculos')
          try {
            $app.findRecordById('participants', pid)
          } catch (err) {
            return e.json(404, { ok: false, erro: 'Pessoa não encontrada: ' + pid })
          }
          const papel = String(item.papel || 'Colaborador')
          if (!papelOk(papel)) return erro('Papel inválido')
          const inicio = String(item.inicio_em || '').trim() || hojeISO()

          // Regra: não permitir DOIS vínculos ativos da mesma pessoa na mesma obra.
          const duplicado = $app.findFirstRecordByFilter(
            'person_companies',
            'participant_id = {:p} && company_id = {:c} && end_date = ""',
            { p: pid, c: obraId },
          )
          if (duplicado) {
            return erro('Uma das pessoas já está vinculada a esta obra')
          }

          const col = $app.findCollectionByNameOrId('person_companies')
          const rec = new Record(col)
          rec.set('participant_id', pid)
          rec.set('company_id', obraId)
          rec.set('role', papel)
          rec.set('start_date', inicio)
          rec.set('relationship_type', 'atual')
          $app.save(rec)
          criados.push(rec.id)
        }
        return e.json(200, { ok: true, criados: criados })
      }

      if (tipo === 'criar_pessoa_vinculo') {
        const obraId = String(corpo.obra_id || '')
        if (!obraId) return erro('Obra ausente')
        try {
          $app.findRecordById('companies', obraId)
        } catch (err) {
          return e.json(404, { ok: false, erro: 'Obra não encontrada' })
        }
        const nome = String(corpo.nome || '').trim()
        if (!nome) return erro('O nome da pessoa é obrigatório')
        const email = String(corpo.email || '').trim()
        const celular = String(corpo.celular || '').trim()
        if (!emailValido(email)) return erro('E-mail inválido')
        if (!celularValido(celular))
          return erro('Celular inválido — use DDD + número (10 ou 11 dígitos)')
        const papel = String(corpo.papel || 'Colaborador')
        if (!papelOk(papel)) return erro('Papel inválido')
        const inicio = String(corpo.inicio_em || '').trim() || hojeISO()

        // Pessoa E vínculo na MESMA operação.
        const colP = $app.findCollectionByNameOrId('participants')
        const pessoa = new Record(colP)
        pessoa.set('name', nome)
        if (email) pessoa.set('email', email)
        if (celular) pessoa.set('celular', celular)
        pessoa.set('situacao', 'ativo')
        $app.save(pessoa)

        const colV = $app.findCollectionByNameOrId('person_companies')
        const vinc = new Record(colV)
        vinc.set('participant_id', pessoa.id)
        vinc.set('company_id', obraId)
        vinc.set('role', papel)
        vinc.set('start_date', inicio)
        vinc.set('relationship_type', 'atual')
        $app.save(vinc)

        return e.json(200, { ok: true, pessoa_id: pessoa.id, vinculo_id: vinc.id })
      }

      if (tipo === 'desvincular') {
        const vinculoId = String(corpo.vinculo_id || '')
        if (!vinculoId) return erro('Vínculo ausente')
        let v
        try {
          v = $app.findRecordById('person_companies', vinculoId)
        } catch (err) {
          return e.json(404, { ok: false, erro: 'Vínculo não encontrado' })
        }
        if (v.getString('end_date')) {
          return erro('Este vínculo já está encerrado')
        }
        // NUNCA DELETE: preenche fim_em (end_date) e preserva o histórico.
        v.set('end_date', hojeISO())
        v.set('relationship_type', 'historico')
        $app.save(v)
        return e.json(200, { ok: true })
      }

      if (tipo === 'atualizar_anotacoes') {
        const alvo = String(corpo.tipo || '')
        const id = String(corpo.id || '')
        if (!id) return erro('Identificador ausente')
        if (alvo !== 'pessoa' && alvo !== 'obra') return erro('Tipo inválido')
        const colecao = alvo === 'pessoa' ? 'participants' : 'companies'
        let rec
        try {
          rec = $app.findRecordById(colecao, id)
        } catch (err) {
          return e.json(404, { ok: false, erro: 'Registro não encontrado' })
        }
        rec.set('anotacoes', String(corpo.anotacoes || ''))
        $app.save(rec)
        return e.json(200, { ok: true })
      }

      return erro('Ação desconhecida: ' + tipo)
    } catch (err) {
      return e.json(500, {
        ok: false,
        erro:
          'Falha interna ao processar a ação: ' + (err && err.message ? err.message : String(err)),
      })
    }
  },
  $apis.requireAuth(),
)
