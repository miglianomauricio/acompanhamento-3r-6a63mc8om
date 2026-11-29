# Universo de Relações 3R — Visão geral e versão

## Identificação do snapshot

| Item                              | Valor                                                                                        |
| --------------------------------- | -------------------------------------------------------------------------------------------- |
| Projeto                           | Acompanhamento 3R (Metanoia)                                                                 |
| Versão vigente ao abrir o Bloco 0 | v0.0.258                                                                                     |
| Commit correspondente             | `2d4e06a` (commit v0.0.258)                                                                  |
| Data do levantamento              | 2026-11-27                                                                                   |
| Backend                           | Skip Cloud (PocketBase), instância `jornada-de-realizacoes-fcd68.shrd03.internal.goskip.dev` |
| Migrações aplicadas               | 213 aplicadas, zero pendentes                                                                |
| Tag pedida nesta entrega          | `pre-bloco-1` — ver nota abaixo                                                              |

> **Nota sobre a tag (atualizada no Bloco 0B — 0214):** o ambiente de agente não executa comandos git arbitrários, então a tag NÃO foi criada automaticamente. **Recomendação vigente: criar a tag `pre-bloco-1` apontando o commit FINAL desta entrega (a entrega do Bloco 0B/0214 — a última listada no histórico de versões do projeto), não o `49d97dc` (v0.0.259) mencionado antes**, porque o commit final contém, além da documentação, a correção completa das API rules (0213 + 0214). No repositório:
>
> ```
> git tag -a pre-bloco-1 <hash-do-commit-final-da-entrega> -m "Estado pré-Bloco 1 — Bloco 0 + 0B Universo de Relações 3R (documentação + API rules)"
> git push origin pre-bloco-1
> ```
>
> Uma alternativa equivalente de referência de estado: este commit final + backup dos dados no painel Skip Cloud (doc 07, seção 3).

## Escopo do Bloco 0

Entrega **EXCLUSIVAMENTE DOCUMENTAL**, autorizada em termos restritos pelo usuário:

- Produzir documentação, tag git e commit — nada mais.
- **Permitido:** criar `docs/arquitetura/universo-relacoes/` com os 8 documentos desta série; medir contagens no banco live (somente leitura).
- **Proibido (restrições absolutas):**
  - Alterar schema ou executar migrações;
  - Modificar hooks;
  - Alterar permissões/API rules;
  - Modificar funcionalidades ou interfaces;
  - Criar registros de teste no banco;
  - Importar pessoas/empresas;
  - Excluir registros — inclusive os 4 rascunhos órfãos "Balanço do desafio Ibrafer" e o app de teste "TESTE RUNTIME 0213" (remoção é ação manual do usuário no painel Skip Cloud);
  - Corrigir bugs paralelos;
  - Iniciar o Bloco 1.

Pendências identificadas neste levantamento foram **apenas documentadas** (ver `07_limitacoes_backup_e_proximos_passos.md`), nunca corrigidas.

## Série de documentos

| #   | Documento                            | Conteúdo                                                         |
| --- | ------------------------------------ | ---------------------------------------------------------------- |
| 00  | Visão geral e versão                 | Este documento                                                   |
| 01  | Snapshot de schema                   | Coleções, campos, tipos, índices e relacionamentos vigentes      |
| 02  | Inventário de API rules              | Regras de acesso vigentes por coleção, com destaques críticos    |
| 03  | Inventário de hooks                  | Hooks implantados, rotas/gatilhos e propósito                    |
| 04  | Linha de base numérica               | Contagens reais medidas no live, data/hora da medição            |
| 05  | Matriz de regressão                  | Os 10 fluxos que o Bloco 1 não pode quebrar                      |
| 06  | Matriz de segurança/visibilidade     | Testes a executar no navegador pelo usuário                      |
| 07  | Limitações, backup e próximos passos | Infraestrutura, backup, pendências humanas e ajustes conceituais |

## Método e limites do levantamento

- Schema e API rules lidos do backend live (introspeção de coleções).
- Hooks implantados listados das rotas ativas do backend.
- Contagens medidas por leitura do banco live em 2026-11-27; **nenhum dado pessoal** (nomes, e-mails, celulares, conteúdos de jornada) foi registrado nestes documentos — apenas números, nomes de coleções e metadados.
- Contagens de algumas coleções operacionais (conversations, discoveries, commitments, anamnesis*\*, point_a/b, structured*\_, challenge\_\_, etc.) não puderam ser completadas nesta rodada por limite de orçamento de consultas ao backend; o documento 04 registra o que foi medido e marca como "não medido nesta rodada" o restante, com o método para medição futura.
- A documentação não reproduz credenciais, tokens, nem conteúdos confidenciais das jornadas.

## Atualização — Bloco 2B (a partir de 2026-11-29)

A série foi estendida além do Bloco 0 (a tabela acima reflete o escopo original do
Bloco 0 e não foi mantida nas entregas seguintes). Documentos do Bloco 2B:
`11_isolamento_migracao_e_decisoes.md` (estratégia e decisões D-1 a D-8),
`12_estrutura_autorizacoes.md` (`responsibility_assignments`/`authorization_grants`,
migração 0221), `13_diagnostico_educadores_e_carteiras.md` (2B-1, diagnóstico das
fontes da responsabilidade educativa) e `14_contagens_integridade_e_regra_fase1.md`
(2B-2c: contagens exatas do live, verificação referencial fina E.1–E.3, decisões
aprovadas D-9 a D-13 e proposta da regra da fase 1 do isolamento).
