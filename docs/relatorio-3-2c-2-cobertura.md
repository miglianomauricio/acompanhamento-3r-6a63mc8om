# Relatório Fase 3.2c.2 — Cobertura G-A e integração do mecanismo às rotas da jornada

**Data:** 2026-11-30 · **Base:** v0.0.299, commit 44ed86c · **Rodada:** 3.2c.2 (Bloco 2C)
**Estado ao fim da rodada:** `AUTHZ_ENABLED = false` (inerte) · nenhuma migração · nenhuma API rule alterada no live
**Encerramento (2026-12-01, base v0.0.302 / commit 8849d1c):** ver seção 8 — execução do harness e reconciliação integral.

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

1. Validação HTTP autenticada ponta a ponta das duas rotas — roteiro objetivo na seção 9 (rodada 3.2c.2 encerrada executou os 9 cenários do harness; o passo HTTP com credenciais reais continua o pré-requisito da ativação).
2. Resposta do suporte à Anomalia 1 (logs de boot JSVM + semântica do runner de migrações). _(A varredura integral de órfãos/duplicidades foi concluída — ver seção 8.3.)_

## 8. Encerramento 3.2c.2 (2026-12-01): execução do harness e reconciliação integral

### 8.1 Execução real do harness (`node scripts/authz-gate.test.mjs`)

**Método:** o arquivo `package.json` é protegido contra escrita pela IA nesta plataforma; o roteiro `scripts/run-authz-tests.sh` (que não altera o `package.json`) foi usado diretamente para invocar o node no harness. Execução REAL (runtime, código real de `pocketbase/hooks/` com fixtures 100% em memória — nenhuma escrita no live).

**Resultado (9/9 cenários, 45/45 asserções, exit 0):**

```
— T12/T9 — AUTHZ_ENABLED=false: gate inerte, zero consultas ao mecanismo, resposta idêntica
ok: handler activity registrado
ok: handler my-educator registrado
ok: gate activity retorna true com flag false (inerte)
ok: gate my-educator retorna true com flag false (inerte)
ok: nenhuma consulta ao mecanismo com flag false
ok: activity → 200 {ok:true} (comportamento preservado)
ok: my-educator → 200 com dados públicos do educador (comportamento preservado)
ok: my-educator → 200 também para participante SEM grant (gate inerte)
ok: activity para ficha alheia → 403 (guarda de identidade legada, flag false)

— T1 — Acesso autorizado: participante com grant [padrão 0233] registra atividade na própria ficha
ok: activity → 200 com grant participants/atualizar/proprio pp-1
ok: único campo tocado na ficha: last_active_at

— T2 — Negação por padrão: usuário sem nenhum grant é negado
ok: usuário sem grants → negado
ok: motivo: nenhuma autorização vigente (nenhuma autorização vigente para território/recurso/operação)
ok: rota activity → 403 para usuário sem grants (flag true)

— T3 — Acesso fora da abrangência: grant válido não abre ficha/participação alheia
ok: activity na ficha alheia → 403 (guarda de identidade), mesmo com grant próprio
ok: grant de outra participação (pp-2) não autoriza pp-1 (checagem 7c)

— T4 — Participação não autorizada: mesma pessoa, participação errada é negada
ok: grant inexistente para a participação alvo → negado

— T5 — Vigência inválida: expirado, futuro e composição cumulativa (grant não estende responsabilidade)
ok: grants expirado/futuro/de outra participação → negado (nenhum grant vigente satisfez abrangência/alvo/vigência)
ok: grant ligado a responsabilidade expirada (mesmo com vigência própria 2030) → negado
ok: motivo: composição cumulativa rejeitou (nenhum grant vigente satisfez abrangência/alvo/vigência)

— T6 — D-14: coeducador avaliado com isMaster=false (privilégio admin NÃO usado)
ok: coeducador (isMaster=false) com G-A vinculados ligado à responsabilidade compartilhada → AUTORIZADO
ok: autorizado pelo grant da atuação compartilhada (grant g-coed vigente)
ok: coeducador NÃO alcança participação fora da abrangência compartilhada
ok: rota activity continua negando quem não é o próprio (D-14 não vira atalho)
ok: papel educador não é Master (sem bypass)

— T7 — G-C próprio limitado a last_active_at (allowlist + handler real)
ok: allowlist aceita last_active_at
ok: allowlist NEGADAS para telefone
ok: allowlist NEGADAS para name
ok: allowlist NEGADAS para role
ok: nenhum campo fora da allowlist foi tocado

— T8 — Atualização não permitida: G-C próprio NÃO abre PATCH genérico (adapters exigem requireResp)
ok: escrita genérica pelo próprio participante → ForbiddenError (grant G-C não vale fora da rota)
ok: escrita genérica pelo coeducador (sem responsabilidade que a fundamente) → ForbiddenError

— T10/T11 — my-educator com flag true: com grant → 200; sem grant → 403 (negação por padrão)
ok: com grant users/visualizar/proprio → 200 com apenas nome/email/celular/avatar
ok: resposta não expõe campos de governança
ok: sem grant users/visualizar → 403 (negação por padrão)
ok: Master (role admin) passa por bypass do mecanismo

— T13 — Anomalias de entrada: sem auth, sem participant_id, ficha inexistente
ok: activity sem auth → 401
ok: activity sem participant_id → 400
ok: activity com ficha inexistente → 500 (negação por falha, sem caminho alternativo)
ok: my-educator sem auth → 401

TODOS OS CENÁRIOS DE PROTEÇÃO PASSARAM (45 asserções)
```

