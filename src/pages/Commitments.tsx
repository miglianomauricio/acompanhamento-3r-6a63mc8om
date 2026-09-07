import { useEffect, useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/hooks/use-auth'
import { useRealtime } from '@/hooks/use-realtime'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Plus, Calendar, Clock, User, Pencil, MessageSquare } from 'lucide-react'
import { format } from 'date-fns'
import { CommitmentFormDialog } from '@/components/CommitmentFormDialog'
import { CalendarExport } from '@/components/CalendarExport'
import { DeleteConfirmationDialog } from '@/components/DeleteConfirmationDialog'
import { getCommitments, deleteCommitment } from '@/services/commitments'
import { getParticipants } from '@/services/participants'
import pb from '@/lib/pocketbase/client'
import { getPrograms } from '@/services/programs'
import { canDeleteCommitment } from '@/lib/delete-permissions'
import { useEducatorPrograms } from '@/hooks/use-educator-programs'
import { displayProgramName, isMetanoiaProgram } from '@/lib/program-utils'
import { ListFilters } from '@/components/ListFilters'

const statusColors: Record<string, string> = {
  agendado: 'bg-metanoia-orange-100 text-metanoia-orange-700',
  cancelado: 'bg-stone-100 text-stone-500',
  realizado: 'bg-metanoia-green-100 text-metanoia-green-800',
}

function dateOnly(value?: string): string | null {
  if (!value) return null
  return value.split(' ')[0].split('T')[0]
}

