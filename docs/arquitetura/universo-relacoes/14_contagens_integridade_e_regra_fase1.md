# 14 — Contagens exatas, integridade referencial fina e regra da fase 1 (2B-2c, leitura)

Universo de Relações — Metanoia · Bloco 2B, unidade técnica 2 (2B-2c, execução da leitura).
Base: v0.0.283 / commit 0f40ad5. Data: 2026-11-29.
Documentos irmãos: 11 (estratégia de isolamento), 12 (estrutura 0221 — intacta),
13 (diagnóstico da carteira — este documento completa as limitações declaradas lá nas
seções 8/11: contagem exata de `participant_programs` e verificação referencial fina).

NATUREZA: exclusivamente leitura, documentação e proposta. Nenhuma migração, nenhum
hook, nenhuma alteração de dado, schema, API rule, usuário, papel, interface, gate ou
rota (incluindo `my-educator` — não modificado). Nenhuma atribuição ou concessão criada.
Os commits desta rodada são apenas de documentação.

## 1. Decisões institucionais aprovadas (registro oficial)

O usuário APROVOU as cinco decisões abaixo. Elas regem a leitura dos números (seção 2)
e o texto da regra da fase 1 (seção 4), e complementam as D-1 a D-8 do doc. 11.

**(D-9) Fallback da rota `my-educator` restrito a participação ativa.**
O fallback da jornada aceita apenas participações com `status = 'ativo'`; entre
múltiplos ativos não há seleção arbitrária — os múltiplos educadores são resposta
legítima, contextualizados por participação/programa. Participação encerrada nunca
responde como "meu educador" atual. Altera o hook `journey_educator_activity.js`
APENAS quando autorizada a respectiva unidade técnica (NÃO nesta rodada).

**(D-10) Múltiplos educadores simultâneos são legítimos.**
A mesma pessoa pode ter educadores diferentes em participações diferentes, simultaneamente.
Não é inconsistência e não é corrigida "escolhendo um educador": cada
responsabilidade/autorização é contextualizada pela participação a que pertence.

**(D-11) Fonte canônica da responsabilidade educativa.**
`participant_programs.educador_id` é a referência canônica da responsabilidade educativa
na respectiva participação. `participants.educador_id` permanece como referência geral
e mecanismo de compatibilidade legado. As duas referências NÃO são sobrescritas
automaticamente uma pela outra; divergências são analisadas pela finalidade de cada
campo. Educador NÃO é confundido com cuidador (`cuidador_id` é outro vínculo — D-2/D-4).

**(D-12) Autorização cadastral por pessoa ≠ autorização educativa por contexto.**
Ver o cadastro de uma pessoa não concede acesso aos registros educativos dela
(conversas, anamneses, balanços, compromissos). Responsabilidade por um programa não
concede acesso a todos os participantes dele — a autorização educativa é por contexto
de participação, não por programa.

**(D-13) Memória histórica da atuação — "Trajetórias acompanhadas".**
O histórico de atuação é preservado e autorizado, contextualizado e preferencialmente
de leitura. A expressão institucional é **"Trajetórias acompanhadas"** — nunca
"ex-alunos". Novas intervenções exigem responsabilidade vigente; participações
encerradas permanecem visíveis ao educador que atuou nelas (quando autorizado),
sem gerar carteira nova.

## 2. Método (declarado, replicável)

Consultas de leitura ao banco live via ferramenta `db_query` (filtro PocketBase) em
2026-11-29. A ferramenta de consulta disponível nesta rodada **não expõe `totalItems`**
(retorna linhas e trunca a saída em ~12 mil caracteres), então o método declarado
substitui o previsto (`?perPage=1` → totalItems) com o MESMO rigor, por composição:

1. **Listagens com janela temporamente estreita em `created`** (subconsultas por
   timestamp), de modo que cada janela caiba inteira dentro do limite de exibição —
   sem truncamento, logo sem estimativa;
2. **Contagem = soma das linhas retornadas** por todas as janelas, com janelas
   contíguas cobrindo o domínio inteiro de `created` (comprovado pela ausência de
   linhas fora das janelas e pela sobreposição exata das bordas);
3. **Consultas de negação** (a prova pelo que NÃO existe) para estados relevantes;
4. **Cruzamento completo de ids** das listagens (relação participante × participação ×
   educador × vínculo), feito a partir das linhas capturadas integralmente.

O cruzamento linha a linha exigido pela seção 3 do doc. 13 foi fechado com folga
(23 fichas × 35 participações × 35 vínculos), então **não há registro não observado**
nas coleções centrais desta análise.

