# Linha de Base 0C.1 — Schema do backend (dados REAIS lidos do backend vivo)

- **MARCO:** commit base `4216a30` (v0.0.337), lido em **2026-12-13**. O commit que ADICIONA estes documentos em `docs/linha-de-base/` é o registro formal do marco (seu SHA aparece no histórico de commits do projeto; este arquivo é a âncora de conteúdo).
- **Fonte:** leitura direta do backend PocketBase conectado (describe de todas as coleções, na data acima).
- **Transcrição literal de `AUTHZ_ENABLED`** — lida no arquivo `pocketbase/hooks/authorization_adapters.js`, linha 37:

  ```js
  var AUTHZ_ENABLED = false // inerte até a aprovação da ativação (Fase 3.2+)
  ```

  (consumida por `authzAdaptersEnabled()` no mesmo arquivo; redeclarada em comentários de `authorization_journey_gate.js` e `journey_educator_activity.js` apenas como referência à fonte única — não são definições).

- Nenhuma regra abaixo foi inventada: todas foram lidas do backend na data. Regra de honestidade: um campo/coleção sem API rule NÃO é descrito como "sem restrição" nem como "protegido" — transcreve-se o que está escrito; se nada estiver escrito, declara-se "sem API rules declaradas".

## Resumo

54 coleções. Total de migrações aplicadas: 235 (a última é a 0235 — `bloco35b_memoria_eventos`; há também 2 migrações de marcação `2311040000`/`2311040001`).

Padrões recorrentes de API rules:

- **P-Educ:** `admin || educador` em todas as operações (algumas limitam delete a admin).
- **P-Vinc:** `admin || educador || (auth.id != '' && participant_id.user_id = auth.id)` — dono da ficha com guarda de autenticação.
- **P-Admin:** `auth.id != '' && role = 'admin'` (coleções estruturais do Master).
- **P-Auth-list:** `auth.id != ''` (qualquer autenticado lista/visualiza).

## Coleções

### users (auth)

- Campos: name, avatar (file), company_id (text), celular, active (bool), birth_date (date), role (select: educador|admin|participante) + campos nativos de auth (email, tokenKey).
- Regras: list/view — `admin || educador || id = auth.id`; create — `admin || (educador && body.role = 'participante')`; update/delete — `id = auth.id || admin || (educador && role = 'participante')`.

### programs

- Campos: name (req), description.
- Regras: list/view — `auth.id != ''` (P-Auth-list); create/update/delete — admin.

### participants

- Campos: name (req), company (text), role, program_id→programs, team, educador_id→users, status (ativo|concluido|pausado), periodicity_days, next_date, goals, stage (sem_aplicacao|consciencia|escolha|experimentacao|realizacao|impacto|evidencia|expansao), vector (1536), avatar, birth_date, celular, email, user_id→users, educador_recommendations, company_id→companies, last_active_at, external_id, source_system, cadastro_origem, registry_status (registrado|em_validacao|arquivado), metanoia_profile_id→metanoia_profiles, cuidador_id→users.
- Regras: list/view — `admin || (educador && (educador_id = auth.id || (participant_programs_via_participant_id.educador_id = auth.id && ...status = 'ativo'))) || (auth.id != '' && user_id = auth.id)`; create — `admin || educador`; update — `admin || educador || (auth.id != '' && user_id = auth.id)`; delete — `admin || educador`.

### conversations

- Campos: participant_id→participants (req), date, duration, format (presencial|video|telefone), synthesis, consciencia, escolha, realizacao, impacto, continuidade, is_draft, confidential_notes, is_authorized, vector (1536), self_perception_index, realizacoes, resultados, regiao_de_lucro, transcricao_file, status (realizada|agendada), program_id→programs, future_date.
- Regras: list/view — `admin || educador || (auth.id != '' && participant_id.user_id = auth.id)` (P-Vinc); create/update — `admin || educador`; delete — `admin || educador`.

### commitments

