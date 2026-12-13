# 2026-12 — Remoção da rota de purga do Quiz Donodependência (Rodada 0A.1)

Data: 13/12/2026 · Base: v0.0.334/0.0.336, commit d0e929a

## Contexto

Em 06/11/2026, o commit 781fe6a criou a operação única de limpeza dos registros de
teste do Quiz Donodependência ("rota efêmera de purga"). A operação foi realizada e
o mecanismo permaneceu no repositório, com o token correspondente exposto em
repositório público (`DONO_QUIZ_PURGE_TOKEN` no `.env` versionado).

Investigação desta rodada confirmou que **não existe rota HTTP de purga** —
nenhum `routerAdd` de purga em nenhum hook. O que ficou do commit 781fe6a é um
**hook de bootstrap** (`dono_quiz_purge.js`, gatilho `onBootstrap`), que a cada
subida da aplicação tentava apagar registros de `dono_quiz_participations`
criados antes do corte fixo de 2026-11-07 00:00 UTC. O documento
`docs/arquitetura/universo-relacoes/03_inventario_hooks.md` descreve esse
resquício como "Limpeza no boot da aplicação (após reload pós-deploy)".

## O que foi removido

- **Arquivo removido**: `pocketbase/hooks/dono_quiz_purge.js` (handler `onBootstrap` + helper inline de deleção). Não havia `routerAdd` nem constantes/imports adicionais exclusivos dele.
- **Referências órfãs em docs**: linha sobre `dono_quiz_purge.js` no inventário de hooks (`docs/arquitetura/universo-relacoes/03_inventario_hooks.md`). Menções históricas em `docs/chamado-tecnico-skip-cloud-3.2c1.md` e `docs/estrategia-pos-condicoes-migracoes.md` foram mantidas — são registro histórico de incidente, não código ativo.
- **Variável de ambiente removida**: `DONO_QUIZ_PURGE_TOKEN` (do ambiente do backend via `set_env`, e do `.env` versionado). Com o hook de purga removido, ficou órfã — nenhum outro código a referencia.
- **Variável mantida**: `DONO_QUIZ_SENDER_EMAIL` — usada pelo hook `dono_quiz.js` (linha 209, override do remetente no envio de e-mail do quiz). Não é órfã.

## Justificativa de segurança

1. O token de purga estava exposto em repositório público — qualquer pessoa com acesso ao repositório podia invocar a operação de limpeza se uma rota HTTP estivesse exposta. A rota nunca chegou a existir (a tentativa original "rota + token" não funcionou no runtime e foi substituída pelo hook de bootstrap), mas o resquício com o token no `.env` era uma superfície de risco latente e um segredo vazado.
2. Um hook de bootstrap que deleta registros em produção é mecanismo de uso único que não deve permanecer em produção: mesmo com filtro por data, é código destrutivo ativo sem necessidade.
3. Conforme escopo, não houve exclusão de dados: nem registros do quiz, nem logs de execução, nem registros de auditoria foram apagados. Apenas o código (hook) e a variável de ambiente órfã foram removidos.

## Escopo preservado

- Nenhuma migração nova, nenhuma alteração de API rules, coleções, schema, hooks de autorização ou `AUTHZ_ENABLED`.
- Rotas do quiz intocadas: `POST /backend/v1/dono-quiz/start`, `POST /backend/v1/dono-quiz/finish`, `POST /backend/v1/dono-quiz/contact`, `GET /backend/v1/dono-quiz/leads`, `POST /backend/v1/dono-quiz/leads/{id}/status`.
- Histórico e versionamento do `.env` não alterados nesta rodada (higiene do segredo tratada à parte).

## Verificações

- Busca textual por `DONO_QUIZ_PURGE_TOKEN` no repositório: zero ocorrências em código após a remoção.
- `list_migrations` antes e depois idêntico; 0235 permanece a última migração.
- `list_secrets` após remoção: `DONO_QUIZ_PURGE_TOKEN` não aparece mais entre as variáveis disponíveis ao backend.
- Chamada HTTP a `/backend/v1/dono-quiz/purge` (host interno `*.shrd03.internal.goskip.dev`): 404, sem execução de escrita.
- Build publicado com a rodada (run_qa verde); deploy_backend realizado para undeploy real do hook de purga no backend.