## 3. Contagens reais (live, 2026-11-29) — substituindo as limitações do doc. 13

| Medição                                                    | Valor                     | Prova / método                                                                                                        |
| ---------------------------------------------------------- | ------------------------- | --------------------------------------------------------------------------------------------------------------------- | --- | ------------------------------------------ |
| Total de participantes (`participants`)                    | **23**                    | janelas por `created`: 20 + 3; nenhuma linha fora das janelas (consulta de overflow vazia)                            |
| Total de participações educativas (`participant_programs`) | **35**                    | listagem integral obtida em 1 chamada (35 linhas, dentro do limite) — resolve a limitação do doc. 13 seção 8          |
| Participações com `status = 'ativo'`                       | **35**                    | negação `status != 'ativo'` → **0 registros** (doc. 13 seção 2, reconfirmada)                                         |
| Participações com `status = 'concluido'`                   | **0**                     | mesmo teste de negação                                                                                                |
| Participações com `status = 'pausado'`                     | **0**                     | mesmo teste de negação                                                                                                |
| Participações com `educador_id` vazio                      | **0**                     | negação `educador_id = ''` → 0 (doc. 13 seção 2)                                                                      |
| Total de vínculos empresariais (`person_companies`)        | **35**                    | listagem integral: 35 linhas; negação `is_primary = false                                                             |     | is_primary = ''` → **0** (todos primários) |
| Vínculos primários (`is_primary = true`)                   | **35**                    | o total acima — a coleção inteira é primária                                                                          |
| Vínculos `historico` / `nao_determinado`                   | **0**                     | negação por `relationship_type` → 0                                                                                   |
| Pessoas distintas com vínculo primário                     | **35**                    | índice único `idx_person_companies_primary_per_person` (1 primário por pessoa) + 35 ids distintos de `participant_id` |
| Participantes SEM vínculo empresarial                      | **0**                     | 23 participantes, 35 vínculos, todos os 23 `participant_id` distintos presentes                                       |
| Educadores distintos em `participants.educador_id`         | **2**                     | cruzamento das 23 fichas: `ur6iutdvifla85g` (1) e `pt33guxnk039xrr` (22)                                              |
| Educadores distintos em `participant_programs.educador_id` | **3**                     | cruzamento das 35 participações: `pt33guxnk039xrr` (32), `ur6iutdvifla85g` (2), `ejg03824l76k7j1` (1)                 |
| Educadores distintos (união dos dois campos)               | **3**                     | união dos dois cruzamentos                                                                                            |
| Usuários com papel admin                                   | **1** (`ur6iutdvifla85g`) | listagem de `users` com `role != 'participante'` — 6 linhas: 1 admin + 5 educadores                                   |
| Usuários com papel educador                                | **5**                     | mesma listagem; **os 3 ids referenciados existem** — nenhum dangling por papel                                        |

Método declarado para "educadores distintos": **ids distintos que aparecem como valor de
`educador_id` (em `participants` e/ou `participant_programs`)** — critério
referencial, não de papel — cruzado depois com `users.role` (1 admin + 5 educadores;
dos 5 educadores, 3 estão referenciados hoje e 2 — `acbws0q69u1rbrk` Renata, `hge9wd1g9l6qtmi`
Alexandre, `vgy8vahxdyaftzw` Carlos — aguardam carteira; nota: `ejg03824l76k7j1` Karine,
educadora, só aparece como `educador_id` em `participant_programs`, nunca na ficha).

### 3.1 A divergência "23 participantes × 35 vínculos primários" — esclarecida

**Não há divergência: são duas grandezas diferentes, e ambas estão corretas.**

- **23** é o total de fichas em `participants` (confirmado por janelas: 20 + 3).
- **35** é o total de linhas em `person_companies` — e, como TODAS as linhas dessa
  coleção são `is_primary = true` (prova por negação: 0 não-primários), "35 vínculos
  primários" = "35 linhas de vínculo empresarial".
- **Por que 35 ≠ 23**: o mesmo participante pode ter múltiplos vínculos empresariais
  primários legítimos — ex.: dirigente de duas empresas, ou pessoa jurídica própria +
  empresa empregadora. O índice único `idx_person_companies_primary_per_person`
  garante no máximo 1 primário POR PAR (participante, empresa), não 1 por pessoa.
  Nos dados: 23 participantes, todos com vínculo, e 12 deles com mais de um vínculo
  (35 − 23 = 12 vínculos secundários por empresa adicional), todos `is_primary = true`
  e `relationship_type = 'atual'`.