export default function Commitments() {
  const { user } = useAuth()
  const educatorProgramIds = useEducatorPrograms()
  const [commitments, setCommitments] = useState<any[]>([])
  const [futureConversations, setFutureConversations] = useState<any[]>([])
  const [participants, setParticipants] = useState<any[]>([])
  const [programs, setPrograms] = useState<any[]>([])
  const [dialogOpen, setDialogOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [selectedProgram, setSelectedProgram] = useState('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  useEffect(() => {
    getPrograms()
      .then((progs) => setPrograms(progs.filter((p) => isMetanoiaProgram(p.name))))
      .catch(() => {})
  }, [])

  const loadData = async () => {
    try {
      const parts = await getParticipants()
      setParticipants(parts)
      const comms = await getCommitments()
      setCommitments(comms)

      // Conversas com status agendada (Conversa futura)
      const convs = await pb.collection('conversations').getFullList({
        filter: `status = "agendada"`,
        expand: 'participant_id,program_id',
        sort: 'future_date,date',
      })
      setFutureConversations(convs)
    } catch (e) {
      console.error(e)
    }
  }

  useEffect(() => {
    loadData()
  }, [user?.id])
  useRealtime('commitments', () => loadData())
  useRealtime('conversations', () => loadData())
  useRealtime('participants', () => loadData())

  const filtered = useMemo(() => {
    return commitments
      .filter((c) => {
        const participant = c.expand?.participant_id
        if (search && participant) {
          if (!participant.name?.toLowerCase().includes(search.toLowerCase())) return false
        }
        if (selectedProgram !== 'all' && participant) {
          if (participant.program_id !== selectedProgram) return false
        }
        if (dateFrom || dateTo) {
          const deadline = dateOnly(c.deadline) || dateOnly(c.created)
          if (!deadline) return false
          if (dateFrom && deadline < dateFrom) return false
          if (dateTo && deadline > dateTo) return false
        }
        return true
      })
      .sort((a, b) => {
        if (!a.deadline) return 1
        if (!b.deadline) return -1
        return new Date(a.deadline).getTime() - new Date(b.deadline).getTime()
      })
  }, [commitments, search, selectedProgram, dateFrom, dateTo])

  const filteredFutureConversations = useMemo(() => {
    return futureConversations
      .filter((conv) => {
        const participant = conv.expand?.participant_id
        if (search && participant) {
          if (!participant.name?.toLowerCase().includes(search.toLowerCase())) return false
        }
        if (selectedProgram !== 'all' && participant) {
          if (participant.program_id !== selectedProgram) return false
        }
        const targetDate = dateOnly(conv.future_date) || dateOnly(conv.date)
        if (dateFrom || dateTo) {
          if (!targetDate) return false
          if (dateFrom && targetDate < dateFrom) return false
          if (dateTo && targetDate > dateTo) return false
        }
        return true
      })
      .sort((a, b) => {
        const dateA = a.future_date || a.date || ''
        const dateB = b.future_date || b.date || ''
        if (!dateA) return 1
        if (!dateB) return -1
        return new Date(dateA).getTime() - new Date(dateB).getTime()
      })
  }, [futureConversations, search, selectedProgram, dateFrom, dateTo])

  const handleClear = () => {
    setSearch('')
    setSelectedProgram('all')
    setDateFrom('')
    setDateTo('')
  }

  const programOptions = programs.map((p) => ({ id: p.id, name: displayProgramName(p.name) }))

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

      <ListFilters
        search={search}
        onSearchChange={setSearch}
        programs={programOptions}
        selectedProgram={selectedProgram}
        onProgramChange={setSelectedProgram}
        dateFrom={dateFrom}
        dateTo={dateTo}
        onDateFromChange={setDateFrom}
        onDateToChange={setDateTo}
        onClear={handleClear}
        searchPlaceholder="Buscar por participante..."
        dateLabel="Prazo"
      />

      <div className="space-y-6">
        {/* Seção Conversas Futuras */}
        {filteredFutureConversations.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-lg font-serif font-semibold text-stone-900 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-metanoia-orange-600" />
              Conversas Futuras Agendadas ({filteredFutureConversations.length})
            </h2>
            <div className="grid gap-3">
              {filteredFutureConversations.map((conv) => {
                const participant = conv.expand?.participant_id
                const participantName = participant?.name || 'Cliente'
                const rawDate = conv.future_date || conv.date
                const convDate = rawDate ? new Date(rawDate) : null
                const titleText = `Conversa — ${participantName}`
                const descriptionText =
                  conv.confidential_notes || `Conversa futura com ${participantName}`

                return (
                  <Card
                    key={`conv-${conv.id}`}
                    className="p-4 border-metanoia-orange-200 bg-amber-50/30 hover:border-metanoia-orange-400 hover:shadow-sm transition-all"
                  >
                    <CardContent className="p-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Link
                            to={`/conversations/${conv.id}/edit`}
                            className="font-semibold text-lg text-stone-900 hover:text-primary underline-offset-2 hover:underline inline-flex items-center gap-1.5"
                          >
                            <MessageSquare className="w-4 h-4 text-metanoia-orange-600" />
                            {titleText}
                          </Link>
                          <Badge
                            variant="outline"
                            className="text-xs font-semibold border-amber-300 bg-amber-100 text-amber-900"
                          >
                            Conversa futura
                          </Badge>
                        </div>

                        <div className="flex items-center gap-3 text-sm text-muted-foreground flex-wrap">
                          <span className="flex items-center gap-1 text-stone-700 font-medium">
                            <User className="w-3.5 h-3.5 text-primary" /> {participantName}
                          </span>
                          {convDate && (
                            <span className="flex items-center gap-1 text-amber-900 font-semibold bg-amber-100/70 px-2 py-0.5 rounded">
                              <Calendar className="w-3.5 h-3.5 text-metanoia-orange-600" /> Data
                              futura: {format(convDate, 'dd/MM/yyyy')}
                            </span>
                          )}
                        </div>

                        {conv.confidential_notes && (
                          <p className="text-xs text-stone-600 line-clamp-2 italic bg-white/70 p-2 rounded border border-amber-100 mt-1 max-w-2xl">
                            Anotações: "{conv.confidential_notes}"
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0 flex-wrap">
                        <Button variant="outline" size="sm" asChild>
                          <Link to={`/conversations/${conv.id}/edit`}>
                            <Pencil className="w-3.5 h-3.5 mr-1" /> Abrir Registro
                          </Link>
                        </Button>
                        {convDate && (
                          <CalendarExport
                            title={titleText}
                            description={descriptionText}
                            startDate={convDate}
                            durationMinutes={conv.duration || 60}
                          />
                        )}
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          </div>
        )}

        {/* Seção Outros Compromissos */}
        <div className="space-y-3">
          {filteredFutureConversations.length > 0 && (
            <h2 className="text-lg font-serif font-semibold text-stone-900 flex items-center gap-2">
              Outros Compromissos ({filtered.length})
            </h2>
          )}
          <div className="grid gap-3">
            {filtered.map((c) => {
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
            {filtered.length === 0 && filteredFutureConversations.length === 0 && (
              <div className="text-center py-12 text-muted-foreground bg-stone-50 border rounded-lg border-dashed">
                Nenhum compromisso encontrado.
              </div>
            )}
          </div>
        </div>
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
