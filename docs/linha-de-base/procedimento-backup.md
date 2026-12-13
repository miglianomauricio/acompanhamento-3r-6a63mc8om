# Linha de Base 0C.1 — Procedimento de backup (MANUAL, para o dono)

- **Data:** 2026-12-13 · commit base `4216a30` (v0.0.337)
- **Regra:** TODOS os passos abaixo são execução HUMANA no painel Skip Cloud e no terminal local do dono. Nenhum script do agente toca o banco (lição do incidente da purga: mecanismo efêmero que fica no ar vira incidente — nada disso).

## Parte 1 — Painel Skip Cloud (aba Backups)

1. Abrir o painel Skip Cloud do projeto.
2. Entrar na aba **Backups**.
3. **Listar os backups existentes** e anotar para cada um: data/hora (UTC) e tamanho.
4. **ATENÇÃO — MUDA O DIAGNÓSTICO DA PURGA:** se houver QUALQUER backup anterior a **06/11/2026**, baixá-lo IMEDIATAMENTE (antes de qualquer outra coisa) e avisar o usuário/orquestrador — isso muda o diagnóstico do incidente da purga (prova de estado anterior à destruição).
5. Criar um **backup novo** clicando no botão de criar backup da aba.
6. Anotar: **data/hora UTC** e **tamanho** do backup recém-criado.
7. **Baixar o arquivo de backup** para o computador local do dono (não deixá-lo só na plataforma — a defesa é cópia FORA do alcance do sistema que apaga).
8. Anotar em `contagens-esperadas.md` a data/hora/tamanho na coluna própria e marcar o item como "aguardando execução humana" → só trocar para "conferida" DEPOIS da Parte 2.

## Parte 2 — Verificação local com sqlite3 (terminal do dono)

Pré-requisito: `sqlite3` instalado (`which sqlite3` deve devolver um caminho; no macOS já vem; no Linux `sudo apt install sqlite3`).

Substituir `CAMINHO_DO_BACKUP` pelo caminho real do arquivo baixado. Os comandos são para COLAR — nenhum deles escreve no banco (somente leitura).

### 2.1 Integridade

```bash
sqlite3 CAMINHO_DO_BACKUP "PRAGMA integrity_check;"
```

**Saída esperada:** a linha `ok`. Qualquer outra coisa (`fragmented`, mensagens de erro, linhas apontando página/célula corrompida) = backup inválido — repetir a Parte 1 e rebaixar antes de prosseguir.

### 2.2 Lista de tabelas

```bash
sqlite3 CAMINHO_DO_BACKUP "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;"
```

**Saída esperada:** uma lista de nomes de tabela, um por linha. Deve incluir as tabelas internas do PocketBase (`_collections`, `_collectionsRelations`, `_externalAuths`, `_mfas`, `_otps`, `_params`, `_tokens`, `_admin`, etc.) e uma tabela por coleção do projeto (ex.: `users`, `participants`, `companies`, `point_a`, ...). Se faltar tabela de coleção que existe no painel → backup incompleto, repetir Parte 1.

### 2.3 Contagem por coleção

Repetir o comando abaixo para cada coleção da tabela de `contagens-esperadas.md` (trocando `users` pelo nome real):

```bash
sqlite3 CAMINHO_DO_BACKUP "SELECT COUNT(*) FROM users;"
```

**Saída esperada:** um único número — a contagem de linhas da coleção no arquivo de backup. Anotar esse número na coluna "contagem no arquivo de backup" de `contagens-esperadas.md`.

Comando único alternativo (gera todas as contagens de uma vez, puxando a lista de tabelas automaticamente):

```bash
sqlite3 CAMINHO_DO_BACKUP "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE '\\_%' ESCAPE '\\' AND name NOT LIKE 'sqlite_%' ORDER BY name;" | while read t; do printf "%s: " "$t"; sqlite3 CAMINHO_DO_BACKUP "SELECT COUNT(*) FROM \"$t\";"; done
```

**Saída esperada:** uma linha `nome_da_tabela: N` para cada coleção do projeto. Colar a saída inteira no bloco de notas do dono e usar para preencher `contagens-esperadas.md`.

### 2.4 Conferência contra o painel

Para cada coleção nomeada em `contagens-esperadas.md`:

1. Ler no painel (aba da coleção) a contagem de registros exibida.
2. Comparar com o número da coluna "contagem no arquivo de backup".
3. Iguais → marcar "conferida? = sim". Diferentes → NÃO marcar conferida; registrar a diferença e repetir a Parte 1 (novo backup) antes de qualquer diagnóstico.

## Parte 3 — Preenchimento de contagens-esperadas.md

- A tabela de `contagens-esperadas.md` está entregue VAZIA de contagens, com as coleções já nomeadas nas linhas.
- Colunas: `coleção | contagem no painel | contagem no arquivo de backup | conferida?`.
- Todo item ainda não preenchido fica com a marca **"aguardando execução humana"**. Nenhuma ferramenta do agente preenche essa tabela nesta rodada (PROIBIDO declarar sucesso de item que dependa do dono).

## Rotina PERMANENTE (recomendação registrada)

Configurar backup automático no PocketBase com intervalo definido (ex.: diário) e **download mensal para FORA da plataforma** (disco local ou armazenamento pessoal do dono).

**Justificativa:** o incidente da purga mostrou que destruição pode ocorrer sem que ninguém perceba; a única defesa é cópia que exista FORA do alcance do sistema que apaga. Enquanto o backup só existir dentro da plataforma, ele está sujeito ao mesmo incidente.

Enquanto a rotina permanente não estiver ativa E a conferência da Parte 2 não tiver sido feita, vale a **Regra de NÃO AVANÇO** (ver `estado-atual.md` e topo do `schema.md`): proibido ativar AUTHZ_ENABLED, executar migração, importar dado ou realizar qualquer escrita em massa.
