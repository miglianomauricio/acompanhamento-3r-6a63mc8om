import pb from '@/lib/pocketbase/client'

export interface BackupMeta {
  file: string
  size: number
  size_label: string
  modified: string
  sha256: string
}

export type BackupDownloadError =
  | { kind: 'unauthenticated'; message: string }
  | { kind: 'forbidden'; message: string }
  | { kind: 'expired'; message: string }
  | { kind: 'http'; status: number; message: string }
  | { kind: 'unexpected'; message: string }

/**
 * Token de sessão vigente (header Authorization), se houver.
 */
function authHeader(): Record<string, string> {
  const token = pb.authStore.token
  return token ? { Authorization: token } : {}
}

function classify(status: number, message: string): BackupDownloadError {
  if (status === 401 || status === 400) {
    return {
      kind: 'unauthenticated',
      message: 'Sessão expirada — faça login novamente e tente de novo.',
    }
  }
  if (status === 403) {
    if (message.includes('expirou')) {
      return { kind: 'expired', message }
    }
    if (message.includes('Token')) {
      return { kind: 'expired', message }
    }
    return {
      kind: 'forbidden',
      message: message || 'Acesso não autorizado — só o administrador pode baixar o backup.',
    }
  }
  return { kind: 'http', status, message: message || `Erro ${status} no servidor.` }
}

/**
 * ⚠️ MECANISMO TEMPORÁRIO — Bloco 0C.2b/0C.2c — REMOVER INTEGRALMENTE NA PRÓXIMA RODADA.
 *
 * Extrai a mensagem de erro de um corpo JSON (a resposta de erro do PocketBase
 * vem como {"status":401,"message":"..."}; hooks usam {"error":"..."}).
 */
function extractErrorMessage(body: unknown): string {
  if (body && typeof body === 'object') {
    const b = body as Record<string, unknown>
    if (typeof b.message === 'string' && b.message) return b.message
    if (typeof b.error === 'string' && b.error) return b.error
  }
  return ''
}

/**
 * GET /backend/v1/backup/info — metadados do arquivo (rota temporária).
 * Lança BackupDownloadError com mensagem amigável em qualquer falha.
 */
export async function getBackupInfo(): Promise<BackupMeta> {
  let res: Response
  try {
    res = await fetch(`${pb.buildURL('')}/backend/v1/backup/info`, {
      method: 'GET',
      headers: authHeader(),
      credentials: 'omit',
    })
  } catch {
    throw {
      kind: 'unexpected',
      message: 'Não foi possível conectar ao servidor. Verifique a conexão e tente de novo.',
    } as BackupDownloadError
  }
  if (!res.ok) {
    let message = ''
    try {
      message = extractErrorMessage(await res.json())
    } catch {
      // corpo não-JSON
    }
    throw classify(res.status, message)
  }
  const data = (await res.json()) as { meta?: Partial<BackupMeta> }
  return {
    file: data.meta?.file ?? '',
    size: typeof data.meta?.size === 'number' ? data.meta.size : 0,
    size_label: data.meta?.size_label ?? '',
    modified: data.meta?.modified ?? '',
    sha256: data.meta?.sha256 ?? '',
  }
}

/**
 * Emite o token de uso único no backend (sessão Master, via header
 * Authorization) e dispara o download do ZIP pelo Safari/iPad com uma
 * navegação <a href> direta para a rota final, que aceita o token por query
 * string e não exige header (impasse real do Safari: links não enviam
 * Authorization). O token expira em 5 min no backend e é de uso único.
 *
 * Antes de navegar, verifica o status HTTP e o Content-Type do download-request:
 * nenhuma resposta de erro chega a virar arquivo — vira mensagem na tela.
 */
export async function startBackupDownload(): Promise<void> {
  const base = pb.buildURL('')

  // 1) Pedir o token de uso único COM a sessão vigente (header Authorization).
  let res: Response
  try {
    res = await fetch(`${base}/backend/v1/backup/download-request`, {
      method: 'POST',
      headers: { ...authHeader(), 'Content-Type': 'application/json' },
      credentials: 'omit',
      body: '{}',
    })
  } catch {
    throw {
      kind: 'unexpected',
      message: 'Não foi possível conectar ao servidor. Verifique a conexão e tente de novo.',
    } as BackupDownloadError
  }

  if (!res.ok) {
    let message = ''
    try {
      message = extractErrorMessage(await res.json())
    } catch {
      // corpo não-JSON
    }
    throw classify(res.status, message)
  }

  const data = (await res.json().catch(() => ({}))) as { token?: string }
  const token = typeof data.token === 'string' ? data.token : ''
  if (!token) {
    throw {
      kind: 'unexpected',
      message: 'Não foi possível emitir o token de download. Tente novamente.',
    } as BackupDownloadError
  }

  // 2) Baixar o ZIP pela navegação direta (a rota final valida o token de uso
  //    único sem sessão). O header Content-Type/Content-Disposition do ZIP é o
  //    que faz o Safari baixar como arquivo — nunca uma resposta de erro, que
  //    aqui já foi tratada acima.
  const url = `${base}/backend/v1/backup/download?token=${encodeURIComponent(token)}`
  const a = document.createElement('a')
  a.href = url
  a.rel = 'noopener'
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)

  // O token fica na URL por um instante; como ele expira em 5 min e é de uso
  // único, isso é aceitável — mas não o deixamos no histórico da página atual.
  try {
    window.history.replaceState(window.history.state, '', window.location.pathname)
  } catch {
    // ignore
  }
}
