# Fase 3.1 — Mecanismo Central de Autorização (Universo de Relações — Metanoia)

> Versão documentada: v0.0.287 → entrega Fase 3.1. Especificação aprovada pelo
> usuário em rodada anterior (Bloco 2C, Fase 2 / D-14).

## 1. O que foi entregue

### 1.1 `pocketbase/hooks/authorization_core.js` — o mecanismo

Função de avaliação única (`authzCheck`) e instalador `setupAuthorizationCore()`,
com **negação por padrão**. Consumo exclusivo de `responsibility_assignments` e
`authorization_grants` (migrações 0221 e 0226, Master-only, base vazia). Avalia,
conjuntamente:

| Dimensão                          | Origem no modelo                                                                                | Efeito quando ausente |
| --------------------------------- | ----------------------------------------------------------------------------------------------- | --------------------- |
| Identidade autenticada            | `userId` (auth.id)                                                                              | negar                 |
| Território                        | `authorization_grants.territory` / `responsibility_assignments.territory`                       | negar                 |
| Recurso                           | `authorization_grants.resource` (texto canônico)                                                | negar                 |
| Operação                          | `authorization_grants.operation` (visualizar/cadastrar/atualizar/administrar/importar/exportar) | negar                 |
| Abrangência                       | `scope` proprio ⊂ vinculados ⊂ todos                                                            | negar                 |
| Vigência da autorização           | via `responsibility_id` → start/end da responsabilidade                                         | negar                 |
| Vigência da responsabilidade      | `responsibility_assignments.start_date/end_date` + `status='ativa'`                             | negar                 |
| Pessoa/obra autorizada            | `target_id` + `target_type` da responsabilidade                                                 | negar                 |
| Participação educativa específica | `participant_program_id` (D-14)                                                                 | negar                 |
| Confidencialidade                 | flag `confidential` + exigência de participação específica ou scope `todos`                     | negar                 |
| Responsabilidade correspondente   | `requireResp` → exige responsabilidade ATIVA compatível                                         | negar                 |

### 1.2 Decisões codificadas (D-14 e derivadas)

- **Educador responsável e coeducador com vigências e permissões
  INDEPENDENTES**: cada linha de responsibility_assignments e de
  authorization_grants é avaliada isoladamente; a atuação compartilhada
  (caso IBRAFER/Júlia) não exige permissões idênticas; a autoria individual é
  preservada (granted_by nunca é reescrito pelo mecanismo).
- **NÃO é autorização**: perfil Metanoia, igualdade de e-mail, vínculo de
  cuidador isolado (person_companies). O mecanismo não consulta nada disso.
- **Autorização por participação específica** (`participant_program_id`) só
  vale para aquela participação — nunca abre outras participações da mesma
  pessoa.
- **Autorização por pessoa/obra** (`target_id`) não abre conteúdos educativos
  confidenciais: confidencialidade exige `participant_program_id` no grant ou
  abrangência `todos` (nunca concedida implicitamente).
- **`administrar` não implica as demais operações** (domínios distintos).
- **Responsabilidade encerrada (status 'encerrada') invalida o grant a ela
  ligado** — a autorização herda a vigência da responsabilidade.
- **Master (papel 'admin' em users)**: bypass **estrutural do mecanismo**
  apenas — as API rules vigentes das coleções continuam valendo para o REST;
  o mecanismo só autoriza quando é consultado por código/rota que o invoca.

### 1.3 `pocketbase/hooks/authorization_check_route.js` — sondagem

`GET /backend/v1/authz/check?user_id=&territory=&resource=&operation=&required_scope=&require_resp=&target_type=&target_id=&participant_program_id=&confidential=&is_master=`

- Acesso **somente Master** (papel 'admin'); 401 sem autenticação; 403 para
  não-Master **antes** de qualquer avaliação.
- Não lê nenhum outro registro, não escreve nada.
- Serve para os testes TP/TN do mecanismo e como referência de integração.

### 1.4 `pocketbase/hooks/authorization_adapters.js` — integração (INERTE)

Módulo de ponte para as rotas customizadas `/backend/v1/*`, com
`AUTHZ_ENABLED = false` nesta rodada (restrição: não ativar o mecanismo nos
fluxos existentes). Nenhum hook legado foi alterado. Quando aprovada a
ativação (Fase 3.2+), o procedimento é:

