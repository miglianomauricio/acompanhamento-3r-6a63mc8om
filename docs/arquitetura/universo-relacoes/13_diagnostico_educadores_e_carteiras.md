# 13 — Diagnóstico das referências de educadores (2B-1, levantamento)

Universo de Relações — Metanoia · Bloco 2B, unidade técnica 2 (2B-1, diagnóstico).
Base: v0.0.282 / commit f59fb4a. Data: 2026-11-29.
Documentos irmãos: 11 (estratégia de isolamento e decisões D-1 a D-8 aprovadas) e
12 (estrutura `responsibility_assignments` / `authorization_grants`, migração 0221 — **intacta nesta rodada**).

NATUREZA: exclusivamente diagnóstico, em modo de leitura. Nenhuma migração, nenhum
hook, nenhuma alteração de dado, schema, API rule, usuário ou papel foi feita nesta
rodada. Os commits aqui são apenas de documentação.

## 0. Princípio obrigatório (do usuário, rege toda a leitura deste documento)

> "A ausência de educador_id não representa necessariamente uma inconsistência.
> Preservar a arquitetura do cadastro mestre, na qual uma pessoa pode existir sem
> educador, programa, empresa, cuidador ou conta de acesso. Não atribuir educadores
> artificialmente para satisfazer regras de autorização. Não confundir educador com
> cuidador."

Consequências diretas para o diagnóstico:

- educador_id vazio é um ESTADO LEGÍTIMO do cadastro mestre, não um defeito a corrigir;
- nenhuma atribuição é criada nesta rodada para "fechar" contagem;
- cuidador (`cuidador_id`) NÃO entra nesta análise como fonte de responsabilidade
  educativa — é outro vínculo (D-2/D-4 aprovadas).

## 1. Método (declarado, replicável)

Consultas de leitura ao banco live via ferramenta `db_query` (PocketBase filter) em
2026-11-29, mais inspeção do schema espelhado (`src/lib/pocketbase/schema.json`) e
dos pontos de código que consomem as referências. Três tipos de consulta:

1. **Listagem completa** de `participants` (sem filtro, limite 100 — cabe em 1 página);
2. **Consultas de negação** — o diagnóstico foi provado pelo que NÃO existe:
   - `participants.filter: educador_id = ''` → **0 registros**;
   - `participant_programs.filter: educador_id = '' || status != 'ativo'` → **0 registros**;
3. **Inspeção de código** das fontes efetivas da responsabilidade educativa (seção 4).

Contagens por agregação não são suportadas pela ferramenta de consulta (filter-based,
sem GROUP BY); onde a contagem exata não foi capturada (respostas truncadas pela
plataforma), o valor é marcado e o método de replicação é indicado. **Nenhuma
estimativa é apresentada como medida.**

## 2. Contagens reais (live, 2026-11-29)

| Medição                                                                 | Valor                                                 | Método / prova                                                                                                                                                                            |
| ----------------------------------------------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Total de participantes (`participants`)                                 | **23**                                                | listagem completa sem filtro (limite 100 ≥ 23, cabe em 1 página); confere com doc. 04 (23, medido 2026-11-27)                                                                             |
| Participantes com `educador_id` vazio                                   | **0**                                                 | consulta de negação `educador_id = ''` → 0 registros                                                                                                                                      |
| Participantes com `educador_id` preenchido                              | **23**                                                | 23 − 0 ausentes                                                                                                                                                                           |
| Total de participações educativas (`participant_programs`)              | **não capturado** (resposta truncada pela plataforma) | **limitação**: replicar com `GET /api/collections/participant_programs/records?perPage=1` autenticado Master → ler `totalItems` (1 chamada). A linha de base aproximada era ~20 (doc. 04) |
| Participações educativas com `educador_id` vazio OU `status != 'ativo'` | **0**                                                 | consulta de negação `educador_id = '' \|\| status != 'ativo'` → 0 registros                                                                                                               |
| Educadores distintos referenciados                                      | **≥ 2** (ids `ur6iutdvifla85g`, `pt33guxnk039xrr`)    | leitura da listagem de participants                                                                                                                                                       |
| Usuários não-participante criados após 2026-10-01                       | **0**                                                 | consulta `role != 'participante' && created >= '2026-10-01'` → 0 (equipe estável no período)                                                                                              |

Leitura estrutural do schema (espelho `schema.json`, conferido linha a linha):

- `participants` tem `educador_id` (relation → users) e `cuidador_id` (relation → users),
  ambos opcionais — o vazio é suportado pelo modelo, coerente com o princípio da seção 0;
