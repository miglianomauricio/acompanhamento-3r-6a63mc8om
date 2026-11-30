# Doc. 18 — Diagnóstico dos no-ops 0229/0230/0231 e estratégia de pós-condições de migrações

Fase 3.2c.1 · Projeto Acompanhamento 3R · Bloco 2C · 2026-11-30
Partida: v0.0.295 (5714b84). Restrições respeitadas: nenhuma migração nova, nenhum registro
alterado, nenhum provisionamento executado, AUTHZ_ENABLED=false, nenhuma edição em migrações
aplicadas, nenhum hook/cron temporário.

---

## Parte 1 — Diagnóstico: por que 0229/0230/0231 foram no-op

### 1.1 Comparativo integral dos caminhos de execução (0228 × 0229/0230/0231)

Os quatro arquivos foram lidos integralmente. A estrutura é a mesma: constantes no topo
(marker + GRANT_SPECS de 18 pares resource/operation), funções auxiliares no topo
(logCounts, findFirst, recordExists, idExists, deleteMarked), `migrate(up, down)` com tudo
dentro dos handlers, sem `require()`, sem código fora dos handlers, objetos puros.

Diferenças relevantes verificadas, uma a uma:

| Aspecto                      | 0228 (funcionou)                                                             | 0229/0230/0231 (no-op)                                                | Risco de no-op                                                                             |
| ---------------------------- | ---------------------------------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Fonte dos alvos              | itera TODAS as `participant_programs` ativas e deriva educador/ficha         | filtra `responsibility_assignments` por `user_id = 'pt33guxnk039xrr'` | nenhum — o live tem 31 linhas nesse filtro (provado por db_query)                          |
| Guarda de idempotência       | `recordExists` por grant, apenas `continue` (nunca retorno antecipado do up) | idêntica; contadores `nJaTinham` também só `continue`                 | refutada — nenhum guard conta o conjunto errado nem retorna cedo                           |
| Retornos antecipados         | nenhum                                                                       | apenas `return` se o usuário-alvo não existir                         | refutada — o usuário existe no live; e mesmo nesse caminho o AVISO seria logado            |
| try/catch silenciador        | `deleteMarked`/exercício apenas; `app.save` NÃO é envolvido em try/catch     | idêntico                                                              | refutada — uma exceção de save abortaria a migração com erro visível, não no-op silencioso |
| Sintaxe de filtro            | aspas duplas nos valores, `&&` entre condições                               | idêntica (a 0231 é cópia do padrão da 0228)                           | refutada — mesma sintaxe que produziu os 103 grants                                        |
| granted_by                   | usuário role=admin                                                           | idêntico na 0230/0231                                                 | irrelevante para no-op                                                                     |
| **Primeira instrução do up** | `logCounts(app, 'ANTES')` — **incondicional, sempre loga**                   | idêntica (`logCounts0229/0230/0231(app, 'ANTES')`)                    | **este é o ponto decisivo — ver 1.2**                                                      |

Conclusão da leitura: **não existe nenhuma condição DENTRO do código das corretivas que
produza zero registros sem emitir nenhum log.** Todo caminho de execução do up começa com
um `console.log` incondicional; os desvios (alvo ausente, responsabilidade inválida, dedupe)
também logam; uma exceção não capturada abortaria a migração como FALHA, não como sucesso.

### 1.2 Evidência concreta da causa raiz: o up jamais foi executado

Evidências coletadas nesta rodada (live, preview e produção — mesmo backend):

1. **Logs do stream `hooks`**: nenhuma linha `[0229]`, `[0230]` ou `[0231]` — incluindo a
   incondicional `[0XXX] ANTES: responsibility_assignments=… authorization_grants=…`, que é
   a primeira instrução dos três ups e não está protegida por guarda alguma. O mesmo stream
   registra normalmente os crons `[dono-quiz-purge]` até 2026-11-30 12:03 e registrou
   `[0228][exercicio]` na janela em que a 0228 rodou — ou seja, o mecanismo de log de hooks
   funciona e estava ativo nos ciclos de deploy das corretivas.
2. **db_query no live**: o filtro-alvo das corretivas
   (`user_id = 'pt33guxnk039xrr' && responsibility_type = 'educador' && status = 'ativa'`)
   retorna as 31 responsabilidades [prov-0228], cada uma com `participant_program_id` e
   `target_id` válidos. Logo, se o up tivesse rodado, o laço teria criado (ou deduplicado)
   grants — e logado.
3. **Rodada anterior de deploy (v0.0.293→0.0.294) registrou erro de sintaxe JavaScript em
   arquivo de hooks no boot do runtime** (`Expected "]" but found`), evidência já capturada
   na rodada de diagnóstico da 0231 e reproduzida no cabeçalho dela. Boot comprometido é o
   cenário em que o runtime **registra a migração como aplicada sem executar o up** — e nada
   aparece nos logs, exatamente o padrão observado.

**Causa raiz (condição identificada):** as migrações 0229, 0230 e 0231 foram carregadas em
ciclos de deploy cujo boot do runtime JSVM estava comprometido; o controle de versões de
migrações do runtime marcou-as como aplicadas **sem executar o corpo do up**. O código das
corretivas é funcionalmente correto — a prova é por eliminação: a 0228, com sintaxe,
estrutura e coleções idênticas, produziu 35 responsabilidades + 103 grants no mesmo live, e
cada caminho possível dos ups corretivos emite log, enquanto zero linhas apareceram.

