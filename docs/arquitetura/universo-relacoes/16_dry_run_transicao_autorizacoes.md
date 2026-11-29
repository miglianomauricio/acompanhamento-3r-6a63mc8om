# Doc. 16 — Dry-run da transição de autorizações (Fase 3.2a)

Universo de Relações — Metanoia. Bloco 2C, Fase 3.2a. Partir de v0.0.288 (commit ec0f09c), migrações aplicadas até 0226.

> **Natureza desta rodada: LEITURA PURA.** Nada foi executado:
> `responsibility_assignments` = **0 registros** e `authorization_grants` = **0
> registros** (provarado por consulta direta ao live nesta rodada — ver §2.3).
> `AUTHZ_ENABLED` permanece `false`. Nenhuma migração, registro, usuário, papel,
> interface, API rule ou gate educativo foi alterado.

---

## 1. Contexto e objetivo

A Fase 3.1 entregou o mecanismo central de autorização
(`pocketbase/hooks/authorization_core.js` + `authorization_adapters.js` +
rota `GET /backend/v1/authz/check`), deployado e **inerte** (não consome
`AUTHZ_ENABLED` nas rotas existentes). O mecanismo consome exclusivamente
`responsibility_assignments` (0221/0226) e `authorization_grants` (0221/0226),
com **negação por padrão**: sem registro vigente que autorize, a resposta é
negar — inclusive diante de falha de leitura ou parâmetro inválido.

Esta fase prepara a transição: mapeia as responsabilidades educativas que
existem de fato no live, simula as linhas de atribuição/autorização que a
Fase 3.2b criará, compara os acessos atuais com os resultantes da simulação e
propõe a complementação mínima de schema para vigência independente de
`authorization_grants` — sem executar nada.

---

## 2. Diagnóstico live (verificado nesta rodada)

### 2.1 Educadores e papéis em `users`

| id                | nome                | e-mail                           | papel              | observação                                                                |
| ----------------- | ------------------- | -------------------------------- | ------------------ | ------------------------------------------------------------------------- |
| `ur6iutdvifla85g` | Mauricio Migliano   | migliano.mauricio@gmail.com      | **admin (Master)** | único `admin` do live; aparece como `educador_id` em fichas/participações |
| `pt33guxnk039xrr` | Mauricio M          | mauricio@metanoia.com.br         | educador           | educador da ficha de 30 participantes                                     |
| `ejg03824l76k7j1` | Karine Gonçalves    | karine@metanoia.com.br           | educador           | educadora da participação IBRAFER (Júlia)                                 |
| `acbws0q69u1rbrk` | Renata Frias Midões | renata@metanoia.com.br           | educador           | **sem vínculo educativo** (0 fichas, 0 participações)                     |
| `hge9wd1g9l6qtmi` | Alexandre Zorita    | alexandre.zorita@metanoia.com.br | educador           | **sem vínculo educativo** (0 fichas, 0 participações)                     |
| `vgy8vahxdyaftzw` | Carlos Soares       | carlos@metanoia.com.br           | educador           | **sem vínculo educativo** (0 fichas, 0 participações)                     |

Há 5 usuários com papel `educador`, mas apenas **3 têm vínculo educativo real**
(Mauricio M., Karine Gonçalves e o próprio Mauricio Migliano, que é admin e
também atua como educador).

### 2.2 Esclarecimento da contagem de educadores distintos (item 2 do escopo)

| Contexto                                                         | Educadores distintos | Quem                                                                                                                             |
| ---------------------------------------------------------------- | -------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `participants.educador_id` (ficha, legado)                       | **2**                | `pt33guxnk039xrr` (Mauricio M.) — 30 fichas; `ur6iutdvifla85g` (Mauricio Migliano, admin) — 4 fichas                             |
| `participant_programs.educador_id` (participação, canônico D-11) | **3**                | `pt33guxnk039xrr` — 31 participações; `ur6iutdvifla85g` — 3 participações; `ejg03824l76k7j1` (Karine) — 1 participação (IBRAFER) |

