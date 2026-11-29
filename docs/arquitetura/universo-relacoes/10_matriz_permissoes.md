# 10 — Matriz proposta de autorização

Universo de Relações — Metanoia · Bloco 2A (desenho técnico; nada implementado nesta rodada).
Princípios: **menor privilégio** e **negação por padrão** (toda operação não prevista aqui
é RECUSADA). Perfis Metanoia e os quatro territórios NUNCA aparecem como papéis — os
territórios delimitam os DOMÍNIOS de recursos, e o papel + a abrangência delimitam o que
se pode fazer com cada recurso.

Ler as células assim: papel × domínio/recurso × operação ⇒ abrangência (quem responsabili-
za o acesso: **próprio** = registros ligados à própria conta; **vinculados** = registros
autorizados por atribuição de responsabilidade; **todos** = acervo integral).

## Papéis contemplados

| Papel                                  | Definição                                            | Base técnica atual                                                                        |
| -------------------------------------- | ---------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| P1 Usuário Master                      | Administração da plataforma e do patrimônio integral | `users.role='admin'`                                                                      |
| P2 Profissional interno da Metanoia    | Equipe que opera a Casa sem ser Master               | hoje só existe dentro de `educador`; papel dedicado é decisão D-1                         |
| P3 Educador                            | Conduz processos educativos com pessoas atribuídas   | `users.role='educador'` + `participant_programs.educador_id` / `participants.educador_id` |
| P4 Cuidador de pessoas                 | Acompanha pessoas (contato, presença, cotidiano)     | `participants.cuidador_id` (atribuição; conta própria é decisão D-2)                      |
| P5 Cuidador de obras                   | Responde pela relação com a obra                     | `companies.cuidador_id` (atribuição; conta própria é decisão D-2)                         |
| P6 Participante                        | Pessoa em processo educativo com conta               | `users.role='participante'` + `participant_programs` ativo                                |
| P7 Integrante autorizado da comunidade | Futuro (Consolidação/Cultivo)                        | não existe hoje — apenas reservado (decisão D-6)                                          |

## Domínios e recursos

- **D. Cadastro** (patrimônio): participants, companies, person_companies, contas (users).
- **R. Registros educativos sensíveis** (confidencialidade máxima): anamnesis_sessions/
  messages, point_a/point_b, conversas (e notas confidenciais), descobertas,
  balanços do desafio, caderno, compromissos, participant_programs.
- **Q. Pesquisas e conteúdos**: surveys, structured_instruments/applications/answers,
  contents, content_access, leads (Dono Quiz).
- **F. Financeiro**: contracts, contract_installments.
- **G. Plataforma/importações**: import_batches, import_operations, metanoia_profiles,
  profile_assignments, app_settings, programas, configurções da instituição.

## Matriz (V=visualizar · C=cadastrar · A=atualizar · AD=administrar · I=importar · E=exportar)

### D — Cadastro (pessoas, obras, vínculos, contas)

| Papel                  | participants (pessoas)                      | companies (obras)                                     | person_companies | users (contas)                                     |
| ---------------------- | ------------------------------------------- | ----------------------------------------------------- | ---------------- | -------------------------------------------------- |
| P1 Master              | V,C,A,AD,I,E (todos)                        | V,C,A,AD,I,E (todos)                                  | V,C,A,AD (todos) | V,C,A,AD (todos)                                   |
| P2 Interno             | V,E (todos), C,A (vinculados)               | V,E (todos), C,A (vinculados)                         | V (todos)        | V (todos), C,A (participante)                      |
| P3 Educador            | V,C,A (vinculados à sua carteira)           | V (vinculados às suas pessoas/programas)              | V (vinculados)   | V (vinculados), C,A (conta participante vinculada) |
| P4 Cuidador de pessoas | V (vinculados — dados de contato/cotidiano) | V (obras das suas pessoas)                            | V (vinculados)   | — (a própria)                                      |
| P5 Cuidador de obras   | V (pessoas vinculadas à obra)               | V,A (sua obra, dados relacionais)                     | V (vinculados)   | — (a própria)                                      |
| P6 Participante        | V (próprio, visão autosserviço)             | V (a própria obra, dados não sensíveis) — decisão D-3 | —                | V,A (a própria, dados pessoais)                    |
| P7 Comunidade          | —                                           | —                                                     | —                | —                                                  |

### R — Registros educativos sensíveis (regra de ouro: ver o cadastro NÃO abre estes)

