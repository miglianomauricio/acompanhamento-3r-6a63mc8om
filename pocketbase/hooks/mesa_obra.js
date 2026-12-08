/**
 * mesa_obra.js — Mesa da Obra (Bloco 3.4, Entrega 2, Master-only).
 *
 * Mesmo padrão de mesa_pessoa.js / universo_obras.js: a rota exige sessão
 * válida E papel Master ('admin' em users); qualquer outro chamador é negado
 * ANTES de qualquer leitura (não-Master nunca recebe linha, nem "zero").
 *
 *   GET /backend/v1/obras/mesa/{id} → 401 sem sessão; 403 não-Master;
 *     404 id inexistente; 200 Master com TODOS os dados da Mesa em uma
 *     resposta (somente consulta — nenhum registro é alterado).
 *
 * Fontes de dados (somente leitura, campos cadastrais; nada confidencial):
 *   companies           — ficha da obra (identidade, contatos, financeiro,
 *                         origem do cadastro, cuidador_id)
 *   users               — cuidador (nome), pessoas vinculadas, educadores
 *   person_companies    — vínculos de pessoas com a obra (is_primary,
 *                         relationship_type "atual"/"historico")
 *   participants        — nome, cargo e perfil Metanoia oficial
 *                         (metanoia_profile_id — atribuição registrada, NUNCA
 *                         presumida a partir do programa) de cada pessoa
 *                         vinculada
 *   participant_programs — processos educativos das pessoas vinculadas
 *                         (status, educador_id canônico, data_inicio)
 *   programs            — nome do programa de cada processo educativo
 *   metanoia_profiles   — nome do perfil Metanoia atribuído (quando houver)
 *   educational_artifacts — alicerces da obra (Bloco 3.4c, estrutura
 *                         definitiva): propósito (type 'proposito', valor já
 *                         migrado no select; vigente = is_current=true, um
 *                         único por obra), desafio da obra
 *                         ('desafio_empresa'), código de nobreza
 *                         ('codigo_nobreza') e trama ('trama'), ligados por
 *                         company_id — todo o histórico de versões é
 *                         devolvido, nada é sobrescrito.
 *                         O ano de referência vem do campo numérico
 *                         reference_year (migração 0234), INDEPENDENTE de
 *                         created e version — NUNCA desses. Sem ano, "".
 *
 * TRÊS situações distintas e separadas (nada fundido, nada inventado):
 *   1. situação CADASTRAL da obra     — mesma derivação da listagem
 *      (universo_obras.js): ativa / historica / sem_vinculos, a partir dos
 *      relationship_type de person_companies
 *   2. situação de CADA VÍNCULO       — relationship_type do vínculo
 *   3. situação de CADA PROCESSO      — status de participant_programs
 *
 * Campos vazios são devolvidos como "" (a página mostra "—"), sem inventar.
 * Conteúdos educativos confidenciais (anamnese, descobertas, notas) NÃO são
 * lidos. AUTHZ_ENABLED permanece false; nenhuma migração; nenhum registro
 * alterado; nenhuma permissão ampliada.
 */

