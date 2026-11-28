/**
 * ⚠ HOOK TEMPORÁRIO — OPERAÇÃO DE BACKUP pre-bloco-1 (REMOVER INTEGRALMENTE)
 *
 * Autorização estrita do usuário: verificação operacional da API nativa de
 * backups do PocketBase e geração de UM backup identificado. Restrições
 * absolutas atendidas aqui:
 *   - roda em CRON de disparo único (sem rota HTTP pública, sem front);
 *   - o token de superusuário é lido do ambiente e NUNCA logado nem retornado;
 *   - nenhuma URL com credencial é gerada (listagem via filesystem local);
 *   - NADA é excluído (nenhum backup, nenhum registro operacional).
 * Este arquivo é removido do repositório E do backend antes do commit final.
 *
 * Todo o código vive DENTRO do callback do cron (pool de VMs do runtime
 * PocketBase — declarações top-level não são visíveis nos callbacks). O
 * callback primeiro remove o próprio job (disparo único) e então executa a
 * sondagem: (1) versão do PB, (2) criação via POST /api/backups, (3) espera e
 * leitura de metadados no storage de backups, (4) listagem via GET
 * /api/backups, (5) SHA-256 do arquivo (storage local), (6) mecanismo de
 * storage de arquivos, (7) log único '[backup-probe]' em JSON sem segredos.
 */

cronAdd('backup-probe-0b1', '*/2 * * * *', function () {
  try {
    cronRemove('backup-probe-0b1')
  } catch (_) {}

  var INSTANCE_URL = ($os.getenv('PB_INSTANCE_URL') || '').replace(/\/+$/, '')
  var SUPERUSER_TOKEN = $os.getenv('PB_SUPERUSER_TOKEN') || ''
  var BACKUP_NAME = 'pre-bloco-1-2026-11-28-v0.0.263.zip'
  var findings = {}

  try {
    findings.hasInstanceUrl = INSTANCE_URL !== ''
    findings.hasSuperuserToken = SUPERUSER_TOKEN !== ''
    if (!INSTANCE_URL || !SUPERUSER_TOKEN) {
      findings.fatal = 'credenciais ausentes no ambiente (sem logar valores)'
      throw new Error(findings.fatal)
    }

    // ── 1. versão efetiva do PocketBase (header X-PocketBase-Version da API)
    try {
      var rProbe = $http.send({
        url: INSTANCE_URL + '/api/backups',
        method: 'GET',
        headers: { Authorization: SUPERUSER_TOKEN },
        timeout: 60,
      })
      findings.apiBackupsStatus = rProbe.statusCode
      try {
        findings.pbVersionHeader = rProbe.headers['x-pocketbase-version']
          ? rProbe.headers['x-pocketbase-version'][0]
          : ''
      } catch (_) {
        findings.pbVersionHeader = ''
      }
      if (rProbe.statusCode === 200) {
        findings.existingBackups = rProbe.json || []
      }
    } catch (probeErr) {
      findings.apiBackupsError = String(probeErr)
    }

    // ── 2. criação via API nativa
    try {
      var rCreate = $http.send({
        url: INSTANCE_URL + '/api/backups',
        method: 'POST',
        headers: {
          Authorization: SUPERUSER_TOKEN,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name: BACKUP_NAME }),
        timeout: 300,
      })
      findings.createStatus = rCreate.statusCode
      if (rCreate.statusCode !== 204) {
        findings.createBody = toString(rCreate.body)
      }
    } catch (cErr) {
      findings.createError = String(cErr)
    }

    // ── 3. espera conclusão e lê metadados direto do storage de backups
    //    (evita gerar qualquer URL de download com token)
    var backfs = null
    try {
      backfs = $app.newBackupsFilesystem()
      var tries = 0
      while (tries < 60) {
        var listed = backfs.list('')
        var found = null
        for (var i = 0; i < listed.length; i++) {
          if (listed[i].key === BACKUP_NAME || listed[i].key === BACKUP_NAME + '.zip') {
            found = listed[i]
          }
        }
        if (found) {
          findings.backupKey = found.key
          findings.backupModified = found.modified ? found.modified : ''
          findings.backupSize = found.size !== undefined ? found.size : null
          break
        }
        sleep(3000)
        tries++
        findings.waitedSeconds = tries * 3
      }
      if (!findings.backupKey) findings.backupNotListedAfterWait = true
    } catch (lErr) {
      findings.backupListError = String(lErr)
    } finally {
      try {
        if (backfs) backfs.close()
      } catch (_) {}
    }

    // ── 4. listagem final via API REST (prova de permissão de leitura)
    try {
      var rList = $http.send({
        url: INSTANCE_URL + '/api/backups',
        method: 'GET',
        headers: { Authorization: SUPERUSER_TOKEN },
        timeout: 60,
      })
      findings.listStatus = rList.statusCode
      if (rList.statusCode === 200) {
        findings.apiList = rList.json || []
      } else {
        findings.listBody = toString(rList.body)
      }
    } catch (lErr2) {
      findings.listError = String(lErr2)
    }

    // ── 5. hash SHA-256 do arquivo de backup (storage local apenas)
    try {
      if (findings.backupKey) {
        var dataDir = $os.getenv('PB_DATA_DIR') || 'pb_data'
        var fsRoot = $os.dirFS(dataDir + '/backups')
        var backupBytes = $os.readFile(fsRoot, findings.backupKey)
        findings.backupSha256 = $security.sha256(backupBytes)
      }
    } catch (hashErr) {
      findings.sha256Error = String(hashErr)
    }

    // ── 6. mecanismo de armazenamento de arquivos/áudios
    try {
      var s3cfg = $app.settings().s3
      findings.storageS3Enabled = s3cfg.enabled
    } catch (sErr) {
      findings.storageProbeError = String(sErr)
    }

    console.log('[backup-probe] ' + JSON.stringify(findings))
  } catch (outer) {
    console.error('[backup-probe] fatal: ' + JSON.stringify(findings))
  }
})
