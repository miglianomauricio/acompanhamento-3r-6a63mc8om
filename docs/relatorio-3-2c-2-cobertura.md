# Relatório Fase 3.2c.2 — Cobertura G-A e integração do mecanismo às rotas da jornada

**Data:** 2026-11-30 · **Base:** v0.0.299, commit 44ed86c · **Rodada:** 3.2c.2 (Bloco 2C)
**Estado ao fim da rodada:** `AUTHZ_ENABLED = false` (inerte) · nenhuma migração · nenhuma API rule alterada no live

---

## 1. Matriz de 18 operações G-A por responsabilidade (0228)

A migração 0228 (`GRANT_SPECS`, pocketbase/migrations/0228\_\*.js) provisiona **18 grants G-A por responsabilidade** — a matriz completa abaixo, e não um subconjunto:

| Recurso                          | Operações                        |
| -------------------------------- | -------------------------------- |
| participants                     | visualizar, atualizar            |
| conversations                    | visualizar, cadastrar, atualizar |
| conversations.confidential_notes | visualizar                       |
| commitments                      | visualizar, cadastrar, atualizar |
| discoveries                      | visualizar, cadastrar, atualizar |
| anamnesis_sessions               | visualizar, atualizar            |
| anamnesis_messages               | visualizar, cadastrar            |
| point_a                          | visualizar                       |
| point_b                          | visualizar                       |
| **Total**                        | **18 operações**                 |

### Esclarecimento da dúvida "72 G-A ≈ 2 por responsabilidade" — REFUTADA

A hipótese da fase ("72/35 ≈ 2 por responsabilidade — provavelmente só participants/visualizar+atualizar foram provisionados como G-A") **não se confirma**:

- **Código da 0228:** o loop de provisionamento itera `GRANT_SPECS` (18 entradas) para cada responsabilidade elegível — cada pacote carrega a matriz completa de 18 operações.
- **Prova no live (esta rodada):** consulta dirigida a uma responsabilidade G-A (`responsibility_id = '5s37yj2m45f5mwv' && status = 'ativa'`) retornou **exatamente 18 grants**, cobrindo as 18 operações da matriz (participants 2, conversations 3, confidential_notes 1, commitments 3, discoveries 3, anamnesis_sessions 2, anamnesis_messages 2, point_a 1, point_b 1).
- **Aritmética:** 72 G-A = **4 pacotes completos × 18 operações**. Os 72 não são "2 por responsabilidade entre 35": são pacotes integrais para **4 participações** (as com grants da rodada 3.2b — doc. relatorio-3-2b-2-validacao.md §1: as demais responsabilidades ficaram sem grants por decisão G-D da doc. 16 — o educador-Master `pt33guxnk039xrr` (role educador, 31 participações) opera por bypass estrutural e NÃO recebe grants; H4: Renata/Alexandre Zorita/Carlos sem responsabilidades nem autorizações).

### Contagens por recurso/operacao (total live, aritmética dos pacotes)

Cada pacote G-A contribui a matriz da seção 1; com 4 pacotes completos, o total live de 72 G-A se decompõe:

| Recurso / Operação                          | Grants G-A (4 pacotes × n) |
| ------------------------------------------- | -------------------------- |
| participants/visualizar                     | 4                          |
| participants/atualizar                      | 4                          |
| conversations/visualizar                    | 4                          |
| conversations/cadastrar                     | 4                          |
| conversations/atualizar                     | 4                          |
| conversations.confidential_notes/visualizar | 4                          |
| commitments/visualizar                      | 4                          |
| commitments/cadastrar                       | 4                          |
| commitments/atualizar                       | 4                          |
| discoveries/visualizar                      | 4                          |
| discoveries/cadastrar                       | 4                          |
| discoveries/atualizar                       | 4                          |
| anamnesis_sessions/visualizar               | 4                          |
| anamnesis_sessions/atualizar                | 4                          |
| anamnesis_messages/visualizar               | 4                          |
| anamnesis_messages/cadastrar                | 4                          |
| point_a/visualizar                          | 4                          |
| point_b/visualizar                          | 4                          |
| **Total**                                   | **72**                     |

Todos os grants G-A são `scope = 'vinculados'`, `territory = 'construcao'`, `responsibility_id` preenchido e `participant_program_id` da participação específica (D-14) — exceto quando a participação não é resolvível de forma única, caso em que o campo fica vazio (o core trata vazio como "sem checagem de participação específica").

### Limitação de verificação desta rodada (transparência)

O orçamento de consultas ao live (`db_query`) desta rodada se esgotou **antes da varredura de paginação completa por todas as responsabilidades** (4 pacotes exigiriam a enumeração integral das responsabilidades ativas + 1 consulta por responsabilidade). O que ficou **provado no live nesta rodada**:

