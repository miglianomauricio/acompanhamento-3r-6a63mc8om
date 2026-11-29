# 11 — Estratégia de isolamento, migração das autorizações, casos de teste, decisões institucionais e plano do Bloco 2B+

Universo de Relações — Metanoia · Bloco 2A (desenho técnico; nada implementado nesta rodada).
Companheiros: 09_modelo_identidade_autorizacao.md (modelo + diagnóstico) e
10_matriz_permissoes.md (matriz proposta).

## 1. Estratégia de isolamento (obrigatória)

**Problema-alvo**: `participants.listRule = "@request.auth.id != ''"` (migração 0030)
permite que QUALQUER educador autenticado liste o cadastro mestre INTEIRO (inclusive
pessoas exclusivamente cadastrais, sem vínculo educativo). O mesmo padrão amplo
existe em companies, contracts e demais coleções com `admin || educador`.

**Alvo (desenho)**: educador acessa apenas registros autorizados pelo contexto da sua
atuação — abrangência "vinculados" da matriz (doc. 10) — e pessoas exclusivamente
cadastrais NÃO se tornam automaticamente acessíveis a educadores por serem cadastradas.

### Como expressar "vinculados" em PocketBase/Skip Cloud (trade-offs)

| Opção                                                                   | Como                                                                                                                                                                                                                                                                                               | Trade-off                                                                                                                                                                                                                |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **A. Filtro direto por vínculo educativo (recomendada como 1ª fase)**   | `listRule/viewRule = "@request.auth.role = 'admin' \|\| (@request.auth.role = 'educador' && participant_programs_via_participant.educador_id ?= @request.auth.id)"` (no PocketBase, usar expansão de relação reversa via `participant_id.educador_id` nas coleções ligadas e join em participants) | Zero estruturas novas; usa `participant_programs` (fonte canônica da elegibilidade). Limitação: cobre só quem TEM vínculo educativo; pessoas só-cadastrais ficam fora da visão do educador (que é exatamente o objetivo) |
| **B. Coleção de atribuições de responsabilidade** (fase 2, se aprovado) | `responsibility_assignments`: user, tipo (educador/cuidador_pessoa/cuidador_obra/profissional), alvo (participant/company/program), status, período                                                                                                                                                | Unifica educador+cuidadores numa só fonte de abrangência; exige migração de dados e reescrita das regras com subconsulta; NÃO usar espelhamento bidirecional (risco de recursão/sincronização — ver nota abaixo)         |
| **C. Campo `role` expandido (cuidador_pessoa, cuidador_obra, interno)** | select com mais valores                                                                                                                                                                                                                                                                            | Simples, mas confunde CONTA com RESPONSABILIDADE (uma pessoa pode ser cuidador de 3 obras e educador de 2 pessoas) — só como conta técnica mínima, não como modelo                                                       |

**Nota sobre recursão/sincronização**: evitar qualquer mecanismo que copie atribuições
para a própria `participants`/`companies` (campos espelho de dono) — duplica a fonte da
verdade e cria sincronização bidirecional com os hooks existentes
(person_companies_projection). A regra da API deve SEMPRE ler a atribuição da fonte
(`participant_programs` hoje; `responsibility_assignments` depois), nunca de campo
espelhado. Hooks de projeção existentes permanecem intocados.

### Regras-alvo por coleção (desenho; aplicação só em bloco futuro aprovado)

- `participants` list/view (1ª fase):
  `@request.auth.role = 'admin' || (@request.auth.role = 'educador' && (educador_id = @request.auth.id || participant_programs_via_participant.educador_id ?= @request.auth.id))`
  — participante vê o próprio por `user_id = @request.auth.id || email = @request.auth.email`.
  Create/update/delete: `admin || (educador && vinculados)`.
- `companies` list/view: educador vê obras relacionadas às pessoas da sua carteira
  (via `person_companies`/`participants.company_id`); create/update educador mantém-se
  na fase 1 (comportamento atual preservado) e é revisto na fase 2; delete vira
  Master-only (hoje educador exclui obra — desvio da matriz).
- `contracts`/`contract_installments` list/view: restringir a educador às obras da
  carteira (hoje vê TODAS).
