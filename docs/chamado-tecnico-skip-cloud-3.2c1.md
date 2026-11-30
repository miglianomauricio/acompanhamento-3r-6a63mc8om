# Chamado técnico ao suporte Skip Cloud — Fase 3.2c.1 (Bloco 2C, projeto Acompanhamento 3R)

**Data:** 2026-11-30 · **Base:** v0.0.298 (rodada de encerramento 3.2c.1) · **Autoria:** agente Skip
**Documento de referência:** `docs/estrategia-pos-condicoes-migracoes.md` (Doc. 18)

---

## 1. Resumo executivo

As migrações corretivas **0229, 0230 e 0231** constam como **aplicadas** no runtime PocketBase
(Skip Cloud), mas seus `up()` **nunca executaram** — nenhum grant/responsabilidade foi criado por
elas e nem o primeiro `console.log` incondicional de cada up apareceu no stream de logs `hooks`.
A causa raiz levantada pela Doc. 18 (boot do runtime JSVM comprometido no ciclo de deploy em que
foram carregadas) foi **refutada como causa de código**: leitura integral de 0229/0230/0231 não
encontrou erro de sintaxe, referência indefinida nem padrão de JSVM incompatível (sem `require()`,
objetos puros, funções no topo, nada no boot).

**Encerramento da divergência de contagens (2026-11-30, decisão institucional do usuário):**

> A auditoria da rodada anterior (v0.0.291→292) atestava 31 responsabilidades 'educador' ativas de
> `pt33guxnk039xrr`; a reconciliação integral do live provou **30**. A suposta "31ª linha
> desaparecida" era **falso positivo**: a linha nunca foi uma responsabilidade 'educador' de
> Mauricio M. — era a linha **coeducador D-14/IBRAFER** (`af2irkjd90ldamb`), que **EXISTE no live**,
> pertence a Maurício Migliano (`ur6iutdvifla85g`), com Karine (`ejg03824l76k7j1`) canônica na
> participação de Júlia (`58y8z2ivegso7sr`). **Nada desapareceu; nada a restaurar.** A cadeia
> corretiva 0229–0232 foi aposentada (registros em `_migrations` preservados; arquivos em
> `pocketbase/migrations_disabled/`); a premissa dos 540 G-A faltantes foi refutada — Mauricio M. já
> tem grants G-A `[prov-0228]` em todas as suas participações.

Este chamado mantém APENAS o pedido original ao suporte: (a) os **logs de boot do runtime JSVM**
dos deploys das 0229–0231 e (b) a **semântica do runner de migrações** (transação, marcação no
`_migrations`, isolamento, e por que `console.log` de migrações não chega ao stream `hooks`; em
particular, se um up pode ser marcado como aplicado sem ter executado).

---

## 2. Cronologia com evidências

| #   | Quando (UTC)              | Evento                                                  | Evidência                                                                                                                                                                           |
| --- | ------------------------- | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | 2026-11-29 (noite)        | Deploys que carregaram 0229/0230/0231                   | `list_migrations` = aplicadas; stream `hooks` SEM nenhum log incondicional delas                                                                                                    |
| 2   | 2026-11-30 ~11:44–12:31   | Auditoria independente no live (GETs via `db_query`)    | 103 grants `[prov-0228]` (72 G-A + 31 G-C); **zero** `[prov-0230]`/`[prov-0231]`                                                                                                    |
| 3   | 2026-11-30 12:28          | Boot JSVM saudável                                      | cron `auto_update_commitments`/`dono-quiz-purge` rodando ok até 12:28 (stream `hooks`)                                                                                              |
| 4   | 2026-11-30 12:39–12:43    | **1º apply da 0232**                                    | throw em linha do próprio up (`...educado.js:226:13(166)`): "esperado 31 ..., encontrado 30"                                                                                        |
| 5   | 2026-11-30 12:4x          | **2º apply da 0232** (com dump de diagnóstico no throw) | throw em `...educado.js:268:13(287)`: **30 linhas educador** — a divergência era a linha coeducador de OUTRO usuário (Migliano), nunca contabilizada como 'educador' de Mauricio M. |
| 6   | 2026-11-30 (encerramento) | Reconciliação integral + decisão institucional          | linha coeducador D-14/IBRAFER `af2irkjd90ldamb` CONFIRMADA no live (user `ur6iutdvifla85g`); cadeia 0229–0232 aposentada; falso positivo documentado                                |

## 3. Anomalia 1 — ups de 0229/0230/0231 nunca executaram (Pedido ATIVO)

- `list_migrations` (live): **0229, 0230, 0231 marcadas aplicadas**.
- Stream `hooks`: **nenhum** log incondicional (`[0229]`, `[0230]`, `[0231]`) de nenhum up.
- Live: **zero** registros `[prov-0230]`/`[prov-0231]` em `authorization_grants`.
- Código: leitura integral sem erro de sintaxe/JSVM (mesmo padrão da 0228, que executou com sucesso
  e provisionou 103 grants marcados `[prov-0228]`).

**Pedido ao suporte:** logs de boot do runtime JSVM (stdout/stderr do processo PocketBase) dos
deploys de 2026-11-29 noite e 2026-11-30 manhã, e a semântica exata do runner: se o up roda dentro
de transação, em que momento a linha do `_migrations` é escrita, e se o runner ignora erros de
carregamento de arquivos de migração no boot — em particular, **se um up pode ser marcado como
aplicado sem ter executado**, e por que o `console.log` de dentro de migrações não chega ao stream
`hooks`.

## 4. (Encerrada) Divergência 30×31 — falso positivo, nada a investigar

A hipótese de que uma linha de responsabilidade "desapareceu" do live foi **refutada** na
reconciliação integral: a 31ª contagem vinha da linha **coeducador** do caso D-14/IBRAFER, que é de
`ur6iutdvifla85g` (Maurício Migliano) — nunca uma 31ª responsabilidade 'educador' de
`pt33guxnk039xrr` (Mauricio M.). A linha existe no live, em nenhum momento foi apagada, e o stream
`requests` jamais registrou DELETE/PATCH sobre ela. **Não há mais pedido de backup/auditoria
histórica da coleção `responsibility_assignments`.**

## 5. Estado atual (pós-encerramento)

- Cadeia corretiva 0229–0232 **aposentada**; 0232 permanece isolada em
  `pocketbase/migrations_disabled/` com seu README; registros em `_migrations` **preservados**
  (nada editado, apagado ou reexecutado).
- Live: 103 grants `[prov-0228]` (72 G-A + 31 G-C), 30 responsabilidades educador ativas do
  educador-Master, 1 linha coeducador D-14 (Migliano) — reconciliado e documentado.
- Migração **0233** (G-C próprio do participante para `journey/activity`, last_active_at) criada
  nesta rodada, com pré/pós-condições transacionais e selo em `app_settings` conforme a Doc. 18.
- `AUTHZ_ENABLED=false` em tudo (nada alterado).

## 6. Pendências vivas

1. Resposta do suporte à Anomalia 1 (logs de boot + semântica do runner) — único pedido em aberto.
2. Validação HTTP autenticada ponta a ponta do mecanismo central (herdada de 3.1/3.2a) — sem
   credenciais reais disponíveis nas rodadas anteriores.