**Resposta objetiva:** os dois relatórios estão corretos — a divergência é de
**fonte** e de **data**. O relatório da 2B (unidade 2) já registrava 3 educadores
nas participações (Mauricio M., Mauricio Migliano e Karine). O último relatório
que menciona "dois" se refere só ao caminho legado da ficha
(`participants.educador_id`), que de fato tem 2 (Mauricio M. e Mauricio
Migliano) — e onde Karine nunca aparece. **Não houve mudança de dados entre os
relatórios: são 3 educadores distintos no canônico (participações), 2 no legado
(ficha), e os 3 do canônico são exatamente os mesmos já identificados na 2B.**
Karine só existe no canônico; a ficha da Júlia continua apontando
exclusivamente para Mauricio M. (caminho preservado na Fase 1 — divergência
IBRAFER documentada no doc. 14).

### 2.3 Contagens verficadas no live

| Verificação                           | Valor                          | Prova                                                      |
| ------------------------------------- | ------------------------------ | ---------------------------------------------------------- |
| `participants` total                  | 35                             | consulta live                                              |
| `participant_programs` total          | 35                             | consulta live                                              |
| `participant_programs` status `ativo` | 35 (nenhuma concluída/pausada) | consulta live (todas as linhas retornadas `status: ativo`) |
| `responsibility_assignments`          | **0 registros**                | consulta live (`No rows matched`)                          |
| `authorization_grants`                | **0 registros**                | consulta live (`No rows matched`)                          |

Distribuição das 35 participações por educador canônico:

| educador_id                                  | participações | programas                                                                                         |
| -------------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------- |
| `pt33guxnk039xrr` (Mauricio M.)              | 31            | 31 (3 em 3R, 7 em yly1wpko30ag3k5, 21 em ywiqpkfumve814r) — contagens por programa somadas abaixo |
| `ur6iutdvifla85g` (Mauricio Migliano, admin) | 3             | 2 em 3R + 1 em ywiqpkfumve814r                                                                    |
| `ejg03824l76k7j1` (Karine)                   | 1             | 1 (azsr4m6wl35cfyy)                                                                               |

Distribuição das 35 fichas por educador legado:

| educador_id                           | fichas | observação                                                                       |
| ------------------------------------- | ------ | -------------------------------------------------------------------------------- |
| `pt33guxnk039xrr` (Mauricio M.)       | 30     | inclui a ficha da Júlia (IBRAFER)                                                |
| `ur6iutdvifla85g` (Mauricio Migliano) | 4      | inclui as 2 fichas sem conta de acesso (Shuellen, Leandro Guerra) e Cliente Demo |
| `ejg03824l76k7j1` (Karine)            | 0      | —                                                                                |

### 2.4 Caso IBRAFER (Júlia) — foto real do live

| Registro             | id                                             | Campo         | Valor                                              |
| -------------------- | ---------------------------------------------- | ------------- | -------------------------------------------------- |
| ficha `participants` | `ollfqvssgvexgu2`                              | `educador_id` | `pt33guxnk039xrr` (Mauricio M.)                    |
| ficha `participants` | `ollfqvssgvexgu2`                              | `user_id`     | `vmrnt6en2387o6y` (conta própria)                  |
| participação 1       | `58y8z2ivegso7sr` (programa `azsr4m6wl35cfyy`) | `educador_id` | `ejg03824l76k7j1` (Karine) — **status ativo**      |
| participação 2       | `f5dbb67aa23b30d` (programa `yly1wpko30ag3k5`) | `educador_id` | `pt33guxnk039xrr` (Mauricio M.) — **status ativo** |

Duas participações ativas para a mesma pessoa, com educadores distintos: é a
atuação compartilhada institucionalmente confirmada (D-14), **não corrigir**.

---

## 3. Dry-run: atribuições e autorizações propostas

### 3.1 Modelo de correspondência (D-1..D-14)

Cada participação educativa ativa vira **uma linha em
`responsibility_assignments`** (responsabilidade educativa vigente), ligada a
`participant_program_id` quando a atuação é dirigida a uma participação
específica. Cada linha de responsabilidade gera as **autorizações** mínimas em
`authorization_grants` que preservam o acesso educativo hoje exercido por essa
educadora, pelas rotas `/backend/v1/*` (mecanismo central). Os grants herdam a
vigência da responsabilidade a que se ligam (`responsibility_id`); quando a
autoria não exige responsabilidade, o grant é criado **sem** `responsibility_id`
e vale enquanto `status = 'ativa'` (motivo da proposta de vigência própria — §5).

### 3.2 Responsabilidades propostas (35 participações → linhas)

**R1 — Mauricio M. (`pt33guxnk039xrr`), tipo `educador`, 31 linhas**

