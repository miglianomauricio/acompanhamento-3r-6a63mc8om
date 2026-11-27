# 01 — Snapshot de schema (vigente em 2026-11-27)

Despejo do schema live do PocketBase (Skip Cloud), formatado. Tipos abreviados: `rel→X` = relation para X, `sel{...}` = select com valores, `autodate` = data automática.

## Coleções centrais do processo

### participants

| Campo                    | Tipo                                                                          | Obrig. | Nota                                                 |
| ------------------------ | ----------------------------------------------------------------------------- | ------ | ---------------------------------------------------- |
| name                     | text                                                                          | sim    |                                                      |
| company                  | text                                                                          | não    | projeção textual (ver doc 07, ajuste iii)            |
| role                     | text                                                                          | não    | papel na empresa (Líder, Colaborador, Proprietário…) |
| program_id               | rel→programs                                                                  | não    | fallback legado — o gate AP usa participant_programs |
| team                     | text                                                                          | não    |                                                      |
| educador_id              | rel→users                                                                     | não    |                                                      |
| status                   | sel{ativo,inativo,arquivado}                                                  | não    |                                                      |
| periodicity_days         | number                                                                        | não    |                                                      |
| next_date                | date                                                                          | não    |                                                      |
| goals                    | text                                                                          | não    |                                                      |
| stage                    | sel{consciencia,escolha,experimentacao,realizacao,impacto,evidencia,expansao} | não    |                                                      |
| avatar                   | file                                                                          | não    |                                                      |
| birth_date               | date                                                                          | não    |                                                      |
| celular                  | text                                                                          | não    |                                                      |
| email                    | email                                                                         | não    |                                                      |
| user_id                  | rel→users                                                                     | não    | vazio = pessoa sem conta (suportado)                 |
| educador_recommendations | text                                                                          | não    |                                                      |
| company_id               | rel→companies                                                                 | não    | projeção (ver doc 07, ajuste iii)                    |
| last_active_at           | date                                                                          | não    | atualizado por rota journey/activity                 |
| vector                   | vector(1536, l2)                                                              | não    | embedding p/ busca semântica                         |
| created / updated        | autodate                                                                      | auto   |                                                      |

Índices: (nome único não declarado), índices de busca por nome/eduador não listados no live.

### users (auth)

| Campo                       | Tipo                                               | Obrig. |
| --------------------------- | -------------------------------------------------- | ------ |
| name                        | text                                               | sim    |
| avatar                      | file                                               | não    |
| company_id                  | text                                               | não    |
| celular                     | text                                               | não    |
| active                      | bool                                               | não    |
| birth_date                  | date                                               | não    |
| role                        | sel — papeis em uso: admin, educador, participante | não    |
| email / password / verified | nativos auth                                       | —      |

### programs

name (req), description. Regras: leitura autenticada; escrita só admin.

### companies

name (req, **único**), contact, notes, razao_social, cnpj, billing_address, financial_contact_name, financial_contact_email, financial_contact_phone, payment_terms.

### conversations

participant_id (req rel), date, duration, format sel{presencial,video,telefone}, synthesis, consciencia, escolha, realizacao, impacto, continuidade, is_draft bool, confidential_notes, is_authorized bool, vector(1536), self_perception_index, realizacoes, resultados, regiao_de_lucro, transcricao_file, status sel{realizada,agendada}, program_id, future_date.
Índices: (participant_id,date), (program_id).

### commitments

participant_id (req), conversation_id, description (req), deadline, result_expected, completion_date, status sel{agendado,em_andamento,realizado,cancelado}, origin_type sel{conversa,encontro,outro}, program_id, origin_plan_id rel→interaction_plans.

### discoveries

participant_id (req), personal_history, company_name, company_business, company_challenge, personal_challenge, indispensable, desires, health_restrictions, discovery_date, attachment (file), program_id, origin_plan_id.

### participant_programs

participant_id (req), program_id (req), educador_id, status sel{ativo,concluido,pausado}, data_inicio.
**Índice único (participant_id, program_id)** — ver doc 07 ajuste (v).

## Anamnese / Raio-X (Alta Potência)

### anamnesis_sessions

