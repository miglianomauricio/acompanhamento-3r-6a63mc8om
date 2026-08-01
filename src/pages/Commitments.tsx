import { useEffect, useState } from 'react'
import { useAuth } from '@/hooks/use-auth'
import { useRealtime } from '@/hooks/use-realtime'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Plus, Calendar, Clock, User } from 'lucide-react'
import { format } from 'date-fns'
import { CommitmentFormDialog } from '@/components/CommitmentFormDialog'
import { CalendarExport } from '@/components/CalendarExport'
import { DeleteConfirmationDialog } from '@/components/DeleteConfirmationDialog'
import { getCommitments, deleteCommitment } from '@/services/commitments'
import { getParticipants } from '@/services/participants'
import { canDeleteCommitment } from '@/lib/delete-permissions'
import { useEducatorPrograms } from '@/hooks/use-educator-programs'

const statusColors: Record<string, string> = {
  agendado: 'bg-amber-100 text-amber-700',
  cancelado: 'bg-stone-100 text-stone-500',
  realizado: 'bg-green-100 text-green-700',
}

export default function Commitments() {
  const { user } = useAuth()
  const educatorProgramIds = useEducatorPrograms()
  const [commitments, setCommitments] = useState<any[]>([])
  const [participants, setParticipants] = useState<any[]>([])
  const [dialogOpen, setDialogOpen] = useState(false)

  const loadData = async () => {
    try {
      const participantFilter = user?.role === 'educador' ? `educador_id = "${user.id}"` : ''
      const parts = await getParticipants(participantFilter)
      setParticipants(parts)

      const partIds = new Set(parts.map((p) => p.id))
      const comms = await getCommitments()
      const filtered = comms
        .filter((c) => partIds.has(c.participant_id))
        .sort((a, b) => {
          if (!a.deadline) return 1
          if (!b.deadline) return -1
          return new Date(a.deadline).getTime() - new Date(b.deadline).getTime()
        })
      setCommitments(filtered)
    } catch (e) {
      console.error(e)
    }
  }

  useEffect(() => {
    loadData()
  }, [user?.id])
  useRealtime('commitments', () => loadData())
  useRealtime('participants', () => loadData())

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-serif font-bold text-primary">Compromissos</h1>
          <p className="text-muted-foreground">Agende e acompanhe reuniões com participantes</p>
        </div>
        <Button onClick={() => setDialogOpen(true)}>
          <Plus className="w-4 h-4 mr-2" /> Novo Compromisso
        </Button>
      </div>

      <div className="grid gap-3">
        {commitments.map((c) => {
          const deadline = c.deadline ? new Date(c.deadline) : null
          const participantName = c.expand?.participant_id?.name || 'Participante'
          return (
            <Card key={c.id} className="p-4">
              <CardContent className="p-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-semibold text-lg">{c.description}</h3>
                    <Badge
                      variant="secondary"
                      className={statusColors[c.status] || statusColors.agendado}
                    >
                      {c.status}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-3 text-sm text-muted-foreground flex-wrap">
                    <span className="flex items-center gap-1">
                      <User className="w-3 h-3" /> {participantName}
                    </span>
                    {deadline && (
                      <>
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" /> {format(deadline, 'dd/MM/yyyy')}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {format(deadline, 'HH:mm')}
                        </span>
                      </>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {deadline && (
                    <CalendarExport
                      title={`${c.description} — ${participantName}`}
                      description={`Reunião com ${participantName}: ${c.description}`}
                      startDate={deadline}
                    />
                  )}
                  {canDeleteCommitment(user, c, educatorProgramIds) && (
                    <DeleteConfirmationDialog
                      title="Excluir Compromisso"
                      description={
                        <>
                          Tem certeza que deseja excluir o compromisso{' '}
                          <strong>{c.description}</strong>? Esta ação não pode ser desfeita.
                        </>
                      }
                      onConfirm={() => deleteCommitment(c.id)}
                      onSuccessMessage="Compromisso excluído com sucesso."
                    />
                  )}
                </div>
              </CardContent>
            </Card>
          )
        })}
        {commitments.length === 0 && (
          <div className="text-center py-12 text-muted-foreground bg-stone-50 border rounded-lg border-dashed">
            Nenhum compromisso agendado.
          </div>
        )}
      </div>

      <CommitmentFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        participants={participants}
        onCreated={loadData}
      />
    </div>
  )
}
