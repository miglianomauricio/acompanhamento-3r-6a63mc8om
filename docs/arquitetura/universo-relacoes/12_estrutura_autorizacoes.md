# 12 — Estrutura de armazenamento das autorizações (2B-2b)

Universo de Relações — Metanoia · Bloco 2B, primeira unidade técnica (2B-2b).
Base: v0.0.281 / commit 5b78b5c. Data: 2026-11-29.
Documentos irmãos: 09 (modelo), 10 (matriz), 11 (isolamento, decisões D-1 a D-8 e plano).

## 1. Escopo desta unidade

Criação EXCLUSIVA da estrutura de armazenamento das autorizações, conforme a
decisão **D-7** (doc. 11, seção 4.1): estrutura relacional com autorizações
distintas e acumuláveis por **usuário × território × recurso × operação ×
abrangência**, e a **D-5**: exportação/importação como operações com autorização
independente (modeladas como operações ordinárias da estrutura).

O que esta unidade NÃO faz (restrições da autorização):

- NÃO altera qualquer API rule de coleção existente;
- NÃO integra fluxos legados (nenhum serviço, página ou hook lê as coleções novas);
- NÃO migra permissões existentes (educador_id/cuidador_id continuam onde estão);
- NÃO autoriza nada — as coleções nascem vazias, Master-only e sem consumo;
- NÃO usa perfis Metanoia como papéis (decisão D-8);
- NÃO cria hooks, crons ou registros de teste.

## 2. As duas coleções criadas (migração 0221)

### 2.1 `responsibility_assignments` — atribuição de responsabilidade

Fonte unificada de ABRANGÊNCIA (quem está sob a responsabilidade de quem). É a
coleção prevista como opção B no doc. 11 (seção 1) e na Fase 4 (2B-7). Obedece às
decisões D-1 e D-2:

- Registra a RESPONSABILIDADE (educador, cuidador de pessoas, cuidador de obras,
  profissional interno), nunca um tipo de conta — **D-2**;
- Responsabilidades independentes e ACUMULÁVEIS: um mesmo usuário pode ter várias
  atribuições ativas, inclusive de tipos diferentes — **D-1**;
- Não concede acesso por si só: delimita a abrangência de permissões concedidas
  em `authorization_grants` — **D-2/D-7**.

Campos:

| Campo                 | Tipo                      | Observação                                                                             |
| --------------------- | ------------------------- | -------------------------------------------------------------------------------------- |
| `user_id`             | relation → users          | O usuário que EXERCE a responsabilidade. Obrigatório.                                  |
| `responsibility_type` | select                    | `educador` \| `cuidador_pessoa` \| `cuidador_obra` \| `profissional_interno` (D-1/D-2) |
| `target_type`         | select                    | `participant` \| `company` \| `program` \| `institution`                               |
| `target_id`           | text                      | ID do registro-alvo (participante, obra ou programa); vazio para instituição           |
| `territory`           | select                    | `oportunidades` \| `construcao` \| `consolidacao` \| `cultivo` (D-7)                   |
| `status`              | select                    | `ativa` \| `encerrada` (D-2: pode mudar)                                               |
| `start_date`          | date                      | Início da atribuição                                                                   |
| `end_date`            | date                      | Fim (vazio enquanto ativa — nunca inventar datas, padrão 1C.2)                         |
| `granted_by`          | relation → users          | Quem atribuiu (auditoria; NUNCA autoatribuição — D-8)                                  |
| `source_batch_id`     | relation → import_batches | Rastreabilidade de importação/conciliação (padrão Bloco 1)                             |
| `notes`               | text                      | Observações                                                                            |

Índices: `(user_id, responsibility_type, status)` e `(target_type, target_id, status)`.

### 2.2 `authorization_grants` — autorização explícita de acesso

O que a conta PODE fazer sobre cada território/recurso/operação, com qual
abrangência. Negação por padrão: a ausência de registro NUNCA autoriza — **D-8**.

Campos:

| Campo               | Tipo                                  | Observação                                                                                                           |
| ------------------- | ------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `user_id`           | relation → users                      | O usuário autorizado. Obrigatório.                                                                                   |
| `territory`         | select                                | `oportunidades` \| `construcao` \| `consolidacao` \| `cultivo`                                                       |
| `resource`          | text                                  | Recurso (nome de coleção ou domínio da matriz do doc. 10)                                                            |
| `operation`         | select                                | `visualizar` \| `cadastrar` \| `atualizar` \| `administrar` \| `importar` \| `exportar` (doc. 10: V, C, A, AD, I, E) |
| `scope`             | select                                | `proprio` \| `vinculados` \| `todos` (abrangência da matriz)                                                         |
| `responsibility_id` | relation → responsibility_assignments | Quando a abrangência vem de uma atribuição específica (D-2)                                                          |
| `status`            | select                                | `ativa` \| `revogada`                                                                                                |
| `granted_by`        | relation → users                      | Quem concedeu (auditoria; NUNCA autoatribuição — D-8)                                                                |
| `notes`             | text                                  | Justificativa/observações                                                                                            |

Índices: `(user_id, territory, resource, operation, scope)`.

### 2.3 Por que duas coleções (e não uma)

- **D-2/D-7**: a responsabilidade (quem responde por quem) é um dado institucional
  que existe independentemente de permissão — cuidar de 3 obras não dá acesso a
  nada por si só; a autorização é concedida separadamente (D-8);
- **D-5**: exportação/importação são autorizações independentes da visualização e
  modeladas como `operation` em `authorization_grants`, não como efeito colateral
  de uma atribuição;
- **D-4**: a elegibilidade educativa continua em `participant_programs`
  (fonte canônica, Gate AP) — nenhuma das coleções novas a substitui ou toca.

## 3. Proteção (todas as 5 API rules, nas duas coleções)

Padrão 0213/0214 (string completa, guarda de autenticação, sem igualdade de e-mail):

```
@request.auth.id != '' && @request.auth.role = 'admin'
```

Isso garante, na prática:

- Anônimo: sem list, sem view, sem create/update/delete (negado por padrão — D-8);
- Qualquer usuário autenticado não-Master: nada (sem autoatribuição — D-8);
- Master (role='admin'): as 5 operações — única forma de gravar autorizações, e
  sempre registrando `granted_by` (que numa escrita legítima nunca é o próprio
  usuário; o enforcement em hook é unidade futura, a coleção nasce sem hooks).

## 4. Validação executada nesta entrega

- Schema live conferido após a aplicação (coleções, campos, relações, índices e
  regras — `db_show_schema`/`db_describe_object`);
- GET anônimo por HTTP real no host `*.shrd03.internal.goskip.dev` → 0 itens/400
  (bloqueio comprovado, não apenas pela regra no papel);
- Regressão estrutural: contagens e API rules de participants/companies/
  participant_programs/person_companies/gates intactas (nenhuma regra alterada).

## 5. Próxima unidade técnica recomendada

**2B-3 (Fase 1 do isolamento)** — migração única alterando APENAS list/view de
`participants` para "vinculados" (regra do doc. 11, seção 1, opção A), com down
completo e regressão dos testes do doc. 06 (S1–S14). Pré-condição 2B-1: auditar e
preencher `participant_programs.educador_id` / `participants.educador_id` faltantes.

A leitura das coleções novas pelas API rules (reescrita das regras para ler
`responsibility_assignments`/`authorization_grants`) é a 2B-7 — não esta unidade.
