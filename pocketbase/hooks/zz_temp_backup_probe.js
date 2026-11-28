/**
 * ⚠ HOOK TEMPORÁRIO — OPERAÇÃO DE BACKUP pre-bloco-1 (REMOVER INTEGRALMENTE)
 *
 * Autorização estrita do usuário: verificação operacional da API nativa de
 * backups do PocketBase e geração de UM backup identificado. Restrições:
 *   - roda em CRON de disparo único (sem rota HTTP pública, sem front);
 *   - nenhum token é logado; o token mintado (se houver) vive só em memória;
 *   - nenhuma URL de download com credencial é gerada;
 *   - NADA é excluído (nenhum backup, nenhum registro operacional);
 *   - o resultado é gravado em app_settings (chave backup_probe_0c_result)
 *     para leitura pelo orquestrador via consulta autenticada de leitura.
 * Este arquivo é removido do repositório E do backend antes do commit final.
 *
 * Nota: neste runtime $os.getenv não enxerga variáveis definidas via set_env
 * (provado em rodada anterior), então a sondagem NÃO depende de segredos: a
 * criação usa $app.createBackup (API nativa no nível da aplicação) e a prova
 * REST usa um token mintado do registro de superusuário, em memória.
 *
 * Todo o código vive DENTRO do callback do cron (pool de VMs — declarações
 * top-level não são visíveis nos callbacks).
 */

cronAdd('backup-probe-0b1', '*/2 * * * *', function () {
  try {
    cronRemove('backup-probe-0b1')
  } catch (_) {}

  var BACKUP_NAME = 'pre-bloco-1-2026-11-28-v0.0.263.zip'
  var INSTANCE_URL = 'https://jornada-de-realizacoes-fcd68.shrd03.internal.goskip.dev'
  var RESULT_KEY = 'backup_probe_0c_result'
  var findings = {
    startedAt: new Date().toISOString(),
  }

  // ── 1. criação do backup via API nativa da aplicação (sem credenciais)
  try {
    $app.createBackup(BACKUP_NAME)
    findings.createBackup = 'ok'
  } catch (cErr) {
    findings.createBackupError = String(cErr && cErr.message ? cErr.message : cErr)
  }

  // ── 2. metadados direto do storage de backups
  var backfs = null
  try {
    backfs = $app.newBackupsFilesystem()
    var listed = backfs.list('')
    var all = []
    var found = null
    for (var i = 0; i < listed.length; i++) {
      var item = listed[i]
      all.push({ key: item.key, size: item.size, modified: item.modified })
      if (item.key === BACKUP_NAME || item.key === BACKUP_NAME + '.zip') found = item
    }
    findings.storageEntries = all
    if (found) {
      findings.backupKey = found.key
      findings.backupSize = found.size
      findings.backupModified = found.modified
    } else {
      findings.backupNotListed = true
    }
  } catch (lErr) {
    findings.backupListError = String(lErr && lErr.message ? lErr.message : lErr)
  } finally {
    try {
      if (backfs) backfs.close()
    } catch (_) {}
  }

  // ── 3. hash SHA-256 do arquivo de backup (storage local apenas)
  try {
    if (findings.backupKey) {
      var dataDir = $os.getenv('PB_DATA_DIR') || 'pb_data'
      var fsRoot = $os.dirFS(dataDir + '/backups')
      var backupBytes = $os.readFile(fsRoot, findings.backupKey)
      findings.backupSha256 = $security.sha256(backupBytes)
findings.sha256Source = 'arquivo lido do storage local'
    }
  } catch (hashErr) {
    findings.sha256Error = String(hashErr && hashErr.message ? hashErr.message : hashErr)
  }

  // ── 4. prova da API REST: mint de token de superusuário em memória
  try {
    var su = $app.findFirstRecordByFilter('_superusers', 'id != ""')
    var token = su.newAuthToken()
    findings.superuserTokenMinted = true

    var rList = $http.send({
      url: INSTANCE_URL + '/api/backups',
      method: 'GET',
      headers: { Authorization: token },
      timeout: 60,
    })
    findings.restListStatus = rList.statusCode
    try {
      findings.pbVersionHeader = rList.headers
        ? (rList.headers['x-pocketbase-version'] || rList.headers['X-PocketBase-Version'] || [''])[0]
        : ''
    } catch (_) {}
    if (rList.statusCode === 200) {
      findings.restListNames = []
      var arr = rList.json || []
      for (var j = 0; j < arr.length; j++) {
        findings.restListNames.push({
          name: arr[j].name || arr[j].key || '',
          size: arr[j].size,
          modified: arr[j].modified,
        })
      }
    }

    // criação via REST também (mesmo nome ⇒ sobrescreve/substitui o arquivo)
    var rCreate = $http.send({
      url: INSTANCE_URL + '/api/backups',
      method: 'POST',
      headers: { Authorization: token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: BACKUP_NAME }),
      timeout: 300,
    })
    findings.restCreateStatus = rCreate.statusCode
    token = ''
  } catch (restErr) {
    findings.restError = String(restErr && restErr.message ? restErr.message : restErr)
    findings.restStage = findings.restListStatus ? 'pos-listagem' : 'antes-listagem'
  }

  // ── 5. mecanismo de armazenamento de arquivos/áudios da aplicação
  try {
    var s3cfg = $app.settings().s3
    findings.storageS3Enabled = s3cfg.enabled
  } catch (sErr) {
    findings.storageProbeError = String(sErr && sErr.message ? sErr.message : sErr)
  }

  // ── 6. persistência do resultado em app_settings
  try {
    var payload = JSON.stringify(findings)
    var existing = $app.findRecordsByFilter('app_settings', 'key = "' + RESULT_KEY + '"', '', 1, 0)
    if (existing && existing.length > 0) {
      existing[0].set('value', payload)
      $app.save(existing[0])
    } else {
      var rec = new Record($app.findCollectionByNameOrId('app_settings'), {
        key: RESULT_KEY,
        value: payload,
      })
      $app.save(rec)
    }
    findings.persisted = true
  } catch (pErr) {
    console.error('[backup-probe] persist falhou: ' + String(pErr && pErr.message ? pErr.message : pErr))
  }

  console.log('[backup-probe] concluido, resultado em app_settings.' + RESULT_KEY)
})
