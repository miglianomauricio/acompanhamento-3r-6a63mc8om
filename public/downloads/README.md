# Pacote 1 — Testes de autorização (Fase 3.2c.3)

Harness local dos cenários de proteção do mecanismo central de autorização
(Fase 3.2c.2), com os módulos de hooks EXATAMENTE como estão no projeto.

## O que há aqui

```
scripts/authz-gate.test.mjs              — harness (12 cenários, T1–T13)
scripts/run-authz-tests.sh               — executor (bash)
pocketbase/hooks/authorization_core.js   — mecanismo central
pocketbase/hooks/authorization_adapters.js — adapters de rota (AUTHZ_ENABLED=false)
pocketbase/hooks/authorization_journey_gate.js — gates journey/activity e my-educator
pocketbase/hooks/authorization_self_guard.js   — guarda de identidade do próprio
pocketbase/hooks/journey_educator_activity.js  — rotas da jornada (handlers reais)
docs/api-rules-fase-32c-propotas.md      — proposta das API rules REST equivalentes
package.json                             — metadados (npm test; sem dependências)
```

## Como executar isoladamente

Requisitos: **node ≥ 18** e **bash** (Linux/macOS/WSL). Sem dependências
externas (nenhum `npm install` é necessário).

```bash
bash scripts/run-authz-tests.sh
# ou, diretamente:
node scripts/authz-gate.test.mjs
```

Saída esperada: uma linha `ok:` por asserção e, no fim,
`TODOS OS CENÁRIOS DE PROTEÇÃO PASSARAM (N asserções)`.

## Garantias

- **Sem conexão com o backend de produção**: `$app` é simulado em memória
  (fixtures com ids fictícios: `u-part`, `pp-1`, `g-233`, …). Nenhuma
  requisição de rede é feita; nenhum registro é criado ou alterado.
- **AUTHZ_ENABLED=false**: os arquivos de hooks são cópias fiéis dos comitados
  (flag `false`). O teste T12/T9 prova o comportamento INERTE com a flag do
  código; os cenários T1–T8/T10/T11/T13 usam um override da flag que existe
  APENAS dentro do processo de teste (por instância isolada), nunca nos
  arquivos.
- **Sem segredos**: nenhum arquivo deste pacote contém tokens, chaves,
  credenciais ou `.env`. Os e-mails presentes são fixtures fictícios
  (`@metanoia.test`), sem correspondência com dados reais.
- **Nenhuma omissão por segredo**: não foi necessário omitir nenhum arquivo
  desta lista (a varredura de segredos não encontrou nada).

## Limitações

- Este harness prova o CÓDIGO dos hooks (core, gates, adapters, handlers) em
  runtime local. NÃO prova HTTP autenticado ponta a ponta contra o live —
  essa é a validação independente da Fase 3.2c.3, com credenciais reais.
- O QA da plataforma não executa a suíte; rode manualmente conforme acima.

---

# Pacote 2 — Reconciliação das autorizações (`data/`)

Dados das coleções `responsibility_assignments`, `authorization_grants` e
`participant_programs`, lidos SOMENTE por consultas de leitura ao backend live,
com pseudonimização consistente (identificadores substituídos por
`p-<sha1('<coleção>:<id>')[:12]>` — estáveis e casando entre os arquivos; o
mapa real NÃO é incluído). Detalhes em `data/README-pacote-2.md`.

## Estado nesta rodada: PARCIAL

O ambiente de construção não tem shell e o orçamento de consultas de leitura
da rodada esgotou-se durante a paginação de `authorization_grants`
(120 linhas lidas, 6 consultas, cursor em `6uo2jum8i6oy30z`). As três
coleções NÃO foram extraídas integralmente aqui. Entregues:

- `scripts/export-authorization-reconciliation.mjs` — extrator read-only que
  pagina com `perPage=100` até a página vazia, registra (page, perPage, nº de
  linhas) por página, soma as linhas e compara com o total
  (`pagination.complete`), e reconcilia grants por tipo G-A/G-C e por marca de
  provisionamento (`[prov-####]`/`mig_####`), sem texto livre.
- `data/meta.json` — estado PARCIAL da extração live desta rodada.
- `data/*.json` — arquivos por coleção (vazios nesta rodada, a preencher).

## Como completar

Em terminal com acesso ao backend live:

```bash
POCKETBASE_URL=https://<instancia-live> node scripts/export-authorization-reconciliation.mjs
```

Somente leitura: nenhuma escrita no backend, nenhuma migração, nenhum hook ou
API rule alterado; AUTHZ_ENABLED permanece false.

## Limitações

- Os arquivos ficam publicamente acessíveis na URL do preview (dados
  pseudonimizados, sem segredos) e podem ser removidos em commit posterior
  após a validação.
- `authorization_grants.json` desta rodada contém o cursor de retomada e as
  contagens parciais observadas (120 linhas), não os dados integrais.