- Campos: participant_id (req), conversation_id→conversations, description (req), deadline, result_expected, completion_date, status (agendado|em_andamento|realizado|cancelado), origin_type (conversa|encontro|outro), program_id→programs, origin_plan_id→interaction_plans.
- Regras: list/view — P-Vinc; create — `admin || educador`; update — `admin || educador || (auth.id != '' && participant_id.user_id = auth.id)`; delete — `admin || educador`.

### educator_programs

- Campos: educador_id→users (req), program_id→programs (req). Índice único (educador, programa).
- Regras: list/view — `admin || educador_id = auth.id`; create/update/delete — admin.

### contents

- Campos: title (req), category (livrete|audiobook|podcast|video|filme req), description, cover_image, cover_url, link_url, audio_file, duration, theme, why_watch, program_id→programs, stage (todos|sem_aplicacao|consciencia|escolha|experimentacao|realizacao|impacto|evidencia|expansao), is_featured, recommendation_reason, is_available (bool).
- Regras: list/view — `admin || educador || is_available = true`; create/update/delete — `admin || educador`.

### discoveries

- Campos: participant_id (req), personal_history, company_name, company_business, company_challenge, personal_challenge, indispensable, desires, health_restrictions, discovery_date, attachment, program_id→programs, origin_plan_id→interaction_plans.
- Regras: list/view — P-Vinc; create/update/delete — `admin || educador`.

### participant_programs (fonte canônica de participação)

- Campos: participant_id (req), program_id (req), educador_id→users, status (ativo|concluido|pausado), data_inicio. Índice único (participant, program).
- Regras: list/view — P-Vinc; create — `admin || educador`; update/delete — `admin || educador`.

### content_access

- Campos: participant_id (req), content_id (req), accessed_at.
- Regras: todas as operações — `admin || educador || (auth.id != '' && participant_id.user_id = auth.id)`.

### companies

- Campos: name (req, índice único), contact, notes, razao_social, cnpj, billing_address, financial_contact_name/email/phone, payment_terms, external_id, source_system, cadastro_origem, cuidador_id→users, aliases (json).
- Regras: todas — `admin || educador` (P-Educ).

### contracts

- Campos: company_id (req), title, total_amount, installments_count, start_date, notes.
- Regras: list/view — P-Educ; create/update/delete — admin.

### contract_installments

- Campos: contract_id (req), installment_number (req), amount (req), due_date (req), status (pago|pendente|vencido req), paid_date, payment_method, notes.
- Regras: list/view — P-Educ; create/update/delete — admin.

### app_settings

- Campos: key (req, índice único), value (text).
- Regras: todas — `role = 'admin'`.

### participant_deepen_contents

- Campos: participant_id (req), content_id (req), selected_by→users. Índice único (participant, content).
- Regras: list/view — P-Vinc; create/update/delete — `admin || educador`.

### anamnesis_sessions (Raio-X / Ponto A)

- Campos: participant_id (req), program_id (req), user_id→users, status (em_andamento|aguardando_validacao|validada|cancelada req), coverage_internal (json), synthesis_versions (json), confirmed_version, validated_at, audio_consent_at, question_states (json), completed_guided (bool).
- Regras: todas — `admin || educador || (auth.id != '' && participant_id.user_id = auth.id)`.

### anamnesis_messages

- Campos: session_id→anamnesis_sessions (req), participant_id (req), author (participante|inteligencia req), text, origin (digitado|ditado|transcrito|sistema req), corrected_text, audio_file, audio_duration, transcription_status (nao_aplica|pendente|concluida|falha req), transcription_raw, transcription_error, attachments, metadata (json).
- Regras: list/view/create/update — `admin || educador || (auth.id != '' && participant_id.user_id = auth.id)`; delete — `admin || educador`.

### point_a

