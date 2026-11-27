# 07 — Limitações de infraestrutura, backup, pendências e ajustes conceituais

## 1. Limitações de infraestrutura (fatos verificados)

1. **O preview COMPARTILHA o banco de produção.** Não existe ambiente de testes isolado nesta plataforma. Todo teste que escreve dados (matriz de regressão doc 05, segurança doc 06) altera o banco real. Consequência: testes de escrita devem usar entidades claramente nomeadas como teste e ser removidas depois, manualmente, pelo usuário, no painel Skip Cloud.
2. **Backup completo dos dados operacionais não é coberto por migrações nem por git.** O único caminho hoje é o **backup pelo painel Skip Cloud, executado pelo usuário** (ação humana). Instruções na seção 3.
3. **O que cada camada recupera:**
   - **Git** = código (frontend, hooks, migrations como arquivos).
   - **Migrações** = estrutura do schema; dados somente os de **seed** (migrações 0002, 0004, 0026, 0047, 0048, 0049).
   - **Dados operacionais** (participantes, conversas, jornadas, balanços, leads…) = **somente backup do painel**.
4. **Restauração**: não há evidência de restauração self-service no painel. Em caso de perda, a restauração dependeria do **suporte da plataforma** — não afirmar capacidade de restauração sem evidência.

## 2. Estado real de backup/restauração

| Camada                             | Protegida por                                     | Como recuperar hoje                                  |
| ---------------------------------- | ------------------------------------------------- | ---------------------------------------------------- |
| Código (React, hooks, migrations)  | Git (repositório do projeto)                      | `git checkout` / tag `pre-bloco-1`                   |
| Estrutura do schema                | Migrações versionadas em `pocketbase/migrations/` | Reaplicar migrações em instância nova                |
| Seeds (catálogos básicos)          | Migrações 0002/0004/0026/0047–0049                | Reaplicar migrações                                  |
| Dados operacionais                 | **Nada automatizado**                             | Backup manual no painel Skip Cloud (ação do usuário) |
| Arquivos enviados (áudios, anexos) | Armazenamento do backend                          | Mesma dependência do backup do painel                |

## 3. Instruções para o usuário executar o backup no painel Skip Cloud

1. Abrir o painel do projeto em **Skip Cloud** (console do backend `jornada-de-realizacoes-fcd68`).
2. Localizar a área de **configurações/backups do backend** (aba de settings do backend — o painel expõe o recurso de backup da instância; o nome exato pode variar conforme a versão do painel).
3. Disparar o **backup completo** e **baixar o arquivo gerado**, guardando-o fora da plataforma (disco/local seguro), com data no nome do arquivo.
4. Repetir o backup **antes de cada Bloco** (recomendação: antes de iniciar o Bloco 1) e periodicamente (semanal durante uso intenso).
5. Guardar junto uma cópia do repositório na tag `pre-bloco-1` (código + migrações).
6. **Não assumir** que o painel permite restaurar sozinho; em incidente, acionar o suporte da plataforma com o arquivo de backup em mãos.

## 4. Pendências conhecidas — NÃO corrigidas (ação humana no painel Skip Cloud)

