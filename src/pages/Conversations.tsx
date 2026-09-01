import { useEffect, useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
import { useRealtime } from '@/hooks/use-realtime'
import { useAuth } from '@/hooks/use-auth'
import { useEducatorPrograms } from '@/hooks/use-educator-programs'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { getPrograms } from '@/services/programs'
import { displayProgramName, isMetanoiaProgram } from '@/lib/program-utils'
import { ParticipantAvatar } from '@/components/ParticipantAvatar'
import { ProgramName } from '@/components/ProgramName'
import { ListFilters } from '@/components/ListFilters'
import { Plus, ChevronRight, MessageCircle, Clock, Calendar, Sparkles } from 'lucide-react'
import { format } from 'date-fns'

interface ParticipantWithDiaryInfo {
  id: string
  name: string
  role?: string
  company?: string
  avatar?: string
  program_id?: string
  status?: string
  expand?: any
  totalConversations: number
  scheduledCount: number
  completedCount: number
  lastConversationDate?: string | null
  nextScheduledDate?: string | null
}

export default function Conversations() {
  const { user } = useAuth()
  const educatorProgramIds = useEducatorPrograms()
  const [participants, setParticipants] = useState<ParticipantWithDiaryInfo[]>([])
  const [programs, setPrograms] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [selectedProgram, setSelectedProgram] = useState('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'realizadas' | 'agendadas'>('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  useEffect(() => {
    getPrograms()
      .then((progs) => setPrograms(progs.filter((p) => isMetanoiaProgram(p.name))))
      .catch(() => {})
  }, [])

  const loadData = async () => {
    try {
      // 1. Fetch all participants in alphabetical order
      let participantFilter = ''
      if (user?.role === 'educador') {
        if (educatorProgramIds.length === 0) {
          // If educator is not assigned to any program, they have no participants in conversations
          setParticipants([])
          setLoading(false)
          return
        }
        participantFilter = educatorProgramIds.map((pId) => `program_id = "${pId}"`).join(' || ')
      }

      const parts = await pb.collection('participants').getFullList({
        sort: 'name',
        filter: participantFilter,
        expand: 'program_id,educador_id',
      })

      // 2. Fetch conversations to aggregate count & last conversation date per participant
      const allConvs = await pb.collection('conversations').getFullList({
        sort: '-date,-created',
      })

      const convsByParticipant: Record<string, any[]> = {}
      allConvs.forEach((c) => {
        if (!convsByParticipant[c.participant_id]) {
          convsByParticipant[c.participant_id] = []
        }
        convsByParticipant[c.participant_id].push(c)
      })

      const enriched: ParticipantWithDiaryInfo[] = parts.map((p) => {
        const userConvs = convsByParticipant[p.id] || []
        const scheduledConvs = userConvs.filter((c) => c.status === 'agendada')
        const completedConvs = userConvs.filter((c) => c.status !== 'agendada')
        const lastCompleted = completedConvs[0]
        const nextScheduled = scheduledConvs.sort(
          (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
        )[0]

        return {
          id: p.id,
          name: p.name,
          role: p.role,
          company: p.company,
          avatar: p.avatar,
          program_id: p.program_id,
          status: p.status,
          expand: p.expand,
          totalConversations: userConvs.length,
          scheduledCount: scheduledConvs.length,
          completedCount: completedConvs.length,
          lastConversationDate: lastCompleted?.date || userConvs[0]?.date || null,
          nextScheduledDate: nextScheduled?.date || null,
        }
      })

      setParticipants(enriched)
    } catch (e) {
      console.error('Error loading conversations participant list', e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [user?.id, user?.role, educatorProgramIds.join(',')])

  useRealtime('conversations', () => loadData())
  useRealtime('participants', () => loadData())

  const filtered = useMemo(() => {
    return participants.filter((p) => {
      if (statusFilter === 'realizadas' && p.completedCount === 0) return false
      if (statusFilter === 'agendadas' && p.scheduledCount === 0) return false

      if (search) {
        const matchName = p.name?.toLowerCase().includes(search.toLowerCase())
        const matchCompany = p.company?.toLowerCase().includes(search.toLowerCase())
        if (!matchName && !matchCompany) return false
      }
      if (selectedProgram !== 'all') {
        if (p.program_id !== selectedProgram) return false
      }
      if (dateFrom || dateTo) {
        const compareDate =
          statusFilter === 'agendadas' ? p.nextScheduledDate : p.lastConversationDate
        if (!compareDate) return false
        const dateStr = compareDate.split('T')[0]
        if (dateFrom && dateStr < dateFrom) return false
        if (dateTo && dateStr > dateTo) return false
      }
      return true
    })
  }, [participants, search, selectedProgram, statusFilter, dateFrom, dateTo])

  const handleClear = () => {
    setSearch('')
    setSelectedProgram('all')
    setDateFrom('')
    setDateTo('')
  }

  const programOptions = useMemo(() => {
    const available =
      user?.role === 'educador'
        ? programs.filter((p) => educatorProgramIds.includes(p.id))
        : programs
    return available.map((p) => ({ id: p.id, name: displayProgramName(p.name) }))
  }, [programs, user?.role, educatorProgramIds])

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-serif font-bold text-primary">Diário de Conversas</h1>
          <p className="text-muted-foreground">
            Acompanhe a evolução de cada cliente organizada em diários cronológicos
          </p>
        </div>{' '}
        <div className="flex items-center gap-2.5 flex-wrap">
          <Button
            asChild
            variant="outline"
            className="border-metanoia-orange-300 text-metanoia-orange-800 bg-metanoia-orange-50/60 hover:bg-metanoia-orange-100 hover:text-metanoia-orange-900"
          >
            <Link to="/conversations/discoveries/new">
              <Sparkles className="w-4 h-4 mr-2 text-metanoia-orange-600" /> + Novas Descobertas
            </Link>
          </Button>
          <Button asChild className="bg-primary hover:bg-primary/90">
            <Link to="/conversations/new">
              <Plus className="w-4 h-4 mr-2" /> Nova Conversa
            </Link>
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <Button
            variant={statusFilter === 'all' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setStatusFilter('all')}
          >
            Todos os Clientes
          </Button>
          <Button
            variant={statusFilter === 'realizadas' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setStatusFilter('realizadas')}
          >
            Com Realizadas
          </Button>
          <Button
            variant={statusFilter === 'agendadas' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setStatusFilter('agendadas')}
          >
            Com Agendadas
          </Button>
        </div>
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
        searchPlaceholder="Buscar cliente por nome ou empresa..."
        dateLabel={statusFilter === 'agendadas' ? 'Data agendada' : 'Última conversa'}
      />

      <div className="grid gap-3">
        {loading ? (
          <div className="text-center py-12 text-muted-foreground">
            Carregando clientes e diários...
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground bg-stone-50 border rounded-lg border-dashed">
            Nenhum cliente encontrado.
          </div>
        ) : (
          filtered.map((p) => (
            <Link
              key={p.id}
              to={`/conversations/diary/${p.id}`}
              className="block group focus:outline-none"
            >
              <Card className="p-4 hover:border-primary/50 transition-all group-hover:shadow-sm flex items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  <ParticipantAvatar
                    name={p.name}
                    avatarUrl={p.avatar ? pb.files.getUrl(p, p.avatar) : null}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-semibold text-lg group-hover:text-primary transition-colors truncate">
                        {p.name}
                      </h3>
                      <Badge
                        variant="secondary"
                        className="text-xs font-normal flex items-center gap-1"
                      >
                        <MessageCircle className="w-3 h-3 text-primary" />
                        {p.totalConversations}{' '}
                        {p.totalConversations === 1 ? 'conversa' : 'conversas'}
                      </Badge>
                      {p.scheduledCount > 0 && (
                        <Badge
                          variant="outline"
                          className="text-xs font-medium border-metanoia-orange-300 bg-metanoia-orange-50 text-metanoia-orange-700"
                        >
                          {p.scheduledCount} agendada{p.scheduledCount > 1 ? 's' : ''}
                        </Badge>
                      )}
                    </div>

                    <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1 flex-wrap">
                      {p.role && <span>{p.role}</span>}
                      {p.role && p.company && <span>•</span>}
                      {p.company && <span>{p.company}</span>}
                      {p.expand?.program_id && (
                        <>
                          <span>•</span>
                          <ProgramName
                            name={p.expand.program_id.name}
                            display={false}
                            className="text-primary font-medium"
                          />
                        </>
                      )}
                      {p.nextScheduledDate && (
                        <>
                          <span className="hidden sm:inline">•</span>
                          <span className="hidden sm:flex items-center gap-1 text-xs text-metanoia-orange-700 font-medium">
                            <Calendar className="w-3 h-3 text-metanoia-orange-500" />
                            Próxima: {format(new Date(p.nextScheduledDate), 'dd/MM/yyyy')}
                          </span>
                        </>
                      )}
                      {p.lastConversationDate && !p.nextScheduledDate && (
                        <>
                          <span className="hidden sm:inline">•</span>
                          <span className="hidden sm:flex items-center gap-1 text-xs text-stone-500">
                            <Calendar className="w-3 h-3" />
                            Última: {format(new Date(p.lastConversationDate), 'dd/MM/yyyy')}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <Button
                    variant="outline"
                    size="sm"
                    className="hidden sm:inline-flex group-hover:bg-primary group-hover:text-white transition-colors"
                  >
                    Ver Diário
                  </Button>
                  <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-transform group-hover:translate-x-0.5" />
                </div>
              </Card>
            </Link>
          ))
        )}
      </div>
    </div>
  )
}