participant_id (req), program_id (req), user_id, status sel(req){em_andamento,aguardando_validacao,validada,cancelada}, coverage_internal json, synthesis_versions json, confirmed_version number, validated_at, audio_consent_at, question_states json, completed_guided bool.
Índices: (participant_id,program_id), (status).

### anamnesis_messages

session_id (req), participant_id (req), author sel(req){participante,inteligencia}, text, origin sel(req){digitado,ditado,transcrito,sistema}, corrected_text, audio_file, audio_duration, transcription_status sel(req){nao_aplica,pendente,concluida,falha}, transcription_raw, transcription_error, attachments (multi-file), metadata json.
Índices: (session_id,created), (participant_id).

### point_a / point_b (estrutura idêntica)

participant_id (req), program_id (req), session_id, content json (req), versao number (req), vigente bool, origem sel(req){inicial,correcao}, correcao_de, registrado_em date (req).
Índices: (participant_id,program_id,vigente), (participant_id,program_id,versao).

## Ambiente de Trabalho do Educador

### interaction_plans

title (req), company_id, primary_participant_id, primary_program_id, primary_session_id, companies_ids/participants_ids/programs_ids/cohorts_ids/sessions_ids (multi-rel), context, people_involved, educational_intention, planned_questions_experiences, free_notes, what_happened, unexpected_discoveries, next_movements, status sel{em_preparacao,planejado,realizado,em_acompanhamento,concluido,planejamento,cancelado}, planned_date, conducted_date, educator_id, planned_questions, planned_experiences, resources_materials, interaction_reactions, interaction_unexpected, interaction_changes, recognitions_learnings, recognitions_hypotheses, cultivate_next_questions, revisions json.

### cohorts

name (req), program_id (req), company_id, status sel{ativa,encerrada,planejada}, start_date, end_date, notes.

### sessions

title, theme, date, status sel, cohort_id, program_id, location, modality sel, notes.

### session_attendance

session_id (req), participant_id (req), status sel{confirmado,presente,ausente,reposicao}, is_reposicao bool, origin_cohort_id, notes. **Único (session_id,participant_id)**.

### educational_artifacts

type sel{trama,codigo_nobreza,sintese_encontro,acordo_coletivo,mapa_desafios,outro,desafio_empresa}, title (req), content (editor), group_id (req), version (req), is_current bool, author_id, company_id, program_id, cohort_id, session_id, participant_id, changelog, metadata json.

### educator_programs

Vínculo N:N educador↔programa (campos de relação e datas padrão).

## Conteúdos e acesso

### contents

title (req), category sel(req){livrete,audiobook,podcast,video,filme}, description, cover_image, cover_url, link_url, audio_file, duration, theme, why_watch, program_id, stage sel{todos,sem_aplicacao,consciencia,escolha,experimentacao,realizacao,impacto,evidencia,expansao}, is_featured, recommendation_reason, is_available.

### content_access

participant_id (req), content_id (req), accessed_at.
Índices: participant, content, (participant,content,accessed_at).

### participant_deepen_contents

Vínculos participante↔conteúdo "para aprofundar" (individualização por cliente).

## Pesquisas (legado)

### surveys / survey_items / survey_assignments / survey_responses

- surveys: titulo (req), slug (req **único**), orientacoes, status sel(req){ativo,rascunho,arquivado}.
- survey_items: itens por survey (ordem, texto, tipo).
- survey_assignments: vínculo survey↔participante.
- survey_responses: survey (req), participant (req), user, status sel(req){em_andamento,concluida}, ordenacao json, concluded_at. **Único (survey,participant)**.

## Balanço do Desafio

