# Backup nativo do PocketBase — Acompanhamento 3R

Documento operacional. Não contém tokens nem URLs de acesso.

## 0. Mecanismo temporário de download — ATIVO, remoção pendente

> **Estado: MECANISMO TEMPORÁRIO ATIVO. Remoção pendente após confirmação do download pelo usuário.**

- Autorizado pelo usuário como mecanismo **temporário** (Bloco 0C.2b) para
  transferir o backup `pre-bloco-1-2026-11-28-v0.0.266.zip` ao iPad do Master
  pelo Safari, sem depender do painel Skip Cloud nem de credencial de
  superusuário.
- Componentes (protocolo em 3 etapas, corrigido no Bloco 0C.2c):
  - Hook backend `pocketbase/hooks/zz_temp_backup_download.js` — rotas
    `GET /backend/v1/backup/info` e `POST /backend/v1/backup/download-request`
    (sessão Master exigida via header Authorization) e `GET
    /backend/v1/backup/download` (SEM sessão: aceita somente o token de uso
    único por query string). Lista branca com UM arquivo, token de 5 min
    gravado por registro próprio em `app_settings` (chave
    `backup_download_token_<token>`, com session_id de quem emitiu —
    emissões novas não invalidam tokens anteriores), expiração automática do
    mecanismo em 2026-12-05 23:59 UTC.
  - Botão `Baixar backup do 3R` na página `/meu-perfil` (Settings), visível
    só para papel `admin`; componente `src/components/settings/BackupDownloadSection.tsx`
    e serviço `src/services/backup-download.ts` (header Authorization na
    sessão vigente; resposta de erro NUNCA vira arquivo — vira mensagem na
    tela; o ZIP chega por navegação direta `<a href>` com o token de uso
    único, pois links não enviam header — impasse real do Safari/iPad).
- Causa do 401 reportado em 0C.2b (corrigido): a rota final exigia sessão
  (`e.auth`), mas navegação de download não envia header Authorization; e
  emissões consecutivas sobrescreviam o MESMO registro de token, invalidando
  o token do 1º clique antes de ele ser usado.
- Evidências do 0C.2c (probe temporário, removido após a execução): anônimo →
  401 nas 3 rotas; papel `participante` → 403 nas 2 rotas autenticadas;
  Master (header Authorization) → info 200, download-request 200, download
  com token 200; token repetido → recusado (uso único); nenhuma negativa de
  role/sessão testada com HTTP real antes disto.
- **Não é funcionalidade permanente**: nenhum desses arquivos deve sobreviver
  à confirmação do download.
- Como remover (quando o usuário confirmar que baixou):
  1. Excluir `pocketbase/hooks/zz_temp_backup_download.js` (deploy derruba as rotas).
  2. Excluir `src/components/settings/BackupDownloadSection.tsx` e
     `src/services/backup-download.ts`.
  3. Remover o bloco `BackupDownloadSection` de `src/pages/Settings.tsx`
     (linhas ~233–234).
  4. Apagar os registros `app_settings` cuja `key` comece com
     `backup_download_token` (um por emissão, a partir de 0C.2c).
  5. Atualizar este README removendo a seção 0.

## 1. Estado

- Primeiro backup nativo gerado no Bloco 0C.2, com nome `pre-bloco-1-2026-11-28-v0.0.266.zip`.
- Gerado pela API nativa `$app.createBackup(ctx, name)`. A função exige `context.Context` como primeiro parâmetro (`context.background()`); a sondagem 0C.1 falhou por ter passado só o nome.
- Armazenamento: diretório local `pb_data/backups` da instância (S3 desabilitado). O zip não é enviado a nenhum serviço externo.
- Mecanismos temporários (crons de sondagem) foram removidos do repositório e do backend antes do encerramento; o hook de download da seção 0 segue ativo por decisão do usuário.

## 2. Como gerar um novo backup

Não há rota pública nem botão no app para GERAR backup. A geração é feita pelo painel Skip Cloud (aba de backups da instância) ou por um novo hook temporário autorizado, que deve ser removido na mesma entrega. O mecanismo da seção 0 só LÊ um backup existente.

## 3. Como baixar (somente o Master, manualmente)

### 3a. Pelo app (recomendado, mecanismo temporário ativo)

1. Entrar no app 3R com a conta Master (papel admin).
2. Abrir a página `/meu-perfil` (Configurações da Conta).
3. No cartão "Backup do 3R (temporário)", conferir nome, tamanho e data do arquivo.
4. Tocar no botão **Baixar backup do 3R**. O Safari (iPad) inicia o download do zip autenticado.

### 3b. Manualmente pelo painel Skip Cloud (alternativa)

1. Obter um token de superusuário no painel Skip Cloud. Guardá-lo em gerenciador de senhas; nunca colar em chat, issue, commit ou arquivo do repositório.
2. Listar os backups:

   ```sh
   curl -s -H "Authorization: $PB_TOKEN" "$PB_INSTANCE_URL/api/backups"
   ```

3. Baixar o arquivo pelo nome:

   ```sh
   curl -s -H "Authorization: $PB_TOKEN" -o pre-bloco-1-2026-11-28-v0.0.266.zip \
     "$PB_INSTANCE_URL/api/backups/pre-bloco-1-2026-11-28-v0.0.266.zip"
   ```

4. Calcular o hash e guardar fora da plataforma:

   ```sh
   sha256sum pre-bloco-1-2026-11-28-v0.0.266.zip
   ```

`$PB_TOKEN` e `$PB_INSTANCE_URL` são variáveis de ambiente locais do Master, definidas no terminal para a sessão, nunca gravadas em arquivo do projeto.

## 4. Como restaurar (procedimento de referência)

Restaurar sobrescreve dados. Só fazer em instância isolada, nunca na produção.

1. Subir uma instância PocketBase na mesma versão do backup (versão a registrar no painel; não capturada nesta execução).
2. Parar a instância.
3. Extrair o zip para o diretório `pb_data` da instância isolada.
4. Iniciar a instância e conferir: login de superusuário, contagens de `participants`, `companies`, `programs`, `users`, e abertura de um arquivo de storage.
5. Só considerar o backup válido após esse teste em ambiente isolado.

Restauração em produção, via endpoint de restore, não está documentada aqui: exige decisão explícita do Master e teste prévio.

## 5. Avisos

- A recuperação só é considerada válida após teste de restauração em ambiente isolado.
- O backup nativo inclui o banco e os arquivos locais de storage. Se algum dia o storage for migrado para S3, os arquivos dele precisam de backup próprio.
- Backups são guardados na própria instância; manter uma cópia fora da plataforma.

## 6. Pendências

- SHA-256, tamanho e data de criação do zip: a leitura dos metadados gravados em `app_settings` (chave `backup_probe_0c2_result`) não foi completa na sessão; confirmar pelo painel ou pela listagem da API antes de arquivar.
- Teste de autenticação do endpoint `GET /api/backups/<arquivo>`: não concluído de forma verificável nesta execução.
- Versão do PocketBase da instância: não capturada.
- Backup pré-Bloco 1 deve ser baixado e guardado pelo Master antes de qualquer migração do Bloco 1.
- Remoção do mecanismo temporário (seção 0) após o usuário confirmar o download.