- `target_type = participant`, `target_id` = id da ficha da pessoa da
  participação, `territory = 'construcao'` (território padrão educativo),
  `participant_program_id` = id da participação, `status = 'ativa'`,
  `start_date` = `data_inicio` da participação, `end_date` = vazio
  (nenhuma participação ativa tem data fim hoje), `granted_by` = Master.

**R2 — Mauricio Migliano (`ur6iutdvifla85g`), tipo `educador`, 3 linhas**

- Mesma forma, para suas 3 participações como educador (além do bypass
  estrutural de Master que o mecanismo já lhe dá — mas as linhas são
  propostas para preservar a atuação educativa como educador, distinta do
  bypass: se um dia o papel `admin` for retirado, a responsabilidade
  permanece e o acesso educativo não se perde).

**R3 — Karine (`ejg03824l76k7j1`), tipo `coeducador`, 1 linha (caso IBRAFER)**

- `target_type = participant`, `target_id` = `ollfqvssgvexgu2` (Júlia),
  `territory = 'construcao'`, `participant_program_id` = `58y8z2ivegso7sr`
  (participação IBRAFER ativa), `status = 'ativa'`, `start_date` =
  `2026-09-03` (data_inicio da participação), `end_date` = vazio,
  `granted_by` = Master.

**Total: 35 linhas de responsabilidade** (31 + 3 + 1) — exatamente uma por
participação educativa ativa existente, sem criar nenhuma.

### 3.3 Autorizações (grants) propostas

Para preservar o acesso educativo atual, cada responsabilidade é acompanhada
de grants com o **menor conjunto** de recursos/operções que as rotas
`/backend/v1/*` consomem hoje. O mecanismo é negação por padrão: qualquer
recurso/operção sem grant vira negativa para não-Master — por isso a lista
abaixo é exaustiva em relação ao que existe de acesso educativo legítimo hoje.

**G-A — por participante sob responsabilidade educativa (31+3+1 = 35
responsabilidades ⇒ 1 grant cada, abrangência `vinculados`, ligado a
`responsibility_id`)**

| territory  | resource                         | operation  | scope      |
| ---------- | -------------------------------- | ---------- | ---------- |
| construcao | participants                     | visualizar | vinculados |
| construcao | participants                     | atualizar  | vinculados |
| construcao | conversations                    | visualizar | vinculados |
| construcao | conversations                    | cadastrar  | vinculados |
| construcao | conversations                    | atualizar  | vinculados |
| construcao | conversations.confidential_notes | visualizar | vinculados |
| construcao | commitments                      | visualizar | vinculados |
| construcao | commitments                      | cadastrar  | vinculados |
| construcao | commitments                      | atualizar  | vinculados |
| construcao | discoveries                      | visualizar | vinculados |
| construcao | discoveries                      | cadastrar  | vinculados |
| construcao | discoveries                      | atualizar  | vinculados |
| construcao | anamnesis_sessions               | visualizar | vinculados |
| construcao | anamnesis_sessions               | atualizar  | vinculados |
| construcao | anamnesis_messages               | visualizar | vinculados |
| construcao | anamnesis_messages               | cadastrar  | vinculados |
| construcao | point_a                          | visualizar | vinculados |
| construcao | point_b                          | visualizar | vinculados |

_(18 grants por responsabilidade ⇒ 630 grants no total para os 35.)_

> **Nota sobre `conversations.confidential_notes` (confidencialidade, D-13):**
> hoje o educador da carteira lê notas confidenciais da própria carteira.
> Para não gerar **perda legítima**, o grant de confidencialidade é proposto
> com `participant_program_id` **preenchido** (participação específica — regra
> do mecanismo, doc. 15 §2). Na prática isto significa que o grant de
> confidencialidade é **por participação**, não por responsabilidade em
> abstrato: uma linha extra por participação ativa (35 linhas), ligada à
> mesma `responsibility_id` e com o mesmo `participant_program_id` do grant
> de base. O grant `participants/visualizar` de abrangência `vinculados`
> continua sendo o grant de base da carteira.

**G-B — rota `my-educator` (participante vê quem é seu educador):**

- `construcao / participants / visualizar / scope proprio / operation
visualizar` com `participant_program_id` da própria participação, ligado à
  responsabilidade do educador dela. **Não é grant novo por participante**: o
  participante consulta a rota e a rota, com o mecanismo, valida a
  responsabilidade ativa do educador que atende aquela participação — o que
  preserva o comportamento atual (D-9/D-11) sem dar ao participante nenhum
  grant direto em `authorization_grants`.