routerAdd(
  'GET',
  '/backend/v1/obras/mesa/{id}',
  (e) => {
    const auth = e.auth
    if (!auth) return e.json(401, { error: 'Autenticação necessária' })
    if ((auth.getString('role') || '') !== 'admin') {
      return e.json(403, { error: 'Acesso restrito ao Master' })
    }

    try {
      const id = e.request.pathValue('id') || ''
      if (!id) return e.json(404, { error: 'Obra não encontrada' })

      // ── Ficha da obra (única leitura obrigatória) ──
      let c
      try {
        c = $app.findRecordById('companies', id)
      } catch (err) {
        return e.json(404, { error: 'Obra não encontrada' })
      }

      const ficha = {
        id: c.id,
        name: c.getString('name'),
        razao_social: c.getString('razao_social'),
        cnpj: c.getString('cnpj'),
        contact: c.getString('contact'),
        notes: c.getString('notes'),
        billing_address: c.getString('billing_address'),
        financial_contact_name: c.getString('financial_contact_name'),
        financial_contact_email: c.getString('financial_contact_email'),
        financial_contact_phone: c.getString('financial_contact_phone'),
        payment_terms: c.getString('payment_terms'),
        cuidador_id: c.getString('cuidador_id'),
        cadastro_origem: c.getString('cadastro_origem'),
        external_id: c.getString('external_id'),
        source_system: c.getString('source_system'),
        created: c.getString('created'),
        updated: c.getString('updated'),
      }

      // ── Cuidador (referencia users) ──
      let cuidador = null
      if (ficha.cuidador_id) {
        try {
          const cuidRec = $app.findRecordById('users', ficha.cuidador_id)
          cuidador = { id: cuidRec.id, name: cuidRec.getString('name') }
        } catch (err) {
          console.log('mesa_obra: cuidador indisponível: ' + err)
        }
      }

      // ── Pessoas vinculadas (person_companies) ──
      const vinculos = []
      const pessoasIds = {}
      try {
        const regs = $app.findRecordsByFilter(
          'person_companies',
          'company_id = "' + id.replace(/"/g, '') + '"',
          '-is_primary',
          0,
          0,
        )
        for (const v of regs) {
          const pessoaId = v.getString('participant_id')
          let pessoaNome = ''
          let pessoaCargo = ''
          let pessoaStatus = ''
          let perfilId = ''
          let perfilNome = ''
          if (pessoaId) {
            pessoasIds[pessoaId] = true
            try {
              const p = $app.findRecordById('participants', pessoaId)
              pessoaNome = p.getString('name')
              pessoaCargo = p.getString('role')
              pessoaStatus = p.getString('status')
              // Perfil Metanoia EFETIVAMENTE conquistado e REGISTRADO — o campo
              // relation de participants (1B.2). NUNCA presumido a partir do
              // programa cursado; vazio quando não houver atribuição oficial.
              perfilId = p.getString('metanoia_profile_id')
            } catch (err) {
              console.log('mesa_obra: pessoa do vínculo indisponível: ' + err)
            }
          }
          const relType = v.getString('relationship_type')
          vinculos.push({
            id: v.id,
            pessoa_id: pessoaId,
            pessoa_nome: pessoaNome,
            cargo: pessoaCargo,
            status_pessoa: pessoaStatus,
            situacao_vinculo: relType === 'historico' ? 'historica' : 'atual',
            role: v.getString('role'),
            relationship_type: relType,
            start_date: v.getString('start_date'),
            end_date: v.getString('end_date'),
            is_primary: v.getBool('is_primary'),
            notes: v.getString('notes'),
            perfil_id: perfilId,
            perfil_nome: perfilNome,
          })
        }
      } catch (err) {
        console.log('mesa_obra: person_companies indisponível: ' + err)
      }

      // ── Nome de cada perfil atribuído (metanoia_profiles) — cache por id ──
      const perfisNome = {}
      for (const v of vinculos) {
        if (!v.perfil_id) continue
        let nome = perfisNome[v.perfil_id]
        if (nome === undefined) {
          nome = ''
          try {
            const mp = $app.findRecordById('metanoia_profiles', v.perfil_id)
            nome = mp.getString('name')
          } catch (err) {
            console.log('mesa_obra: perfil Metanoia indisponível: ' + err)
          }
          perfisNome[v.perfil_id] = nome
        }
        v.perfil_nome = nome
      }

      // ── Processos educativos das pessoas vinculadas (participant_programs;
      //    educador_id canônico). Sem vínculos, nada é consultado aqui. ──
      const processos = []
      const programasNome = {}
      const educadoresNome = {}
      const idsPessoas = Object.keys(pessoasIds)
      if (idsPessoas.length > 0) {
        try {
          const filtros = idsPessoas.map(
            (pid) => 'participant_id = "' + pid.replace(/"/g, '') + '"',
          )
          const regs = $app.findRecordsByFilter(
            'participant_programs',
            filtros.join(' || '),
            '-created',
            0,
            0,
          )
          for (const r of regs) {
            const programId = r.getString('program_id')
            const educadorId = r.getString('educador_id')
            let programaNome = programasNome[programId]
            if (programaNome === undefined) {
              programaNome = ''
              try {
                const prog = $app.findRecordById('programs', programId)
                programaNome = prog.getString('name')
              } catch (err) {
                console.log('mesa_obra: programa indisponível: ' + err)
              }
              programasNome[programId] = programaNome
            }
            let educadorNome = educadoresNome[educadorId]
            if (educadorId && educadorNome === undefined) {
              educadorNome = ''
              try {
                const ed = $app.findRecordById('users', educadorId)
                educadorNome = ed.getString('name')
              } catch (err) {
                console.log('mesa_obra: educador indisponível: ' + err)
              }
              educadoresNome[educadorId] = educadorNome
            }
            const pid = r.getString('participant_id')
            processos.push({
              id: r.id,
              pessoa_id: pid,
              pessoa_nome: (function () {
                for (const v of vinculos) {
                  if (v.pessoa_id === pid) return v.pessoa_nome
                }
                return ''
              })(),
              programa_id: programId,
              programa_nome: programaNome,
              educador_id: educadorId,
              educador_nome: educadorNome || '',
              status: r.getString('status'),
              data_inicio: r.getString('data_inicio'),
              created: r.getString('created'),
            })
          }
        } catch (err) {
          console.log('mesa_obra: participant_programs indisponível: ' + err)
        }
      }

      // ── Alicerces da Obra (educational_artifacts por company_id; Bloco 3.4c,
      //    estrutura definitiva — migração 0234). Somente consulta: nenhum
      //    registro é criado ou alterado aqui. Propósito = type 'proposito'
      //    (valor já migrado no select) com is_current=true — um único vigente
      //    por obra, garantido por índice único parcial + hook de integridade.
      //    Os demais alicerces devolvem TODAS as versões, do mais recente para
      //    o mais antigo; o ano vem de reference_year, nunca de created/version. ──
      const alicerces = {
        proposito: null,
        desafio: [],
        codigo_nobreza: [],
        trama: [],
      }
      try {
        const arts = $app.findRecordsByFilter(
          'educational_artifacts',
          'company_id = "' + id.replace(/"/g, '') + '"',
          '-created',
          0,
          0,
        )
        for (const a of arts) {
          const tipo = a.getString('type')
          const criado = a.getString('created')
          // content é editor (HTML) — convertido para texto puro; o HTML
          // NUNCA é renderizado na página, só o texto extraído.
          // Ano de referência: campo numérico reference_year (migração 0234),
          // INDEPENDENTE de created e version — NUNCA desses. Sem ano, "".
          const anoBruto = a.getInt('reference_year')
          const anoReferencia = anoBruto > 0 ? String(anoBruto) : ''
          const conteudo = a
            .getString('content')
            .replace(/<br\s*\/?>/gi, '\n')
            .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
            .replace(/<[^>]*>/g, '')
            .replace(/[ \t]+/g, ' ')
            .trim()
          const reg = {
            id: a.id,
            ano: anoReferencia,
            titulo: a.getString('title'),
            conteudo: conteudo,
            versao: a.getInt('version'),
            vigente: a.getBool('is_current'),
            changelog: a.getString('changelog'),
            created: criado,
          }
          if (tipo === 'proposito') {
            if (reg.vigente && !alicerces.proposito) alicerces.proposito = reg
          } else if (tipo === 'desafio_empresa') {
            alicerces.desafio.push(reg)
          } else if (tipo === 'codigo_nobreza') {
            alicerces.codigo_nobreza.push(reg)
          } else if (tipo === 'trama') {
            alicerces.trama.push(reg)
          }
        }
      } catch (err) {
        console.log('mesa_obra: educational_artifacts indisponível: ' + err)
      }

      // ── Situação cadastral da obra: MESMA derivação da listagem ──
      const vinculosAtuais = vinculos.filter((v) => v.situacao_vinculo === 'atual').length
      const vinculosHistoricos = vinculos.filter((v) => v.situacao_vinculo === 'historica').length
      let cadastro = 'sem_vinculos'
      if (vinculosAtuais > 0) cadastro = 'ativa'
      else if (vinculosHistoricos > 0) cadastro = 'historica'
      const ROTULO_SITUACAO = {
        ativa: 'Ativa',
        historica: 'Somente histórico',
        sem_vinculos: 'Sem vínculos',
      }

      const processosAtivos = processos.filter((p) => p.status === 'ativo').length
      const processosConcluidos = processos.filter(
        (p) => p.status !== 'ativo' && p.status !== '',
      ).length

      // ── História da relação / pegadas: sem coleção de pegadas nesta rodada —
      //    seção renderizada como estado vazio identificado, sem inventar. ──
      return e.json(200, {
        mesa: {
          ficha: ficha,
          cuidador: cuidador,
          vinculos: vinculos,
          processos: processos,
          alicerces: alicerces,
          historia: [], // ainda sem modelo de pegadas — estado vazio declarado
        },
        situacao: {
          cadastro: cadastro,
          cadastro_rotulo: ROTULO_SITUACAO[cadastro],
          vinculos_atuais: vinculosAtuais,
          vinculos_historicos: vinculosHistoricos,
          processos_ativos: processosAtivos,
          processos_concluidos: processosConcluidos,
        },
      })
    } catch (err) {
      return e.json(500, {
        error:
          'Falha ao obter os dados da Mesa da Obra: ' +
          (err && err.message ? err.message : String(err)),
      })
    }
  },
  $apis.requireAuth(),
)
