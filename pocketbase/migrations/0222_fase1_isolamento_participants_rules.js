// 0222 — Fase 1 do isolamento de permissões (2B-3) — Universo de Relações — Metanoia
//
// Escopo: APENAS listRule e viewRule da coleção `participants`.
// createRule / updateRule / deleteRule NÃO são tocados.
// Nenhum dado migrado. Nenhum hook, rota, gate ou interface alterada.
//
// Regra ALVO (doc. 14 seção 5, com as correções desta execução):
//
//   @request.auth.role = 'admin'
//   || (@request.auth.role = 'educador' && (
//         educador_id = @request.auth.id
//         || (participant_programs_via_participant_id.educador_id = @request.auth.id
//             && participant_programs_via_participant_id.status = 'ativo')
//      ))
//   || user_id = @request.auth.id
//   || (email = @request.auth.email && @request.auth.email != '')
//
// Correções em relação ao texto PROPOSTO do doc. 14 seção 5 (justificadas):
//   a) Back-relation: `participant_programs_via_participant.educador_id` foi RECUSADO
//      pelo PocketBase ("missing back relation field") na tentativa anterior. O nome
//      real do campo de relação em participant_programs é `participant_id` (relation
//      required → participants, schema live), portanto o caminho correto é
//      `participant_programs_via_participant_id` (com `_id`). Notação oficial:
//      <coleção>_via_<campoDeRelação>.
//   b) Filtro de status: cláusula de participação restrita a status = 'ativo'
//      (Decisão 1 / D-9 — o fallback do my-educator restrito a ativo orienta a regra
//      da carteira). As duas condições no mesmo caminho via_ referem-se à MESMA linha
//      de participação (join única), logo o educador casa com "pelo menos uma
//      participação ATIVA minha". Sem a restrição, a cláusula incluiria participações
//      encerradas/pausadas — não autorizado nesta fase.
//   c) `educador_id = @request.auth.id` da ficha é MANTIDO (doc. 14 seção 5 cláusula 2,
//      D-11: participants.educador_id é a referência geral/legado da carteira pela
//      ficha). Não há aqui AMPLIAÇÃO: o que a fase 1 elimina é a cláusula isolada
//      `@request.auth.id != ''` herdada da 0030 (listagem integral para educador).
//      Nenhuma cláusula por cuidador_id (D-2/D-4/D-11) e nenhuma por programa
//      (D-12 — responsabilidade por programa NÃO concede acesso ao cadastro de todos
//      os participantes dele).
//
// Leitura cláusula a cláusula:
//   1. role = 'admin'           — Master preserva acesso integral (impacto zero).
//   2. educador_id = auth.id    — carteira pela FICHA (referência geral/legado, D-11).
//   3. participant_programs_via_participant_id.educador_id = auth.id && status = 'ativo'
//      — carteira pela PARTICIPAÇÃO ATIVA (fonte canônica, D-11 + D-9). Múltiplos
//      educadores da mesma pessoa entram naturalmente (D-10), cada um vê a pessoa
//      pelas participações ativas que são suas.
//   4. user_id = auth.id        — participante vê o próprio cadastro (S2).
//   5. email = auth.email       — compatibilidade de identidade (fase 1 preserva;
//      sem igualdade de e-mail ANÔNIMA — exige @request.auth.email != '').
//
// Estado medido (doc. 14 seção 3): 35 participações, TODAS ativas e todas com
// educador — a restrição de status NÃO reduz carteira legítima hoje; protege contra
// participações futuras encerradas/pausadas gerarem carteira.
//
// Reversão: o down restaura BYTE A BYTE o texto anterior das duas regras
// (lido do schema live antes da migração e registrado abaixo):
//   list: @request.auth.role = 'admin' || @request.auth.role = 'educador' || (@request.auth.id != '' && user_id = @request.auth.id)
//   view: idem
//
// Testes de referência: TP1–TP8 / TN1–TN7 (doc. 14 seção 5.2) e S1–S14 (doc. 05/06).

migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('participants')

    // Guarda de segurança: só aplicar se as regras vigentes forem as esperadas
    // (texto da 0030/0052; comparação normaliza espaços em branco). Qualquer
    // desvio real aborta a migração.
    const expectedList =
      "@request.auth.role = 'admin' || @request.auth.role = 'educador' || (@request.auth.id != '' && user_id = @request.auth.id)"
    const norm = (s) =>
      String(s === null || s === undefined ? '' : s)
        .replace(/\s+/g, ' ')
        .trim()
    if (norm(col.listRule) !== norm(expectedList) || norm(col.viewRule) !== norm(expectedList)) {
      throw new Error(
        '0222: regras atuais de participants.listRule/viewRule divergem do texto esperado (0030). Migração abortada para evitar sobrescrever estado inesperado. Atual: list=' +
          col.listRule +
          ' view=' +
          col.viewRule,
      )
    }

    // Sintaxe de back-relation (PocketBase v0.36): <coleção>_via_<campoDeRelação>.
    // O campo de relação em participant_programs que aponta para participants é
    // `participant_id`, logo o caminho é `participant_programs_via_participant_id`.
    // As duas condições do mesmo caminho via_ referem-se à MESMA linha de
    // participação (join única): "pelo menos uma participação ativa minha".
    const newRule =
      "@request.auth.role = 'admin' " +
      "|| (@request.auth.role = 'educador' && (educador_id = @request.auth.id " +
      '|| (participant_programs_via_participant_id.educador_id = @request.auth.id ' +
      "&& participant_programs_via_participant_id.status = 'ativo'))) " +
      '|| user_id = @request.auth.id ' +
      "|| (email = @request.auth.email && @request.auth.email != '')"

    col.listRule = newRule
    col.viewRule = newRule
    app.save(col)
  },
  (app) => {
    // Down: restaura byte a byte o texto anterior (migração 0030 / 0052).
    const col = app.findCollectionByNameOrId('participants')
    col.listRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'educador' || (@request.auth.id != '' && user_id = @request.auth.id)"
    col.viewRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'educador' || (@request.auth.id != '' && user_id = @request.auth.id)"
    app.save(col)
  },
)
