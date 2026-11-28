import pb from '@/lib/pocketbase/client'

export interface BackupMeta {
  file: string
  size: number
  size_label: string
  modified: string
  sha256: string
}

/**
 * Busca os metadados do arquivo de backup (rota temporária do Bloco 0C.2b).
 */
export async function getBackupInfo(): Promise<BackupMeta> {
  const res = await pb.send('/backend/v1/backup/info', { method: 'GET' })
  return (res?.meta || {}) as BackupMeta
}

/**
 * Emite o token de uso único no backend e dispara o download do ZIP
 * autenticado (funciona no Safari: o token via GET curto, o cookie não).
 * O token expira em 5 minutos no backend.
 */
export async function startBackupDownload(): Promise<void> {
  const res = await pb.send('/backend/v1/backup/download-request', { method: 'POST' })
  const token = res?.token
  if (!token) throw new Error('Não foi possível emitir o token de download no backend.')

  const info = await getBackupInfo()
  const url = `${pb.buildURL('')}/backend/v1/backup/download?token=${encodeURIComponent(token)}`

  const a = document.createElement('a')
  a.href = url
  a.rel = 'noopener'
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)

  // Evita que a URL com token fique no histórico do Safari iOS:
  // se algo der errado, o usuário pode refazer a solicitação pelo botão.
  try {
    window.history.replaceState(window.history.state, '', window.location.pathname)
  } catch {
    // ignore
  }

  if (info && info.size > 0 && !info.sha256) {
    // Sem hash no backend: ainda assim o download segue (hash é opcional).
  }
}
