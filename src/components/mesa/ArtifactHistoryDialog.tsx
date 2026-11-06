import { useState, useEffect } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Loader2, History, User, Calendar } from 'lucide-react'
import { getArtifactVersions, type EducationalArtifactRecord } from '@/services/educator-workplace'
import { formatDateBR } from '@/lib/fiscal-utils'

interface ArtifactHistoryDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  artifact: EducationalArtifactRecord | null
}

export function ArtifactHistoryDialog({
  open,
  onOpenChange,
  artifact,
}: ArtifactHistoryDialogProps) {
  const [history, setHistory] = useState<EducationalArtifactRecord[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!open || !artifact) return
    setLoading(true)
    getArtifactVersions(artifact.group_id)
      .then((records) => setHistory(records))
      .catch((err) => {
        console.error('Erro ao buscar histórico do artefato:', err)
        setHistory([artifact])
      })
      .finally(() => setLoading(false))
  }, [open, artifact])

  if (!artifact) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[650px] max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-metanoia-primary" />
            <DialogTitle className="text-xl font-serif">
              Histórico de Versões: {artifact.title}
            </DialogTitle>
          </div>
          <p className="text-xs text-muted-foreground">
            Todas as alterações são registradas em modo append-only. Nenhuma versão anterior é
            apagada.
          </p>
        </DialogHeader>

        {loading ? (
          <div className="py-8 flex justify-center items-center">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="space-y-4 py-2">
            {history.map((item) => (
              <div
                key={item.id}
                className={`p-4 rounded-lg border text-sm space-y-2 ${
                  item.is_current
                    ? 'border-metanoia-primary/40 bg-metanoia-primary/5'
                    : 'border-slate-200 bg-slate-50/50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Badge variant={item.is_current ? 'default' : 'secondary'}>
                      v{item.version} {item.is_current ? '• Atual' : ''}
                    </Badge>
                    <span className="font-medium text-slate-800">{item.title}</span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {formatDateBR(item.created)}
                    </span>
                    {item.expand?.author_id?.name && (
                      <span className="flex items-center gap-1">
                        <User className="h-3.5 w-3.5" />
                        {item.expand.author_id.name}
                      </span>
                    )}
                  </div>
                </div>

                {item.changelog && (
                  <p className="text-xs text-slate-600 italic bg-white/70 p-2 rounded border border-slate-200/60">
                    <strong>Motivo da versão:</strong> {item.changelog}
                  </p>
                )}

                {item.content && (
                  <div className="text-xs text-slate-700 whitespace-pre-wrap max-h-40 overflow-y-auto bg-white p-2.5 rounded border border-slate-100">
                    {item.content}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