- **Preservação obrigatória**: `participant_programs` permanece fonte canônica da
  elegibilidade educativa (status='ativo'); os GATES existentes (Gate AP, raioxOnly,
  jornadas) NÃO são alterados neste desenho — a mudança de API rules só acontecerá em
  bloco futuro aprovado, com os testes do doc. 06 (S1–S14) reexecutados como regressão.

## 2. Compatibilidade e migração das autorizações atuais (por fases, reversíveis)

Regra geral: cada fase é uma migração separada, com migração `down` completa, contagens
ANTES/DEPOIS nos logs, e nenhuma fase deixa mecanismo parcialmente ativo (ou a regra
nova está 100% aplicada, ou a fase não começou).

- **Fase 0 — Linha de base (sem mudança)**: registrar contagens de participantes por
  educador (quantos registros cada educador acessa hoje × acessaria com a regra nova);
  roteiro do doc. 06 executado e arquivado como baseline.
- **Fase 1 — Isolamento de leitura de participants** (a quebra maior): aplicar regra
  "vinculados" no list/view de participants, mantendo create/update/delete como hoje
  (0030). Educador continua criando/editando pessoas da sua carteira; deixa de listar
  o cadastro integral. Reversível: down restaura `@request.auth.id != ''`.
  - Pré-condição: todo participante de carteira ativa tem educador em
    `participant_programs.educador_id` (ou `participants.educador_id`) — auditar e
    preencher lacunas ANTES de aplicar (senão o educador perde acesso legítimo).
- **Fase 2 — Escrita e obras**: create/update de participants por abrangência;
  companies com visão por carteira; delete de companies Master-only.
- **Fase 3 — Financeiro e registros sensíveis**: contracts por carteira; regras de
  conversas/descobertas por vinculados (com delete só da própria autoria).
- **Fase 4 — Coleção de atribuições (se D-2/D-7 aprovados)**: criar
  `responsibility_assignments`, migrar educador_id/cuidador_id existentes para ela
  (import_batches/operations como trilha), reescrever regras para ler a coleção nova.
  Só entra se as fases 1–3 estiverem validadas e estáveis.
- **Compatibilidade garantida em todas as fases**: contas educador/participante
  existentes não mudam de role; rotas server-side da jornada e os gates não mudam;
  hooks permanentes (fundação, projeção, proteções) não mudam. Se qualquer teste do
  doc. 06 falhar após uma fase, a fase é revertida integralmente (down) antes de
  qualquer correção.

## 3. Casos de teste (comportamentais — positivos e negativos)

Positivos (deve PASSAR):

- T1. Master lista/edita todo participants, companies e registros educativos.
- T2. Educador lista participants SOMENTE das pessoas da sua carteira
  (participant_programs ativos sob seu educador_id, ou participants.educador_id = ele).
- T3. Educador cria conversa/descoberta/compromisso para pessoa da sua carteira.
- T4. Educador vê obra vinculada às pessoas da sua carteira (e o financeiro delas, na fase 3).
- T5. Participante vê a própria jornada, próprio Raio-X/anamneses, próprias pesquisas.
- T6. Cuidador de pessoa (quando D-2 aprovado e implementado) vê dados de contato/
  cotidiano das pessoas sob sua atribuição e NADA educativo.
- T7. Cuidador de obra vê a obra e dados relacionais dela.

Negativos (deve RECUSAR — 403/404 na API, não só na UI):

- N1. Educador lista o cadastro INTEGRAL de participants (hoje PASSA — é o defeito-alvo;
  após a fase 1 deve falhar).
- N2. Educador acessa anamnese/balanço/conversa de pessoa FORA da sua carteira.
- N3. Cuidador (pessoa ou obra) lê anamneses, conversas ou balanços.
- N4. Qualquer não-Master cria/lê import_batches/import_operations/metanoia_profiles.
- N5. Educador exclui obra (após fase 2).
- N6. Participante edita Ponto A/B ou participants de outro, ou lista users.
- N7. Educador filtra participants por registry_status ou exporta o cadastro sem
  autorização de exportação (D-5).
- N8. Usuário autenticado de qualquer papel lê registro educativo citado apenas por
  ter acesso ao cadastro da pessoa (regra de ouro da matriz).
- N9. Comunidade (P7, quando existir) acessa qualquer coisa não publicada
  explicitamente.