- Campos: participant_id (req), program_id (req), session_id→anamnesis_sessions, content (json req), versao (req), vigente (bool), origem (inicial|correcao req), correcao_de, registrado_em (req).
- Regras: list/view/create — `admin || educador || (auth.id != '' && participant_id.user_id = auth.id)`; update/delete — `admin || educador`.

### point_b

- Idêntica a point_a (mesmos campos e regras).

### surveys

- Campos: titulo (req), slug (req, índice único), orientacoes, status (ativo|rascunho|arquivado req).
- Regras: list/view — `auth.id != ''`; create/update/delete — `admin || educador`.

### survey_items

- Campos: survey (req), stable_id (req), ordem_original (req), texto (req). Índice único (survey, stable_id).
- Regras: list/view — `auth.id != ''`; create/update/delete — `admin || educador`.

### survey_assignments

- Campos: survey (req), participant (req), assigned_by→users. Índice único (survey, participant).
- Regras: list/view — `admin || educador || (participant.user_id = auth.id || participant.email = auth.email)`; create/update/delete — `admin || educador`.

### survey_responses

- Campos: survey (req), participant (req), user→users, status (em_andamento|concluida req), ordenacao (json), concluded_at.
- Regras: list/view — `admin || (educador && ...) || user = auth.id || participant.user_id = auth.id || participant.email = auth.email`; create — `auth.id != '' && (dono da resposta || admin || educador)`; update — `admin || educador || (dono && status = 'em_andamento')`; delete — `admin || educador`.

### dono_quiz_participations

- Campos: respostas (json), desatencao, desalinhamento, desesperanca, dimensoes_destaque (select), status (iniciada|concluida req), canal_contato (whatsapp|email), contato, consentido, data_consentimento, utm_source/medium/campaign, session_token (req, índice único), status_relacionamento, email, indice, emails_enviados, nome.
- Regras: **sem API rules declaradas** (nenhuma linha de API rule foi lida para esta coleção na data; o acesso público é controlado em código pelo hook/rota `dono_quiz` — isso é comportamento de hook, NÃO é API rule do PocketBase).

### challenge_balances (Balanço do Desafio)

- Campos: company_id (req), challenge_text (req), transformation_pretendida, ciclo, period_start, period_end, status (rascunho|coleta_em_andamento|coleta_encerrada|consolidacao_disponivel|curadoria_em_andamento|devolutiva_publicada|cancelado|arquivado), instrument_version, link_token (índice único parcial), colaborador_identificacao (anonimo|opcional|obrigatoria).
- Regras: todas — P-Educ; delete — admin.

### challenge_dimensions

- Campos: balance_id (req), title (req), order, intention.
- Regras: P-Educ.

### challenge_questions

- Campos: balance_id (req), dimension_id (req), audience (lider|colaborador), kind (estruturada|aberta), text (req), order.
- Regras: P-Educ.

### challenge_participations

- Campos: balance_id (req), perspective (lider|colaborador), leader_participant_id→participants, display_name, session_token, status (em_andamento|concluida), progress (json), instrument_version, celular.
- Regras: list/view — `admin || educador || leader_participant_id.user_id = auth.id`; create/update — `admin || educador`; delete — admin.

### challenge_answers

- Campos: participation_id (req), question_id (req), text, origin (digitado|ditado), skipped, followups (json), classification.
- Regras: todas — P-Educ.

### challenge_consolidations

- Campos: balance_id (req), content (editor), data (json), version.
- Regras: list/view — P-Educ; delete — admin; create/update — `admin || educador`.

### challenge_devolutivas

- Campos: balance_id (req), blocks (json), images (file), status (rascunho|publicado), published_at.
- Regras: todas — P-Educ.

### challenge_notes

- Campos: balance_id (req), educator_id→users, content.
- Regras: todas — P-Educ.

### challenge_invites

- Campos: balance_id (req), name (req), celular, status (aguardando|em_andamento|concluido|correspondencia_pendente), matched_participation_id→challenge_participations, match_confirmed, notes.
- Regras: todas — P-Educ (create/update sem delete para educador? delete — `admin || educador`).