**G-C — grants de sessão/participante (mesma pessoa, recurso próprio):**

- `construcao / anamnesis_sessions / visualizar / scope proprio` e
  `construcao / anamnesis_messages / cadastrar / scope proprio` com
  `target_type = participant` e `target_id` = própria ficha — para o
  participante continuar escrevendo na própria anamnese (comportamento atual
  das rotas de jornada). **1 grant por participante com conta** (33 de 35
  fichas têm `user_id`; 2 não têm — Shuellen e Leandro Guerra, já documentado
  no doc. 12/13 — permanecem sem acesso autenticado, como hoje).

**G-D — Master (Mauricio Migliano, `ur6iutdvifla85g`):** **nenhum grant
proposto.** O bypass estrutural do mecanismo (`isMaster = role admin`) já
cobre tudo; criar grants para Master seria ruído. As 3 linhas de
responsabilidade educativa de R2 permanecem como registro institucional da
atuação, não como fonte de acesso (o bypass é que autoriza).

### 3.4 Resumo do dry-run (se executado na 3.2b)

| Coleção                                         | Linhas propostas                                                                                                                      |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `responsibility_assignments`                    | 35 (31 Mauricio M. + 3 Mauricio Migliano + 1 Karine coeducador)                                                                       |
| `authorization_grants`                          | 35 base (carteira) + 35 confidencialidade por participação + ~33 própria-sessão (um por ficha com conta) + 0 Master = **~103 grants** |
| `users`, `participants`, `participant_programs` | **nenhuma alteração**                                                                                                                 |

---

## 4. Comparação acessos atuais × acessos simulados

### 4.1 Sem perda legítima

- **Educador da carteira** (Mauricio M.): hoje vê/edita fichas, conversas,
  compromissos, descobertas e anamnese das 31 participações onde é educador
  canônico; **+** as 4 fichas onde é `educador_id` da ficha (caminho legado
  preservado na Fase 1). A simulação por participações cobre as 31; as fichas
  legadas sem participação correspondente, se existissem, apareceriam como
  divergência ficha×participação — hoje **não há ficha sem participação** no
  live (35 fichas = 35 participações, 1:1 por pessoa-programa primário), logo
  **nenhuma perda legítima** é gerada pela troca de fonte.
- **Karine (IBRAFER):** hoje tem acesso via caminho direto (API rules com
  back-relation `participant_programs_via_participant_id`, fase 1, 0222–0225)
  à ficha da Júlia. Na simulação, ganha `coeducador` com
  `participant_program_id = 58y8z2ivegso7sr` + grant de confidencialidade com
  a mesma participação: o acesso fica **equivalente** ao atual, agora
  auditável no mecanismo.
- **Mauricio Migliano (Master):** bypass estrutural — nenhum acesso perdido.

### 4.2 Acessos excessivos que a transição ELIMINA (ganho)

- Hoje as API rules do caminho direto autorizam por
  `educador_id` da ficha **ou** participação — a divergência IBRAFER faz
  Mauricio M. ver a participação da Júlia no programa `azsr4m6wl35cfyy`
  (Karine) pelo caminho da ficha, e Karine ver o que é só de Mauricio M. no
  programa `yly1wpko30ag3k5`. Na simulação cada um vê **só** sua participação:
  a sobreposição desaparece (D-14: atuação compartilhada ≠ permissões
  idênticas).
- Papel `educador` sem vínculo (Renata, Alexandre, Carlos): hoje as API rules
  lhes negam tudo (0 fichas, 0 participações) — idêntico na simulação. Sem
  mudança, sem excesso.

### 4.3 Casos que exigem decisão humana

