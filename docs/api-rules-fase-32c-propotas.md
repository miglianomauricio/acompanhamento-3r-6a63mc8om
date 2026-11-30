# API rules equivalentes — Fase 3.2c (propostas, NÃO APLICADAS ao live)

**Status:** DOCUMENTO DE TRABALHO — nenhuma API rule foi alterada nesta rodada
(3.2c.2). Este texto é o scaffold declarativo pronto para avaliação/colagem na
**Fase 3.2c.3 (ativação coordenada)**, somente após autorização explícita.
**Data:** 2026-11-30 · **Base:** v0.0.299 (44ed86c) + integração 3.2c.2

---

## 1. Por que as API rules não substituem o mecanismo central

- **Vigência composta restritiva** (grant × responsabilidade, mig. 0227) exige
  ler `responsibility_assignments` do grant e intersectar as janelas — API
  rules declarativas **não atravessam duas relações nem calculam interseção de
  datas**; no máximo alcançam uma back-relation de nível 1.
- **Participação específica (D-14)** com rastreabilidade (`granted_by`,
  `notes [prov-*]`) e **confidencialidade** (nuns caminhos sim, noutros não)
  são decisões lógicas — as rules são expressões booleanas por request.
- **Negação por padrão com diagnóstico** (`reason` legível, rota Master-only de
  sondagem) não tem equivalente declarativo.

**Mitigamento documentado:** as rules abaixo replicam a(s) decisão(s) estática
(mesma pessoa, participação ativa, guarda de identidade) e assumem o GAP para
vigência composta/confidencialidade. Enquanto as rules declarativas forem a
única defesa de um caminho, o **mitigamento é o gate server-side por hook**
(rotas customizadas) + as API rules como camada adicional de defesa em
profundidade. Regra de ouro (Doc. 16): **API rules nunca FOLGAM em relação ao
mecanismo** — podem ser mais restritivas, nunca menos.

## 2. Princípios

1. `@request.auth.id != ''` como PRIMEIRA cláusula de toda regra autenticada —
   evita o vazamento anônimo já provado e corrigido em 0222/0223 (fichas sem
   `user_id` casavam com `auth.id = ''`).
2. Sem e-mail como chave de autorização (decisão Fase 1, mig. 0224/0225).
3. Negação por padrão: só coleções listadas abaixo têm regras ampliadas.
4. `participants.atualizar` do próprio participante permanece **NEGADO no
   REST** (o grant G-C próprio da 0233 vale SÓ na rota server-side
   journey/activity — ver §4).

## 3. Rules propostas (com a flag true, Fase 3.2c.3)

### 3.1 participants — list/view (equivalente G-A `vinculados`)

```
@request.auth.id != '' && (
  @request.auth.role = 'admin' ||
  educador_id = @request.auth.id ||
  participant_programs_via_participant_id.educador_id = @request.auth.id
)
```

Gap vs mecanismo: não avalia vigência composta (0227) nem `scope` — mitigado
por: a responsabilidade ativa do educador é pré-condição de todo grant G-A
provisionado; a rota customizada de leitura (quando existir) consulta o
mecanismo.

### 3.2 participants — update (equivalente G-A `atualizar`/`vinculados`, educador)

```
@request.auth.id != '' && @request.auth.role = 'admin'
```

Educativo via rota customizada (mechanism-backed), não via REST — PATCH
genérico de ficha pelo educador fica para a 3.2c.3 decidir.

### 3.3 users — view do próprio educador (equivalente G-C `proprio` da rota my-educator)

```
@request.auth.id != '' && id = @request.auth.id
```

(Rota my-educator continua server-side: expõe só nome/e-mail/celular/avatar.)

## 4. Restrição semântica do G-C próprio no REST (crítico)

O grant `participants/atualizar/scope=proprio` ([prov-0233], 33 registros)
autoriza **exclusivamente** `last_active_at` via POST
`/backend/v1/journey/activity`. No REST, o update rule de participants para o
papel participante deve permanecer **null/403**:

```
// participants updateRule para participante (proposto, permanece):
null
```

Se um dia o REST precisar aceitar o toque de atividade, a única forma segura
declarativa é restringir por allowlist de CAMPOS — **as API rules do
PocketBase não suportam allowlist de campo** (suportam apenas coleções que o
registro pode alterar via `@collection`... não por campo). Portanto: o toque
resta na rota server-side, e o REST permanece negado. Este é o motivo da
existência da rota (v0.0.183).

## 5. Limitações do JSVM/rules que o doc registra para a 3.2c.3

- `@request.auth.role` em rules só é estável quando o campo `role` é um
  `select` real da coleção users — conferir no live antes de colar (o gate em
  hooks usa `auth.getString('role')`).
- `participant_programs_via_*` exige back-relation pública da coleção — se a
  list rule de participant_programs for restrita, a traverse falha (rules de
  leitura do alvo não valem dentro de traverse de OUTRA regra? — validar no
  live com sondagem antes de aplicar).
- Datas: rules têm `@request.now`? PocketBase expõe apenas funções de data
  limitadas em rules — vigência por data em rule declarativa é **não
  confiável**; vigência fica no mecanismo (hooks) OU em job que encerra
  registros (`status='encerrada'`), fazendo a rule estática bastar.
- JSVM: hooks não podem `require()` nem ler env (`$os.getenv` invisível em
  pb_hooks) — por isso AUTHZ_ENABLED é literal no código.

## 6. Checklist de aplicação (Fase 3.2c.3, NÃO executar agora)

1. Validação HTTP autenticada ponta a ponta das rotas com flag true (pendência
   de credenciais desde 3.1).
2. Sondagem live de cada rule em ambiente de teste antes de colar.
3. Aplicar rules uma a uma, com pós-verificação de leitura anônima (deve
   retornar 0 itens) e autenticada.
4. Manter o par: flag true + rules aplicadas na mesma janela de ativação —
   jamais um sem o outro.