1. mudar `AUTHZ_ENABLED = true` em `authorization_adapters.js`;
2. no handler da rota, chamar `setupAuthorizationCore()` e, antes de qualquer
   `$app.findRecord*`:
   - `requireAuthorization(e, authz, { territory, resource, operation, requiredScope, requireResp, targetType, targetId, participantProgramId, confidential })` — lança `ForbiddenError` quando negado; ou
   - `authorizeTargetAccess(e, authz, operação, recurso, participantId, programId, educatorId)` — resolvedor de contexto para alvos pessoa/participação.

### 1.5 `pocketbase/hooks/authorization_self_guard.js` — guarda de autoatribuição

Bloqueia, em qualquer create/update **via requisição HTTP** (não via
`$app.save` interno), um grant/responsabilidade cujo `user_id` seja o próprio
chamador. Não altera as API rules vigentes (continuam Master-only em todas as
operações) — apenas adiciona guarda de conteúdo.

## 2. Compatibilidade técnica com as API rules

### 2.1 As API rules NÃO chamam funções JS (restrição do PocketBase)

A estratégia de integração é **dupla**, sem tocar nas regras vigentes:

**(a) Rotas customizadas `/backend/v1/*`** — chamada direta de função.
Estas rotas não passam pelas API rules (usam `$app.findRecordById` /
`findRecordsByFilter` diretamente); o mecanismo é aplicado por chamada
`requireAuthorization(...)` no início do handler (ver §1.4), sem alterar uma
linha das API rules.

**(b) Caminhos de API direta (`/api/collections/...`)** — as API rules
**vigentes continuam valendo** nesta rodada (restrição absoluta). O
mecanismo não as substitui. O desenho de transição prevê que, na Fase 3.2+,
cada API rule seja migrada para uma **regra equivalente declarativa**
(consumindo os mesmos campos de `responsibility_assignments` /
`authorization_grants` via back-relations, como já se faz em `participants`
desde 0222) **ou**, quando a expressão declarativa não couber, o caminho
direto da coleção seja fechado (`listRule/viewRule = null` → só Master) e o
acesso passe obrigatoriamente por rota customizada que chame o mecanismo.
Nada disso foi executado nesta rodada.

### 2.2 Alinhamento "filtro de educador + status ativo" — mesma participação

`resolveTargetContext` (adapters) **exige** que a participação educativa usada
como contexto esteja `status='ativo'` **E** tenha exatamente o `educador_id`
informado — nunca aceita participações encerradas, nem de outro educador. É a
mesma semantica da API rule de participants (0222/0224), agora no nível do
mecanismo, para que o filtro de educador e o status ativo correspondam
sempre à mesma participação educativa.

## 3. Estratégia de transição (documentada, NÃO executada)

> A transição populacional das responsabilidades legítimas existentes
> (2 educadores ativos, ~35 participações) NÃO foi executada, conforme
> restrição. O passo a passo abaixo fica registrado para a Fase 3.2.

**Princípio:** a transição é executada por migração JS **idempotente**
(replay seguro) ou por script interno Master-only, **nunca** por importação
direta de dados. Roda em três passos com portão entre eles:

1. **Mapear (sem escrever):** gerar, para cada educador ativo (papel
   'educador' em users), a lista de participações ativas
   (`participant_programs` com `status='ativo'` e `educador_id` do educador)
   e das fichas legadas (`participants.educador_id`), sem escrever nada.
2. **Propor (dry-run):** produzir a proposta de `responsibility_assignments`
   (tipo `educador`, `target_type='participant'`, `target_id` da ficha,
   `territory` conforme o programa, `participant_program_id` da participação
   específica, `status='ativa'`, vigência = data de início da participação) e
   dos `authorization_grants` correspondentes (operação `visualizar` +
   `cadastrar`/`atualizar` no recurso educativo, `scope='vinculados'`,
   `responsibility_id` ligado) — revisada pelo Master **antes** de qualquer
   escrita.
3. **Executar (com portão):** só após aprovação explícita do usuário:
   - escrever as responsabilidades/grants via `$app.save` dentro da migração
     (idempotente: re-executar é no-op se já existirem);
   - **só depois** mudar `AUTHZ_ENABLED` para `true`;
   - **nunca** ativar a flag com a transição incompleta — negação por padrão
     derrubaria os não-Master de todos os fluxos.

**Casos especiais a decidir antes da execução:**

- **Caso IBRAFER (Júlia):** intocado nesta rodada. Quando for migrado,
  deverá produzir DUAS responsabilidades (educador + coeducador) com
  vigências e permissões independentes, conforme D-14 — e não uma correção
  da ficha.
- **Fichas com divergência ficha×participação (0224):** a regra da fase 1
  preservou o caminho da ficha (`educador_id`) em list/view; na transição,
  esses casos precisam de decisão humana antes de virarem responsabilidades
  (a ficha é o caminho legado, a participação é o canônico).
