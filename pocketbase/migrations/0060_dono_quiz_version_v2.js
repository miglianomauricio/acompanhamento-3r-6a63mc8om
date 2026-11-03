/**
 * 0060 — Versiona o instrumento do quiz Donodependência (v1 → v2).
 *
 * v2 (decisão do usuário): 9 afirmativas novas, todas DIRETAS (concordar =
 * mais donodependência). O texto do instrumento é fixo no código
 * (src/services/dono-quiz.ts e pocketbase/hooks/dono_quiz.js) — nada muda aqui
 * quanto ao conteúdo das perguntas.
 *
 * O que ESTA migração faz é preservar o histórico:
 *   - mantém `quiz_version` em toda participação, marcando como 'v1' as
 *     participações antigas criadas antes do versionamento (campo vazio/null);
 *   - participações concluídas da v1 mantêm respostas e pontuações calculadas
 *     com as polaridades da época (itens invertidos) — nada é reescalculado;
 *   - o painel Leads e as estatísticas seguem lendo quiz_version por
 *     participação, então v1 e v2 coexistem sem quebrar o histórico.
 *
 * Idempotente: roda de novo sem efeito se já tiver sido aplicada (inclusive
 * em cópias do projeto, onde a coleção nasce já com 'v2' como padrão).
 */
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('dono_quiz_participations')

    // Normaliza participações antigas sem quiz_version para 'v1'
    // (fonte de verdade da época). Nada de pontuações é alterado.
    app
      .db()
      .newQuery(
        "UPDATE dono_quiz_participations SET quiz_version = 'v1' " +
          "WHERE quiz_version IS NULL OR quiz_version = ''",
      )
      .execute()
  },
  (app) => {
    // Down: nada a desfazer — o campo já existia e os valores normalizados são
    // exatamente os que a época produziu.
  },
)
