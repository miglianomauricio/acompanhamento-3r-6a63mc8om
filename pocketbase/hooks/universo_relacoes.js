/**
 * universo_relacoes.js — Universo de Relações (Bloco 3.1, Master-only).
 *
 * Página inicial institucional do Universo de Relações. Indicadores do
 * patrimônio relacional obtidos SOMENTE aqui, por consulta autorizada: a
 * rota exige sessão válida E papel Master ('admin' em users); qualquer
 * outro chamador é negado ANTES de qualquer leitura (não-Master nunca
 * recebe número, nem "zero").
 *
 *   GET /backend/v1/relacoes/painel → 401 sem sessão; 403 não-Master;
 *     200 Master com AGREGADOS anônimos (sem nomes, e-mails ou ids).
 *
 * Princípios (restrições do Bloco 3): leitura apenas; nenhuma migração,
 * nenhum dado importado, nenhum registro alterado; nenhuma nova coleção.
 * AUTHZ_ENABLED permanece false — nada aqui ativa o mecanismo de
 * autorização nos fluxos existentes.
 *
 * Os indicadores são porNatureza agregados (COUNT DISTINCT), nunca linhas.
 */
routerAdd(
  'GET',
  '/backend/v1/relacoes/painel',
  (e) => {
    const auth = e.auth
    if (!auth) return e.json(401, { error: 'Autenticação necessária' })

    const role = auth.getString('role') || ''
    if (role !== 'admin') {
      return e.json(403, { error: 'Acesso restrito ao Master' })
    }

    try {
      // Pessoas: fichas de participantes — MESMA fonte e critérios do hook
      // universo_pessoas.js (GET /backend/v1/pessoas/listagem), que conta as
      // fichas cadastrais. Contas de educador NÃO entram no total; a contagem
      // é sempre dinâmica, derivada da coleção participants.
      const pessoasRows = arrayOf(new DynamicModel({ participantes: 0 }))
      $app
        .db()
        .newQuery('SELECT (SELECT COUNT(*) FROM participants) AS participantes')
        .all(pessoasRows)

      // Obras: empresas/organizações cadastradas.
      const obrasRows = arrayOf(new DynamicModel({ total: 0 }))
      $app.db().newQuery('SELECT COUNT(*) AS total FROM companies').all(obrasRows)

      // Vínculos: participações educativas ATIVAS (fonte canônica
      // participant_programs) + responsabilidades educativas ATIVAS
      // (responsibility_assignments, migração 0221/0226).
      const vinculosRows = arrayOf(new DynamicModel({ participacoes: 0, responsabilidades: 0 }))
      $app
        .db()
        .newQuery(
          "SELECT (SELECT COUNT(*) FROM participant_programs WHERE status = 'ativo') AS participacoes, " +
            "(SELECT COUNT(*) FROM responsibility_assignments WHERE status = 'ativa') AS responsabilidades",
        )
        .all(vinculosRows)

      // Pegadas: rastro de atividade (conversas realizadas, descobertas,
      // compromissos) — o que já aconteceu de fato.
      const pegadasRows = arrayOf(
        new DynamicModel({ conversas: 0, descobertas: 0, compromissos: 0 }),
      )
      $app
        .db()
        .newQuery(
          'SELECT (SELECT COUNT(*) FROM conversations) AS conversas, ' +
            '(SELECT COUNT(*) FROM discoveries) AS descobertas, ' +
            '(SELECT COUNT(*) FROM commitments) AS compromissos',
        )
        .all(pegadasRows)

      const pessoas = pessoasRows.length > 0 ? pessoasRows[0] : { participantes: 0 }
      const obras = obrasRows.length > 0 ? obrasRows[0] : { total: 0 }
      const vinculos =
        vinculosRows.length > 0 ? vinculosRows[0] : { participacoes: 0, responsabilidades: 0 }
      const pegadas =
        pegadasRows.length > 0 ? pegadasRows[0] : { conversas: 0, descobertas: 0, compromissos: 0 }

      // Bloco 3.5c — Memória: eventos publicados e marcos (memoria_eventos,
      // migração 0235). Apenas agregados publicados; nunca linhas.
      const memoriaRows = arrayOf(new DynamicModel({ publicados: 0, marcos: 0 }))
      $app
        .db()
        .newQuery(
          "SELECT (SELECT COUNT(*) FROM memoria_eventos WHERE estado = 'publicado') AS publicados, " +
            "(SELECT COUNT(*) FROM memoria_eventos WHERE estado = 'publicado' AND is_marco = 1) AS marcos",
        )
        .all(memoriaRows)
      const memoria = memoriaRows.length > 0 ? memoriaRows[0] : { publicados: 0, marcos: 0 }

      console.log(
        '[relacoes-painel] Master ' +
          auth.id +
          ' consultou indicadores: pessoas=' +
          pessoas.participantes +
          ' obras=' +
          obras.total +
          ' vinculos=' +
          (vinculos.participacoes + vinculos.responsabilidades),
      )

      return e.json(200, {
        pessoas: {
          participantes: pessoas.participantes,
          total: pessoas.participantes,
        },
        obras: { total: obras.total },
        vinculos: {
          participacoes_ativas: vinculos.participacoes,
          responsabilidades_ativas: vinculos.responsabilidades,
          total: vinculos.participacoes + vinculos.responsabilidades,
        },
        pegadas: {
          conversas: pegadas.conversas,
          descobertas: pegadas.descobertas,
          compromissos: pegadas.compromissos,
        },
        // Bloco 3.5c — Memória: publicados e marcos em memoria_eventos.
        memoria: {
          publicados: memoria.publicados,
          marcos: memoria.marcos,
        },
      })
    } catch (err) {
      return e.json(500, {
        error:
          'Falha ao obter os indicadores do patrimônio relacional: ' +
          (err && err.message ? err.message : String(err)),
      })
    }
  },
  $apis.requireAuth(),
)