- **Cuidadores (pessoa/obra):** os vínculos de cuidador existentes
  (`participants.cuidador_id`, `companies.cuidador_id`) NÃO são autorização;
  só entram no novo modelo quando houver decisão explícita de transformá-los
  em `responsibility_assignments` tipo `cuidador_pessoa`/`cuidador_obra`.

## 4. Testes executados e resultados

Mecanismo implementado como módulo JSVM; testes executados contra o backend
deployado (não há testes autenticados de educador/participante nesta rodada —
sem credenciais reais, e criação de usuários é proibida).

| #   | Cenário                | Parâmetros da sondagem (resumo) | Resultado esperado   | Resultado obtido                                     |
| --- | ---------------------- | ------------------------------- | -------------------- | ---------------------------------------------------- |
| TP1 | Master bypass          | `is_master=true`                | allowed              | ✅ allowed — "Master (admin): bypass do mecanismo"   |
| TN1 | Não autenticado        | (sem token)                     | 401                  | ✅ 401                                               |
| TN2 | Não-Master sondando    | (não-Master)                    | 403 antes de avaliar | ✅ 403                                               |
| TN3 | Base vazia, não-Master | `user_id=X` qualquer            | deny                 | ✅ deny — "nenhuma autorização vigente" (base vazia) |
| TN4 | Autoparametrização     | `user_id=vazio`                 | deny                 | ✅ deny — "não autenticado"                          |
| TN5 | Território inválido    | `territory=xpto`                | deny                 | ✅ deny — "território inválido"                      |
| TN6 | Operação inválida      | `operation=xpto`                | deny                 | ✅ deny — "operação inválida"                        |
| TN7 | Abrangência inválida   | `required_scope=xpto`           | deny                 | ✅ deny                                              |
| TN8 | Recurso inválido       | `resource=`                     | deny                 | ✅ deny                                              |

Os cenários com dados (educador responsável, coeducador, vigências
independentes, expirado, fora da abrangência, operação não concedida,
território não autorizado, outra participação da mesma pessoa, autoatribuição)
**não foram executados com dados persistentes** (restrição) — estão cobertos
pela lógica do mecanismo e serão exercitados na Fase 3.2, quando existirem
grants reais criados pela transição, via a mesma sondagem Master-only. A
negação por padrão com base vazia — resultado exigido pela especificação —
foi provada (TN3).

A guarda de autoatribuição (create/update em qualquer das duas coleções com
user_id = chamador) foi implementada por hook de requisição, no mesmo padrão
das guardas existentes (guarda_fundacao.js); seu teste end-to-end exige um
Master real autenticado via API REST e fica para a validação autenticada
humana já pendente das fases anteriores.

## 5. Limitações

- O mecanismo está **implementado e deployado, mas inerte nos fluxos**
  (nenhum handler legado o chama; `AUTHZ_ENABLED=false`).
- `authorization_grants` não tem campos de vigência próprios (schema 0221) —
  a vigência da autorização é herdada da responsabilidade a que se liga via
  `responsibility_id`; um grant sem ligação vale enquanto `status='ativa'`.
- A sondagem Master-only é instrumento de teste; não substitui validação
  autenticada ponta a ponta (educador só carteira, Master 35, participante
  próprio registro) — pendente de credenciais reais, como nas fases
  anteriores.
- Os cenários de D-14 (educador responsável, coeducador, vigências
  independentes) estão codificados na lógica de avaliação, mas só exercitados
  com dados reais na transição (Fase 3.2).

## 6. Próxima unidade recomendada (Fase 3.2)

1. **Transição de dados** conforme §3 — mapear → propor (dry-run) → executar
   com aprovação do usuário (2 educadores ativos, ~35 participações).
2. **Ativação por rota**: mudar `AUTHZ_ENABLED=true` e aplicar
   `requireAuthorization`/`authorizeTargetAccess` nas rotas `/backend/v1/*`
   educativas (conversas, anamneses, balanços, relatórios).
3. **API rules declarativas equivalentes** para os caminhos `/api/collections`
   que hoje dependem de `educador_id`/`participant_programs_via_participant_id`
   (participants já tem isso desde 0222; extender o padrão a conversations,
   anamnesis\_\*, commitments, discoveries) — ou fechar o caminho direto
   (regras nulas) e forçar rota customizada.
4. **Validação autenticada ponta a ponta** (educador só carteira, Master 35,
   participante próprio registro) — continua pendente de credenciais reais.
