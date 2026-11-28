# Backup nativo do PocketBase — Acompanhamento 3R

Documento operacional. Não contém tokens nem URLs de acesso.

## 1. Estado

- Primeiro backup nativo gerado no Bloco 0C.2, com nome `pre-bloco-1-2026-11-28-v0.0.266.zip`.
- Gerado pela API nativa `$app.createBackup(ctx, name)`. A função exige `context.Context` como primeiro parâmetro (`context.background()`); a sondagem 0C.1 falhou por ter passado só o nome.
- Armazenamento: diretório local `pb_data/backups` da instância (S3 desabilitado). O zip não é enviado a nenhum serviço externo.
- Mecanismos temporários (hooks `zz_temp_*` e crons de sondagem) foram removidos do repositório e do backend antes do encerramento.

## 2. Como gerar um novo backup

Não há rota pública nem botão no app. A geração é feita pelo painel Skip Cloud (aba de backups da instância) ou por um novo hook temporário autorizado, que deve ser removido na mesma entrega.

## 3. Como baixar (somente o Master, manualmente)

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

Status do teste do endpoint de download: não verificado de forma conclusiva nesta execução (ver seção 6).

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