| #   | Caso                                                                                      | Situação                                                                                                                                                                                                                                                                                                                                                                 | Decisão pedida                                                                                   |
| --- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| H1  | Divergência IBRAFER (ficha→Mauricio M., participação→Karine)                              | Júlia tem ficha apontando para Mauricio M. e participação IBRAFER apontando para Karine (canônico D-11). A simulação trata como atuação compartilhada (D-14), mas **a ficha permanece apontando para Mauricio M.** — se a intenção institucional é Karine como educadora primária da Júlia, a ficha teria de ser corrigida (fora do escopo desta rodada e da simulação). | Confirmar se a ficha de Júlia permanece com Mauricio M. (educador da ficha) ou migra para Karine |
| H2  | Fichas sem conta de acesso (Shuellen `ab0ep9litq9y9uz`, Leandro Guerra `voa771s22hy0x4i`) | Não recebem grants G-C (própria sessão). Permanecem sem acesso autenticado — como hoje.                                                                                                                                                                                                                                                                                  | Confirmar que a ausência de conta é intencional e permanente                                     |
| H3  | "Líder Autoform Teste" (`0oan7t1d9dyi43i`) — ficha de teste com educador Mauricio M.      | Ficha de teste (e-mail `@autoform.test`, `periodicity_days = 0`, sem `program_id`, sem participação em `participant_programs`). Na simulação, **não gera responsabilidade** (não há participação). Se a ficha for excluída depois, nenhuma linha a cobrirá — o mecanismo, por negação por padrão, nega.                                                                  | Confirmar se a ficha de teste permanece no live ou é removida antes da 3.2b                      |
| H4  | 3 educadores sem vínculo (Renata, Alexandre, Carlos)                                      | Não geram linha nem grant. Quando ganharem carteira, a 3.2b (ou 3.3) cria as linhas — a transição não prevê vínculo futuro.                                                                                                                                                                                                                                              | Registrar que futuras carteiras exigem nova unidade de provisionamento                           |

---

## 5. Proposta de complementação mínima de schema — vigência independente de `authorization_grants` (NÃO executada)

**Problema.** Hoje (schema 0221/0226) `authorization_grants` **não tem campos
de vigência próprios**: a vigência vem exclusivamente da
`responsibility_assignments` a que o grant se liga via `responsibility_id`
(`authorization_core.js`, `authzLoadGrants`/`authzCheck` 7a). Quando o grant
**não tem** `responsibility_id`, vale enquanto `status = 'ativa'` — sem data
fim. Uma autorização **não pode expirar antes da responsabilidade** à qual
está associada.

**Cenário concreto.** O grant de confidencialidade por participação (G-A
nota) é dirigido a uma participação específica; a responsabilidade educativa
à qual se liga pode continuar ativa depois que aquela participação
específica terminar, ou a própria autorização pode ter prazo próprio
(empréstimo temporário, supervisão pontual). Hoje não há como expressar
"vale até a data X, independente da responsabilidade".

**Proposta mínima (migração 0227, para a Fase 3.2b — NÃO aplicada aqui):**

Adicionar a `authorization_grants`:

```text
start_date date   (opcional; vazio = sem início próprio — herda da responsabilidade)
end_date   date   (opcional; vazio = sem fim próprio — herda da responsabilidade)
```

E alterar a leitura no mecanismo (`authorization_core.js`) para vigência
composta, **restritiva** (o mais restritivo vence):

```text
vigência efetiva do grant =
  interseção da vigência própria (se preenchida)
  com a vigência da responsabilidade (se ligada)
```

Implementação mínima em `authzCheck` 7a: substituir

```js
if (!authzWithinValidity(grant.resp_start, grant.resp_end, nowIso)) continue
```

por

```js
var s = grant.start_date || grant.resp_start
var e = grant.end_date   || grant.resp_end
// start_date/end_date do grant, quando preenchidos, RESTRINGEM (não ampliam):
if (grant.start_date && (!s || grant.start_date > s)) s = grant.start_date
if (grant.end_date   && (!e || grant.end_date   < e)) e = grant.end_date
if (!authzWithinValidity(s, e, nowIso)) continue
```

**Por que restritiva e não substitutiva:** uma vigência própria do grant não
pode **estender** o prazo da responsabilidade (o grant não pode outorgar mais
do que a responsabilidade que o fundamenta — coerente com D-14 e com a
negação por padrão); só pode encurtar. Sem campos preenchidos, o
comportamento permanece exatamente o atual (retrocompatível, zero migração de
dados).

**Alternativa descartada:** adicionar `status` temporário ou campo
`expires_at` único. Descartada porque `status` já existe com outra semântica
(ativa/revogada — decisão humana, não temporal) e `expires_at` só cobriria o
fim, não o início, sem interseção com a responsabilidade.

**Impacto:** 2 campos novos, nenhum registro a backfill (ambos opcionais e
vazios por padrão), nenhuma API rule afetada, mecanismo muda 1 bloco. Total
na 3.2b: 1 migração (0227) + 1 patch em `authorization_core.js`, ambos
idempotentes e reversíveis.

---

