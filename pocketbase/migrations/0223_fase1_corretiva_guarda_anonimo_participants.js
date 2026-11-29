// 0223 — Fase 1 do isolamento de permissões (2B-3) — CORRETIVA — Universo de Relações — Metanoia
//
// Contexto: 0222 aplicou a regra do doc. 14 seção 5 (texto PROPOSTO), mas o teste
// anônimo REAL provou que ela EXPOE anonimamente fichas sem conta de acesso:
// GET /api/collections/participants/records (sem auth) retornou as fichas
// ab0ep9litq9y9uz (Shuellen) e voa771s22hy0x4i (Leandro Guerra) — user_id vazio.
// Causa: o texto do doc. 14 omitiu a guarda de autenticação que a regra anterior
// (0030) tinha. Para anônimo, @request.auth.id é '' e a cláusula isolada
// `user_id = @request.auth.id` degrada para `user_id = ''` — casa com toda ficha
// sem conta. A cláusula de e-mail já era protegida (`@request.auth.email != ''`),
// mas a de user_id não.
//
// Correção ÚNICA nesta migração (nada mais muda): adicionar a guarda
// `@request.auth.id != ''` a AMBAS as cláusulas de identidade. Com isso:
//   - Anônimo: nenhuma cláusula casa → 0 itens na listagem, 404 no GET individual
//     (requisito "bloqueado integralmente" + TN7). Corrige também a pendência do
//     doc. 07 (exposição das 2 fichas sem user_id), que permanecia aberta.
//   - Educador/Master/participante: textualmente idêntico ao texto aprovado — a
//     guarda é sempre verdadeira para qualquer usuário autenticado.
//
// Escopo: APENAS listRule e viewRule de `participants`. createRule/updateRule/
// deleteRule NÃO são tocados. Nenhum dado migrado. Nenhum hook, rota, gate ou
// interface alterada.
//
// Regra ALVO final (fase 1):
//
//   @request.auth.role = 'admin'
//   || (@request.auth.role = 'educador' && (
//         educador_id = @request.auth.id
//         || (participant_programs_via_participant_id.educador_id = @request.auth.id
//             && participant_programs_via_participant_id.status = 'ativo')
//      ))
//   || (@request.auth.id != '' && user_id = @request.auth.id)
//   || (@request.auth.id != '' && email = @request.auth.email && @request.auth.email != '')
//
// Leitura cláusula a cláusula:
//   1. role = 'admin'        — Master preserva acesso integral (impacto zero).
//   2. educador_id = auth.id — carteira pela FICHA (referência geral/legado, D-11).
//   3. participant_programs_via_participant_id.educador_id = auth.id && status='ativo'
//      — carteira pela PARTICIPAÇÃO ATIVA (fonte canônica D-11; status conforme
//      Decisão 1/D-9). Back-relation com `_id` (correção da falha anterior: o campo
//      de relação em participant_programs é `participant_id`, schema live). As duas
//      condições no mesmo caminho via_ referem-se à MESMA linha de participação
//      (join única): "pelo menos uma participação ativa minha". Múltiplos educadores
//      da mesma pessoa entram naturalmente (D-10).
//   4. user_id = auth.id com guarda @request.auth.id != '' — participante vê o
//      próprio cadastro (S2) e anônimo NÃO casa com ficha sem conta.
//   5. email = auth.email com guardas — compatibilidade de identidade (fase 1
//      preserva), anônimo nunca casa.
//
// Ausentes por design (a mudança real da fase 1): a cláusula isolada
// `@request.auth.id != ''` herdada da 0030 (listagem integral para educador);
// cláusula por cuidador_id (D-2/D-4/D-11); cláusula por programa (D-12 —
// responsabilidade por programa NÃO concede acesso ao cadastro de todos os
// participantes dele). NÃO usar participants.educador_id para AMPLIAR além da
// carteira aprovada (a cláusula 2 é a da ficha, doc. 14 seção 5 cláusula 2).
//
// Reversão: o down restaura BYTE A BYTE o texto aplicado pela 0222 (o estado
// anterior imediato desta migração corretiva), que por sua vez é restaurável à
// regra da 0030/0052 pelo down da própria 0222 — cadeia completa e reversível:
//   0223 down → regras do doc. 14 (0222 up)
//   0222 down → regras da 0030/0052 (estado v0.0.285)
//
// Testes de referência: TP1–TP8 / TN1–TN7 (doc. 14 seção 5.2) e S1–S14 (doc. 05/06).

migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('participants')

    // Guarda de segurança: só aplicar se as regras vigentes forem as aplicadas
    // pela 0222 (texto do doc. 14; comparação normaliza espaços em branco).
    const expected =
      "@request.auth.role = 'admin' " +
      "|| (@request.auth.role = 'educador' && (educador_id = @request.auth.id " +
      '|| (participant_programs_via_participant_id.educador_id = @request.auth.id ' +
      "&& participant_programs_via_participant_id.status = 'ativo'))) " +
      '|| user_id = @request.auth.id ' +
      "|| (email = @request.auth.email && @request.auth.email != '')"
    const norm = (s) =>
      String(s === null || s === undefined ? '' : s)
        .replace(/\s+/g, ' ')
        .trim()
    if (norm(col.listRule) !== norm(expected) || norm(col.viewRule) !== norm(expected)) {
      throw new Error(
        '0223: regras atuais de participants.listRule/viewRule divergem do texto aplicado pela 0222. Migração abortada para evitar sobrescrever estado inesperado. Atual: list=' +
          col.listRule +
          ' view=' +
          col.viewRule,
      )
    }

    // Novo texto: guardas de autenticação nas cláusulas de identidade.
    // Sintaxe de back-relation (PocketBase v0.36): <coleção>_via_<campoDeRelação>;
    // o campo de relação em participant_programs é `participant_id` → caminho
    // `participant_programs_via_participant_id`. Gramática PocketBase
    // (= / != / && / ||), não JavaScript.
    const newRule =
      "@request.auth.role = 'admin' " +
      "|| (@request.auth.role = 'educador' && (educador_id = @request.auth.id " +
      '|| (participant_programs_via_participant_id.educador_id = @request.auth.id ' +
      "&& participant_programs_via_participant_id.status = 'ativo'))) " +
      "|| (@request.auth.id != '' && user_id = @request.auth.id) " +
      "|| (@request.auth.id != '' && email = @request.auth.email && @request.auth.email != '')"

    col.listRule = newRule
    col.viewRule = newRule
    app.save(col)
  },
  (app) => {
    // Down: restaura byte a byte o texto aplicado pela 0222 (estado anterior
    // imediato). O down da 0222 completa a cadeia até o estado v0.0.285.
    const col = app.findCollectionByNameOrId('participants')
    col.listRule =
      "@request.auth.role = 'admin' || (@request.auth.role = 'educador' && (educador_id = @request.auth.id || (participant_programs_via_participant_id.educador_id = @request.auth.id && participant_programs_via_participant_id.status = 'ativo'))) || user_id = @request.auth.id || (email = @request.auth.email && @request.auth.email != '')"
    col.viewRule =
      "@request.auth.role = 'admin' || (@request.auth.role = 'educador' && (educador_id = @request.auth.id || (participant_programs_via_participant_id.educador_id = @request.auth.id && participant_programs_via_participant_id.status = 'ativo'))) || user_id = @request.auth.id || (email = @request.auth.email && @request.auth.email != '')"
    app.save(col)
  },
)