Cada caso negativo é testado na API (não só na navegação), seguindo o método do
doc. 06 (token do papel testado contra a URL da coleção).

## 4. Decisões que dependem de aprovação institucional (seção dedicada)

- **D-1. Profissionais internos × Master**: profissionais internos da Metanoia têm
  papel distinto do Master (com abrangência "todos" só para leitura) ou permanecem
  dentro de `educador` até nova deliberação? Impacta D-1 na matriz e as fases 2–3.
- **D-2. Cuidadores são contas de acesso ou apenas vínculo?** Hoje
  participants.cuidador_id / companies.cuidador_id apontam para `users` (conta), mas a
  atribuição não autoriza nada. Decidir: (a) cuidador é CONTA com atribuição (criar
  mecanismo de abrangência para ela — fase 4), (b) cuidador é só VÍNCULO cadastral
  (sem conta; acesso humano continua fora do sistema), ou (c) papel próprio em
  `users.role`. A matriz (doc. 10) desenha a opção (a); as outras reduzem a matriz.
- **D-3. O que a participante vê da própria obra**: só nome? dados de contato?
  financeiro? (hoje companies é admin||educador — participante não vê nada).
- **D-4. Cuidadores e registros educativos**: manter recusa absoluta (recomendado) ou
  liberar visualização limitada (ex.: presença, compromissos coletivos) em algum
  território? Recomendação: recusa absoluta sem aprovação explícita.
- **D-5. Política de exportação**: quem pode exportar cadastro e registros educativos
  (E na matriz), em que formato, com que registro de auditoria? Hoje não há controle
  de exportação além do acesso de leitura.
- **D-6. Acesso futuro da comunidade (P7)**: quais territórios/reursos ficam abertos
  (hoje: nada) e por qual mecanismo (contas próprias? tokens? aplicações públicas?).
- **D-7. Coleção de atribuições (fase 4)**: aprovar a criação de
  `responsibility_assignments` como fonte unificada de abrangência (ou manter campos
  de atribuição espalhados nas coleções).
- **D-8. Personas Master-adjacentes**: usuários técnicos/humanos com poder de
  importação mas sem papel admin — existe necessidade real? (hoje: não; importação é
  Master-only).

### 4.1 Aprovação institucional (2026-11-29 — autorização do Bloco 2B, primeira unidade técnica, a partir de v0.0.281 / commit 5b78b5c)

O usuário APROVOU as decisões D-1 a D-8, com os seguintes teores aprovados:

- **D-1 (APROVADA)**: existem profissionais internos distintos do Master. Master =
  governança/administração institucional. Profissionais internos têm contas individuais
  e autorizações específicas. Educador, cuidador de pessoas e cuidador de obras são
  responsabilidades independentes e ACUMULÁVEIS. Compatibilidade com papéis legados
  (admin/educador/participante) preservada durante a transição.
- **D-2 (APROVADA)**: cuidador é uma RESPONSABILIDADE atribuída a um usuário autorizado
  — NÃO é tipo de conta nem papel próprio em `users.role`. O vínculo de cuidador pode
  DELIMITAR a abrangência de permissões PREVIAMENTE concedidas, mas não concede acesso
  automaticamente.
- **D-3 (APROVADA)**: participantes acessam informações institucionais/coletivas da
  própria obra APENAS quando explicitamente compartilhadas/autorizadas. Sem acesso
  automático a registros individuais de outros participantes, a dados
  comerciais/financeiros ou a registros educativos confidenciais. Ser proprietário de
  obra não dá acesso a registros educativos de colaboradores.
- **D-4 (APROVADA)**: cuidadores NÃO recebem automaticamente acesso a registros
  educativos confidenciais. Histórico relacional ≠ conteúdo educativo sensível.
  `participant_programs` permanece fonte canônica de elegibilidade educativa.
- **D-5 (APROVADA)**: exportação é autorização INDEPENDENTE da visualização, distinta
  para relatórios consolidados, registros cadastrais, informações sensíveis e grandes
  volumes, com auditoria das operações de exportação. SEM permissão de exportação
  automática a profissionais internos. Importação também tem autorização independente.
- **D-6 (APROVADA)**: preparar extensibilidade para comunidade futura, SEM implementar
  ou conceder acessos comunitários nesta etapa.
