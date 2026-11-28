/**
 * ⚠️ MECANISMO TEMPORÁRIO — Bloco 0C.2b/0C.2c — REMOVER INTEGRALMENTE NA PRÓXIMA RODADA.
 *
 * Download do backup nativo `pre-bloco-1-2026-11-28-v0.0.266.zip` para o
 * dispositivo do Master, autenticado pela sessão do próprio app 3R (o
 * superusuário do PB não é acessível a ele pelo navegador/iPad).
 *
 * REMOÇÃO PENDENTE: assim que o usuário confirmar que baixou, excluir ESTE
 * arquivo, o componente src/components/settings/BackupDownloadSection.tsx e o
 * serviço src/services/backup-download.ts — ver docs/backup/README.md.
 *
 * PROTOCOLO EM 3 ETAPAS (sem credencial de superusuário na URL, resposta,
 * log ou frontend):
 *   1) GET  /backend/v1/backup/info              (sessão Master do app 3R)
 *      → valida papel + prazo; devolve os metadados do arquivo
 *        (nome, tamanho, data de modificação).
 *   2) POST /backend/v1/backup/download-request  (SESSÃO MASTER EXIGIDA)
 *      → valida papel + prazo; emite token de USO ÚNICO com expiração curta
 *        (5 min), gravado SÓ aqui no backend (app_settings), VINCULADO ao
 *        id da sessão que o pediu (auditoria: só a sessão Master consegue
 *        emitir; o token nunca carrega o token de sessão).
 *   3) GET  /backend/v1/backup/download?token=...  (SEM SESSÃO EXIGIDA)
 *      → valida SOMENTE o token de uso único (existência, prazo, uso único).
 *      A rota final não exige Authorization: é o impasse real do Safari/iPad
 *      (navegação direta não envia header). Quem obtém um token válido foi
 *      obrigatoriamente autenticado como Master na etapa 2.
 *
 * Bloco 0C.2c (correção do 401): a etapa 2 passou a gravar o token em
 * registro PRÓPRIO (key = backup_download_token_<token>) em vez de sobrescrever
 * um registro único — dois cliques seguidos sobrescreviam o 1º token, e a
 * navegação do 1º clique chegava com token inválido → "Sessão autenticada
 * necessária." A etapa 3 deixou de exigir e.auth (header Authorization não
 * existe em navegação direta de download).
 *
 * Restrições do runtime PocketBase JSVM respeitadas: sem require(), sem
 * código fora do handler.
 *
 * EXPIRAÇÃO DO MECANISMO: só funciona até 2026-12-05 23:59 UTC. Depois disso
 * TODA a rota recusa, mesmo com sessão Master válida.
 */

routerAdd('GET', '/backend/v1/backup/info', function (e) {
  var TEMP_LIMIT = '2026-12-05 23:59:59.000Z' // expiração do mecanismo
  var ALLOWED_FILE = 'pre-bloco-1-2026-11-28-v0.0.266.zip'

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
    size: 0,
    size_label: '',
    modified: '',
    sha256: '',
  }

  try {
    var stat = $os.stat('pb_data/backups/' + ALLOWED_FILE)
    if (stat && !stat.isDir()) {
      meta.size = stat.size()
      meta.size_label = (stat.size() / 1024 / 1024).toFixed(2) + ' MB'
      meta.modified = stat.modTime ? String(stat.modTime()) : ''
    }
  } catch (errStat) {
    // Arquivo ausente no disco: devolve metadados zerados para o frontend
    // mostrar que o backup não está disponível no storage.
  }

  return e.json(200, { meta: meta })
})

routerAdd('POST', '/backend/v1/backup/download-request', function (e) {
  var TEMP_LIMIT = '2026-12-05 23:59:59.000Z' // expiração do mecanismo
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

  // Token de uso único, curto, gravado SÓ no backend, em registro PRÓPRIO
  // (novas emissões não invalidam tokens anteriores dentro do prazo).
  var token = ''
  try {
    token = $security.randomString(48)
    var col = $app.findCollectionByNameOrId('app_settings')
    var rec = new Record(col)
    rec.set('key', 'backup_download_token_' + token)
    rec.set(
      'value',
      JSON.stringify({
        session_id: auth.id,
        issued_at: now.toISOString(),
      }),
    )
    $app.save(rec)
  } catch (err) {
    return e.json(500, {
      error: 'Falha ao emitir o token: ' + (err && err.message ? err.message : String(err)),
    })
  }

  return e.json(200, { token: token, expires_in: TOKEN_TTL_MS / 1000 })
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

  // Sem sessão exigida aqui (navegação direta de download não envia header):
  // o gate é o token de uso único emitido na etapa 2, que só a sessão Master
  // consegue obter.
  var supplied = String(e.request.url.query().get('token') || '')
  if (!supplied) {
    return e.unauthorizedError('Token de download ausente. Solicite o download pelo botão.')
  }
  // Formato estrito: o token vai para um filtro, então nunca aceitar nada
  // que não seja o formato emitido (evita injeção no filtro).
  if (!/^[A-Za-z0-9]{40,64}$/.test(supplied)) {
    return e.forbiddenError('Token inválido. Solicite o download novamente.')
  }

  var issuedAt = 0
  try {
    var rec = $app.findFirstRecordByFilter(
      'app_settings',
      'key = "backup_download_token_' + supplied + '"',
    )
    var data = JSON.parse(rec.getString('value') || '{}')
    issuedAt = new Date(String(data.issued_at || '')).getTime()
    if (!isFinite(issuedAt)) {
      return e.forbiddenError('Token inválido. Solicite o download novamente.')
    }
    if (now.getTime() - issuedAt > TOKEN_TTL_MS) {
      // Uso único, expirado: remove o registro e recusa.
      $app.delete(rec)
      return e.forbiddenError('Token expirado. Solicite o download novamente.')
    }
    // Uso único: apaga o registro no primeiro uso.
    $app.delete(rec)
  } catch (err) {
    return e.forbiddenError('Token inválido ou já utilizado. Solicite o download novamente.')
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