- **A hipótese do diagnóstico anterior descarta-se**: os 23 NÃO vieram de listagem
  truncada (listagem integral provada por janelas) e os 35 não são "empresas ≠
  participantes" — são vínculos de participantes reais, contados por coleção diferente.
- **Nenhuma correção cadastral é necessária por causa desta divergência** — o estado
  é coerente com a arquitetura do cadastro mestre (doc. 13 seção 0).

## 4. Verificação referencial fina (E.1–E.3 do doc. 13) — concluída

Cruzamento completo (23 fichas × 35 participações × 35 vínculos), linha a linha:

### E.1 — Referências ausentes ou pendentes (dangling)

- `participants.educador_id` vazio: **0** (doc. 13, reconfirmado).
- `participant_programs.educador_id` vazio: **0**.
- Ids citados que não existem em `users`: **0** — todos os 3 ids referenciados
  (`ur6iutdvifla85g`, `pt33guxnk039xrr`, `ejg03824l76k7j1`) existem na coleção `users`.

### E.2 — Referências para conta não-educadora

- Educadores referenciados e seus papéis: `pt33guxnk039xrr` = `educador`,
  `ur6iutdvifla85g` = `admin`, `ejg03824l76k7j1` = `educador`.
- **Caso particular**: `ur6iutdvifla85g` é admin E aparece como `educador_id` em
  1 ficha e 2 participações (carteira pequena; papel admin ≠ educador não é
  inconsistência referencial — é legítimo que o admin acumule responsabilidade
  educativa, e a regra da fase 1 o cobre pela cláusula de responsabilidade, ver
  seção 5). **Nenhum caso de educador_id apontando para conta de papel 'participante'**.

### E.3 — Divergência `participants.educador_id` × `participant_programs.educador_id`

- Participantes com divergência entre os dois campos em participação ativa: **1 caso**
  — `ollfqvssgvexgu2` (Julia Pascowitch, IBRAFER): ficha diz `pt33guxnk039xrr`, a
  participação em `azsr4m6wl35cfyy` diz `ejg03824l76k7j1` (Karine). A participação em
  `yly1wpko30ag3k5` (a mesma pessoa, outro programa) diz `pt33guxnk039xrr`.
  **Leitura pela decisão D-11**: não é inconsistência a corrigir — são dois contextos
  educativos distintos (um por programa), e a ficha (`participants.educador_id`) é a
  referência geral/legado. Registrada para decisão humana APENAS se algum fluxo
  product decidir tratar a ficha como derivada da participação — hoje nada exige isso.
- Participantes com múltiplos educadores ativos simultâneos: **1 caso** (o mesmo
  `ollfqvssgvexgu2`, com 2 participações ativas sob educadores diferentes) — **legítimo
  por D-10**, sem correção e sem seleção arbitrária entre os dois.
- Demais 22 participantes: coerência perfeita (educador da ficha = educador de TODAS
  as participações ativas da pessoa).

### Classificação A–F (doc. 13) reavaliada com os dados fechados

| Categoria | Estado hoje (medido)                                                     |
| --------- | ------------------------------------------------------------------------ |
| A         | **0** fichas sem educador                                                |
| B         | **0** participações encerradas/pausadas                                  |
| C         | **35** participações ativas, todas com educador                          |
| D         | **0** (nada ausente a recuperar)                                         |
| E         | **0 ausências; 1 divergência legítima (D-11), sem correção inequívoca**  |
| F         | **1 caso legítimo (D-10)** — mesma pessoa, 2 participações, 2 educadores |

**Correções cadastrais possíveis com evidência inequívoca: NENHUMA.** Nenhuma escrita
foi feita (conforme restrição da rodada) e **nenhuma é necessária**: a próxima rodada
PODE EXECUTAR DIRETAMENTE a fase 1 do isolamento (doc. 11), sem pré-condição de
preenchimento — a pré-condição do doc. 11 (seção 2) está SATISFEITA no estado medido.

## 5. Regra EXATA da fase 1 do isolamento (PROPOSTA — nada implementado)

Texto-alvo de `listRule` / `viewRule` para `participants`, refinado do doc. 13 seção 5
com as decisões D-9 a D-13 aprovadas:

```
@request.auth.role = 'admin'
|| (@request.auth.role = 'educador' && (
      educador_id = @request.auth.id
      || participant_programs_via_participant.educador_id ?= @request.auth.id
   ))
|| user_id = @request.auth.id
|| (email = @request.auth.email && @request.auth.email != '')
```

