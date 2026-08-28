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
import { Plus, ChevronRight, MessageCircle, Clock, Calendar } from 'lucide-react'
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
  lastConversationDate?: string | null
}

export default function Conversations() {
  const { user } = useAuth()
  const educatorProgramIds = useEducatorPrograms()
  const [participants, setParticipants] = useState<ParticipantWithDiaryInfo[]>([])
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
        const lastConv = userConvs[0]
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
          lastConversationDate: lastConv?.date || null,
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
      if (search) {
        const matchName = p.name?.toLowerCase().includes(search.toLowerCase())
        const matchCompany = p.company?.toLowerCase().includes(search.toLowerCase())
        if (!matchName && !matchCompany) return false
      }
      if (selectedProgram !== 'all') {
        if (p.program_id !== selectedProgram) return false
      }
      if (dateFrom || dateTo) {
        if (!p.lastConversationDate) return false
        const lastDate = p.lastConversationDate.split('T')[0]
        if (dateFrom && lastDate < dateFrom) return false
        if (dateTo && lastDate > dateTo) return false
      }
      return true
    })
  }, [participants, search, selectedProgram, dateFrom, dateTo])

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
          <h1 className="text-3xl font-serif font-bold text-primary">Conversas</h1>
          <p className="text-muted-foreground">
            Selecione um participante para acessar o seu diário de conversas
          </p>
        </div>
        <Button asChild className="bg-primary hover:bg-primary/90">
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
        searchPlaceholder="Buscar participante por nome ou empresa..."
        dateLabel="Última conversa"
      />

      <div className="grid gap-3">
        {loading ? (
          <div className="text-center py-12 text-muted-foreground">
            Carregando participantes e diários...
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground bg-stone-50 border rounded-lg border-dashed">
            Nenhum participante encontrado.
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
                      {p.lastConversationDate && (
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