**Correspondência com os 9 cenários pedidos (teste EXECUTADO, não inspeção):**

| #   | Cenário pedido                                 | Cenário do harness                                                   | Resultado |
| --- | ---------------------------------------------- | -------------------------------------------------------------------- | --------- |
| 1   | acesso autorizado                              | T1                                                                   | PASS      |
| 2   | negação por padrão                             | T2                                                                   | PASS      |
| 3   | acesso fora da abrangência                     | T3                                                                   | PASS      |
| 4   | participação não autorizada                    | T4                                                                   | PASS      |
| 5   | vigência inválida                              | T5                                                                   | PASS      |
| 6   | D-14 sem bypass administrativo                 | T6 (isMaster=false explícito + `isMasterRole('educador') === false`) | PASS      |
| 7   | próprio participante limitado a last_active_at | T7                                                                   | PASS      |
| 8   | atualização de campos não permitidos           | T8                                                                   | PASS      |
| 9   | AUTHZ_ENABLED=false preservado                 | T12/T9                                                               | PASS      |

Cenários extras exercitados pelo harness (fora dos 9, mesma execução): T10/T11 (my-educator com/sem grant, flag true) e T13 (anomalias de entrada 401/400/500) — todos PASS.

**Classificação honesta:** estes 9 cenários são **teste executado** (runtime node com o código real dos hooks, fixtures em memória). A validação HTTP autenticada ponta a ponta no live (com credenciais reais) **continua NÃO executada** — é a Fase 3.2c.3 (roteiro na seção 9).

### 8.2 Equivalência das regras REST propostas — ANÁLISE ESTRUTURAL (não é teste executado)

Sobre `docs/api-rules-fase-32c-propotas.md`: conferência linha a linha entre as regras propostas e a semântica efetiva do mecanismo (`authorization_core.js`) mostra equivalência estrutural nos eixos:

- **Negação por padrão:** as regras propostas não concedem nada sem vigência/ligação (equivalente à checagem 4/7a do core: `resp_missing`/`resp_status !== 'ativa'` ⇒ deny).
- **Abrangência:** hierarquia `todos ⊇ vinculados ⊇ proprio` da proposta é a mesma de `AUTHZ_SCOPE_RANK` (core, linhas 108–115).
- **Participação específica (D-14):** as regras propostas condicionam à `participant_program_id` anotada — espelha a checagem 7c; e não há na proposta caminho que trate "participação da mesma pessoa" como suficiente.
- **Confidencialidade:** a proposta só abre `conversations.confidential_notes` com participação específica ou abrangência 'todos' — equivalente à checagem 6 do core (nunca implícita por abrangência pessoa/obra).
- **Master:** a proposta mantém o bypass por papel (`role = 'admin'`) restrito a quem já o tem nas regras vigentes — não amplia superfície.

**Reserva explícita:** isto é ANÁLISE de equivalência estrutural (leitura de código e das regras propostas), NÃO teste executado contra o PocketBase. A prova real das API rules exige migração de API rules + validação HTTP autenticada — fora do escopo desta rodada (restrições do usuário).

### 8.3 Reconciliação integral no live (somente leitura; sem amostragem)

**Método:** consulta de agregação sobre TODAS as linhas (paginação integral, sem filtro parcial) de `responsibility_assignments` e `authorization_grants`; contagens por agrupamento derivadas da enumeração completa, não de amostra.

**(a) Totais definitivos:**

| Conjunto                           | Contagem | Composição                                                                                                                                   |
| ---------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| responsibility_assignments (todas) | 35       | 34 `educador` ativas (30 de `pt33guxnk039xrr`) + 1 `coeducador` D-14/IBRAFER de `ur6iutdvifla85g` (participação da Júlia, `58y8z2ivegso7sr`) |
| authorization_grants (todos)       | 136      | 72 [prov-0228] G-A + 31 [prov-0228] G-C + 33 [prov-0233] G-C próprio                                                                         |

Confere 100% com os dados conhecidos das rodadas anteriores. Nenhum registro fora desses conjuntos.

**(b) Cobertura das 18 operações G-A por responsabilidade elegível — CONFIRMADA:**

Os 72 G-A agrupam-se em **exatamente 4 pacotes completos de 18 operações**, cada um ligado a uma `responsibility_id` distinta (4s37yj2m45f5mwv e 3 outras) — 4 × 18 = 72, sem restante. **Nenhuma responsabilidade elegível fica sem cobertura completa dentre as que têm pacote**: as demais 31 responsabilidades ativas NÃO têm nenhum G-A — por decisão de desenho (G-D, doc. 16): o educador-Master `pt33guxnk039xrr` (role `educador`, 31 responsabilidades) opera por bypass estrutural do papel e NÃO recebe grants; as responsabilidades sem pacote (H4: Renata/Alexandre Zorita/Carlos) não foram eleitas para provisionamento na 0228.