- `participant_programs` tem `participant_id` (relation), `program_id` (relation),
  `educador_id` (relation) e `status` (select) — e é a **fonte canônica da elegibilidade
  educativa** (decisão D-4; Gate AP v0.0.170), preservada como tal em toda a proposta.

## 3. Classificação A–F (com prova e sobreposições)

A base da classificação é o PAR (ficha do participante × participações educativas).
Como as duas consultas de negação retornaram 0 registros, as categorias ficam assim:

| Categoria                                                                          | Definição                                                                                              | Contagem (live)                                                      | Prova                                                                                                                                                                                                                                 |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A** — pessoas exclusivamente cadastrais, legitimamente sem educador              | `participants.educador_id` vazio                                                                       | **0 fichas hoje**                                                    | negação em participants → 0. **Nota**: o modelo suporta o estado e ele PODE voltar a existir a qualquer momento (pessoa cadastrada sem programa). A regra futura de isolamento (seção 5) é desenhada para esse estado, não contra ele |
| **B** — participações encerradas/inativas, sem atribuição atual exigida            | `participant_programs.status != 'ativo'`                                                               | **0 hoje**                                                           | negação em participant_programs → 0. Nenhuma participação está encerrada; quando existirem, NÃO recebem educador artificialmente (princípio da seção 0)                                                                               |
| **C** — participações educativas ativas com educador identificado                  | ativas com `educador_id` preenchido                                                                    | **= total de participações educativas** (todas, 0 exceções provadas) | negação `educador_id = '' \|\| status != 'ativo'` → 0                                                                                                                                                                                 |
| **D** — ativas com educador ausente, mas recuperável por evidência inequívoca      | ativas sem referência + evidência (ex.: educador da ficha, atribuição em `responsibility_assignments`) | **0**                                                                | nada ausente hoje; `responsibility_assignments` está vazia (doc. 12) — não há evidência externa a usar                                                                                                                                |
| **E** — referências ausentes, conflitantes ou ambíguas                             | ver definição de conflito abaixo                                                                       | **0 ausentes provados; conflito linha a linha NÃO verificado**       | ausência provada por negação; a comparação `participants.educador_id` × `participant_programs.educador_id` registro a registro não coube no orçamento de consultas (seção 8)                                                          |
| **F** — múltiplos educadores associados a diferentes participações da MESMA pessoa | cada `participant_programs` pode apontar para educador diferente                                       | **existência possível pelo modelo; não contada linha a linha**       | NÃO é automaticamente inconsistência: pode refletir troca legítima de educador entre programas. Cada caso F é analisado no contexto (status/vigência), nunca rotulado como defeito                                                    |

### Sobreposições entre categorias (como ler a tabela)

- **A × C**: uma pessoa pode ser A (ficha sem educador direto) e ter participações C
  (educador identificado na participação). Hoje não há nenhum A, mas o estado é válido;
  a regra futura resolve A × C pelo vínculo da participação, não pela ficha.
- **B × C**: a mesma pessoa pode ter uma participação B (encerrada, sem educador
  exigido) e outra C (ativa, com educador). A carteira vigente soma APENAS as C.
- **F × C**: cada participação da pessoa em F é uma linha C válida; F só é analisável
  combinando as participações. F nunca é corrigido "escolhendo um educador" sem
  decisão humana.
- **D × A**: D só existe quando há ausência + evidência inequívoca; sem evidência o
  caso permanece A/B/E conforme o contexto, nunca "preenchido por conveniência".

### Definição objetiva de conflito (para E)

1. `participants.educador_id` aponta para usuário inexistente/inexistente mais (dangling) — **0 provado? não verificado** (exige join; limitação);
2. educador da ficha ≠ educador da participação ativa vigente, ambos preenchidos — **não verificado registro a registro** (limitação);
3. educador referenciado com `users.role != 'educador'` (referência para conta não-educadora — não confundir com profissional interno, D-1) — **não verificado** (limitação).

Nenhum desses três é declarado existente; a ausência de referência VAZIA está provada,
a integridade referencial fina fica como verificação da 2B-1-execução (próxima rodada
autorizada, junto com o preenchimento — se houver lacunas reais naquele momento).

## 4. Fontes efetivas da responsabilidade educativa (como a carteira é composta hoje)

Inspeção do código — é aqui que está o achado mais importante da unidade: **a
"carteira do educador" não tem uma única fonte; cada contexto lê um lugar diferente.**

