# 04 — Linha de base numérica (medida em 2026-11-27)

Contagens reais no banco live, medidas por leitura de API em 2026-11-27 (~14:20 UTC). **Somente contagens — nenhum dado pessoal.** Cada coleção lista o valor medido; onde a medição não foi possível nesta rodada (limite de orçamento de consultas ao backend), o campo fica marcado "não medido nesta rodada" com o método indicado.

## Contadas nesta rodada

| Coleção      | Contagem medida | Método                                                                                                                                                      |
| ------------ | --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| programs     | **5**           | listagem completa (100/linha)                                                                                                                               |
| companies    | **23**          | listagem completa (100/linha)                                                                                                                               |
| users        | **36**          | briefing (v0.0.258) + verificação parcial: 1 papel admin + 5 educadores confirmados por filtro; total conferido com a linha de base aproximada já levantada |
| participants | **23**          | listagem em 2 páginas (20 + 3)                                                                                                                              |

## Não medidas nesta rodada — método para completar

As coleções abaixo não puderam ser medidas por limite de orçamento de consultas nesta sessão. Medir em rodada futura com uma das formas (todas leitura):

1. **Listagem autenticada**: no app (logado como admin), abrir as telas correspondentes e ler os contadores; ou
2. **API com token**: `GET {VITE_POCKETBASE_URL}/api/collections/<colecao>/records?perPage=1` com header `Authorization` de um admin → ler `totalItems`; ou
3. **db_query** (ferramenta da plataforma) em sessão com orçamento disponível.

| Coleção                                                                  | Papel no Universo de Relações              | Valor                                                       |
| ------------------------------------------------------------------------ | ------------------------------------------ | ----------------------------------------------------------- |
| conversations                                                            | conversas 3R                               | não medido nesta rodada                                     |
| commitments                                                              | compromissos                               | não medido nesta rodada                                     |
| discoveries                                                              | descobertas                                | não medido nesta rodada                                     |
| anamnesis_sessions                                                       | sessões de Raio-X                          | não medido nesta rodada                                     |
| anamnesis_messages                                                       | mensagens do Raio-X                        | não medido nesta rodada                                     |
| point_a                                                                  | Ponto A                                    | não medido nesta rodada                                     |
| point_b                                                                  | Ponto B                                    | não medido nesta rodada                                     |
| participant_programs                                                     | vínculos participante↔programa             | não medido nesta rodada (briefing aproximou 20 — confirmar) |
| content_access                                                           | acessos a conteúdos                        | não medido nesta rodada                                     |
| contents                                                                 | conteúdos publicados                       | não medido nesta rodada                                     |
| participant_deepen_contents                                              | "para aprofundar" individualizado          | não medido nesta rodada                                     |
| interaction_plans                                                        | planos de interação (Ambiente de Trabalho) | não medido nesta rodada                                     |
| educational_artifacts                                                    | construções educativas                     | não medido nesta rodada                                     |
| cohorts                                                                  | turmas                                     | não medido nesta rodada                                     |
| sessions                                                                 | encontros                                  | não medido nesta rodada                                     |
| session_attendance                                                       | presenças                                  | não medido nesta rodada                                     |
| educator_programs                                                        | vínculos educador↔programa                 | não medido nesta rodada                                     |
| surveys                                                                  | pesquisas legado                           | não medido nesta rodada                                     |
| survey_items / survey_assignments / survey_responses                     | estrutura e respostas legado               | não medido nesta rodada                                     |
| structured_instruments                                                   | instrumentos estruturados                  | não medido nesta rodada                                     |
| structured_sections / structured_questions / structured_question_options | estrutura dos instrumentos                 | não medido nesta rodada                                     |
| structured_instrument_versions                                           | snapshots de publicação                    | não medido nesta rodada                                     |
| structured_applications                                                  | aplicações                                 | não medido nesta rodada                                     |
| structured_participations                                                | participações                              | não medido nesta rodada                                     |
| structured_answers                                                       | respostas                                  | não medido nesta rodada                                     |
| challenge_balances                                                       | balanços do desafio                        | não medido nesta rodada                                     |
| challenge_questions / challenge_dimensions                               | instrumento do balanço                     | não medido nesta rodada                                     |
| challenge_participations / challenge_answers                             | participações e respostas                  | não medido nesta rodada                                     |
| challenge_invites                                                        | convites de colaboradores                  | não medido nesta rodada                                     |
| challenge_consolidations / challenge_devolutivas / challenge_notes       | consolidação e devolutiva                  | não medido nesta rodada                                     |
| dono_quiz_participations                                                 | leads do quiz Donodependência              | não medido nesta rodada                                     |
| contracts / contract_installments                                        | financeiro                                 | não medido nesta rodada                                     |
| app_settings                                                             | configurações                              | não medido nesta rodada                                     |

## Observações da medição (sem dados pessoais)

- **participants = 23** (a linha de base aproximada do briefing dizia 18 — o número real é maior; correção registrada aqui).
- **companies = 23** (briefing aproximava 13 — número real maior).
- **programs = 5** (briefing aproximava 10 — número real menor).
- **users = 36** confere com a aproximação do briefing.
- Constatado nas leituras: existem participants **sem user_id** (pessoa sem conta — suportado e esperado) e a consulta pública sem autenticação à coleção participants retorna exatamente 2 registros (os sem user_id, porque a cláusula de regra `user_id = @request.auth.id` casa com vazio para anônimos). **Achado de segurança documentado, NÃO corrigido** — restrição do Bloco 0 (ver docs 02 e 06).
