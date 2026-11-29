# Doc. 15 — D-14: Responsabilidades educativas compartilhadas

Série: Universo de Relações — Metanoia (arquitetura de autorizações).
Data: 2026-11-29. Bloco 2C, Fase 2 do isolamento.
Versão de partida: v0.0.286 (commit 9a52059), migrações até 0225.

---

## 1. A decisão

**D-14 (APROVADA pelo usuário, 2026-11-29):** o caso da Júlia Pascowitch
(IBRAFER, ficha `ollfqvssgvexgu2`) representa atuação educativa **COMPARTILHADA**
entre Maurício (`pt33guxnk039xrr`) e Karine — e **NÃO inconsistência cadastral**.
A ficha (via `participants.educador_id`) e a participação (via
`participant_programs.educador_id`) divergem por design: são duas vigências de
uma mesma responsabilidade educativa compartilhada.

**Consequência direta:** NÃO corrigir a ficha nem a participação da Júlia, e
NÃO alterar nenhum registro existente nesta rodada (Fase 2 é estrutura apenas).

A arquitetura passa a suportar:

- **(a)** pessoa acompanhada por diferentes educadores em **diferentes programas**;
- **(b)** pessoa acompanhada por **múltiplos educadores numa MESMA participação** educativa;
- **(c)** responsabilidades educativas **simultâneas e compartilhadas**;
- **(d)** **autorizações específicas por educador** (responsabilidade compartilhada
  NÃO implica permissões idênticas);
- **(e)** **preservação da autoria individual** das intervenções/registros educativos;
- **(f)** **vigência independente** das responsabilidades de cada educador.

## 2. Referência cruzada

- **Doc. 09** (`09_matriz_acessos_papeis.md`): matriz de papéis — educador e
  cuidador permanecem distintos; D-14 não cria novo papel, cria novos
  **contextos** para a responsabilidade existente.
- **Doc. 10** (`10_regras_negocio_autorizacao.md`): D-1 a D-5 permanecem;
  a recusa por falta de registro (D-8) permanece — a existência de uma linha em
  `responsibility_assignments` NUNCA autoriza por si só; autorização continua
  sendo concedida explicitamente em `authorization_grants` (D-2).
- **Doc. 11** (`11_isolamento_migracao_e_decisoes.md`): D-8 e D-11 (divergência
  ficha × participação) — D-11 é agora **explicada por D-14**: a divergência do
  caso IBRAFER deixa de ser pendência de decisão e passa a ser estado legítimo.
- **Doc. 12** (`12_estrutura_autorizacoes.md`): as duas coleções da Fase 2.
  D-14 redefine o **escopo** delas (de abrangência pessoa/obra para
  abrangência também por participação específica) — seção 3 abaixo.
- **Doc. 13** (`13_diagnostico_educadores_e_carteiras.md`): D-10 (múltiplos
  educadores ativos legítimos) e o fallback `my-educator` — o princípio (b) de
  D-14 é a generalização do caso F do doc. 13.
- **Doc. 14** (`14_contagens_integridade_e_regra_fase1.md`): D-11 (seção 1) e a
  regra da Fase 1 (seção 5, aplicada em 0222+0223, consolidada em 0224+0225) —
  **inalteradas** pela D-14; a Fase 1 não filtra participações por status, e a
  D-14 não altera nenhuma API rule de participants/companies/participant_programs.

## 3. Impacto na estrutura (migração 0226)

As duas coleções da 0221 estavam VAZIAS e Master-only (nenhum fluxo consome —
provas no doc. 12). A 0226 ajusta a estrutura sem tocar em nenhum registro de
participants/participant_programs/person_companies (contagens antes/depois
35/35/35 logadas na migração e reprovadas por `db_query`):

### 3.1 `responsibility_assignments`

