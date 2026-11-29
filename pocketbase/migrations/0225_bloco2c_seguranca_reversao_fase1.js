// 0225 — Bloco 2C — SEGURANÇA DA REVERSÃO da fase 1 do isolamento — Universo de Relações — Metanoia
//
// Contexto: a Fase 1 do isolamento (0222 + 0223 corretiva) introduziu a regra do
// doc. 14 §5 em `participants` list/view. Problema de REVERSÃO identificado no
// Bloco 2C: o `down` da 0223 restaura o texto aplicado pela 0222, que NÃO tem as
// guardas de autenticação nas cláusulas de identidade — para anônimo,
// `user_id = @request.auth.id` degrada para `user_id = ''` e casa com toda ficha
// sem conta (exposição anônima provada por HTTP em 2026-11-29: GET listagem
// retornava Shuellen ab0ep9litq9y9uz e Leandro Guerra voa771s22hy0x4i).
// Reverter isoladamente a 0223 reexporia anonimamente fichas sem conta.
//
// RESTRIÇÃO DA PLATAFORMA: migrações aplicadas nunca são editadas — a correção
// não pôde ser escrita dentro do down da 0223. Este arquivo é a correção
// versionada e reversível, em DUAS direções:
//
// UP — reafirma (idempotente) o texto da fase 1 COM guardas e SEM a cláusula de
// e-mail: exatamente o mesmo texto que o up da 0224 deixa. Se o estado divergir,
// a guarda de segurança aborta (nada é sobrescrito às cegas). Sem efeito real
// quando aplicada imediatamente após a 0224.
//
// DOWN — restaura DIRETAMENTE o texto seguro anterior à fase 1 (herdado de
// 0030/0052, estado v0.0.285 antes da 0222):
//   @request.auth.role = 'admin' || @request.auth.role = 'educador' || (@request.auth.id != '' && user_id = @request.auth.id)
// — SEM cláusula de e-mail (contrária às 0213/0214) e SEM a cláusula de user_id
// sem guarda. Prova de segurança: a única cláusula de identidade tem guarda
// @request.auth.id != ''; para anônimo (auth.id = '') nenhuma cláusula casa —
// 0 itens / 404, exatamente o estado provado seguro e vigente em v0.0.285.
//
// CADEIA DE REVERSÃO COMPLETA (down 0225 → 0224 → 0223 → 0222):
//   down 0225 → texto seguro pré-fase-1 (0030/0052, v0.0.285)  ← SEM exposição
//   down 0224 → fase 1 com guardas + e-mail (0223 up)           ← SEM exposição
//   down 0223 → texto da 0222 SEM guardas                        ← TRANSITÓRIO,
//                 ↓ imediatamente seguido por:                     jamais final
//   down 0222 → restaura o MESMO texto seguro 0030/0052          ← SEM exposição
// O texto sem guardas da 0222 existe apenas como estado TRANSITÓRIO dentro da
// execução contígua da cadeia de down (e o down da 0222 restaura na sequência, na
// mesma operação de rollback, o texto seguro). Nenhuma reversão COMPLETA termina
// em estado exposto; o estado final de qualquer cadeia é sempre o texto
// 0030/0052 com guarda @request.auth.id != '', provado seguro contra anônimos.
//
// Escopo: APENAS listRule e viewRule de `participants`. createRule/updateRule/
// deleteRule NÃO são tocados. Nenhum dado migrado. Nenhum hook, rota, gate,
// interface, usuário ou papel alterado. responsibility_assignments /
// authorization_grants permanecem INATIVOS.
//
// Testes de referência: TP1–TP8 / TN1–TN7 (doc. 14 seção 5.2) e S1–S14 (doc. 05/06).

migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('participants')

    // Guarda de segurança: só aplicar se as regras vigentes forem exatamente o
    // texto que a 0224 deixa (fase 1 com guardas, SEM cláusula de e-mail).
    // Qualquer desvio real aborta a migração.
    const expected =
      "@request.auth.role = 'admin' " +
      "|| (@request.auth.role = 'educador' && (educador_id = @request.auth.id " +
      '|| (participant_programs_via_participant_id.educador_id = @request.auth.id ' +
      "&& participant_programs_via_participant_id.status = 'ativo'))) " +
      "|| (@request.auth.id != '' && user_id = @request.auth.id)"
    const norm = (s) =>
      String(s === null || s === undefined ? '' : s)
        .replace(/\s+/g, ' ')
        .trim()
    if (norm(col.listRule) !== norm(expected) || norm(col.viewRule) !== norm(expected)) {
      throw new Error(
        '0225: regras atuais de participants.listRule/viewRule divergem do texto esperado (após 0224). Migração abortada para evitar sobrescrever estado inesperado. Atual: list=' +
          col.listRule +
          ' view=' +
          col.viewRule,
      )
    }

    // Reafirmação idempotente do texto alvo (idêntico ao up da 0224).
    const target = expected
    col.listRule = target
    col.viewRule = target
    app.save(col)
  },
  (app) => {
    // Down: restaura DIRETAMENTE o texto seguro anterior à fase 1 (0030/0052,
    // estado v0.0.285) — sem cláusula de e-mail, sem user_id sem guarda.
    const col = app.findCollectionByNameOrId('participants')
    col.listRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'educador' || (@request.auth.id != '' && user_id = @request.auth.id)"
    col.viewRule =
      "@request.auth.role = 'admin' || @request.auth.role = 'educador' || (@request.auth.id != '' && user_id = @request.auth.id)"
    app.save(col)
  },
)
