import React, { useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { History, Clock, ArrowRight, RotateCcw } from 'lucide-react'
import type { CadernoRevision } from '@/services/caderno-trabalho'

interface CadernoHistoryDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  revisions: CadernoRevision[]
  onRestoreSnapshot: (snapshot: CadernoRevision['snapshot']) => void
}

export function CadernoHistoryDialog({
  open,
  onOpenChange,
  revisions,
  onRestoreSnapshot,
}: CadernoHistoryDialogProps) {
  const [selectedRev, setSelectedRev] = useState<CadernoRevision | null>(
    revisions.length > 0 ? revisions[0] : null,
  )

  React.useEffect(() => {
    if (revisions.length > 0 && !selectedRev) {
      setSelectedRev(revisions[0])
    }
  }, [revisions, selectedRev])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[720px] max-h-[85vh] flex flex-col p-0">
        <DialogHeader className="p-4 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <History className="h-4 w-4" />
            </div>
            <div>
              <DialogTitle className="text-base font-serif">
                Histórico de Revisões e Salvamentos
              </DialogTitle>
              <p className="text-xs text-muted-foreground">
                Revisões salvas automaticamente e manualmente sem perda de conteúdo.
              </p>
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-hidden grid grid-cols-1 md:grid-cols-5 divide-y md:divide-y-0 md:divide-x divide-slate-100">
          {/* Lista de Versões */}
          <div className="md:col-span-2 overflow-y-auto max-h-[60vh] p-2 space-y-1">
            {revisions.length === 0 ? (
              <p className="text-xs text-muted-foreground p-3 text-center">
                Nenhuma revisão anterior registrada neste caderno.
              </p>
            ) : (
              revisions.map((rev, idx) => {
                const isSelected = selectedRev === rev
                const dateStr = new Date(rev.timestamp).toLocaleString('pt-BR', {
                  day: '2-digit',
                  month: '2-digit',
                  hour: '2-digit',
                  minute: '2-digit',
                })
                return (
                  <button
                    key={`${rev.timestamp}-${idx}`}
                    type="button"
                    onClick={() => setSelectedRev(rev)}
                    className={`w-full text-left rounded-md p-2 text-xs transition-colors ${
                      isSelected
                        ? 'bg-amber-50 text-amber-900 border border-amber-200'
                        : 'hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between font-medium">
                      <span>{dateStr}</span>
                      <Badge variant="outline" className="text-[9px] px-1 py-0 h-4">
                        {rev.status || 'rascunho'}
                      </Badge>
                    </div>
                    <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                      {rev.authorName ? `${rev.authorName} · ` : ''}
                      {rev.summary || 'Salvamento'}
                    </p>
                  </button>
                )
              })
            )}
          </div>

          {/* Visualização da Revisão Selecionada */}
          <div className="md:col-span-3 overflow-y-auto max-h-[60vh] p-4 space-y-3 text-xs">
            {selectedRev ? (
              <>
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <div>
                    <span className="text-[11px] text-muted-foreground block">
                      Registrado em: {new Date(selectedRev.timestamp).toLocaleString('pt-BR')}
                    </span>
                    <span className="font-semibold text-slate-800 text-sm">
                      {selectedRev.snapshot.title || 'Sem título'}
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1.5 text-xs text-amber-900 border-amber-200 bg-amber-50/70 hover:bg-amber-100"
                    onClick={() => {
                      if (
                        window.confirm(
                          'Deseja restaurar este snapshot para o editor atual? O rascunho em tela será preenchido com estes dados.',
                        )
                      ) {
                        onRestoreSnapshot(selectedRev.snapshot)
                        onOpenChange(false)
                      }
                    }}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Restaurar no editor
                  </Button>
                </div>

                <div className="space-y-2">
                  {selectedRev.snapshot.educational_intention && (
                    <div className="rounded bg-slate-50 p-2 border border-slate-100">
                      <span className="font-semibold text-slate-700 block text-[11px]">
                        Intenção Educativa:
                      </span>
                      <p className="text-slate-600 whitespace-pre-wrap mt-0.5">
                        {selectedRev.snapshot.educational_intention}
                      </p>
                    </div>
                  )}

                  {selectedRev.snapshot.planned_questions && (
                    <div className="rounded bg-slate-50 p-2 border border-slate-100">
                      <span className="font-semibold text-slate-700 block text-[11px]">
                        Perguntas a Explorar:
                      </span>
                      <p className="text-slate-600 whitespace-pre-wrap mt-0.5">
                        {selectedRev.snapshot.planned_questions}
                      </p>
                    </div>
                  )}

                  {selectedRev.snapshot.what_happened && (
                    <div className="rounded bg-slate-50 p-2 border border-slate-100">
                      <span className="font-semibold text-slate-700 block text-[11px]">
                        O que aconteceu (Interagir):
                      </span>
                      <p className="text-slate-600 whitespace-pre-wrap mt-0.5">
                        {selectedRev.snapshot.what_happened}
                      </p>
                    </div>
                  )}

                  {selectedRev.snapshot.recognitions_learnings && (
                    <div className="rounded bg-slate-50 p-2 border border-slate-100">
                      <span className="font-semibold text-slate-700 block text-[11px]">
                        Aprendizagens / Hipóteses (Reconhecer):
                      </span>
                      <p className="text-slate-600 whitespace-pre-wrap mt-0.5">
                        {selectedRev.snapshot.recognitions_learnings}
                      </p>
                    </div>
                  )}

                  {selectedRev.snapshot.next_movements && (
                    <div className="rounded bg-slate-50 p-2 border border-slate-100">
                      <span className="font-semibold text-slate-700 block text-[11px]">
                        Próximos Movimentos (Cultivar):
                      </span>
                      <p className="text-slate-600 whitespace-pre-wrap mt-0.5">
                        {selectedRev.snapshot.next_movements}
                      </p>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <p className="text-xs text-muted-foreground p-4 text-center">
                Selecione uma revisão ao lado para inspecionar.
              </p>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
