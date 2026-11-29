# Universo de Relações — Metanoia (identidade institucional)

> Registrado no Bloco 1C.2 (v0.0.277). Este documento registra a identidade
> institucional APROVADA pelo usuário. Não introduz mudanças visuais, de rotas
> ou renomeações técnicas no app — é registro de conceito e direção, não de
> implementação.

## Nome da plataforma

**Universo de Relações — Metanoia**

É o nome institucional da infraestrutura compartilhada de pessoas, obras,
vínculos e pegadas que passa a fundamentar o acompanhamento educativo da
Metanoia. Nomes técnicos existentes (coleções, campos, rotas) NÃO são
alterados por este registro.

## Infraestrutura compartilhada — quatro territórios

A infraestrutura é organizada em quatro territórios, cada um com um propósito
distinto dentro do mesmo universo compartilhado:

| Território        | Propósito                        |
| ----------------- | -------------------------------- |
| **Oportunidades** | Conectar e expandir relações     |
| **Construção**    | Desenvolver pessoas e obras      |
| **Consolidação**  | Aprofundar relações e comunidade |
| **Cultivo**       | Expandir relações e comunidade   |

## Patrimônio compartilhado

O patrimônio que o Universo de Relações organiza e preserva é composto por
quatro elementos:

- **Pessoas** — participantes, líderes, educadores e demais pessoas com que a
  Metanoia se relaciona;
- **Obras** — empresas e organizações acompanhadas;
- **Vínculos** — as relações entre pessoas e obras (canônicos em
  `person_companies`, como implementado nos Blocos 1C.1/1C.2);
- **Pegadas** — o registro do impacto e do percurso deixado por essas relações.

## Inteligência longitudinal

A inteligência do Universo de Relações é longitudinal, em três movimentos:

1. **Reconhecer** — perceber e registrar as relações e suas transformações ao
   longo do tempo;
2. **Compreender** — interpretar o percurso, os padrões e as mudanças de cada
   pessoa e obra;
3. **Cultivar** — agir sobre essa compreensão para nutrir relações contínuas.

## Casa Comum

A **Casa Comum permanece como fonte histórica de informações**: seus dados
continuam sendo referência de origem e memória, sem migração automática
decidida nesta rodada (a importação da Casa Comum NÃO faz parte do escopo
autorizado do 1C.2).

## Acompanhamento educativo — território Construção

As funcionalidades existentes de acompanhamento educativo (jornadas,
programas, conversas, mesas, caderno e demais construções já entregues) serão
**preservadas e estarão associadas ao território Construção** — sem alteração
de comportamento nesta rodada.

## Estado de implementação (para contexto do próximo bloco)

- **1C.1 (v0.0.276, migração 0219)** — estrutura canônica `person_companies`
  criada (Master-only), nasceu vazia, com índice único parcial
  `idx_person_companies_primary_per_person` (no máximo um primário por pessoa)
  e hook permanente de coerência de datas.
- **1C.2 (v0.0.277, migração 0220)** — migração controlada dos vínculos
  empresariais existentes para `person_companies`: vínculos criados a partir de
  `participants.company_id` válido, idempotentes por `external_id` derivado do
  id do participante, vigência atribuída por estado atual ('ativo' →
  relationship_type 'atual' e primário; caso contrário 'nao_determinado', não
  primário), inconsistências registradas em `import_batches`/`import_operations`
  (sem implementar a Central de Importações). Regra de negócio complementada no
  hook permanente: somente vínculos 'atual' podem ser primários, na criação e
  na atualização.
- **Não implementado ainda**: sincronização entre campos legados
  (participants.company_id/company/role) e person_companies (1C.3+), e demais
  territórios além do registro conceitual deste documento.
