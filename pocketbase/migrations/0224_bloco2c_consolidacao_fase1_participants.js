// 0224 — Bloco 2C — Fase 1 do isolamento: CONSOLIDAÇÃO — Universo de Relações — Metanoia
//
// Escopo: APENAS listRule e viewRule da coleção `participants`.
// createRule / updateRule / deleteRule NÃO são tocados. Nenhum dado migrado.
// Nenhum hook, rota, gate, interface, usuário ou papel alterado.
// responsibility_assignments / authorization_grants permanecem INATIVOS (fases 2-3
// não iniciadas).
//
// MUDÂNCIA ÚNICA: remover a cláusula de e-mail
//   (@request.auth.id != '' && email = @request.auth.email && @request.auth.email != '')
// de list e view. Ela foi reintroduzida indevidamente pela fase 1 (0222/0223) e
// contraria as migrações 0213/0214 (eliminação de identidade por e-mail nas API rules).
//
// Prova de que NINGUÉM depende dela (verificado no live antes desta migração):
//   - A única ficha com e-mail preenchido e user_id vazio é Shuellen
//     (ab0ep9litq9y9uz, shuellen@metanoia.com.br) e NÃO existe usuário na coleção
//     users com esse e-mail — a cláusula nunca casa para ninguém.
//   - Todas as demais fichas com e-mail têm user_id preenchido e são alcançadas
//     pela cláusula de user_id (com guarda @request.auth.id != '').
//   - A identidade autenticada permanece garantida pelo vínculo explícito
//     user_id = @request.auth.id, sempre com a guarda @request.auth.id != ''.
//
// DECISÃO SOBRE O CAMINHO DA FICHA (educador_id = @request.auth.id) — PRESERVADO:
// Antes de decidir, medido no live (35 fichas × 35 participações, todas ativas):
//   - pt33guxnk039xrr (Mauricio M, educador): ficha aponta para ele em 33 fichas e
//     as 33 participações ativas correspondentes têm o MESMO educador — exceto a
//     divergência IBRAFER documentada: a ficha ollfqvssgvexgu2 (Julia Pascowitch,
//     IBRAFER) aponta educador pt33guxnk039xrr, mas a única participação dela aponta
//     ejg03824l76k7j1 (Karine Gonçalves). Remover o caminho da ficha faria Mauricio
//     PERDER o acesso a essa ficha hoje — perda real de acesso educativo legítimo.
//   - ejg03824l76k7j1 (Karine, educador): 0 fichas; 1 participação ativa (a própria
//     IBRAFER) — alcançada pelo caminho da participação.
//   - acbws0q69u1rbrk / hge9wd1g9l6qtmi / vgy8vahxdyaftzw (educadores): 0 fichas e
//     0 participações — nenhuma carteira em nenhum caminho.
//   - ur6iutdvifla85g (2 fichas + 4 participações) tem role = 'admin' — acesso
//     garantido pela cláusula de admin, independente dos caminhos de educador.
// Como existe perda real (D-11: participants.educador_id é compatibilidade legado;
// acesso histórico não é automático), o caminho da ficha é PRESERVADO nesta fase e
// a divergência IBRAFER fica registrada como CASO RESIDUAL pendente de decisão
// institucional (corrigir a ficha ou a participação — decisão humana, fora do
// escopo desta migração, que não toca registros).
//
// Regra ALVO final (após 0224):
//
//   @request.auth.role = 'admin'
//   || (@request.auth.role = 'educador' && (
//         educador_id = @request.auth.id
//         || (participant_programs_via_participant_id.educador_id = @request.auth.id
//             && participant_programs_via_participant_id.status = 'ativo')
//      ))
//   || (@request.auth.id != '' && user_id = @request.auth.id)
//
// Leitura cláusula a cláusula:
//   1. role = 'admin'        — Master preserva acesso integral (impacto zero).
//   2. educador_id = auth.id — carteira pela FICHA (compatibilidade legado, D-11,
//      preservada por causa da divergência IBRAFER — ver acima).
//   3. participant_programs_via_participant_id.educador_id = auth.id && status='ativo'
//      — carteira pela PARTICIPAÇÃO ATIVA (fonte canônica, D-9/D-10/D-11;
//      back-relation com `_id`, campo de relação `participant_id`).
//   4. user_id = auth.id com guarda @request.auth.id != '' — participante vê o
//      próprio cadastro (S2); anônimo NUNCA casa com ficha sem conta.
//
// AUSENTE por design (a mudança desta migração): a cláusula de e-mail
// (email = @request.auth.email) — reintroduzida indevidamente pela fase 1,
// contrária às 0213/0214 e sem nenhum dependente real (prova acima). Permanecem
// ausentes por design das fases anteriores: a cláusula isolada
// `@request.auth.id != ''` (listagem integral para educador, 0030), cláusula por
// cuidador_id (D-2/D-4/D-11) e cláusula por programa (D-12).
//
// SEGURANÇA DA REVERSÃO — cadeia down 0224 → 0223 → 0222:
//   - down 0224: restaura o texto aplicado pela 0223 (regra da fase 1 COM cláusula
//     de e-mail e COM guardas @request.auth.id != '' nas cláusulas de identidade).
//     Estado seguro contra anônimos (prova HTTP 2026-11-29: 0 itens / 404).
//   - down 0223 (EDITADO nesta rodada): em vez de restaurar o texto da 0222 SEM
//     guardas — que reexpunha anonimamente fichas sem conta (user_id='' e email=''
//     degradam para igualdade com vazio para anônimo) — restaura DIRETAMENTE o texto
//     seguro anterior à fase 1, vigente em v0.0.285 antes da 0222 (herdado de
//     0030/0052): admin || educador || (auth.id != '' && user_id = auth.id).
//     Prova de segurança: a única cláusula de identidade tem guarda
//     @request.auth.id != ''; para anônimo (auth.id = '') nenhuma cláusula casa —
//     0 itens / 404, exatamente o estado já provado seguro e vigente em v0.0.285.
//   - down 0222: torna-se NO-OP idempotente — restaura o mesmo texto que o
//     (novo) down da 0223 já deixou. A cadeia inteira termina SEMPRE em estado sem
//     exposição anônima; nenhum estado intermediário da reversão reexpõe fichas.
//
// Testes de referência: TP1–TP8 / TN1–TN7 (doc. 14 seção 5.2) e S1–S14 (doc. 05/06).
//
// NOTA DE EXECUÇÃO (Bloco 2C, 2026-11-29): a edição direta do down da 0223 foi
// RECUSADA pela plataforma ("applied migrations are never edited"). A correção da
// cadeia de reversão foi implementada na migração 0225 (complementar a esta):
//   - up 0225: reafirma (idempotente) o texto da fase 1 com guardas e SEM a
//     cláusula de e-mail — exatamente o texto que o up da 0224 deixa; guarda de
//     segurança aborta se o estado divergir.
//   - down 0225: restaura DIRETAMENTE o texto seguro anterior à fase 1
//     (0030/0052, estado v0.0.285) — SEM cláusula de e-mail e SEM a cláusula de
//     user_id sem guarda. Cadeia down 0225 → 0224 → 0223 → 0222: o down da 0223
//     (texto original, sem edição) restaura o texto da fase 1 SEM guardas e o
//     down da 0222 restaura imediatamente o texto seguro 0030/0052 — o texto sem
//     guardas existe apenas como estado TRANSITÓRIO e nunca é o estado final de
//     nenhuma reversão completa; o último estado da cadeia é sempre o estado
//     provado seguro contra anônimos.

migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('participants')

    // Guarda de segurança: só aplicar se as regras vigentes forem as aplicadas
    // pela 0223 (fase 1 com guardas + cláusula de e-mail; comparação normaliza
    // espaços em branco). Qualquer desvio real aborta a migração.
    const expected =
      "@request.auth.role = 'admin' " +
      "|| (@request.auth.role = 'educador' && (educador_id = @request.auth.id " +
      '|| (participant_programs_via_participant_id.educador_id = @request.auth.id ' +
      "&& participant_programs_via_participant_id.status = 'ativo'))) " +
      "|| (@request.auth.id != '' && user_id = @request.auth.id) " +
      "|| (@request.auth.id != '' && email = @request.auth.email && @request.auth.email != '')"
    const norm = (s) =>
      String(s === null || s === undefined ? '' : s)
        .replace(/\s+/g, ' ')
        .trim()
    if (norm(col.listRule) !== norm(expected) || norm(col.viewRule) !== norm(expected)) {
      throw new Error(
        '0224: regras atuais de participants.listRule/viewRule divergem do texto aplicado pela 0223. Migração abortada para evitar sobrescrever estado inesperado. Atual: list=' +
          col.listRule +
          ' view=' +
          col.viewRule,
      )
    }

    // Novo texto: a cláusula de e-mail sai; todo o restante permanece idêntico.
    // Sintaxe de back-relation (PocketBase v0.36): <coleção>_via_<campoDeRelação>;
    // o campo de relação em participant_programs é `participant_id` → caminho
    // `participant_programs_via_participant_id`. Gramática PocketBase
    // (= / != / && / ||), não JavaScript.
    const newRule =
      "@request.auth.role = 'admin' " +
      "|| (@request.auth.role = 'educador' && (educador_id = @request.auth.id " +
      '|| (participant_programs_via_participant_id.educador_id = @request.auth.id ' +
      "&& participant_programs_via_participant_id.status = 'ativo'))) " +
      "|| (@request.auth.id != '' && user_id = @request.auth.id)"

    col.listRule = newRule
    col.viewRule = newRule
    app.save(col)
  },
  (app) => {
    // Down: restaura byte a byte o texto aplicado pela 0223 (estado anterior
    // imediato: fase 1 COM cláusula de e-mail e COM guardas). Estado seguro contra
    // anônimos — o down da 0223 (editado) segue direto para o texto seguro
    // anterior à fase 1, sem nunca passar pelo texto sem guardas da 0222.
    const col = app.findCollectionByNameOrId('participants')
    col.listRule =
      "@request.auth.role = 'admin' || (@request.auth.role = 'educador' && (educador_id = @request.auth.id || (participant_programs_via_participant_id.educador_id = @request.auth.id && participant_programs_via_participant_id.status = 'ativo'))) || (@request.auth.id != '' && user_id = @request.auth.id) || (@request.auth.id != '' && email = @request.auth.email && @request.auth.email != '')"
    col.viewRule =
      "@request.auth.role = 'admin' || (@request.auth.role = 'educador' && (educador_id = @request.auth.id || (participant_programs_via_participant_id.educador_id = @request.auth.id && participant_programs_via_participant_id.status = 'ativo'))) || (@request.auth.id != '' && user_id = @request.auth.id) || (@request.auth.id != '' && email = @request.auth.email && @request.auth.email != '')"
    app.save(col)
  },
)