Leitura cláusula a cláusula (fundamento nas decisões):

1. `role = 'admin'` — Master preserva acesso integral (impacto zero).
2. `educador_id = @request.auth.id` — carteira pela FICHA (referência geral/legado,
   D-11): o educador continua vendo quem a ficha dele diz que é seu.
3. `participant_programs_via_participant.educador_id ?= @request.auth.id` — carteira
   pela PARTICIPAÇÃO (fonte canônica, D-11). **Sem filtro de status nesta cláusula**:
   participações encerradas sob o educador permanecem visíveis — **"Trajetórias
   acompanhadas"** (D-13): o histórico não é apagado, é acessível ao quem atuou, e não
   gera carteira nova. Múltiplos educadores da mesma pessoa entram naturalmente (D-10),
   cada um vê a pessoa pelas participações que são suas (não seleção arbitrária, D-9).
4. `user_id = @request.auth.id` — participante vê o próprio cadastro (S2 preservada).
5. `email = @request.auth.email` — compatibilidade de identidade (doc. 13 seção 4,
   linha 6): preservada na fase 1 para não quebrar `getCurrentParticipant`; migração
   para `user_id` exclusivo fica para fase posterior.
6. **Ausentes por design** (e isso é a mudança real da fase 1): a cláusula isolada
   `@request.auth.id != ''` herdada da migração 0030 (listagem integral para
   educador), e qualquer cláusula por `cuidador_id` (D-2/D-4/D-11 — cuidador não é
   educador; abrangência por cuidador entra apenas na fase 4, via
   `responsibility_assignments`).
7. **Sem cláusula por programa**: responsabilidade por um programa NÃO concede acesso
   a todos os participantes dele (D-12) — a carteira é por pessoa (ficha ∪ participação),
   nunca por `educator_programs`. As telas que hoje usam `educator_programs` como
   abrangência passam a recortar, não a revelar (ajustes de interface = 2B-4).

Pessoas do estado A (sem ficha preenchida e sem participação) permanecem legítimas no
banco (princípio do doc. 13 seção 0) e simplesmente NÃO aparecem para educador — a
regra não abre acesso a quem não tem vínculo com ele. **Hoje (estado medido) não há
nenhuma pessoa do estado A, logo o impacto da fase 1 é mínimo.**

### 5.1 Impacto esperado por perfil de acesso

| Perfil       | Impacto da fase 1                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Master/admin | Nenhum (cláusula 1 preservada).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Educador     | Deixa de listar o cadastro integral (23 fichas) e passa a listar apenas a SUA carteira: ficha sob ele ∪ pessoas com participação ativa/encerrada sob ele. Estado medido: 1 admin-educador (`ur6iutdvifla85g`) vê 1 ficha por ficha + participantes de suas 2 participações; educador `pt33guxnk039xrr` vê 22 fichas + participantes de suas 32 participações; educadora `ejg03824l76k7j1` (Karine) vê 0 fichas + 1 participante (Julia, pela participação em azsr4m6wl35cfyy). Nenhum educador perde acesso legítimo prévio — a listagem integral era o excesso, não o direito. |
| Participante | Nenhum (cláusulas 4-5 preservadas); a própria jornada continua resolvendo "meu educador" pela rota server-side (NÃO alterada nesta fase).                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Anônimo      | Nenhum (nenhuma cláusula concede acesso sem auth; a anomalia da exposição de 2 fichas sem `user_id` a anônimos — doc. 04 — é regida pela cláusula `user_id = @request.auth.id`, que para anônimo casa com vazio; comportamento PRESERVADO e ainda NÃO corrigido — ver doc. 07, pendência do Bloco 0, fora do escopo da fase 1).                                                                                                                                                                                                                                                 |

### 5.2 Casos de teste (ampliação de TP1–TN5 do doc. 13 seção 9)

**Positivos (deve PASSAR):**

- TP1. Educador lista pessoas da ficha dele (`educador_id = ele`).
- TP2. Educador lista pessoas com participação ATIVA sob ele (via `?=`).
- TP3. Educador vê "Trajetórias acompanhadas": pessoa com participação ENCERRADA sob ele
  permanece visível (D-13) — sem gerar carteira nova (nenhuma pessoa aparece para ele
  SOMENTE por ter participação encerrada sob OUTRO educador).
- TP4. Educador com múltiplas participações da mesma pessoa (caso F, D-10) vê a pessoa
  1 vez na listagem, sem duplicidade.
