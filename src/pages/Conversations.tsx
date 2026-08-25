import { useEffect, useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
import { useRealtime } from '@/hooks/use-realtime'
import { useAuth } from '@/hooks/use-auth'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { DeleteConfirmationDialog } from '@/components/DeleteConfirmationDialog'
import { canDeleteConversation } from '@/lib/delete-permissions'
import { deleteConversation } from '@/services/conversations'
import { getPrograms } from '@/services/programs'
import { displayProgramName, isMetanoiaProgram } from '@/lib/program-utils'
import { useEducatorPrograms } from '@/hooks/use-educator-programs'
import { ListFilters } from '@/components/ListFilters'
import { Plus, Clock } from 'lucide-react'
import { format } from 'date-fns'

const formatLabels: Record<string, string> = {
  presencial: 'Presencial',
  video: 'Vídeo',
  telefone: 'Telefone',
}

function dateOnly(value?: string): string | null {
  if (!value) return null
  return value.split(' ')[0].split('T')[0]
}

export default function Conversations() {
  const { user } = useAuth()
  const educatorProgramIds = useEducatorPrograms()
  const [conversations, setConversations] = useState<any[]>([])
  const [programs, setPrograms] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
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
      const records = await pb.collection('conversations').getFullList({
        sort: '-date',
        expand: 'participant_id',
      })
      setConversations(records)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])
  useRealtime('conversations', () => loadData())

  const filtered = useMemo(() => {
    return conversations.filter((conv) => {
      const participant = conv.expand?.participant_id
      if (search && participant) {
        if (!participant.name?.toLowerCase().includes(search.toLowerCase())) return false
      }
      if (selectedProgram !== 'all' && participant) {
        if (participant.program_id !== selectedProgram) return false
      }
      if (dateFrom || dateTo) {
        const convDate = dateOnly(conv.date)
        if (!convDate) return false
        if (dateFrom && convDate < dateFrom) return false
        if (dateTo && convDate > dateTo) return false
      }
      return true
    })
  }, [conversations, search, selectedProgram, dateFrom, dateTo])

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
          <h1 className="text-3xl font-serif font-bold text-primary">Conversas</h1>
          <p className="text-muted-foreground">Histórico de conversas com participantes</p>
        </div>
        <Button asChild>
          <Link to="/conversations/new">
            <Plus className="w-4 h-4 mr-2" /> Nova Conversa
          </Link>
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
        dateLabel="Data da conversa"
      />

      <div className="grid gap-3">
        {loading ? (
          <div className="text-center py-12 text-muted-foreground">Carregando conversas...</div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground bg-stone-50 border rounded-lg border-dashed">
            Nenhuma conversa encontrada.
          </div>
        ) : (
          filtered.map((conv) => {
            const participantName = conv.expand?.participant_id?.name || 'Participante'
            return (
              <Card key={conv.id} className="p-4 hover:border-primary/50 transition-colors">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        {conv.participant_id ? (
                          <Link
                            to={`/participants/${conv.participant_id}`}
                            className="font-semibold text-lg hover:text-primary hover:underline transition-colors"
                          >
                            {participantName}
                          </Link>
                        ) : (
                          <h3 className="font-semibold text-lg">{participantName}</h3>
                        )}
                        <Badge variant="secondary" className="capitalize">
                          {formatLabels[conv.format] || conv.format}
                        </Badge>
                      </div>
                      <Button variant="ghost" size="sm" asChild className="shrink-0 text-xs h-8">
                        <Link to={`/conversations/${conv.id}/edit`}>Editar</Link>
                      </Button>
                    </div>
                    <div className="flex items-center gap-3 text-sm text-muted-foreground mt-1 flex-wrap">
                      <span className="flex items-center gap-1 font-medium text-stone-700">
                        <Clock className="w-3.5 h-3.5 text-primary" />
                        {conv.date
                          ? format(new Date(conv.date), 'dd/MM/yyyy')
                          : 'Data não definida'}
                      </span>
                      {conv.duration ? (
                        <span className="flex items-center gap-1">• {conv.duration} min</span>
                      ) : null}
                      {conv.synthesis && (
                        <span className="text-xs text-stone-500 italic truncate max-w-md hidden sm:inline">
                          — "{conv.synthesis}"
                        </span>
                      )}
                    </div>
                  </div>
                  {canDeleteConversation(user, conv, educatorProgramIds) && (
                    <DeleteConfirmationDialog
                      title="Apagar Conversa"
                      description={
                        <>
                          Tem certeza que deseja apagar a conversa de{' '}
                          <strong>{participantName}</strong>? A síntese, transcrição, notas
                          confidenciais e compromissos vinculados também serão removidos. Esta ação
                          não pode ser desfeita.
                        </>
                      }
                      onConfirm={() => deleteConversation(conv.id)}
                      onSuccessMessage="Conversa apagada com sucesso."
                    />
                  )}
                </div>
              </Card>
            )
          })
        )}
      </div>
    </div>
  )
}