| Contexto (código)                                                                                                           | Fonte lida                                                                                                                              | Comportamento                                                                                                                                                                              |
| --------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Resolução do educador na jornada — `pocketbase/hooks/journey_educator_activity.js` (`GET /backend/v1/journey/my-educator`)  | 1º `participants.educador_id`; 2º (fallback) `participant_programs.educador_id != ''` **sem filtro de status** (últimas 10, `-created`) | Fallback NÃO exige `status = 'ativo'` — uma participação encerrada com educador preenchido pode responder como "meu educador" hoje. É o único ponto onde status/vigência NÃO é considerado |
| Relatório do participante — `pocketbase/hooks/generate_report.js`                                                           | `participants.educador_id` apenas (sem fallback)                                                                                        | Se a ficha não tem educador, o relatório sai sem `educador_name`, mesmo havendo participação ativa com educador                                                                            |
| Listas do painel — `ParticipantsList.tsx`, `UsersList.tsx`                                                                  | `participants.getFullList` + `participant_programs.getFullList` **sem filtro por educador**                                             | Educador vê a listagem INTEGRAL (regra herdada da migração 0030: `listRule = "@request.auth.id != ''"`). A "carteira" da interface é, na prática, o cadastro todo                          |
| Filtros de programa por educador — `useEducatorPrograms` (`educator_programs`) em `Commitments.tsx`, `ParticipantsList.tsx` | vínculo educador ↔ **programa** (`educator_programs`), não por pessoa                                                                   | A abrangência prática aplicada hoje é por PROGRAMA, não por pessoa: todo participante do programa aparece, indepentemente de quem é o educador da pessoa                                   |
| Tela Educadores — `EducatorsList.tsx`                                                                                       | `educator_programs` (programas do educador)                                                                                             | Mostra "carteira" como programas vinculados, nunca a lista de pessoas                                                                                                                      |
| Participante logado — `services/journey.ts` (`getCurrentParticipant`)                                                       | `participants` por `user_id` **ou e-mail**; educador via `expand` ou rota server-side                                                   | A própria resolução da pessoa aceita e-mail como chave de identidade — ponto a preservar/migrar no isolamento                                                                              |

Síntese do achado: **hoje a responsabilidade educativa efetiva é derivada de `participants.educador_id` nos registros sensíveis (jornada, relatório) e de abrangência por programa (`educator_programs`) nas telas de lista** — com listagem ampla herdada de 0030 por baixo de tudo. O `participant_programs.educador_id` só entra como fallback da rota da jornada. **Nenhum contexto lê `responsibility_assignments` / `authorization_grants`** (coleções 0221 nasceram sem consumo, por design — doc. 12).

## 5. Proposta da regra futura de isolamento (PROPOSTA — nada implementado)

Regra-alvo para `participants` (fase 1 do doc. 11, refinada com o diagnóstico):

```
listRule / viewRule =
  @request.auth.role = 'admin'
  || (@request.auth.role = 'educador' && (
        educador_id = @request.auth.id
        || participant_programs_via_participant.educador_id ?= @request.auth.id
     ))
  || user_id = @request.auth.id
  || (email = @request.auth.email && @request.auth.email != '')
```

Princípios aplicados (todos decorrentes do diagnóstico e das decisões aprovadas):

1. **Responsabilidade educativa efetiva**: o educador acessa a pessoa pela FICHA
   (`participants.educador_id`) ou por PARTICIPAÇÃO EDUCATIVA ATIVA sob ele
   (`participant_programs`, fonte canônica D-4). A cláusula por participations deve
   preferir `status = 'ativo'`; manter a variante sem status só se o produto decidir
   que histórico da própria carteira permanece visível (ver 5.1).
2. **Pessoas exclusivamente cadastrais (A) ficam inacessíveis por padrão**: sem ficha
   preenchida e sem participação ativa, a pessoa não entra na listagem de nenhum
   educador. O estado A permanece legítimo no banco — a regra apenas NÃO abre acesso.
3. **Não confundir educador com cuidador**: `cuidador_id` NÃO entra na regra
   (D-2/D-4). Cuidador só delimita abrangência via `responsibility_assignments`
   (fase 4 / 2B-7), e nunca de registros educativos.
4. **Registros educativos sensíveis são autorização separada**: ver o cadastro de uma
   pessoa NUNCA concede conversas, anamneses, balanços ou compromissos dela (regra de
   ouro, N8 do doc. 11). As coleções educativas recebem as suas próprias regras
   "vinculados" na fase 3 (2B-6), lendo a mesma fonte `participant_programs`.