| Coleção                  | Campos-chave                                                                                                                                                                                                                                                                                                                               | Únicos                            |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------- |
| challenge_balances       | company_id (req), challenge_text (req), transformation_pretendida, ciclo, period_start/end, status sel{rascunho,coleta_em_andamento,coleta_encerrada,consolidacao_disponivel,curadoria_em_andamento,devolutiva_publicada,cancelado,arquivado}, instrument_version, link_token, colaborador_identificação sel{anonimo,opcional,obrigatoria} | link_token único quando não vazio |
| challenge_questions      | questões do instrumento (texto, dimensão, ordem)                                                                                                                                                                                                                                                                                           | —                                 |
| challenge_dimensions     | dimensões do instrumento                                                                                                                                                                                                                                                                                                                   | —                                 |
| challenge_participations | balance_id (req), perspective sel{lider,colaborador}, leader_participant_id, display_name, session_token, status sel{em_andamento,concluida}, progress json, instrument_version, celular                                                                                                                                                   | —                                 |
| challenge_answers        | respostas por participação (participation, question, valor)                                                                                                                                                                                                                                                                                | —                                 |
| challenge_invites        | balance_id (req), name (req), celular, status sel{aguardando,em_andamento,concluido,correspondencia_pendente}, matched_participation_id, match_confirmed, notes                                                                                                                                                                            | —                                 |
| challenge_consolidations | consolidação por balance (json/textos)                                                                                                                                                                                                                                                                                                     | —                                 |
| challenge_devolutivas    | blocos da devolutiva publicada                                                                                                                                                                                                                                                                                                             | —                                 |
| challenge_notes          | notas do educador durante curadoria                                                                                                                                                                                                                                                                                                        | —                                 |

## Pesquisas estruturadas (Bloco 2)

| Coleção                        | Campos-chave                                                                                                                                                                                        | Únicos                               |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| structured_instruments         | title (req), description, welcome_text, status sel{rascunho,publicado}, current_version, created_by                                                                                                 | —                                    |
| structured_sections            | instrument_id, titulo, ordem                                                                                                                                                                        | —                                    |
| structured_questions           | instrument_id (req), section_id (req), enunciado, tipo, ordem **global 1-based no snapshot**                                                                                                        | —                                    |
| structured_question_options    | question_id, texto, ordem                                                                                                                                                                           | —                                    |
| structured_instrument_versions | instrument_id, versao, snapshot json (publicação congela estrutura)                                                                                                                                 | —                                    |
| structured_applications        | instrument_id (req), instrument_version, company_id (req), title (req), ciclo_periodo, status sel{rascunho,coleta_aberta,encerrada}, access_token, invite_message, opened_at, closed_at, created_by | access_token único                   |
| structured_participations      | application_id (req), session_token (req), completed, completed_at                                                                                                                                  | (application_id,session_token) único |
| structured_answers             | participation_id, question_id, valor (escrita só por hooks)                                                                                                                                         | —                                    |

## Quiz Donodependência

### dono_quiz_participations

respostas json, desatencao/desalinhamento/desesperanca numbers, dimensoes_destaque sel{desatencao,desalinhamento,desesperanca}, status sel(req){iniciada,concluida}, canal_contato sel{whatsapp,email}, contato, consentido bool, data_consentimento, utm_source/medium/campaign, **session_token (req, único)**, status_relacionamento sel{novo_contato,contato_iniciado,conversa_realizada,interesse_diagnostico,sem_interesse}, email, indice, emails_enviados sel{nao_solicitado,enviado,falhou}, nome.
Sem API rules declaradas — acesso 100% via rotas server-side.

## Financeiro

### contracts

company_id (req), title, total_amount, installments_count, start_date, notes. Escrita só admin.

### contract_installments

contract_id (req), installment_number (req), amount (req), due_date (req), status sel(req){pago,pendente,vencido}, paid_date, payment_method, notes.

## Sistema

### app_settings

Chave/valor de configuração (inclui projeção anual). Regras padrão B.

### \_superusers / \_authOrigins (internos PocketBase)

Não expostos à aplicação.

## Relacionamentos principais (mapa)

```
users 1─n participants (user_id, opcional — pessoa sem conta suportada)
users 1─n participants (educador_id)
programs 1─n participant_programs n─1 participants   (único part+prog)
participants 1─n conversations / commitments / discoveries / anamnesis_sessions
anamnesis_sessions 1─n anamnesis_messages; 1─n point_a / point_b (via session_id)
companies 1─n contracts 1─n contract_installments
companies 1─n cohorts 1─n sessions 1─n session_attendance
programs 1─n cohorts; sessions → program
companies 1─n challenge_balances 1─n challenge_participations 1─n challenge_answers
challenge_balances 1─n challenge_invites; 1─n challenge_consolidations/devolutivas/notes
structured_instruments 1─n sections/questions/options; 1─n versions (snapshot)
structured_instruments 1─n structured_applications 1─n structured_participations 1─n structured_answers
contents 1─n content_access n─1 participants
interaction_plans → (companies, participants, programs, cohorts, sessions) N:M + primários
```
