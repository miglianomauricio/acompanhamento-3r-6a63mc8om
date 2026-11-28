/**
 * ⚠️ MECANISMO TEMPORÁRIO — Bloco 0C.2b — REMOVER INTEGRALMENTE NA PRÓXIMA RODADA.
 *
 * Download do backup nativo `pre-bloco-1-2026-11-28-v0.0.266.zip` para o
 * dispositivo do Master, autenticado pela sessão do próprio app 3R (o
 * superusuário do PB não é acessível a ele pelo navegador/iPad).
 *
 * REMOÇÃO PENDENTE: assim que o usuário confirmar que baixou, excluir ESTE
 * arquivo, o botão 'Baixar backup do 3R' em src/pages/Settings.tsx e o
 * serviço src/services/backup-download.ts — ver docs/backup/README.md.
 *
 * PROTOCOLO EM 2 ETAPAS (sem credencial de superusuário na URL, resposta,
 * log ou frontend — o hook lê o ZIP direto do disco via $os, que roda no
 * mesmo processo do PocketBase):
 *   1) POST /backend/v1/backup/download-request  (sessão Master do app 3R)
 *      → valida papel + prazo; emite token de USO ÚNICO com expiração curta
 *        (5 min), gravado SÓ aqui no backend (app_settings) e devolve os
 *        metadados do arquivo (nome, tamanho, data, SHA-256).
 *   2) GET  /backend/v1/backup/download?token=...  (mesma sessão Master)
 *      → valida papel + prazo + token; responde o ZIP com Content-Type/
 *        Content-Disposition que fazem o Safari baixar.
 *
 * Restrições do runtime PocketBase JSVM respeitadas: sem require(), sem
 * código fora do handler, JSON de campo lido com getString + JSON.parse.
 *
 * EXPIRAÇÃO DO MECANISMO: só funciona até 2026-12-05 23:59 UTC (~7 dias).
 * Depois disso TODA a rota recusa, mesmo com sessão Master válida.
 */

routerAdd('POST', '/backend/v1/backup/download-request', function (e) {
  var TEMP_LIMIT = '2026-12-05 23:59:59.000Z' // expiração do mecanismo
  var ALLOWED_FILE = 'pre-bloco-1-2026-11-28-v0.0.266.zip'
  var ALLOWED_SIZE = 9066522
  var ALLOWED_MODIFIED = '2026-11-28 01:16:04.377Z'
  var TOKEN_TTL_MS = 5 * 60 * 1000

  var now = new Date()
  if (now.getTime() >= new Date(TEMP_LIMIT).getTime()) {
    return e.forbiddenError(
      'Este mecanismo temporário de backup expirou em 2026-12-05 e não está mais disponível.',
    )
  }

  // Autenticação + autorização administrativa, validadas AQUI no backend.
  var auth = e.auth
  if (!auth) return e.unauthorizedError('Sessão autenticada necessária.')
  if (auth.getString('role') !== 'admin') {
    return e.forbiddenError('Acesso restrito ao administrador (Master).')
  }

  // Metadados do único arquivo da lista branca (nunca servimos outro nome).
  var meta = {
    file: ALLOWED_FILE,
    size: ALLOWED_SIZE,
    size_label: '9,07 MB',
    modified: ALLOWED_MODIFIED,
    created: '2026-11-28 01:16:04 UTC',
    sha256: '',
  }

  try {
    // SHA-256 real, lendo o arquivo do disco do PocketBase (mesmo processo).
    var stat = $os.stat('pb_data/backups/' + ALLOWED_FILE)
    if (stat && !stat.isDirectory() && stat.size() > 0) {
      var bytes = $os.readFile('pb_data/backups/' + ALLOWED_FILE)
      if (bytes && bytes.length > 0) {
        meta.sha256 = $security.sha256(bytes)
        meta.size = bytes.length
      }
    }
  } catch (errStat) {
    // Sem acesso ao disco: mantém os metadados da lista branca, sha vazio.
  }

  // Token de uso único, curto, gravado SÓ no backend.
  var token = ''
  try {
    token = $security.randomString(48)
    var col = $app.findCollectionByNameOrId('app_settings')
    var rec = new Record(col)
    rec.set('key', 'backup_download_token')
    rec.set('value', JSON.stringify({ token: token, issued_at: now.toISOString() }))
    $app.save(rec)
  } catch (err) {
    return e.json(500, {
      error: 'Falha ao emitir o token: ' + (err && err.message ? err.message : String(err)),
    })
  }

  return e.json(200, { token: token, expires_in: TOKEN_TTL_MS / 1000, meta: meta })
})

routerAdd('GET', '/backend/v1/backup/download', function (e) {
  var TEMP_LIMIT = '2026-12-05 23:59:59.000Z'
  var ALLOWED_FILE = 'pre-bloco-1-2026-11-28-v0.0.266.zip'
  var TOKEN_TTL_MS = 5 * 60 * 1000

  var now = new Date()
  if (now.getTime() >= new Date(TEMP_LIMIT).getTime()) {
    return e.forbiddenError(
      'Este mecanismo temporário de backup expirou em 2026-12-05 e não está mais disponível.',
    )
  }

  var auth = e.auth
  if (!auth) return e.unauthorizedError('Sessão autenticada necessária.')
  if (auth.getString('role') !== 'admin') {
    return e.forbiddenError('Acesso restrito ao administrador (Master).')
  }

  var supplied = String(e.request.url().query().get('token') || '')
  if (!supplied) return e.badRequestError('Token ausente.')

  try {
    var rec = $app.findFirstRecordByFilter('app_settings', 'key = "backup_download_token"')
    var data = JSON.parse(rec.getString('value') || '{}')
    if (String(data.token || '') !== supplied) {
      return e.forbiddenError('Token inválido ou já utilizado.')
    }
    if (now.getTime() - new Date(data.issued_at).getTime() > TOKEN_TTL_MS) {
      return e.forbiddenError('Token expirado. Solicite o download novamente.')
    }
    // Uso único: invalida no primeiro uso.
    rec.set('value', JSON.stringify({ token: '', issued_at: data.issued_at }))
    $app.save(rec)
  } catch (err) {
    return e.forbiddenError('Token não encontrado ou expirado. Solicite o download novamente.')
  }

  // Lê o ZIP direto do disco (mesmo processo do PocketBase; sem proxy HTTP,
  // sem credencial de superusuário em nenhum lugar).
  var fullPath = 'pb_data/backups/' + ALLOWED_FILE
  try {
    var bytes = $os.readFile(fullPath)
    if (!bytes || bytes.length === 0) {
      return e.json(500, { error: 'Arquivo de backup indisponível no storage.' })
    }
    e.response.header().set('Content-Type', 'application/zip')
    e.response.header().set('Content-Disposition', 'attachment; filename="' + ALLOWED_FILE + '"')
    e.response.header().set('Content-Length', String(bytes.length))
    e.response.write(bytes)
    return
  } catch (errRead) {
    return e.json(500, {
      error:
        'Falha ao ler o backup: ' +
        (errRead && errRead.message ? errRead.message : String(errRead)),
    })
  }
})