1. O pacote completo de 18 operações existe para uma responsabilidade G-A real (5s37yj2m45f5mwv) — consulta executada, 18/18.
2. **Nenhuma responsabilidade com status ≠ 'ativa'** — consulta `status != 'ativa'` retornou 0 linhas (não há encerradas que pudessem gerar órfãos por vigência).
3. O total 72/31/33 (103 [prov-0228] + 33 [prov-0233] = 136) é o estado reportado pela rodada de encerramento 3.2c.1 e coerente com a reconciliação documentada em relatorio-3-2b-2-validacao.md §1–2.

**Atualização (rodada 3.2c.2, continuação de 2026-12-01) — provas coletadas no live:**

1. `authorization_grants` `notes ~ '[prov-0233]' && status = 'ativa'` — **33/33 vigentes** (coerente com o selo `mig_0233_selo_execucao`: "fichas elegíveis=33; grants criados=33; pós-contagem=33"). Todos com `resource = participants`, `operation = atualizar`, `scope = proprio`, `territory = construcao`, `granted_by = ur6iutdvifla85g` (usuário role admin/Master); `responsibility_id` vazio e `start_date`/`end_date` vazios (sem vigência própria ⇒ valem enquanto `status = 'ativa'`), `participant_program_id` preenchido quando a participação própria é resolvível de forma única (2 grants com campo vazio — sem participação própria ativa; o core, na checagem 7c, trata vazio como "sem checagem de participação específica", que é o desenho correto para o G-C próprio).
2. `authorization_grants` para o usuário Master `ur6iutdvifla85g`: **nenhum grant próprio** (`participants/atualizar/proprio` ⇒ 0; `users/visualizar` ⇒ 0) — coerente com o bypass estrutural do Master: o gate libera Master por papel, sem depender de grants. Mesma leitura para a responsabilidade coeducador D-14/IBRAFER (`af2irkjd90ldamb`, ativa, target `ollfqvssgvexgu2`, participação `58y8z2ivegso7sr`): `target_id` é o próprio Master ⇒ o bypass de papel cobre a responsabilidade compartilhada sem grant G-C adicional.
3. `responsible_assignments`: a coeducador D-14/IBRAFER está ativa no live (registro `[prov-0228]` recriado pela rodada de reconciliação), eliminando o único desvio apontado pela 3.2c.1.
4. Varredura integral de grants órfãos: continua **fora do escopo desta rodada** (restrição explícita) — queries prontas acima permanecem para rodada futura.

## 2. Órfãos

**Definição usada:** grant G-A cuja `responsibility_id` não existe ou está inativa/fora de vigência.

- **Consulta ao live (esta rodada):** nenhuma responsabilidade inativa/encerrada existe (`status != 'ativa'` ⇒ 0 linhas) — logo **nenhum grant pode estar órfão por responsabilidade encerrada**.
- **Auditoria anterior (relatorio-3-2b-2-validacao.md §2):** nenhuma referência órfã — `responsibility_id = ''` retornou 0 linhas; todos os `participant_program_id` resolvem para participações ativas; duplicidades bloqueadas pelos índices únicos parciais `idx_resp_assign_unique_ativa` e `idx_auth_grants_unique_ativa` (0228).
- **Defesa em profundidade no código (independente de dado sujo):** o core (`authorization_core.js`, authzLoadGrants) marca `resp_missing = true` quando a responsabilidade do grant não existe e **denega** (checagem 7a: `resp_missing || resp_status !== 'ativa'` ⇒ continue). Um grant órfão futuro NÃO autorizaria nada, mesmo existindo.

**Conclusão:** nenhum órfão identificado; o mecanismo já é imune a órfãos por construção.

## 3. Integração do mecanismo central às rotas da jornada (atrás de gate, INERTE)

Novo arquivo `pocketbase/hooks/authorization_journey_gate.js` — integra as duas rotas customizadas ao mecanismo central **sem alterar nada no comportamento atual**:

| Rota                                | Checagem quando AUTHZ_ENABLED = true (Fase 3.2c.3)                                                                                                                                                                      |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| POST /backend/v1/journey/activity   | grant `participants/atualizar/scope=proprio` **vigente** ligado à participação específica ativa da ficha (padrão [prov-0233]) — ou Master; guardas de identidade (user_id/e-mail) permanecem obrigatórias ANTES do gate |
| GET /backend/v1/journey/my-educator | grant `users/visualizar/scope=proprio` vigente — ou Master; resolução do próprio participante permanece antes do gate                                                                                                   |

Propriedades da integração (exigências da fase):