5. **Acesso a histórico preservado quando autorizado**: participações encerradas (B)
   da própria carteira permanecem visíveis para o educador que responsou por elas
   (evidência: `educador_id` preenchido na participação encerrada) — histórico não é
   apagado pelo isolamento, apenas não gera carteira NOVA.
6. **Eliminação da listagem ampla da 0030**: a cláusula isolada
   `@request.auth.id != ''` é substituída pelas de cima; o educador deixa de ver o
   cadastro integral. Gates (Gate AP, raioxOnly, jornadas) e `participant_programs`
   ficam INTACTOS — nenhuma mudança neles; rotas server-side da jornada não mudam.
7. **Autorização relacional não substitui autorização educativa**
   (`responsibility_assignments` delimita abrangência; a elegibilidade educativa
   continua em `participant_programs` — D-4). Na fase 4 (2B-7) as cláusulas das regras
   passam a ler `responsibility_assignments`; a fonte canônica da elegibilidade não muda.

### 5.1 Ponto de decisão explícito (regra × jornada)

A rota `my-educator` hoje aceita fallback SEM filtro de status (seção 4, linha 1). Com
a regra da fase 1, recomenda-se alinhar o fallback para exigir `status = 'ativo'`
(participação encerrada não define "meu educador" atual) — mas isso altera um hook
existente e DEPENDE DE DECISÃO HUMANA (seção 7), pois muda o que o participante vê na
sua jornada.

## 6. Impacto previsto nas carteiras existentes

- **Master (admin)**: nenhum impacto (cláusula `role = 'admin'` preservada).
- **Educadores (≥ 2 referenciados)**: cada um deixa de listar o cadastro integral
  (23 fichas) e passa a listar apenas `participants.educador_id = ele` ∪ pessoas com
  participação ativa sob ele. Com o estado atual (0 ausências, todas as participações
  ativas com educador), **nenhum educador perde acesso legítimo** — a pré-condição da
  fase 1 (doc. 11, seção 2) está SATISFEITA no estado medido.
- **Participantes**: nenhum impacto na própria visão (`user_id`/email preservados).
- **Telas que assumem lista integral** (`ParticipantsList`, `UsersList`, filtros por
  `educator_programs`): deixarão de receber registros fora da carteira — comportamento
  desejado, mas exige os ajustes de interface da 2B-4 (filtros de programa por
  `educator_programs` passarão a recortar, não a revelar).

## 7. Casos que dependem de decisão humana (separados das correções inequívocas)

**Correções possíveis com evidência inequívoca: NENHUMA** — o estado medido tem 0
referências ausentes em `participants` e 0 participações ativas sem educador. Não há
nada a preencher, e nenhuma atribuição artificial é criada (princípio da seção 0).

Casos que exigem decisão humana antes da fase de isolamento:

1. **Fallback da rota `my-educator` sem filtro de status** (seção 5.1): participante
   com participação encerrada pode ver educador antigo como atual. Decidir se o
   fallback passa a exigir `status = 'ativo'` (altera hook permanente).
2. **Política para casos F futuros**: quando a mesma pessoa tiver educadores
   diferentes em participações distintas, qual educador "vence" na ficha
   (`participants.educador_id`)? Hoje não há mecanismo; decidir se a ficha é
   derivada, mantida manual ou ignorada pelas regras (regra lê a participação).
3. **Integridade referencial fina** (E.1–E.3, seção 3): verificar dangling e
   educador-não-educador registro a registro na execução da 2B-1 (não é correção, é
   verificação; nenhum caso conhecido hoje).
4. **Abrangência por programa (`educator_programs`) × abrangência por pessoa**: as
   telas hoje usam programa. Decidir se a carteira educativa vigente passa a ser
   exclusivamente por pessoa (participação ativa) e `educator_programs` vira apenas
   auxiliar de filtro, ou coexistem.
5. **Acesso a histórico de carteira anterior** (princípio 5 da seção 5): variante da
   regra com/sem filtro de status precisa de aprovação de produto.

## 8. Limitações desta rodada

- **Contagem exata de `participant_programs` não capturada** (resposta truncada pela
  plataforma; ferramenta de consulta sem agregação). As provas essenciais (0 ausências,
  0 inativas) são consultas de negação e valem para o total. Replicar com
  `?perPage=1` → `totalItems`.
- **Integridade referencial fina (dangling / role do educador / divergência ficha ×
  participação) não verificada registro a registro** — orçamento de consultas esgotado.
  A ausência de referência VAZIA está provada; a integridade fina não.
- **`cuidador_id` não auditado** nesta rodada por definição de escopo (não confundir
  educador com cuidador).
