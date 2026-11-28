import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Loader2, Download, DatabaseBackup } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { getBackupInfo, startBackupDownload, type BackupMeta } from '@/services/backup-download'

/**
 * ⚠️ MECANISMO TEMPORÁRIO — Bloco 0C.2b — REMOVER INTEGRALMENTE NA PRÓXIMA RODADA.
 *
 * Botão "Baixar backup do 3R", exclusivo da conta Master (papel admin),
 * visível apenas nesta página de configurações. Quando o usuário confirmar
 * o download, remover ESTE arquivo, a chamada em src/pages/Settings.tsx e o
 * serviço src/services/backup-download.ts (ver docs/backup/README.md).
 */
export function BackupDownloadSection() {
  const { toast } = useToast()
  const [meta, setMeta] = useState<BackupMeta | null>(null)
  const [loadingInfo, setLoadingInfo] = useState(true)
  const [starting, setStarting] = useState(false)

  useEffect(() => {
    let alive = true
    getBackupInfo()
      .then((m) => {
        if (alive) setMeta(m)
      })
      .catch(() => {
        if (alive) setMeta(null)
      })
      .finally(() => {
        if (alive) setLoadingInfo(false)
      })
    return () => {
      alive = false
    }
  }, [])

  const handleDownload = async () => {
    setStarting(true)
    try {
      await startBackupDownload()
      toast({ description: 'Download do backup iniciado.' })
    } catch {
      toast({
        description: 'Não foi possível iniciar o download. Faça login novamente e tente de novo.',
        variant: 'destructive',
      })
    } finally {
      setStarting(false)
    }
  }

  const available = !!meta && meta.size > 0

  return (
    <Card className="border-amber-500/30 bg-amber-500/5">
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <DatabaseBackup className="w-5 h-5 text-amber-600" />
          Backup do Sistema (temporário)
        </CardTitle>
        <CardDescription>
          Mecanismo temporário para o Master baixar o primeiro backup do 3R antes do Bloco 1. Expira
          automaticamente em 05/12/2026.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {loadingInfo ? (
          <p className="text-sm text-muted-foreground flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            Carregando metadados do backup...
          </p>
        ) : available ? (
          <div className="text-sm space-y-1">
            <p>
              <span className="font-medium">Arquivo:</span> {meta!.file}
            </p>
            <p>
              <span className="font-medium">Tamanho:</span>{' '}
              {meta!.size_label || `${meta!.size} bytes`}
            </p>
            <p>
              <span className="font-medium">Última modificação:</span> {meta!.modified || '—'}
            </p>
            <p className="break-all">
              <span className="font-medium">SHA-256:</span>{' '}
              {meta!.sha256 ? (
                <span className="font-mono text-xs">{meta!.sha256}</span>
              ) : (
                'indisponível'
              )}
            </p>
          </div>
        ) : (
          <p className="text-sm text-destructive">
            O arquivo de backup não está disponível no storage neste momento.
          </p>
        )}

        <Button onClick={handleDownload} disabled={starting || !available}>
          {starting ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Download className="w-4 h-4 mr-2" />
          )}
          Baixar backup do 3R
        </Button>
      </CardContent>
    </Card>
  )
}
