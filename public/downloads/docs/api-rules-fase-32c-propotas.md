# Proposta de API rules REST equivalentes ao mecanismo de autorização

**Fase 3.2c.2 — Encerramento · documento de análise (NÃO aplicado)**

> Este documento é uma PROPOSTA de análise documental. Nada aqui foi aplicado
> ao backend live. As API rules vigentes das coleções permanecem as da Fase 1
> (migrações 0213/0214/0222/0223/0224/0225). A ativação (aplicação destas
> rules e/ou `AUTHZ_ENABLED=true`) é decisão da Fase 3.2c.3, com prova HTTP
> autenticada ponta a ponta prévia.

## 1. Objetivo

Descrever as API rules REST do PocketBase que expressariam, **no plano
declarativo**, o mesmo grau de proteção que o mecanismo central de autorização
(`authorization_core.js`) avalia no plano procedural. A proposta serve para:

1. comparar explicitamente o que cada plano cobre (tabela §6);
2. orientar a Fase 3.2c.3 na eventual aplicação declarativa;
3. documentar por que algumas proteções **não são expressáveis** em rules
   (e por que o mecanismo procedural permanece necessário).

## 2. Princípios de escrita das rules

1. `@request.auth.id != ''` como PRIMEIRA cláusula de toda regra autenticada —
   garante que cláusulas seguintes nunca sejam avaliadas para anônimo
   (lição da Fase 1: fichas sem conta de acesso não podem expor nada a
   anônimos por igualdade de e-mail).
2. Negação por padrão: coleções de autorização (`responsibility_assignments`,
   `authorization_grants`) são **Master-only** em list/view/create/update/delete.
3. Igualdade de e-mail NÃO é autorização: o caminho "é a minha ficha" usa
   `user_id = @request.auth.id` (caminho canônico).
4. Papel Master é checado por `@request.auth.role = 'admin'`.
5. Regras não inferem: cada operação (list/view/create/update/delete) recebe
   a regra própria; nada de "herdar" permissões.

## 3. Coleções de autorização (Master-only)

```
responsibility_assignments:
  listRule   = "@request.auth.id != '' && @request.auth.role = 'admin'"
  viewRule   = idem
  createRule = idem
  updateRule = idem
  deleteRule = idem

authorization_grants: idem (as duas coleções)
```

Isto espelha o mecanismo: nenhum não-Master lê ou escreve autorizações
diretamente; a outorga é sempre processo do Master.

## 4. Regras equivalentes propostas (por coleção-alvo)

### 4.1 `participants`

```
listRule:
  @request.auth.id != '' && (
    @request.auth.role = 'admin' ||
    user_id = @request.auth.id ||
    educador_id = @request.auth.id ||
    participant_programs_via_participant_id.educador_id = @request.auth.id
  )

viewRule: idem (com id = @request.auth.id cobrindo o próprio por ficha)

updateRule:
  @request.auth.id != '' && (
    @request.auth.role = 'admin' ||
    (user_id = @request.auth.id &&
      @request.body.last_active_at != '' &&
      @request.body:only(last_active_at))
  )
```

A cláusula `updateRule` expressa o G-C próprio (allowlist `last_active_at`)
**apenas se** o PocketBase expuser `@request.body:only(...)`. Caso não exponha,
a equivalência declarativa NÃO é alcançável (ver §5) e o toque do próprio
permanece no plano procedural (rota `/backend/v1/journey/activity`).

### 4.2 `conversations`

```
listRule/viewRule:
  @request.auth.id != '' && (
    @request.auth.role = 'admin' ||
    educador_id = @request.auth.id ||
    participant_id = @request.auth.id ||
    participant_via_participant_id.user_id = @request.auth.id
  )

createRule/updateRule:
  @request.auth.id != '' && (
    @request.auth.role = 'admin' ||
    educador_id = @request.auth.id
  )
```

Confidencialidade (`conversations.confidential_notes`) NÃO entra em rules de
campo — PocketBase não tem regras por campo (ver §5). No plano declarativo, a
nota confidencial exigiria coleção separada com regra própria:

```
conversations_confidential (coleção separada, proposta):
  list/view = @request.auth.id != '' && (
    @request.auth.role = 'admin' ||
    educador_id = @request.auth.id )
  (participante NUNCA lê a nota confidencial do educador)
```

### 4.3 `participant_programs`

```
listRule/viewRule:
  @request.auth.id != '' && (
    @request.auth.role = 'admin' ||
    educador_id = @request.auth.id ||
    participant_id = @request.auth.id
  )
create/update/delete: @request.auth.id != '' && @request.auth.role = 'admin'
```

## 5. O que rules NÃO expressam (por que o mecanismo procedural permanece)

- **Vigência composta e restritiva** (interseção da vigência do grant com a da
  responsabilidade fundamentante, mig. 0227): rules não fazem JOIN entre
  coleções com aritmética de datas. Cada grant aponta para uma
  responsabilidade; a avaliação "o grant só vale se a responsabilidade estiver
  vigente" é procedural.
- **Confidencialidade por participação específica** (D-14): rules não
  expressam "grant ligado a ESTA participação autoriza o recurso confidencial
  DESTA participação".
- **Allowlist de campo único** (`last_active_at`) depende de
  `@request.body:only(...)`, que o PocketBase pode não expor; sem isso, um
  `updateRule` com `user_id = @request.auth.id` deixaria o dono da ficha
  alterar QUALQUER campo — inaceitável.
- **Negação por padrão com diagnóstico** (`reason` legível pt-BR) e
  **bypass estrutural do Master apenas dentro do mecanismo**: rules não
  produzem motivo nem distinguem "Master pelo mecanismo" de "Master pelo REST".
- **Ordenação de guarda**: `@request.auth.id != ''` primeiro é disciplina de
  escrita, não garantia semântica do motor de rules; o mecanismo procedural
  resolve a identidade antes de qualquer consulta.

## 6. Tabela de equivalência (resumo)

| Proteção                                     | Mecanismo procedural (atual) | Rule declarativa equivalente           |
| -------------------------------------------- | ---------------------------- | -------------------------------------- |
| Negação por padrão (base vazia)              | ✅ core §4                   | ✅ (ausência de cláusula que autorize) |
| Master-only nas coleções de autorização      | ✅ (leitura via $app)        | ✅ §3                                  |
| Ficha do próprio (user_id)                   | ✅ self_guard                | ✅ §4.1                                |
| Allowlist `last_active_at`                   | ✅ gate + handler            | ⚠️ só com `@request.body:only`         |
| Vigência composta (grant ⊆ responsabilidade) | ✅ core §7a                  | ❌ não expressável                     |
| Participação específica (D-14)               | ✅ core §7c                  | ⚠️ parcial (via back-relation)         |
| Confidencialidade                            | ✅ core §6                   | ❌ exige coleção separada              |
| Diagnóstico `reason`                         | ✅ pt-BR, logs               | ❌ (403 genérico)                      |

## 7. Recomendação para a Fase 3.2c.3

1. Manter o mecanismo procedural como FONTE DA VERDADE das rotas
   `/backend/v1/journey/*` (allowlist e composição de vigência não são
   expressáveis em rules).
2. Aplicar as rules de §3 (Master-only das coleções de autorização) — é o
   único trecho com equivalência exata e benefício imediato (fecha o REST
   direto às coleções).
3. Aplicar §4.1 (list/view de participants) somente após prova HTTP
   autenticada ponta a ponta; a reversão documentada (fase 1: 0222→0223)
   permanece o caminho seguro de rollback.
4. NÃO aplicar updateRule de §4.1 sem confirmar suporte a
   `@request.body:only(...)` — sem isso a allowlist é violável por REST.

## 8. Estado atual (registro)

- `AUTHZ_ENABLED = false` (authorization_adapters.js, commitado) — mecanismo
  inerte; rotas com comportamento pré-integração.
- API rules das coleções: as vigentes desde as migrações 0213–0225.
- Nenhum cambio de regra foi aplicado nesta rodada (documento de análise).
