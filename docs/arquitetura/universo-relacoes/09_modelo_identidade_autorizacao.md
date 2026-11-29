# 09 — Modelo conceitual de identidade e autorização

Universo de Relações — Metanoia · Bloco 2A (desenho técnico; nada implementado nesta rodada).
Documentos irmãos: 01_identidade_institucional (referência), 10_matriz_permissoes (matriz
proposta), 11_isolamento_migracao_e_decisoes (isolamento, migração, testes, decisões
institucionais e plano do Bloco 2B+).

## 1. Referência institucional (decidida e aprovada pelo usuário)

- Plataforma: **Universo de Relações — Metanoia**.
- Infraestrutura compartilhada em **quatro territórios**: **Oportunidades** (conectar e
  expandir relações), **Construção** (desenvolver pessoas e obras), **Consolidação**
  (aprofundar relações e comunidade), **Cultivo** (expandir relações e comunidade).
- **Patrimônio compartilhado**: pessoas, obras, vínculos e pegadas.
- **Inteligência longitudinal**: reconhecer, compreender e cultivar.
- **Casa Comum** é fonte histórica (não fonte operacional).

## 2. As seis camadas de identidade e acesso (separação OBRIGATÓRIA)

1. **Identidade cadastral da pessoa** — o registro em `participants` (ou, futuramente,
   uma pessoa cadastral dedicada): nome, contatos, external_id/source_system/
   cadastro_origem, metanoia_profile_id, vínculos em `person_companies`. É dado do
   patrimônio, não é conta.
2. **Conta de acesso** — o registro em `users` (auth): e-mail, senha, token. Existem
   pessoas cadastradas SEM conta (importações Casa Comum) e contas SEM cadastro pleno.
3. **Perfil Metanoia** — `metanoia_profiles` (13 perfis) + histórico em
   `profile_assignments`: é **classificação metodológica da pessoa**, NUNCA papel de
   autorização. Uma pessoa com perfil "Negociador" não ganha qualquer permissão.
4. **Responsabilidade institucional** — quem responde pelo quê: educador de um
   programa (`participant_programs.educador_id`), educador referente de uma pessoa
   (`participants.educador_id`), cuidador de pessoa (`participants.cuidador_id`),
   cuidador de obra (`companies.cuidador_id`). É ATRIBUIÇÃO, pode mudar, e é a base
   correta de autorização por contexto — não o campo `role` sozinho.
5. **Permissão de acesso** — o que a conta pode fazer sobre cada entidade/operação:
   API rules do PocketBase + hooks de validação + guardas de interface. Deve derivar
   de (4) e (6), nunca de (3) nem dos territórios.
6. **Elegibilidade educativa** — participação ativa em processos: `participant_programs`
   com `status='ativo'` (fonte canônica, decisão do Gate AP v0.0.170). Comanda GATES e
   jornada; NÃO comanda permissões administrativas.

### Regras invioláveis do modelo

- Perfis Metanoia **nunca** são papéis de autorização (nem em API rules, nem em hooks,
  nem em guardas de interface).
- Os quatro territórios **nunca** são papéis rígidos de usuário: um profissional pode
  atuar em múltiplos territórios com responsabilidades diferentes. Território é
  **contexto de atuação**, modelado por atribuições de responsabilidade, não por `role`.
- Acesso a um território **não** concede acesso irrestrito ao patrimônio cadastral:
  ver a obra não é ver todas as pessoas; ver o cadastro de uma pessoa NÃO implica ver
  seus registros educativos (anamneses, reflexões, balanços, compromissos — sensíveis).
- Princípio do menor privilégio e **negação por padrão** (API rule vazia/`null` nega).

## 3. Diagnóstico técnico do estado atual (v0.0.280)

### (a) users e papéis

`users` (auth) tem campo `role` select com exatamente três valores: `educador`,
`admin`, `participante` (schema.json, migração 0027 padronizou; 0018 criou admin).
Hooks e páginas só comparam com esses três valores. Outros campos: name, avatar,
company_id (texto legado), celular, active, birth_date.

### (b) Como o Master é identificado

- **Backend/API rules**: `@request.auth.role = 'admin'` (padrão 0213/0214, com guarda
  `@request.auth.id != ''`, sem igualdade de e-mail).
- **Frontend**: `user?.role === 'admin'` (Layout, Dashboard, Settings, etc.).

### (c) Autorização de educadores hoje

- API rules concedem a `role='educador'` acesso amplo, SEM filtro de abrangência:
  participants (list/view/create/update/delete — migração 0030), companies (inclusive
  delete — 0041), contracts e contract_installments (leitura), participant_programs,
  survey_responses, content_access etc.
- Hooks permanentes reforçam por coleção: `validate_participant_access.js`,
  `validate_conversation_access.js`, `validate_commitment_access.js` — todos liberam
  `admin`/`educador` integralmente e bloqueiam os demais; nenhum verifica abrangência
  (educador da carteira). `protect_confidential_conversations.js` protege campos
  confidenciais de conversas confidenciais. `guarda_fundacao.js`,
  `person_companies_projection.js` e `validate_person_companies.js` guardam a fundação
  cadastral (person_companies Master-only, fonte canônica de vínculos).