**Situação atual (agravada pela causa):** como o up de migração já aplicada não volta a
rodar, 0229/0230/0231 estão irrecuperáveis como versionamento — a pendência 1 (grants G-A do
educador-Master pt33guxnk039xrr nas 31 participações) continua ABERTA no live e exigirá uma
migração corretiva futura (fora do escopo desta rodada, conforme restrição do usuário).

### 1.3 Hipóteses testadas

- **Guard de idempotência conta conjunto errado e retorna cedo** — REFUTADA: os guards só
  fazem `continue` por grant; a contagem `nJaTinham` é apenas log; nenhum `return` alcança
  o fluxo (alvo existe).
- **Exceção silenciada por try/catch no up** — REFUTADA: `app.save` não está dentro de
  try/catch; exceção produziria falha registrada, não sucesso sem registros.
- **Filtro JSVM que não casa** — REFUTADA: mesma sintaxe da 0228; os dados-alvo existem
  (prova por db_query) e o filtro foi exercitado com sucesso na 0228.
- **Arquivo não executado de fato** — CONFIRMADA: único cenário compatível com
  "aplicada + zero registros + zero logs, nem do log incondicional inicial".

## Parte 2 — Conferência por CHAVE FUNCIONAL no live

Além dos marcadores, as autorizações foram conferidas por usuário × responsabilidade ×
participação × território × recurso × operação:

- **Usuário**: `pt33guxnk039xrr` (educador-Master Mauricio M.), `ur6iutdvifla85g` (Master
  admin, granted_by em todos os grants), Karine `ejg03824l76k7j1` (educadora canônica).
- **Responsabilidades**: 31 linhas `responsibility_type='educador'`, `status='ativa'`,
  `territory='construcao'` de pt33guxnk039xrr, todas com `participant_program_id` e
  `target_id` preenchidos e válidos; + 3 do admin Master; + 1 coeducador (IBRAFER).
- **Grants G-A existentes de pt33guxnk039xrr** (todos `[prov-0228]`, scope `vinculados`,
  `responsibility_id` e `participant_program_id` preenchidos):
  `participants.visualizar`, `participants.atualizar`, `conversations.visualizar`,
  `conversations.cadastrar`, `conversations.atualizar`, `commitments.visualizar`,
  `commitments.cadastrar`, `commitments.atualizar`, `discoveries.cadastrar`,
  `anamnesis_sessions.visualizar` — confirmados por db_query.
- **Lacuna funcional confirmada**: nenhuma linha com `resource='journey'` ou
  `resource='journey/activity'` para o usuário (db_query: "No rows matched") — coerente com
  a decisão da 0229 de que a autoatividade é autorizada por titularidade na rota
  server-side, não por grant.
- **Conclusão funcional**: as 31 responsabilidades do educador-Master existem e estão
  íntegras (chaves funcionais válidas), mas a cobertura de G-A por participação continua
  PARCIAL — exatamente o que as corretivas deveriam fechar e não fecharam, por não terem
  executado.

## Parte 3 — Estratégia de pós-condições (a adotar na próxima migração corretiva)

Menor intervenção corretiva (futura, fora desta rodada): UMA migração única com o mesmo
corpo da 0231 **acrescido dos três verificadores abaixo** — nenhuma alteração de
modelagem, nenhum hook novo.

1. **Pré-condição (antes de criar qualquer registro):** contar o alvo esperado e comparar
   com o esperado documentado. Exemplo:
   `var nResp = app.countRecords(...filtro das responsabilidades-alvo...)`;
   se `nResp < 31`, `throw new Error('[0231+] pré-condição falhou: esperado >= 31 responsabilidades, encontrado ' + nResp)`.
   O `throw` interrompe a transação do up — a migração fica FALHA e visível, nunca
   "aplicada sem efeito".
2. **Pós-condição (após o laço de criação):** recontar o conjunto completo e a cobertura
   por chave funcional — para cada responsabilidade-alvo, verificar
   `countRecords(authorization_grants, user_id && resource && operation && scope && participant_program_id && status)` ≥ 1
   para os 18 pares; qualquer divergência ⇒ `throw` (rollback da transação) com a lista
   exata das chaves faltantes na mensagem.
3. **Selo de execução:** além do log, gravar contagens finais em `app_settings`
   (`set` em registro existente da coleção, via `app`), permitindo conferência posterior
   por db_query sem depender do stream de logs.
4. **Barreira de ciclo de deploy:** nunca empilhar migrações novas no mesmo commit que
   altera hooks quando o deploy anterior registrou erro de sintaxe de boot; antes de
   aplicar, confirmar no log de hooks que o boot anterior subiu limpo (crons emitindo).
5. **Regra de ouro:** "aplicada" só é aceita como sucesso se as pós-condões rodaram; o
   par pré/pós com `throw` torna um no-op estruturalmente impossível — a migração ou
   cumpre as pós-condições ou fica marcada como falha.

## Parte 4 — O que solicitar ao suporte, se necessário

A causa fica caracterizada com o material acima. Se o suporte puder fornecer, fortalecem a
prova: (a) o log de boot do runtime dos deploys de 2026-11-29/30 em que 0229–0231 foram
carregadas (linha de "migrations applied" e o erro de sintaxe JSVM do ciclo);
(b) a tabela interna de migrações aplicadas do PocketBase (`_migrations`, com timestamps) —
comparar o timestamp da 0228 com o das corretivas; (c) confirmação da semântica do runner:
se o up que lança exceção no primeiro statement marca a migração como aplicada ou falha.
Nenhum acesso além de logs de boot e da tabela `_migrations` é necessário.