### cohorts

- Campos: name (req), program_id (req), company_id, status (ativa|encerrada|planejada), start_date, end_date, notes.
- Regras: todas — P-Educ.

### sessions

- Campos: title (req), theme, date, status (planejado|realizado|cancelado), cohort_id→cohorts, program_id, location, modality (presencial|online|hibrido), notes.
- Regras: todas — P-Educ.

### session_attendance

- Campos: session_id (req), participant_id (req), status (confirmado|presente|ausente|reposicao), is_reposicao, origin_cohort_id→cohorts, notes. Índice único (session, participant).
- Regras: todas — P-Educ.

### educational_artifacts (Alicerces; vazia — 0 registros)

- Campos: type (trama|codigo_nobreza|sintese_encontro|acordo_coletivo|mapa_desafios|outro|desafio_empresa|proposito), title (req), content (editor), group_id (req), version (req), is_current, author_id→users, company_id, program_id, cohort_id, session_id, participant_id, changelog, metadata (json), reference_year.
- Índices únicos: `idx_artifacts_proposito_vigente (company_id)`; `idx_artifacts_anual_vigente (company_id, type, reference_year)`.
- Regras: todas — P-Educ.

### interaction_plans

- Campos: title (req), company_id, primary_participant_id, primary_program_id, primary_session_id, companies_ids, participants_ids, programs_ids, cohorts_ids, sessions_ids, context, people_involved, educational_intention, planned_questions_experiences, free_notes, what_happened, unexpected_discoveries, next_movements, status (em_preparacao|planejado|realizado|em_acompanhamento|concluido|planejamento|cancelado), planned_date, conducted_date, educator_id, planned_questions, planned_experiences, resources_materials, interaction_reactions, interaction_unexpected, interaction_changes, recognitions_learnings, recognitions_hypotheses, cultivate_next_questions, revisions (json).
- Regras: todas — P-Educ.

### structured_instruments

- Campos: title (req), description, welcome_text, status (rascunho|publicado), current_version, created_by→users.
- Regras: todas — P-Educ; delete — `admin || (educador && current_version = 0)`.

### structured_sections

- Campos: instrument_id (req), title (req), order.
- Regras: P-Educ.

### structured_questions

- Campos: instrument_id (req), section_id (req), text (req), complementary_text, answer_type (texto_curto|texto_longo|escolha_unica|texto_ou_audio|ordenacao), required, order.
- Regras: P-Educ.

### structured_question_options

- Campos: question_id (req), text (req), order.
- Regras: P-Educ.

### structured_instrument_versions

- Campos: instrument_id (req), version, snapshot (json), published_at, published_by→users. Índice único (instrument, version).
- Regras: list/view/create — P-Educ; delete — admin.

### structured_applications

- Campos: instrument_id (req), instrument_version, company_id (req), title (req), ciclo_periodo, status (rascunho|coleta_aberta|encerrada), access_token (índice único), invite_message, opened_at, closed_at, created_by→users.
- Regras: todas — P-Educ.

### structured_participations

- Campos: application_id (req), session_token (req), completed, completed_at. Índice único (application, session_token).
- Regras: list/view — P-Educ; **create/update/delete: sem API rules declaradas** (a escrita ocorre via rota pública do hook `structured-applications_pb` — comportamento de hook, NÃO é API rule do PocketBase).

### structured_answers

- Campos: participation_id (req), question_id (req), session_token, value_text, value_json, audio_file. Índice único (participation, question).
- Regras: list/view — `admin || educador || query.session_token = session_token`; create/update — `query.session_token = session_token` (escrita pública por token); delete — P-Educ.

### metanoia_profiles

- Campos: name (req, índice único), description, active (bool).
- Regras: todas — `auth.id != '' && role = 'admin'` (P-Admin). Contém os 13 perfis oficiais.

### import_batches