- `educator_programs` (0015) e `participant_programs.educador_id` registram a carteira,
  mas hoje servem para FILTRAR a interface, não para autorizar no backend.

### (d) Autorização de participantes hoje

- API rules usam correspondência indireta: `participant_id.user_id = @request.auth.id`
  (participant_programs, content_access) ou `participant.user_id` / `participant.email`
  (survey_responses). A jornada usa rotas server-side (POST /backend/v1/journey/
  activity, GET /backend/v1/journey/my-educator) — o participante nunca edita
  participants/users direto.
- Frontend: `EducatorRoute` (App.tsx) desvia `participante`/`cliente` para `/jornada`.

### (e) API rules atuais de participants e companies (0030 + 0041 + 0213/0214)

- `participants`: list/view = `@request.auth.id != ''` (QUALQUER autenticado lista o
  cadastro inteiro); create/update/delete = `admin || educador`.
- `companies`: list/view/create/update/delete = `admin || educador` (educador também
  exclui obras — ponto de atenção da matriz).
- Fundação Bloco 1: `person_companies`, `metanoia_profiles`, `profile_assignments`,
  `import_batches`, `import_operations` são Master-only nas 5 operações.

### (f) Permissões verificadas SOMENTE no frontend (riscos)

- Rotas de gestão sob `EducatorRoute` (App.tsx): usuários, educadores, leads,
  conteúdos, pesquisas, balanços — o menu difere por papel (Layout.tsx), mas várias
  páginas só diferenciam admin no componente; onde a coleção de fundo tem regra
  ampla, o educador contorna a UI chamando a API.
- `src/lib/delete-permissions.ts`: todas as funções retornam `admin || educador`,
  sem considerar abrangência; quem contorna a UI esbarra em API rules amplas (0030).
- Menus e filtros de carteira (por educador/programa) são visuais, não de regra.

### (g) Operações administrativas e educativas que dependem dos papéis atuais

- Master (admin): tudo + importações (import_batches/operations), perfis Metanoia,
  leads Dono Quiz, conteúdos, financeiro (contracts), gestão de balanços, usuários.
- Educador: cadastro completo de pessoas/obras (0030/0041), conversas, descobertas,
  compromissos, pesquisas, balanços, mesas (empresa/líder/programa), caderno, gate AP.
- Participante: jornada (`/jornada`), própria Raio-X/anamnese, próprias pesquisas.

### (h) Relação users × educadores × participantes × cuidadores (como funciona HOJE)

- `participants` é **simultaneamente** cadastro mestre da pessoa E conta de acesso:
  participantes com e-mail têm `user_id` → `users` role='participante' (migração 0034).
  Conta ≠ cadastro na prática, mas há coleção única com papéis distintos.
- `participants.educador_id` → users (educador referente da pessoa; recriado em 1B).
- `participants.cuidador_id` → users (cuidador DE PESSOA; 1B.3).
- `companies.cuidador_id` → users (cuidador DE OBRA; 1B.3), com índice próprio.
- `participant_programs.educador_id` → users (educador do vínculo educativo — base do
  Gate AP, junto com `status='ativo'`).
- `person_companies` → fonte canônica de vínculos pessoa↔obra; hook de projeção
  espelha o primário em `participants.company_id`; campos legados
  `participants.company` (texto) e `participants.role` (papel na obra) não são
  sobrescritos pelo mecanismo.
- `users.company_id` (texto) é legado da versão pré-fundação — candidato a deprecação.
- **Implicação central para 2B**: hoje "educador" e "cuidador" são apenas contas
  `users` apontadas por campos de atribuição — a atribuição existe, mas não comanda
  API rules; a permissão vem só do `role`.

## 4. Modelo proposto (desenho, sem implementação)

| Camada                  | Onde vive (proposta)                                          | Comanda permissão?     |
| ----------------------- | ------------------------------------------------------------- | ---------------------- |
| Identidade cadastral    | `participants` (futura pessoa cadastral dedicada se aprovado) | Não                    |
| Conta de acesso         | `users`                                                       | Via `@request.auth.id` |
| Perfil Metanoia         | `metanoia_profiles` + `profile_assignments`                   | **Nunca**              |
| Responsabilidade        | atribuições de responsabilidade (nova coleção, ver 11)        | **Sim**                |
| Permissão               | API rules + hooks (abrangência própria/vinculados/todos)      | —                      |
| Elegibilidade educativa | `participant_programs` (status='ativo')                       | Só para gates/jornada  |

Papéis em `users.role` (trade-offs em 11): manter `admin` (Master), `educador`
(profissional interno com responsabilidade de atuação), `participante` (conta do
processo educativo) e tratar "cuidador" como **atribuição** (não como role), exceto
se a instituição aprovar papel próprio (decisão D-2 em 11).