| Papel                  | Anamneses/Pontos A-B                         | Conversas/descobertas                         | Balanços                   | Caderno/compromissos | participant_programs             |
| ---------------------- | -------------------------------------------- | --------------------------------------------- | -------------------------- | -------------------- | -------------------------------- |
| P1 Master              | V,C,A,AD,E (todos)                           | V,C,A,AD,E (todos)                            | V,C,A,AD,E (todos)         | V,C,A,AD (todos)     | V,C,A,AD (todos)                 |
| P2 Interno             | V (vinculados, com política E própria — D-5) | V,A (vinculados)                              | V,E (vinculados)           | V (vinculados)       | V,C,A (vinculados)               |
| P3 Educador            | V,A (vinculados à sua carteira)              | V,C,A (vinculados; delete só própria autoria) | V,C,A (vinculados)         | V,C,A (vinculados)   | V,C,A (vinculados)               |
| P4 Cuidador de pessoas | — (NUNCA, sem liberação D-4)                 | —                                             | —                          | —                    | V (vínculo ativo, dados básicos) |
| P5 Cuidador de obras   | —                                            | —                                             | —                          | —                    | V (vinculados à obra)            |
| P6 Participante        | V (próprio)                                  | V (próprio)                                   | V,C,A (próprio, em aberto) | V,C,A (próprio)      | V (próprio)                      |
| P7 Comunidade          | —                                            | —                                             | —                          | —                    | —                                |

### Q — Pesquisas e conteúdos

| Papel            | Instrumentos/aplicações estruturadas                         | Pesquisas legadas           | Conteúdos                                         | Leads (Dono Quiz) |
| ---------------- | ------------------------------------------------------------ | --------------------------- | ------------------------------------------------- | ----------------- |
| P1 Master        | V,C,A,AD,I,E (todos)                                         | V,C,A,AD (todos)            | V,C,A,AD (todos)                                  | V,E,AD (todos)    |
| P2 Interno       | V,C,A (vinculados)                                           | V (todos), C,A (vinculados) | V (todos), C,A (autorizados)                      | V (todos)         |
| P3 Educador      | V,C,A (vinculados; publicar = aplicar em suas obras/pessoas) | V,C,A (vinculados)          | V (todos do catálogo), C/A somente autorizados    | —                 |
| P4/P5 Cuidadores | —                                                            | —                           | —                                                 | —                 |
| P6 Participante  | V,A (própria aplicação, por token)                           | V,C,A (próprias)            | V (próprio catálogo liberado)                     | —                 |
| P7 Comunidade    | —                                                            | —                           | V (apenas o que for publicado publicamente — D-6) | —                 |

### F — Financeiro

| Papel       | contracts / installments  | Observação                                    |
| ----------- | ------------------------- | --------------------------------------------- |
| P1 Master   | V,C,A,AD,E (todos)        | hoje já é assim                               |
| P2 Interno  | V,E (todos)               | escrita segue Master                          |
| P3 Educador | V (obras da sua carteira) | hoje vê TODAS (contracts listRule) — a isolar |
| P4–P7       | —                         | recusado                                      |

### G — Plataforma e importações (metanoia*profiles, profile_assignments, import*\*, app_settings, programs)

| Papel      | Operações                                                                       |
| ---------- | ------------------------------------------------------------------------------- |
| P1 Master  | V,C,A,AD,I,E (todos)                                                            |
| P2 Interno | V (catálogos: perfis/programas)                                                 |
| P3–P7      | P3/P6 leem catálogos de programas/perfis conforme a jornada; o resto é RECUSADO |

## Notas da matriz

1. **Abrangência é derivada de atribuições**, nunca do território: "educador em
   Construção" significa educador com `participant_programs` ativos — pode atuar em
   outro território por outra atribuição, com abrangência própria.
2. **Cadastro ≠ registros educativos**: as duas seções D e R são deliberadamente
   separadas; P4 (cuidador de pessoas) vê a pessoa e NÃO vê anamneses/balanços.
3. **Exclusões (AD)**: P3/P4/P5 não administram registros alheios; delete de registros
   educativos do educador fica restrito à própria autoria (proposta; hoje 0030 dá
   delete amplo — recolocar em migração futura).
4. **Importação (I)** é operação Master-only (padrão atual das coleções de fundação);
   exportação (E) depende de política (decisão D-5).
5. **P7** é intencionalmente quase inteiro recusado — qualquer abertura exige aprovação
   institucional explícita (D-6).
