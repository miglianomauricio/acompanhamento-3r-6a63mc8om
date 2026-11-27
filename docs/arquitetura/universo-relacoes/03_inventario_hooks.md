# 03 — Inventário de hooks implantados (2026-11-27, v0.0.258)

Fonte: arquivos em `pocketbase/hooks/` (implantados no backend Skip Cloud). Hooks de teste são **proibidos** no projeto — toda validação é por fluxo real (telas + rotas).

## Rotas HTTP (routerAdd)

### Login e jornada

| Arquivo                      | Rota                                | Propósito                                                                    |
| ---------------------------- | ----------------------------------- | ---------------------------------------------------------------------------- |
| login.js                     | POST /backend/v1/login              | Login unificado (equipe e participantes) com controle de papel/ativo         |
| journey_educator_activity.js | POST /backend/v1/journey/activity   | Atualiza last_active_at do participante (nunca PATCH direto em participants) |
| journey_educator_activity.js | GET /backend/v1/journey/my-educator | Dados do educador responsável para o participante logado                     |

### Anamnese / Raio-X (Alta Potência)

| Arquivo                 | Rota                                  | Propósito                                                              |
| ----------------------- | ------------------------------------- | ---------------------------------------------------------------------- |
| anamnesis_interact.js   | POST /backend/v1/anamnesis/interact   | Conversa livre do Raio-X (mensagens do participante e da inteligência) |
| anamnesis_transcribe.js | POST /backend/v1/anamnesis/transcribe | Transcrição de áudio (STT; chave só no backend)                        |
| anamnesis_synthesize.js | POST /backend/v1/anamnesis/synthesize | Síntese das 7 seções (IA) com proveniência das evidências              |
| anamnesis_validate.js   | POST /backend/v1/anamnesis/validate   | Validação pelo educador — cria point_a + point_b                       |
| anamnesis_reset.js      | POST /backend/v1/anamnesis/reset      | Reinício de sessão de anamnese (educador)                              |

### Balanço do Desafio (v0.0.218)

| Arquivo    | Rotas                                                                                | Propósito                                                                                              |
| ---------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| balanco.js | POST start / POST state / GET list-journey / POST interact / POST finish             | Ciclo do participante: iniciar, estado (só a própria conversa), conversa guiada com IA, encerrar       |
| balanco.js | GET detail / GET refs / POST draft / POST propose / POST activate                    | Painel educador: detalhe, referências, rascunho de instrumento por IA, ativar coleta (gera link_token) |
| balanco.js | POST consolidate / POST chat / POST publish / POST save-devolutiva / POST save-notes | Consolidação por IA (com rastreabilidade), diálogo na curadoria, publicação explícita da devolutiva    |
| balanco.js | POST save-instrument / POST close-collection / POST start-curation                   | Instrumento, encerrar coleta, iniciar curadoria                                                        |
| balanco.js | POST save-invites / POST match-invite                                                | Convites de colaboradores e correspondência com participações                                          |
| balanco.js | POST delete / POST duplicate / POST archive / POST cancel                            | Gestão de balanços                                                                                     |

### Pesquisas estruturadas (Bloco 2)

| Arquivo                                | Rotas                                                                              | Propósito                                                                                |
| -------------------------------------- | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| structured-applications.pb.js          | GET /backend/v1/structured/apply/{token}                                           | Leitura pública do snapshot (ordem global 1-based); 410/404 quando encerrada/inexistente |
| structured-applications.pb.js          | POST .../start · GET .../state · POST .../answers · POST .../complete              | Fluxo de participação por token (escrita só server-side)                                 |
| structured-applications.pb.js          | GET /backend/v1/structured/answer-audio/{answerId}                                 | Áudio de resposta estruturada                                                            |
| structured_instruments_immutability.js | onRecordCreateRequest/UpdateRequest/DeleteRequest (structured_instrument_versions) | Imutabilidade dos snapshots de publicação                                                |

### Quiz Donodependência

| Arquivo            | Rotas                              | Propósito                                                                         |
| ------------------ | ---------------------------------- | --------------------------------------------------------------------------------- |
| dono_quiz.js       | POST start / POST finish           | Iniciar e concluir o quiz público (coleta de leads, sem revelar os 3 sabotadores) |
| dono_quiz.js       | POST contact                       | Registrar pedido de contato/consentimento                                         |
| dono_quiz.js       | GET leads · POST leads/{id}/status | Painel admin: listar leads e atualizar status do relacionamento                   |
| dono_quiz_purge.js | onBootstrap                        | Limpeza no boot da aplicação (após reload pós-deploy)                             |

### Conteúdos, relatórios e dashboards

| Arquivo                       | Rota                                       | Propósito                                                        |
| ----------------------------- | ------------------------------------------ | ---------------------------------------------------------------- |
| generate_report.js            | GET /backend/v1/participants/{id}/report   | Relatório 3R do participante (IA com núcleo metodológico inline) |
| history_3r_monthly.js         | GET /backend/v1/history/3r-monthly         | Histórico mensal 3R                                              |
| process_transcription.js      | POST /backend/v1/process-transcription     | Transcrição de áudio de conversa (STT)                           |
| synthesize_conversation.js    | POST /backend/v1/synthesize                | Síntese dos campos da conversa (IA, núcleo metodológico inline)  |
| dashboard_funnel.js           | GET /backend/v1/dashboard/funnel           | Totais do funil do quiz (autenticado/equipe)                     |
| dashboard_perception_stats.js | GET /backend/v1/dashboard/perception-stats | Estatísticas de percepção                                        |

## Gatilhos de registro (onRecord\*)

| Arquivo                         | Gatilho                               | Propósito                                                    |
| ------------------------------- | ------------------------------------- | ------------------------------------------------------------ |
| validate_participant_access.js  | Create/Update/Delete em participants  | Valida acesso do educador/participante à escrita             |
| validate_conversation_access.js | Create/Update/Delete em conversations | Valida acesso e confidencialidade                            |
| validate_commitment_access.js   | Create/Update/Delete em commitments   | Valida acesso ao compromisso                                 |
| on_participant_delete.js        | Delete de participant                 | Limpeza de registros dependentes                             |
| on_conversation_delete.js       | Delete de conversation                | Limpeza de registros dependentes                             |
| on_point_a_lifecycle.js         | Create/Update em point_a              | Fotografia temporal: nova versão em correção, uma só vigente |
| on_point_b_lifecycle.js         | Create/Update em point_b              | Mesma regra de versionamento para o Ponto B                  |

## Agendados (cronAdd) e boot

| Arquivo                    | Gatilho                       | Propósito                                                  |
| -------------------------- | ----------------------------- | ---------------------------------------------------------- |
| auto_update_commitments.js | cronAdd diário (0 0 \* \* \*) | Atualiza automaticamente o status de compromissos vencidos |

## Convenção de runtime (fato)

O runtime do Skip Cloud executa handlers em pool de VMs: `require()` de arquivos compartilhados falha — o núcleo metodológico está **embutido inline** nos handlers que o usam (generate_report, synthesize, anamnesis, history). Campos `json` do PocketBase não são líveis com `record.get()` em hooks — usar `getString()` + JSON.parse.