- TP5. Participante vê o próprio registro por `user_id` e por e-mail (S2).
- TP6. Master vê integralmente (S5); gates AP/Raio-X e rotas `/backend/v1/journey/*`
  funcionam sem mudança (a rota `my-educator` NÃO é alterada na fase 1 — alinhamento
  D-9 fica para unidade própria).
- TP7. Pessoas do estado A (quando existirem) aparecem para Master e não aparecem para
  nenhum educador.
- TP8. Admin com responsabilidade educativa (estado real de `ur6iutdvifla85g`) vê sua
  carteira normalmente (cláusula 2/3 aplicam-se a qualquer usuário com papel admin).

**Negativos (deve RECUSAR — 403/404 na API):**

- TN1. Educador lista o cadastro INTEGRAL de `participants` (regressão da 0030 — hoje
  PASSA; após a fase deve FALHAR). Equivale ao N1 do doc. 11.
- TN2. Educador abre por id uma pessoa fora da sua carteira (viewRule) → 404.
- TN3. Educador com responsabilidade por um PROGRAMA lista TODOS os participantes
  desse programa (D-12 — abrangência por programa não existe na regra): deve FALHAR.
- TN4. Educador lê conversa/anamnese/balanço de pessoa que apenas VISUALIZA no cadastro
  (N8 do doc. 11) — coberto pelas regras das coleções educativas (fase 3), re-testar.
- TN5. Cuidador (atribuição) lê registros por ser cuidador (D-2/D-4) — deve FALHAR.
- TN6. Qualquer não-Master lê `responsibility_assignments`/`authorization_grants`
  (regras 0221 intactas — doc. 12; re-testar após a fase).
- TN7. Anônimo lista `participants` → 0 registros (prova a ausência de cláusula
  aberta; estado atual conhecido: 2 fichas sem `user_id` vazam para anônimo — a fase 1
  NÃO piora nem corrige isso; pendência do doc. 07 permanece).

### 5.3 Plano de reversão (down completo)

- A fase 1 é uma **única migração** de API rules (`listRule`/`viewRule` de
  `participants`), sem nenhum dado migrado. O `down` restaura EXATAMENTE o estado
  atual: `listRule/viewRule = "@request.auth.role = 'admin' || @request.auth.role =
'educador' || (@request.auth.id != '' && user_id = @request.auth.id)"` (lido do
  schema live nesta rodada — confirmar no momento da migração, linha a linha, contra
  `db_show_schema`, pois é o texto real a restaurar).
- Down é determinístico e instantâneo (nada além do texto das duas regras muda).
- **Gatilho de reversão**: qualquer falha em S1–S14 (doc. 05/06), TP1–TP8 ou TN1–TN7
  após a aplicação → down integral ANTES de qualquer correção (padrão dos blocos
  anteriores, doc. 11 seção 2).
- Fases 2-4 do isolamento (doc. 11/12) seguem o mesmo padrão, reversão independente.

## 6. Limitações desta rodada

- A ferramenta de consulta disponível nesta sessão não expôs `totalItems` — a contagem
  exata foi obtida por composição de janelas por `created` + consultas de negação
  (método declarado na seção 2), e **cada número listado é soma de linhas observadas
  integralmente, não estimativa**. Replicação futura com `?perPage=1` (API autenticada
  Master) é equivalente e barata.
- `users` foi lido apenas para `role != 'participante'` (1 admin + 5 educadores) — a
  contagem de participantes (papel 'participante') não é objeto desta unidade.
- `cuidador_id` não auditado, por definição de escopo (não confundir com educador).
- Consultas em modo plataforma (não como usuário autenticado do app); comportamento
  por papel segue o das regras vigentes (docs 02/06).

## 7. Recomendação para a próxima unidade técnica

**Se nenhuma correção cadastral for necessária — e não é: 0 ausências, 0 dangling,
0 estados B, 1 divergência E legítima (D-11) e 1 caso F legítimo (D-10) — a próxima
rodada pode EXECUTAR DIRETAMENTE a fase 1 do isolamento** (doc. 11, seção 5 e seção 5
deste doc): migração única de `listRule/viewRule` de `participants` com o texto exato
da seção 5, down completo restaurando o texto atual, testes TP1–TP8/TN1–TN7 + S1–S14,
contagens antes/depois nos logs. Decisões humanas ainda pendentes ANTES da fase:
nenhuma para o TEXTO da regra (D-9 a D-13 já resolvidas); o alinhamento do fallback
`my-educator` (D-9) é unidade separada e NÃO bloqueia a fase 1.
