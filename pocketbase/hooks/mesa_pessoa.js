/**
 * mesa_pessoa.js — Mesa da Pessoa (Bloco 3.3c, Master-only).
 *
 * Mesmo padrão de universo_pessoas.js: a rota exige sessão válida E papel
 * Master ('admin' em users); qualquer outro chamador é negado ANTES de
 * qualquer leitura (não-Master nunca recebe linha, nem "zero").
 *
 *   GET /backend/v1/pessoas/mesa/{id} → 401 sem sessão; 403 não-Master;
 *     404 id inexistente; 200 Master com TODOS os dados da Mesa em uma
 *     resposta (somente consulta — nenhum registro é alterado).
 *
 * Fontes de dados (somente leitura, campos cadastrais; nada confidencial):
 *   participants        — ficha da pessoa (identidade, cargo, contatos, datas,
 *                         origem do cadastro, cuidador_id, metanoia_profile_id)
 *   metanoia_profiles   — perfil Metanoia (nome)
 *   users               — cuidador (nome) e educadores de participant_programs
 *   person_companies    — vínculos com obras (is_primary, relationship_type)
 *   companies           — obras
 *   participant_programs — processos educativos (educador_id canônico, status)
 *
 * Campos vazios são devolvidos como "" (a página mostra "—"), sem inventar.
 * Conteúdos educativos confidenciais (anamnese, descobertas, notas) NÃO são
 * lidos. AUTHZ_ENABLED permanece false; nenhuma migração; nenhum registro
 * alterado; nenhuma permissão ampliada.
 */

routerAdd(
  'GET',
  '/backend/v1/pessoas/mesa/{id}',
  (e) => {
    const auth = e.auth
    if (!auth) return e.json(401, { error: 'Autenticação necessária' })
    if ((auth.getString('role') || '') !== 'admin') {
      return e.json(403, { error: 'Acesso restrito ao Master' })
    }

    try {
      const id = e.request.pathValue('id') || ''
      if (!id) return e.json(404, { error: 'Pessoa não encontrada' })

      // ── Ficha da pessoa (única leitura obrigatória) ──
      let p
      try {
        p = $app.findRecordById('participants', id)
      } catch (err) {
        return e.json(404, { error: 'Pessoa não encontrada' })
      }

      // ── Ficha cadastral (somente campos não confidenciais) ──
      const ficha = {
        id: p.id,
        name: p.getString('name'),
        cargo: p.getString('role'),
        team: p.getString('team'),
        email: p.getString('email'),
        celular: p.getString('celular'),
        status: p.getString('status'),
        registry_status: p.getString('registry_status'),
        cuidador_id: p.getString('cuidador_id'),
        metanoia_profile_id: p.getString('metanoia_profile_id'),
        company_id: p.getString('company_id'),
        birth_date: p.getString('birth_date'),
        cadastro_origem: p.getString('cadastro_origem'),
        external_id: p.getString('external_id'),
        source_system: p.getString('source_system'),
        avatar: p.getString('avatar'),
        user_id: p.getString('user_id'),
        created: p.getString('created'),
        updated: p.getString('updated'),
      }

      // ── Perfil Metanoia ──
      let perfil = null
      if (ficha.metanoia_profile_id) {
        try {
          const perfilRec = $app.findRecordById('metanoia_profiles', ficha.metanoia_profile_id)
          perfil = {
            id: perfilRec.id,
            name: perfilRec.getString('name'),
            description: perfilRec.getString('description'),
          }
        } catch (err) {
          console.log('mesa_pessoa: perfil indisponível: ' + err)
        }
      }

      // ── Cuidador (referencia users) ──
      let cuidador = null
      if (ficha.cuidador_id) {
        try {
          const cuidRec = $app.findRecordById('users', ficha.cuidador_id)
          cuidador = { id: cuidRec.id, name: cuidRec.getString('name') }
        } catch (err) {
          console.log('mesa_pessoa: cuidador indisponível: ' + err)
        }
      }

      // ── Vínculos com obras (person_companies) ──
      const vinculos = []
      try {
        const regs = $app.findRecordsByFilter(
          'person_companies',
          'participant_id = "' + id.replace(/"/g, '') + '"',
          '-is_primary',
          0,
          0,
        )
        for (const v of regs) {
          const companyId = v.getString('company_id')
          let obraNome = ''
          let obra = null
          if (companyId) {
            try {
              const c = $app.findRecordById('companies', companyId)
              obraNome = c.getString('name')
              obra = { id: c.id, name: obraNome }
            } catch (err) {
              console.log('mesa_pessoa: obra do vínculo indisponível: ' + err)
            }
          }
          vinculos.push({
            id: v.id,
            company_id: companyId,
            obra_nome: obraNome,
            obra: obra,
            role: v.getString('role'),
            relationship_type: v.getString('relationship_type'),
            start_date: v.getString('start_date'),
            end_date: v.getString('end_date'),
            is_primary: v.getBool('is_primary'),
            notes: v.getString('notes'),
          })
        }
      } catch (err) {
        console.log('mesa_pessoa: person_companies indisponível: ' + err)
      }

      // ── Processos educativos (participant_programs; educador_id canônico) ──
      const processos = []
      try {
        const regs = $app.findRecordsByFilter(
          'participant_programs',
          'participant_id = "' + id.replace(/"/g, '') + '"',
          '-created',
          0,
          0,
        )
        for (const r of regs) {
          const programId = r.getString('program_id')
          const educadorId = r.getString('educador_id')
          let programaNome = ''
          let educadorNome = ''
          try {
            const prog = $app.findRecordById('programs', programId)
            programaNome = prog.getString('name')
          } catch (err) {
            console.log('mesa_pessoa: programa indisponível: ' + err)
          }
          if (educadorId) {
            try {
              const ed = $app.findRecordById('users', educadorId)
              educadorNome = ed.getString('name')
            } catch (err) {
              console.log('mesa_pessoa: educador indisponível: ' + err)
            }
          }
          processos.push({
            id: r.id,
            program_id: programId,
            programa_nome: programaNome,
            educador_id: educadorId,
            educador_nome: educadorNome,
            status: r.getString('status'),
            data_inicio: r.getString('data_inicio'),
            created: r.getString('created'),
          })
        }
      } catch (err) {
        console.log('mesa_pessoa: participant_programs indisponível: ' + err)
      }

      // ── História da relação / pegadas: sem coleção de pegadas nesta rodada —
      //    seção renderizada como estado vazio identificado, sem inventar. ──
      return e.json(200, {
        mesa: {
          ficha: ficha,
          perfil: perfil,
          cuidador: cuidador,
          vinculos: vinculos,
          processos: processos,
          historia: [], // ainda sem modelo de pegadas — estado vazio declarado
        },
      })
    } catch (err) {
      return e.json(500, {
        error:
          'Falha ao obter os dados da Mesa da Pessoa: ' +
          (err && err.message ? err.message : String(err)),
      })
    }
  },
  $apis.requireAuth(),
)
