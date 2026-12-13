# Linha de Base 0C.1 — Contagens esperadas (tabela a preencher pelo dono)

- **Data da entrega:** 2026-12-13 · commit base `4216a30` (v0.0.337)
- **Status: TODOS os itens estão "aguardando execução humana".** Nenhuma ferramenta do agente preencheu contagem nesta rodada (PROIBIDO declarar sucesso de item que dependa do dono). Fonte das contagens: painel Skip Cloud (aba da coleção) + arquivo de backup baixado (ver `procedimento-backup.md`, Parte 2).

| Coleção                     | Contagem no painel         | Contagem no arquivo de backup | Conferida?                 |
| --------------------------- | -------------------------- | ----------------------------- | -------------------------- |
| users                       | aguardando execução humana | aguardando execução humana    | aguardando execução humana |
| participants                | aguardando execução humana | aguardando execução humana    | aguardando execução humana |
| participant_programs        | aguardando execução humana | aguardando execução humana    | aguardando execução humana |
| companies                   | aguardando execução humana | aguardando execução humana    | aguardando execução humana |
| person_companies            | aguardando execução humana | aguardando execução humana    | aguardando execução humana |
| conversations               | aguardando execução humana | aguardando execução humana    | aguardando execução humana |
| discoveries                 | aguardando execução humana | aguardando execução humana    | aguardando execução humana |
| commitments                 | aguardando execução humana | aguardando execução humana    | aguardando execução humana |
| point_a                     | aguardando execução humana | aguardando execução humana    | aguardando execução humana |
| point_b                     | aguardando execução humana | aguardando execução humana    | aguardando execução humana |
| anamnesis_sessions          | aguardando execução humana | aguardando execução humana    | aguardando execução humana |
| anamnesis_messages          | aguardando execução humana | aguardando execução humana    | aguardando execução humana |
| surveys                     | aguardando execução humana | aguardando execução humana    | aguardando execução humana |
| survey_participations       | aguardando execução humana | aguardando execução humana    | aguardando execução humana |
| dono_quiz_participations    | aguardando execução humana | aguardando execução humana    | aguardando execução humana |
| challenge_balances          | aguardando execução humana | aguardando execução humana    | aguardando execução humana |
| challenge_invites           | aguardando execução humana | aguardando execução humana    | aguardando execução humana |
| structured_instruments      | aguardando execução humana | aguardando execução humana    | aguardando execução humana |
| structured_applications     | aguardando execução humana | aguardando execução humana    | aguardando execução humana |
| structured_participations   | aguardando execução humana | aguardando execução humana    | aguardando execução humana |
| structured_answers          | aguardando execução humana | aguardando execução humana    | aguardando execução humana |
| authorization_grants        | aguardando execução humana | aguardando execução humana    | aguardando execução humana |
| responsibility_assignments  | aguardando execução humana | aguardando execução humana    | aguardando execução humana |
| metanoia_profiles           | aguardando execução humana | aguardando execução humana    | aguardando execução humana |
| metanoia_profile_assignment | aguardando execução humana | aguardando execução humana    | aguardando execução humana |
| import_batches              | aguardando execução humana | aguardando execução humana    | aguardando execução humana |
| educational_artifacts       | aguardando execução humana | aguardando execução humana    | aguardando execução humana |
| memoria_eventos             | aguardando execução humana | aguardando execução humana    | aguardando execução humana |
| app_settings                | aguardando execução humana | aguardando execução humana    | aguardando execução humana |
| contents                    | aguardando execução humana | aguardando execução humana    | aguardando execução humana |
| content_access              | aguardando execução humana | aguardando execução humana    | aguardando execução humana |
| participant_deepen_contents | aguardando execução humana | aguardando execução humana    | aguardando execução humana |
| contracts                   | aguardando execução humana | aguardando execução humana    | aguardando execução humana |
| receivables                 | aguardando execução humana | aguardando execução humana    | aguardando execução humana |

## Instruções de preenchimento (para o dono)

1. Para cada linha: preencher "contagem no painel" lendo a aba da coleção no painel Skip Cloud.
2. Preencher "contagem no arquivo de backup" com a saída do comando sqlite3 de contagem (ver `procedimento-backup.md`, Parte 2.3).
3. Iguais → marcar "conferida? = sim". Diferentes → registrar a diferença e repetir o backup antes de qualquer diagnóstico.
4. Total de linhas: 34 coleções nomeadas a partir de `pb_migrations`/schema vivo — a lista completa de 54 coleções está em `schema.md`; a tabela acima nomeia as de interesse de integridade. Coleções adicionais podem ser acrescentadas pelo dono se aparecerem no painel e não estiverem listadas.

## Itens que dependem do dono (resumo)

- Backup baixado, aberto e com contagem conferida → **aguardando execução humana** (Parte 1 + Parte 2 de `procedimento-backup.md`).
- Enquanto isso não ocorrer, vale a Regra de NÃO AVANÇO (ver `estado-atual.md`).