| Pendência                                                       | Detalhe                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Ação                                                                                                    |
| --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ---------------------------------------- |
| 4 rascunhos órfãos "Balanço do desafio Ibrafer"                 | ids `rosqep27rfe70in`, `eibbw9hyjloloke`, `d35zavywyifyex4`, `un1gycbic5tfoxg` (coleção surveys) — ficaram de tentativas falhas antes da v0.0.253                                                                                                                                                                                                                                                                                                                                                                             | Remover manualmente no painel Skip Cloud, pelo usuário                                                  |
| App de teste "TESTE RUNTIME 0213"                               | id `k8bfy7ulmko8458`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Remover manualmente no painel Skip Cloud, pelo usuário                                                  |
| Autorização por igualdade de e-mail nas API rules (11 coleções) | **RESOLVIDO no Bloco 0B (migrações 0213 + 0214)**: 0213 corrigiu `participants`; 0214 completou as 10 restantes (conversations, commitments, discoveries, participant_programs, participant_deepen_contents, content_access, anamnesis_sessions, anamnesis_messages, point_a, point_b). Regras exigem sessão (`@request.auth.id != ''`) com vínculo por user_id; nenhuma cláusula de e-mail sobreviveu (provado por introspeção) e GET anônimo retorna 0 itens nas 11 coleções (provado por API real). Antes/depois no doc 08 | — (resolvida; ver migrações 0213/0214, docs 02 e 08)                                                    |
| Participante com e-mail mas sem user_id (conciliação Bloco 2)   | Com a remoção do autovínculo por e-mail, esse perfil só volta a se ver pela API quando tiver conta vinculada (user_id); nenhuma associação automática por e-mail foi feita                                                                                                                                                                                                                                                                                                                                                    | Conciliar no Bloco 2: criar/vincular contas desses participantes (sem associação automática por e-mail) |
| Contagens incompletas na linha de base                          | Várias coleções ficaram "não medidas nesta rodada" (doc 04) por limite de orçamento de consultas                                                                                                                                                                                                                                                                                                                                                                                                                              | Completar medição em rodada futura (método no doc 04)                                                   |
| Regra redundante em survey_responses                            | O termo `                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |                                                                                                         | @request.auth.role='educador'` anula o filtro por educador_id na listagem | Documentado (doc 02); não corrigir agora |

## 5. Ajustes conceituais a registrar ANTES do Bloco 1

(i) **registry_status é estritamente cadastral** (registrado / em validação / arquivado). Vitalidade relacional é uma **dimensão independente**, a construir posteriormente — não misturar as camadas.

(ii) **Autorização por vínculos e responsabilidades efetivas**, não por procedência/lote. O acesso de um educador decorre dos vínculos que ele tem com pessoas/programas/empresas e das responsabilidades que exerce — nunca de "de onde o registro veio".

(iii) **person_companies como fonte única de verdade** para o vínculo pessoa↔empresa, com **no máximo um vínculo primário por pessoa** (podendo não haver nenhum). `participants.company_id` (e o campo textual `company`) passam a ser **projeções** dessa fonte. Reavaliar unicidades existentes que impeçam vínculos simultâneos legítimos (ex.: uma pessoa em duas empresas).

(iv) **Reversão por comparação de estado**: comparar o estado atual com o before/after da operação, preservando dados posteriores ou encaminhando à conciliação humana. **Nunca** restaurar indiscriminadamente nem eliminar vínculos preexistentes que foram atualizados depois da operação revertida.

(v) **Requisito futuro**: a mesma pessoa poder participar mais de uma vez do mesmo programa (turmas/períodos/empresas). Hoje o índice único `idx_participant_programs_unique (participant_id, program_id)` impede. Reavaliar essa unicidade **no futuro, sem modificá-la agora**, preservando os gates (elegibilidade AP, modo enxuto) que dependem de vínculo ativo único.

(vi) **Importação**: modelar `import_operations` com **5 tipos de operação** — criação, atualização, conciliação, vínculo, ignorado — cada uma com before/after registrados, viabilizando a reversão comparativa do item (iv).

(vii) **Sem embeddings para a base histórica**: o campo `vector` (1536, l2) existe em participants/conversations para busca semântica do fluxo atual; a base histórica importada **não receberá embeddings** — não tratá-la como consultável semanticamente.

## 6. Próximos passos (sequência sugerida)

1. Usuário executa **backup completo no painel Skip Cloud** (seção 3) e confirma.
2. Usuário remove os registros pendentes (seção 4).
3. Usuário executa a matriz de segurança (doc 06) no navegador e registra resultados.
4. Com backup confirmado + matriz de segurança executada, o Bloco 1 pode iniciar, usando a matriz de regressão (doc 05) como critério de não-quebra.