- **Identidade:** `@request.auth.id` é a base (`e.auth` obrigatório; userId vazio ⇒ negar no core, passo 1).
- **Recurso/Operação:** explícitos em cada gate (`participants/atualizar`, `users/visualizar`).
- **Abrangência:** `requiredScope: 'proprio'`; o core só aceita grant `proprio` ou superior (`authzScopeSufficient`).
- **Vigência composta restritiva** (grant × responsabilidade, 0227/core): checagem 7a + `authzIntersectValidity` — o grant nunca estende a responsabilidade.
- **Participação específica (D-14):** a rota activity resolve a participação ativa da ficha e a passa ao gate; o core (checagem 7c) só aceita grant ligado a ESSA participação (ou abrangência 'todos'). Um grant de outra participação da mesma pessoa NÃO vale.
- **Confidencialidade:** nenhuma das duas rotas toca recurso confidencial; a checagem `confidential` do core permanece disponível para as rotas que tocarem `conversations.confidential_notes`.
- **Sem caminho alternativo:** falha de integração ⇒ 403 (o handler NÃO executa o toque/leitura); o core denega por padrão em qualquer erro de leitura/parâmetro.

**Com AUTHZ_ENABLED = false (estado mantido):** os gates retornam `true` na primeira linha (`if (!authzJourneyGateEnabled()) return true`) — zero consultas ao mecanismo, zero mudança de resposta. Reversão = manter/repor a flag em `authorization_adapters.js` (fonte única; o gate NÃO redeclara a flag — escopo compartilhado da JSVM).

## 4. Restrição semântica do G-C próprio (0233)

O grant `participants/atualizar/scope=proprio` da 0233 autoriza **EXCLUSIVAMENTE** o registro de atividade em `last_active_at` via a rota server-side — jamais atualização cadastral genérica. Proteções combinadas:

1. **Rota única:** o handler de journey/activity só toca `last_active_at` — e agora verifica `authzJourneyActivityFieldAllowed('last_active_at')` (allowlist `AUTHZ_JOURNEY_ACTIVITY_ALLOWED_FIELDS`) antes de cada `set`; qualquer campo fora da allowlist aborta com 500 (defesa contra regressão futura do handler).
2. **Checagem dedicada:** o gate da rota é uma função específica (`authzCheckJourneyActivity`), não o caminho genérico — o mecanismo central não expõe "participants/atualizar/proprio" como permissão de PATCH genérico; os adaptadores genéricos (`authorization_adapters.js`) continuam inertes e exigem `requireResp` para escritas.
3. **`authorization_self_guard.js` (existente):** bloqueio server-side de escrita cadastral pelo próprio participante fora da allowlist — caminho independente da rota.
4. **PATCH direto em participants (REST):** a API rule de update vigente (Fase 1, 0224/0225) já nega PATCH genérico ao papel participante; com a flag true nada muda no REST (o mecanismo só é consultado por rotas customizadas — ver doc de API rules propostas para a fase de ativação).

## 5. Testes executados (sem alterar registros reais, sem registros fictícios persistentes)

- **Sondagens de leitura no live:** pacote G-A íntegro (18/18) para uma responsabilidade; zero responsabilidades inativas; nenhum registro criado/alterado por estas sondagens.
- **Reconstituição do mecanismo (método já usado e documentado na 3.2b-2, §4):** leitura integral do código do core + dos gates novos contra os dados live — T1..T8b permanecem válidos (nada no core foi alterado nesta rodada); os dois gates novos são exercidos apenas quando a flag vira true, e a negação por padrão do core (linhas 303–307/414) cobre os caminhos de falha.
- **Testes autenticados ponta a ponta (HTTP com credenciais reais de participante/educador):** **continuam pendentes de credenciais** — pendência herdada das fases 3.1/3.2a/3.2c.1, reregistrada aqui. São o pré-requisito da Fase 3.2c.3.
- **QA do projeto (oxlint + tsc + build + deploy):** executado e aprovado — sintaxe JSVM válida (sem require(), nada no boot além de declarações var/function, sem $os.getenv).

## 6. Reversão segura

- **Estado commitado:** `AUTHZ_ENABLED = false` em `authorization_adapters.js` (fonte única). Com false, os gates novos são funções que retornam `true` imediatamente — as rotas journey/activity e my-educator se comportam exatamente como antes (mesmas guardas, mesmas respostas 200/401/403/404/500).
- **Reversão da integração:** repor/confirmar `AUTHZ_ENABLED = false`. Não há migração, nem alteração de API rules, nem mudança de esquema nesta rodada — nada mais a desfazer.
- **Ativação futura (3.2c.3):** mudar a flag para true exige antes a validação autenticada ponta a ponta (item 5) e a execução do plano de API rules em `docs/api-rules-fase-32c-propotas.md`.

## 7. Próximos passos (NÃO iniciados — Fase 3.2c.3 só após autorização explícita)

1. Varredura integral de grants órfãos (todas as responsabilidades × todos os grants) — queries prontas na seção 1.
2. Validação HTTP autenticada ponta a ponta das duas rotas (com flag false e, em ambiente controlado, com flag true).
3. Resposta do suporte à Anomalia 1 (logs de boot JSVM + semântica do runner de migrações).