- Consultas realizadas em modo plataforma (não como usuário autenticado do app);
  comportamento por papel segue o das regras vigentes (doc. 06).

## 9. Plano de testes (positivos e negativos) para a fase de isolamento

Método do doc. 06 (API com token do papel, não só navegação). Novos casos somados à
regressão S1–S14 e T/N do doc. 11:

**Positivos (deve PASSAR):**

- TP1. Educador lista pessoas da sua carteira: ficha com `educador_id = ele`
  OU participação ativa sob ele. Cada educador referencia ≥ 1 pessoa hoje (prova:
  ≥ 2 ids distintos na ficha + 0 ausências).
- TP2. Educador vê histórico da própria carteira: pessoa com participação ENCERRADA
  sob ele permanece visível (variante aprovada na decisão 5 da seção 7).
- TP3. Participante continua vendo o próprio registro por `user_id`/e-mail (S2).
- TP4. Master vê integralmente (S5). Gates AP/Raio-X e rotas `/backend/v1/journey/*`
  funcionam sem mudança.
- TP5. Pessoas do estado A (quando existirem: criar ficha de teste em homologação
  apenas) não aparecem para educador, mas aparecem para Master — prova do princípio
  da seção 0 na regra.

**Negativos (deve RECUSAR — 403/404 na API):**

- TN1. Educador lista o cadastro INTEGRAL de participants (regressão da 0030 — hoje
  PASSA; após a fase deve FALHAR). É o teste N1 do doc. 11.
- TN2. Educador abre por id uma pessoa fora da sua carteira (viewRule) → 404.
- TN3. Educador lê conversa/anamnese/balanço de pessoa que apenas VISUALIZA no
  cadastro, sem carteira (N8 do doc. 11) — a fase 3 cobre as coleções educativas.
- TN4. Cuidador (atribuição) lê registros educativos por ser cuidador (N3/D-4).
- TN5. Qualquer não-Master lê `responsibility_assignments`/`authorization_grants`
  (regras 0221 intactas — já provado no doc. 12; re-testar após a fase).

## 10. Plano de reversão

- Esta rodada: **nada a reverter** — nenhuma escrita em dado, schema, regra, usuário
  ou hook (critério de aceite 4; commits apenas de documentação).
- Fase 1 futura (quando autorizada): migração única de API rules com **down completo**
  restaurando `listRule/viewRule = "@request.auth.id != ''"` (0030); nenhum dado
  migrado na fase 1, portanto down é determinístico e instantâneo.
- Gatilho de reversão: qualquer falha em S1–S14, TP1–TP5 ou TN1–TN5 após a aplicação
  → down integral ANTES de qualquer correção (padrão dos blocos anteriores, doc. 11
  seção 2).
- Fases 2–4: cada fase com o mesmo padrão (down completo + contagens antes/depois nos
  logs + regressão doc. 06), reversão independente por fase.

## 11. Recomendação para a próxima unidade técnica

1. **2B-1-execução (se autorizada)**: verificação referencial fina (E.1–E.3) +
   contagem exata de `participant_programs` (1 chamada `?perPage=1`). Preenchimento
   SÓ se a verificação trouxer ausências reais — hoje a medida diz que não há.
2. **2B-3 (Fase 1 do isolamento)**: migração única de list/view de participants com a
   regra da seção 5, down completo, testes TP/TN + S1–S14, contagens antes/depois.
3. Decidir antes da 2B-3 os itens de decisão humana 1 (fallback status) e 5 (histórico
   da carteira) — ambos mudam o texto exato da regra.

## 12. Atualização 2B-2c (2026-11-29) — limitações resolvidas

As duas limitações declaradas na seção 8 foram **resolvidas no doc. 14**
(`14_contagens_integridade_e_regra_fase1.md`), em modo de leitura:

- **Contagem exata de `participant_programs`**: **35** (listagem integral — doc. 14 seção 3),
  todas ativas e com educador; confirma as provas de negação daqui.
- **Integridade referencial fina (E.1–E.3)**: concluída — 0 ausências, 0 dangling,
  0 educador não-educador; 1 divergência ficha × participação (legítima, D-11) e
  1 caso F de múltiplos educadores (legítimo, D-10), ambos sem correção (doc. 14 seção 4).
- As cinco decisões humanas desta lista foram APROVADAS e registradas como D-9 a D-13
  no doc. 14 seção 1; a regra exata da fase 1 está proposta no doc. 14 seção 5.
- **Correções cadastrais necessárias: NENHUMA** — a próxima rodada pode executar
  diretamente a fase 1 do isolamento (doc. 14 seção 7).