- Campos: batch_key (req, índice único), source_system, source_description, status (em_andamento|concluido|revertido), created_by→users, total_operations, successful_operations, failed_operations, started_at, finished_at, reversible, reverted_at, notes.
- Regras: todas — P-Admin.

### import_operations

- Campos: batch_id (req), operation_key (req), operation_type (criacao|atualizacao|conciliacao|vinculo|ignorado), target_collection (req), target_record_id, status (pendente|aplicada|falha|revertida), payload (json), captured_id, error_message, applied_at. Índice único (batch, operation_key).
- Regras: todas — P-Admin.

### profile_assignments

- Campos: participant_id (req), profile_id→metanoia_profiles (req), assignment_type (importado|reconhecido), assignment_date, assignment_origin, assigned_by→users, notes.
- Regras: todas — P-Admin.

### person_companies

- Campos: participant_id (req), company_id (req), role, relationship_type (atual|historico|nao_determinado), start_date, end_date, is_primary, source_system, external_id, import_batch_id→import_batches, notes. Índice único parcial `idx_person_companies_primary_per_person (participant_id) WHERE is_primary = 1` (máx. 1 primário por pessoa).
- Regras: todas — P-Admin.

### responsibility_assignments

- Campos: participant_program_id (req), responsibility_type, target_type, target_id, user_id→users, granted_by→users, territory, status, start_date, end_date, source_batch_id, notes. (D-14: responsabilidades educativas compartilhadas, vigência independente.)
- Regras: todas — P-Admin (escrita por hooks Master-only).

### authorization_grants

- Campos: responsibility_id, participant_program_id, resource, operation (visualizar|cadastrar|atualizar|...), scope (vinculados|...), user_id, granted_by, territory, status, start_date, end_date, notes.
- Regras: todas — P-Admin. **Gravados mas não consumidos em runtime: AUTHZ_ENABLED = false.**

### memoria_eventos (Memória; vazia — 0 registros)

- Campos: title (req), description, event_date, territorio (Oportunidades|Construção|Consolidação|Cultivo), natureza (Conexão|Encontro|Construção|Desenvolvimento|Conquista|Reconhecimento|Balanço|Relacionamento), is_marco, pessoas→participants, obras→companies, participation_id→participant_programs, source_collection, source_id, modalidade (automatico|sugerido|intencional), estado (rascunho|validado|publicado), criado_por→users, origem.
- Índice único parcial (source_collection, source_id, natureza) WHERE source_id != ''.
- Regras: todas — P-Admin.

---

## FIM DA LISTA — contagem e honestidade

- **Total: 54 coleções**, listadas acima (nenhuma coleção com API rule foi omitida da lista "API rules (collections with access rules set)" da leitura do backend).
- Coleções **sem API rules declaradas** (nenhuma linha de API rule lida): `dono_quiz_participations` (nenhuma operação com regra), `structured_participations` (regras de list/view declaradas; **create/update/delete sem API rules declaradas**).
- Para TODAS as demais coleções, pelo menos uma operação tem API rule declarada — o texto literal está nesta página, nos padrões P-Educ/P-Vinc/P-Admin/P-Auth-list ou na linha da própria coleção.
- A leitura de API rules foi feita por `db_show_schema` do backend na data; a regra de honestidade acima vale para qualquer item que não tenha sido transcrito com o texto literal nesta página.
- **Regra de NÃO AVANÇO** (replica a exigência do dono): enquanto não existir backup baixado, aberto e com contagem conferida (ver `procedimento-backup.md` e `contagens-esperadas.md`), fica proibido ativar `AUTHZ_ENABLED`, executar migração, importar dado ou realizar qualquer escrita em massa — mesmo que a etapa 1 de testes esteja concluída.
- Hooks temporários `_linha_de_base_0c_backup.js` / `_linha_de_base_0c_backup` (rodada 0C anterior) podem ainda estar deployados no backend — **não alterados nesta rodada** (ordem do dono); recomendação de remoção registrada em `estado-atual.md`, para decisão do dono.