- **D-7 (APROVADA)**: estrutura relacional com autorizações distintas e acumuláveis por
  usuário × território × recurso × operação × abrangência. Os 4 territórios
  (Oportunidades, Construção, Consolidação, Cultivo) NÃO são papéis rígidos.
- **D-8 (APROVADA — com redefinição do rótulo)**: menor privilégio, negação por padrão,
  autorização no backend (não confiar no frontend). Nenhum usuário pode conceder
  permissões a si próprio ou ampliar a própria abrangência. Perfis Metanoia não
  determinam permissões.

**Divergências objetivas registradas na aprovação:**

1. O rótulo **D-8** aprovado pelo usuário REDEFINE a pergunta original deste documento
   (personas Master-adjacentes para importação). A pergunta original D-8 permanece SEM
   resposta institucional e continua valendo como estava (importação Master-only) até
   nova deliberação.
2. **D-5 × matriz (doc. 10)**: a matriz concede E (exportar) a P2 Interno em várias
   células. Com a D-5 aprovada, essas células NÃO entram em vigor automaticamente: toda
   exportação exige autorização explícita registrada na estrutura de autorizações,
   inclusive para profissionais internos.
3. **D-2 × matriz (doc. 10)**: as células P4/P5 (cuidadores) da matriz passam a valer
   apenas como DELIMITAÇÃO de abrangência de permissões já concedidas — a atribuição de
   cuidador, por si só, não autoriza nada.

## 5. Plano reduzido de implementação — Bloco 2B+ (entregas pequenas, cada uma concluída e validada antes da seguinte)

1. **2B-1 — Auditar e completar atribuições de carteira**: preencher
   `participant_programs.educador_id` / `participants.educador_id` faltantes (lote de
   conciliação com import_batches), com contagens antes/depois e relatório de lacunas.
   Validação: consultas de contagem + doc. 06 S1.

2. **2B-3 — Fase 1 do isolamento**: migração única alterando APENAS list/view de
   participants para "vinculados" + down completo; regressão do doc. 06 (S1–S14) no
   preview com credenciais Master e educador; gates AP/Raio-X re-testados.
3. **2B-4 — Ajustes de interface para carteira**: filtros de listas passam a usar a
   carteira autorizada (sem quebra de telas que hoje assumem lista integral).
4. **2B-5 — Fase 2**: escrita por abrangência + companies por carteira + delete de
   obra Master-only; mesma validação.
5. **2B-6 — Fase 3**: financeiro e registros sensíveis por vinculados.
6. **2B-7 — Fase 4 (D-7 APROVADA — ver seção 4.1)**: migração das atribuições de
   educador/cuidador existentes (educador_id/cuidador_id) para
   `responsibility_assignments` + reescrita das regras; validação completa de
   regressão. A ESTRUTURA da coleção já existe desde 0221 (2B-2b), vazia; o que
   falta aqui é a migração de dados e a reescrita das regras.
7. **2B-8 — Exportação/auditoria (D-5 APROVADA — ver seção 4.1)**: mecanismo de
   exportação com registro de auditoria (import_batches não é o lugar; avaliar
   collection de auditoria). A estrutura `authorization_grants` (0221) já cobre a
   operação de exportação como autorização explícita e independente.

Cada passo segue o padrão dos blocos anteriores: escopo exclusivo autorizado pelo
usuário, migração idempotente com down, contagens antes/depois, validação
comportamental no navegador (nunca hooks de teste) e commit só com QA verde.

## 6. Estado após a unidade 2B-2b (2026-11-29, v0.0.282)

- `responsibility_assignments` e `authorization_grants` existem no live, VAZIAS
  (0 registros provados por GET anônimo), Master-only nas 5 operações.
- Nenhuma API rule existente foi alterada; nenhum fluxo consulta as coleções
  novas; nenhuma atribuição de educador/cuidador foi migrada (isso é 2B-7).
- Conflitos objetivos entre D-1 a D-8 e os docs 09/10/11: apenas os três já
  registrados na seção 4.1 (redefinição do rótulo D-8; células E de P2 na
  matriz; células P4/P5 como delimitação de abrangência). Nenhum outro conflito
  foi identificado.
- Próxima unidade técnica recomendada: **2B-1** (auditar/completar carteiras —
  pré-condição) e em seguida **2B-3** (Fase 1 do isolamento).
