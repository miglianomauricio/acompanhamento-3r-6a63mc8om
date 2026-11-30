# Chamado técnico ao suporte Skip Cloud — Fase 3.2c.1 (Bloco 2C, projeto Acompanhamento 3R)

**Data:** 2026-11-30 · **Base:** v0.0.296 (commit 566fe20) · **Autoria:** agente Skip (rodada 3.2c.1)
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

Na rodada de hoje (3.2c.1) escrevemos a intervenção única **0232** (G-A faltantes do educador
Master `pt33guxnk039xrr`, com pré/pós-condições transacionais e selo em `app_settings` conforme a
Doc. 18). **Ela executou de fato** — e revelou uma **segunda anomalia**, agora de dados:

> O live tem **30** responsabilidades 'educador' ativas de `pt33guxnk039xrr` (todas `[prov-0228]`,
> todas com `participant_program_id`, `target_id` e `territory='construcao'` válidos). A auditoria
> da rodada anterior (v0.0.291→292) atestava **31**. A linha **de coeducador** do Master na
> participação canônica da Karine (D-14/IBRAFER) **não existe mais** — em nenhum status.

A pré-condição da 0232 funcionou exatamente como projetada: **throw** → migração fica FALHA →
nenhum grant criado, nenhum selo gravado, live intocado. O portão da tarefa ("se divergir,
interromper e escalar") foi respeitado. Este chamado pede ao suporte: (a) os **logs de boot do
runtime JSVM** dos deploys das 0229–0231 e (b) a **semântica do runner de migrações** (transação,
marcação no `_migrations`, isolamento, e por que `console.log` de migrações não chega ao stream
`hooks`).

---

## 2. Cronologia com evidências

| #   | Quando (UTC)            | Evento                                                  | Evidência                                                                                                                                                |
| --- | ----------------------- | ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | 2026-11-29 (noite)      | Deploys que carregaram 0229/0230/0231                   | `list_migrations` = aplicadas; stream `hooks` SEM nenhum log incondicional delas                                                                         |
| 2   | 2026-11-30 ~11:44–12:31 | Auditoria independente no live (GETs via `db_query`)    | 103 grants `[prov-0228]` (72 G-A + 31 G-C); **zero** `[prov-0230]`/`[prov-0231]`; 31ª linha já não existia                                               |
| 3   | 2026-11-30 12:28        | Boot JSVM saudável                                      | cron `auto_update_commitments`/`dono-quiz-purge` rodando ok até 12:28 (stream `hooks`)                                                                   |
| 4   | 2026-11-30 12:39–12:43  | **1º apply da 0232**                                    | throw em linha do próprio up (`...educado.js:226:13(166)`): "esperado 31 ..., encontrado 30"                                                             |
| 5   | 2026-11-30 12:4x        | **2º apply da 0232** (com dump de diagnóstico no throw) | throw em `...educado.js:268:13(287)`: **30 linhas listadas**, todas `tipo=educador status=ativa territ=construcao marc=[prov-0228]` — nenhuma coeducador |
| 6   | 2026-11-30 12:44        | Confirmado via stream `requests`                        | **Nenhum** DELETE/PATCH/POST em `responsibility_assignments` na janela — nada apagou a linha                                                             |

---

## 3. Anomalia 1 — ups de 0229/0230/0231 nunca executaram

- `list_migrations` (live): **0229, 0230, 0231 marcadas aplicadas**.
- Stream `hooks`: **nenhum** log incondicional (`[0229]`, `[0230]`, `[0231]`) de nenhum up.
- Live: **zero** registros `[prov-0230]`/`[prov-0231]` em `authorization_grants`.
- Código: leitura integral sem erro de sintaxe/JSVM (mesmo padrão da 0228, que executou com sucesso
  e provisionou 103 grants marcados `[prov-0228]`).

**Pedido ao suporte:** logs de boot do runtime JSVM (stdout/stderr do processo PocketBase) dos
deploys de 2026-11-29 noite e 2026-11-30 manhã, e a semântica exata do runner: se o up roda dentro
de transação, em que momento a linha do `_migrations` é escrita, e se o runner ignora erros de
carregamento de arquivos de migração no boot.

## 4. Anomalia 2 — a 31ª linha de responsabilidade sumiu

- Live hoje: **30** linhas `user_id='pt33guxnk039xrr'` (dump completo no throw da 0232), **todas**
  `educador/ativa/construcao/[prov-0228]`.
- Live ontem (rodada 3.2b.2, v0.0.291→292): **31** (31 G-C = 31 participações; 72 G-A + 31 G-C
  = 103 grants) — a 31ª era a linha **coeducador** na participação canônica da Karine (IBRAFER).
- Hoje: **31 G-C permanecem, mas 0 linhas coeducador**; G-C não depende da linha coeducador.
- Stream `requests` na janela investigada: **nenhum** write em `responsibility_assignments`.

**Pedido ao suporte:** histórico de auditoria/backup da coleção `responsibility_assignments`
(2026-11-29 noite → 2026-11-30), e se algum processo do runtime (hook, cron, sync de schema ou
pruning automático) pode ter removido a linha (ex.: algum hook de limpeza que trate linhas sem
`end_date`/`responsibility_type` inválida como resíduo de migração e as apague).

## 5. Estado atual (pós-intervenção interrompida)

- **0232 NUNCA aplicada** — isolada em `pocketbase/migrations_disabled/` (não vai ao deploy).
- Live: 103 grants `[prov-0228]` (72 G-A + 31 G-C), 30 responsabilidades educador ativas do
  educador-Master, **sem** selo `mig_0232_selo_execucao`, **sem** nenhum `[prov-0232]`.
- `AUTHZ_ENABLED=false` em tudo (nada alterado nesta rodada).
- **Nada** foi criado/alterado no live nesta rodada (o throw reverteu tudo; o selo jamais gravou).

## 6. Proposta de retomada (após resposta do suporte)

1. Suporte fornece logs de boot + semântica do runner → fecha a causa raiz da Anomalia 1.
2. Ajustar a pré-condição da 0232 (30 vs 31) conforme a decisão institucional:
   - **(a)** se a linha coeducador deve ser recriada: a 0232 volta a criar **1 linha coeducador +
     540 G-A** (30×18) na participação da Karine, replicando a 0228;
   - **(b)** se a linha coeducador não deve ser recriada: pré-condição = 30 educador + 0
     coeducador, e a 0232 cria **540 G-A** (30×18), sem linha nova.
3. Aplicar, verificar pós-condições + selo no live, QA e commit — com o portão da Doc. 18 intacto.