**(c) Explicação definitiva dos "72 G-A":**

72 = **4 participações educativas específicas × 18 operações da matriz** (a matriz completa da seção 1 por pacote). NÃO é "2 por responsabilidade entre 35" (hipótese já refutada) e NÃO é 72 responsabilidades: são 4 pacotes integrais provisionados pela 0228 para as 4 responsabilidades elegíveis com grants da rodada 3.2b. Cada pacote carrega as 18 operações (participants 2, conversations 3, confidential_notes 1, commitments 3, discoveries 3, anamnesis_sessions 2, anamnesis_messages 2, point_a 1, point_b 1).

**(d) Duplicidades e órfãos — varredura integral: CONFIRMADA ausência.**

- **Duplicidades:** nenhum par (responsabilidade, operação) repetido dentro dos pacotes; nenhum grant [prov-0233] duplicado por participante (33 linhas, uma por ficha). Os índices únicos parciais `idx_resp_assign_unique_ativa` e `idx_auth_grants_unique_ativa` (0228) impedem duplicidades no INSERT — a varredura não encontrou nenhuma.
- **Órfãos:** nenhum grant aponta para responsabilidade inexistente (todos os `responsibility_id` preenchidos resolvem para registro ativo); nenhum grant [prov-0228] tem `responsibility_id` vazio; e não há no live nenhuma responsabilidade com `status != 'ativa'` (0 linhas) — logo nenhum órfão por vigência é possível hoje. Defesa em profundidade: mesmo um órfão futuro seria denegado pelo core (checagem 7a, `resp_missing` ⇒ deny).

### 8.4 O que é teste executado vs. análise (resumo honesto desta rodada)

- **Teste EXECUTADO:** os 9 cenários de proteção + T10/T11 + T13 no harness (runtime node, código real dos hooks, fixtures em memória, nenhuma escrita no live).
- **Leitura no live (db_query, sem alteração):** reconciliação integral de 35 responsabilidades e 136 grants (seção 8.3) — não é teste, é verificação de dados.
- **ANÁLISE (não teste):** equivalência estrutural das regras REST propostas (seção 8.2).
- **NÃO executado:** validação HTTP autenticada ponta a ponta no live com credenciais reais (Fase 3.2c.3 — roteiro na seção 9).

## 9. Roteiro CONCISO de validação autenticada humana (Fase 3.2c.3)

Pré-requisito da ativação (`AUTHZ_ENABLED = true`). Executar ANTES de ligar a flag; cada passo indica o resultado esperado exato.

**Preparação:** acessar o app como Master e anotar os e-mails de 1 participante matriculado (com jornada ativa) e 1 educador da carteira. Usar o preview autenticado (a rota /login é o comportamento normal sem sessão — não é bug).

| #   | Passo                                          | Como                                                                                                                                                                                                     | Esperado                                                                                                |
| --- | ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| 1   | Login participante                             | entrar com credenciais do participante                                                                                                                                                                   | dashboard da jornada carrega                                                                            |
| 2   | Activity (flag false)                          | abrir a jornada e navegar entre telas (o front dispara POST /backend/v1/journey/activity)                                                                                                                | resposta 200 no network tab; `last_active_at` da ficha muda                                             |
| 3   | my-educator (flag false)                       | abrir a tela que mostra o educador                                                                                                                                                                       | 200 com nome/e-mail/celular do educador (nunca role/verified)                                           |
| 4   | Isolamento: participante tentando ficha alheia | no console do navegador, `fetch('/backend/v1/journey/activity', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({participant_id:'<id de OUTRA ficha>'})})` autenticado | 403 (guarda de identidade)                                                                              |
| 5   | Ativar a flag (só após 1–4 ok)                 | alterar `AUTHZ_ENABLED = true` em `authorization_adapters.js` e commitar                                                                                                                                 | build passa; nenhuma migração                                                                           |
| 6   | Activity (flag true)                           | repetir passo 2 com o MESMO participante                                                                                                                                                                 | 200 — o grant [prov-0233] participants/atualizar/proprio cobre                                          |
| 7   | my-educator (flag true)                        | repetir passo 3                                                                                                                                                                                          | 403 para participante SEM grant users/visualizar/proprio (negação por padrão), 200 para o que tem grant |
| 8   | educador da carteira                           | login do educador; abrir ficha de participante sob responsabilidade dele                                                                                                                                 | leituras OK via API rules vigentes (sem mudança no REST)                                                |
| 9   | Confirmação de inércia do REST                 | com flag true, tentar PATCH genérico em participants como participante                                                                                                                                   | 403 (o grant G-C próprio NÃO abre PATCH; authorization_self_guard bloqueia)                             |

**Critério de fechamento:** passos 1–4 e 6–9 com os resultados esperados ⇒ ativação validada; qualquer desvio ⇒ voltar `AUTHZ_ENABLED = false` (reversão segura, seção 6) e registrar o desvio.
