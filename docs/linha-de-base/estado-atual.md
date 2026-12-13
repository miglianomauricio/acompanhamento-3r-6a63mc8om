# Linha de Base 0C.1 — Estado atual do projeto "Casa Comum"

- **Data do registro:** 2026-12-13
- **Rodada:** 0C.1 — linha de base com caminho alternativo (exclusivamente documental e de leitura; nenhuma alteração de código, schema, migrações, API rules, .env, hooks ou dados).

## MARCO (linha de base congelada)

- **Commit base:** `4216a30` — versão do projeto **v0.0.337** (package.json `"version": "0.0.337"`; `"name": "skip-react-template"`, renomeação pendente por preventAI, ver pendências).
- **Data/hora do registro:** 2026-12-13 (leitura do backend e escrita destes documentos nesta data).
- **Registro formal do marco:** o commit que ADICIONA os arquivos em `docs/linha-de-base/` é o registro do marco; seu SHA aparece no histórico de commits do projeto. Estes arquivos são a âncora de conteúdo — o SHA deles no histórico é a prova de que a linha de base foi criada com o conteúdo lido a partir de `4216a30`.
- **Conteúdo congelado nesta linha de base:** 54 coleções (ver `schema.md`), 235 migrações aplicadas + 2 marcadores `231104000x`, API rules transcritas em `schema.md`, `AUTHZ_ENABLED = false` (transcrição literal em `schema.md`), classificações de risco em `risco-por-colecao.md`, procedimento de backup manual em `procedimento-backup.md`, contagens a conferir em `contagens-esperadas.md`.

## AUTHZ_ENABLED — transcrição literal

Arquivo: `pocketbase/hooks/authorization_adapters.js`, linha 37 — texto literal:

```js
var AUTHZ_ENABLED = false // inerte até a aprovação da ativação (Fase 3.2+)
```

Consumida por `authzAdaptersEnabled()` no mesmo arquivo. **Não** há declaração da flag em nenhum outro arquivo de código — `authorization_journey_gate.js` e `journey_educator_activity.js` apenas a referem (escopo compartilhado da JSVM), sem redefinir. Nenhum `.env` contém a variável (a escrita em `.env` é proibida ao agente; não foi encontrado registro de `AUTHZ_ENABLED` em nenhum arquivo `.env` versionado).

Nível de aceite desta rodada (Nível 1) atinge a transcrição — o que é exigido. Níveis 2 (backup baixado/contagens) e 3 (restauração) dependem de execução humana: ver `contagens-esperadas.md`, "aguardando execução humana".

## Hooks temporários da rodada 0C anterior — REGISTRO E RECOMENDAÇÃO

A rodada 0C (anterior) criou hooks temporários para backup: `_linha_de_base_0c_backup.js` e `_linha_de_base_0c_backup`/`_linha_de_base`. **Podem ainda estar deployados** no backend.

- **Nesta rodada NÃO foram alterados nem removidos** (ordem do dono: rodada exclusivamente documental; mexer em hook aqui violaria a lição do incidente da purga — mecanismo efêmero que fica no ar vira incidente).
- **RECOMENDAÇÃO (decisão do dono):** assim que o backup manual do painel (`procedimento-backup.md`) estiver concluído e conferido, o dono deve remover esses hooks do repositório e fazer undeploy no painel Skip Cloud (aba correspondente aos pb_hooks), mantendo apenas cópia do conteúdo se quiser reutilizar o procedimento de dump — mecanismos efêmeros não permanecem no ar.
- Não constam na listagem de hooks deployados consultada nesta rodada — a listagem não os mostra; o fato está registrado por segurança, não como comprovação de ausência.

## Migrações

- 235 migrações aplicadas + 2 marcadores (`2311040000_disabled_0232_readme_marker`, `2311040001_bloco34c_alicerces_estrutura_definitiva`). Última funcional: `0235_bloco35b_memoria_eventos.js` (v0.0.324).
- `pocketbase/migrations_disabled/` contém 0229–0231 com README próprio (desativadas na rodada 3.2c.2, mantidas fora do caminho de execução).
- Nenhuma migração nova nesta rodada (rodada documental).

## Regra de NÃO AVANÇO (replicada de `schema.md`)

Enquanto não existir **backup baixado, aberto e com contagem conferida** (Nível 2 não concluído), fica **proibido**:

- ativar `AUTHZ_ENABLED` (mudar para `true` em `authorization_adapters.js`);
- executar qualquer migração;
- importar dado;
- realizar qualquer escrita em massa no banco.

Mesmo que a etapa 1 de testes esteja concluída. Única defesa contra destruição silenciosa (lição do incidente da purga) é cópia fora do alcance do sistema que apaga — ver `procedimento-backup.md`, seção "Rotina permanente".

## Pendências para o dono (aguardando execução humana)

1. Executar o procedimento de backup manual (`procedimento-backup.md`) — painel Skip Cloud, aba Backups: listar, baixar (se houver algo anterior a 06/11/2026, avisar imediatamente — muda o diagnóstico da purga), criar novo, anotar data/hora UTC e tamanho.
2. Verificar o arquivo de backup localmente com `sqlite3` (integrity_check, lista de tabelas, COUNT por coleção) e conferir contra o painel — `contagens-esperadas.md` tem a tabela vazia pronta.
3. Remover hooks temporários `_linha_de_base_0c_backup*` (repositório + undeploy) — decisão do dono, depois do backup concluído.
4. Avaliar/declarar avaliação de backup nativo (não executada nesta rodada — rodada documental, sem acesso a mecanismo de backup automatizado da plataforma).
5. Renomear `package.json` → `"name": "casa-comum"` (bloqueado por preventAI `.skip.config.json` — só o dono).
6. Remover a linha `DONO_QUIZ_PURGE_TOKEN` do `.env` versionado (rodada 0A.1; ação manual, tool proíbe escrita em `.env`).