## 6. Plano de ativação coordenada — Fase 3.2b

O mecanismo central + adapters + `AUTHZ_ENABLED` já existem (Fase 3.1). A
ativação é coordenada para **nunca haver janela sem autorização** e **nunca
haver caminho alternativo**:

**Passo 0 — pré-requisitos (antes de qualquer escrita)**

1. Decisão humana sobre H1–H4 (§4.3).
2. Migração 0227 (vigência de `authorization_grants`) aplicada — §5.
3. Backup do painel (procedimento já usado em 0B).

**Passo 1 — provisionamento (escrita de dados, ainda com AUTHZ_ENABLED=false)**

1. Criar as 35 linhas de `responsibility_assignments` (R1–R3, §3.2) via
   migração idempotente (ou importação com `import_batches`, quando houver
   volume), com `granted_by` = Master, `status = 'ativa'`, vigências herdadas
   das participações.
2. Criar os grants (G-A/G-B/G-C, §3.3) ligados às responsabilidades.
3. Provar por consulta: 35 responsabilidades; ~103 grants; 0 negativos
   (nenhuma participação sem responsabilidade).

**Passo 2 — acoplamento das rotas customizadas (código, ainda com
AUTHZ_ENABLED=false)**

1. Nos handlers `/backend/v1/*` educativos (jornada, my-educator, anamnese,
   caderno etc.), chamar `setupAuthorizationCore().check(...)` com os
   parâmetros canônicos, **antes** de qualquer leitura, atrás do flag
   `AUTHZ_ENABLED` (false = comportamento atual; true = mecanismo). Nenhuma
   rota nova; nenhum caminho que ignore a checagem.
2. Remover/encerrar qualquer leitura que não passe pela checagem (o caminho
   direto REST continua valendo para as coleções, com as API rules vigentes —
   ver Passo 3).

**Passo 3 — transição do caminho direto (API rules)**

1. Com as rotas customizadas já checando o mecanismo, ajustar as API rules
   das coleções educativas para consultarem as mesmas coleções de
   autorização (as regras declarativas equivalentes da Fase 3.2 — ainda a
   desenhar; ver pendências do doc. 15), **uma coleção por vez**, começando
   pelas que hoje já estão isoladas (participants, 0222–0225).
2. A cada coleção: prova anônima (0 itens) + prova autenticada (educador só
   carteira; Master 35; participante próprio registro) antes de partir para a
   próxima.

**Passo 4 — ativação do flag**

1. `AUTHZ_ENABLED = true` (via `set_env`), com as rotas já checando.
2. Validação autenticada ponta a ponta (educador/Master/participante) —
   **requer credenciais reais**, pendente de intervenção humana (mesma
   pendência da Fase 1 e da 3.1).

**Passo 5 — saneamento**

1. Encerrar (`status = 'encerrada'`) responsabilidades cujas participações
   terminarem — o mecanismo nega por padrão.
2. Monitorar logs de `authzDeny` por 1 ciclo antes de considerar encerrada a
   transição.

**Ordem de reversão (se algo falhar):** `AUTHZ_ENABLED=false` reativa o
comportamento atual nas rotas; a reversão das API rules de cada coleção segue
o down das migrações correspondentes (padrão 0222→0225 já provado). O estado
reversão sempre termina seguro: negação por padrão no mecanismo; API rules
vigentes no REST.

---

## 7. Evidências desta rodada (modo de leitura)

- `db_query responsibility_assignments` → `No rows matched` (0 registros).
- `db_query authorization_grants` → `No rows matched` (0 registros).
- `db_query participant_programs` → 35 linhas, todas `status: ativo`,
  distribuição 31/3/1 (Mauricio M./Migliano/Karine).
- `db_query participants` → 35 fichas; distribuição educador legado 30/4/0.
- `db_query users role=educador` → 5 registros; 3 com vínculo educativo real.
- `db_query users role=admin` → 1 registro (Mauricio Migliano, único Master).
- `db_query participants id=ollfqvssgvexgu2` (Júlia) → ficha com
  `educador_id = pt33guxnk039xrr` e `user_id = vmrnt6en2387o6y`; participações
  `58y8z2ivegso7sr` (Karine, IBRAFER) e `f5dbb67aa23b30d` (Mauricio M.).
- Nenhuma migração aplicada (`list_migrations` permanece até 0226); nenhum
  hook novo; `AUTHZ_ENABLED` inalterado (false).
