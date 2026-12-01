# Pacote 2 — Reconciliação das autorizações (Fase 3.2c.3)

## O que é

Arquivos de dados INTEGRAIS (paginação completa, sem amostragem) das coleções
`responsibility_assignments`, `authorization_grants` e `participant_programs`,
lidos SOMENTE por consultas de leitura ao backend live (PocketBase).

## Estado desta rodada

O ambiente de construção não tem acesso shell ao backend e o orçamento de
consultas de leitura da rodada se esgotou durante a paginação da primeira
coleção — a extração integral das 3 coleções NÃO foi concluída aqui. Ficam
entregues:

- `scripts/export-authorization-reconciliation.mjs` (na raiz do pacote) —
  extrator read-only determinístico: pagina com `page=1..N`, `perPage=100`
  (limite PocketBase; o filtro não tem agregação/COUNT) até a página vazia,
  registra por página (page, perPage, nº de linhas), soma as linhas por página
  e compara com o total, e marca `pagination.complete`.
- `meta.json` — contagem total, parâmetros de paginação por página,
  evidência de que todas as páginas foram consultadas (soma das linhas =
  total) e contagem final reconciliada (grants por tipo G-A/G-C e por marca
  de provisionamento).
- Um arquivo JSON por coleção, com somente os campos técnicos (ids de
  referência, responsibility_type, status, territory/scope, resource,
  operation, participant_program_id, datas de vigência, provisão, created,
  updated). Sem nomes, e-mails, tokens, credenciais, conteúdos educativos ou
  dados pessoais.

## Pseudonimização

Todo identificador real (id, user_id, participant_id, responsibility_id,
granted_by, participant_program_id) é substituído por um pseudônimo
determinístico `p-<sha1("<coleção>:<id>")[:12]>`, gerado de forma estável e
aplicado a TODAS as coleções — referências cruzadas continuam casando entre
os arquivos. O mapa de correspondência real NÃO é incluído.

## Como gerar os arquivos

Em terminal com acesso ao backend live (fora deste ambiente de construção):

```bash
POCKETBASE_URL=https://<instancia-live> node scripts/export-authorization-reconciliation.mjs
```

Somente leitura: nenhum registro é criado, alterado ou excluído; nenhuma
migração, hook ou API rule é tocada; AUTHZ_ENABLED permanece como está.

## Limitações

- Os arquivos deste pacote ficam acessíveis publicamente na URL do preview
  (dados pseudonimizados, sem segredos) e podem ser removidos em commit
  posterior após a validação.
- `meta.json` desta rodada registra o estado PARCIAL da extração live
  (primeira coleção paginada até o esgotamento do orçamento de consultas).