- **NOVO campo opcional `participant_program_id`** (relation →
  `participant_programs`, `maxSelect: 1`, `cascadeDelete: false`): vínculo da
  responsabilidade a uma **participação educativa ESPECÍFICA** — não apenas à
  pessoa (`target_type: participant` + `target_id`) ou à obra
  (`target_type: company`). Vazio = responsabilidade não contextualizada
  (legado/comum, comportamento anterior preservado). Este campo implementa
  diretamente D-14 (a), (b) e (c).
- **NOVO valor `coeducador` em `responsibility_type`** (antes:
  `educador | cuidador_pessoa | cuidador_obra | profissional_interno`):
  responsabilidade educativa COMPARTILHADA/simultânea na mesma participação —
  o caso Júlia/Karine/Maurício. `educador` permanece (titular/referência geral);
  nenhum valor existente é removido ou renomeado.
- **Vigência independente por educador (f)**: já garantida pelo modelo de
  linhas — uma linha por (usuário × alvo × participação), com `status`,
  `start_date` e `end_date` próprios. Duas linhas `coeducador` na mesma
  `participant_program_id` com vigências diferentes são o estado normal.
- **Índices**: `idx_resp_assign_user` (user_id, responsibility_type, status),
  `idx_resp_assign_target` (target_type, target_id, status),
  `idx_resp_assign_program` (participant_program_id). Os dois primeiros eram
  declarados no doc. 12 seção 2.1 mas NUNCA criados pela 0221 (a coleção nasceu
  com `indexes: []`) — a 0226 os cria agora.

### 3.2 `authorization_grants`

- **NOVO campo opcional `participant_program_id`** (relation →
  `participant_programs`, `maxSelect: 1`, `cascadeDelete: false`): autorização
  específica por educador **delimitada a uma participação educativa específica**
  (d) — complementa `responsibility_id`, não o substitui (D-2: a concessão é
  sempre um registro explícito, independente da atribuição de responsabilidade).
- **Índice** `idx_auth_grants_responsibility` (responsibility_id) para consulta
  reversa grants ← atribuições.

### 3.3 Regras Master-only — MANTIDAS

As 5 operações das duas coleções continuam
`@request.auth.id != '' && @request.auth.role = 'admin'` (padrão 0213/0214):
sem acesso anônimo, sem autoatribuição, sem conceder permissões automaticamente.
Nada no app consome as coleções nesta fase (ativar consumo é fase seguinte).

## 4. O que a D-14 NÃO muda nesta rodada

- NÃO altera API rules de `participants`, `companies` ou `participant_programs`
  (a Fase 1 — doc. 14 seção 5 — permanece exatamente como aplicada em 0222+0223
  e consolidada em 0224+0225).
- NÃO toca gates educativos, rota `/backend/v1/journey/my-educator` ou hooks `journey_*`.
- NÃO ativa consumo de `responsibility_assignments`/`authorization_grants`
  por nenhum fluxo do app.
- NÃO preenche `educador_id`, NÃO importa dados, NÃO cria usuários/hooks/crons
  temporários, NÃO inicia a Fase 3.

## 5. Migração 0226 — reversibilidade

- **Up**: campos + índices acima (idempotente: `fields.getByName` guarda a
  adição; `addIndex` envolvido em try/catch).
- **Down**: remove os dois campos `participant_program_id`, remove o valor
  `coeducador`, remove os 4 índices criados. Regras Master-only permanecem
  (jamais alteradas nesta migração). Restaura EXATAMENTE o estado pós-0225.
- A coleção está vazia e Master-only: nenhum registro pode referenciar o valor
  novo ou os campos novos no momento do down; se isso mudar no futuro, o down
  falha a favor da segurança (padrão das migrações anteriores).

## 6. Próxima unidade (Fase 3, pendente de autorização)

Isolamento das coleções educativas (conversas/anamneses/balanco — TN3 do
doc. 13), reescrevendo as regras para consumir `responsibility_assignments`
(dos Dev, Master-only até a ativação) — o modelo da D-14 (vínculo por
participação específica, vigência por linha) é a base dessas regras.
