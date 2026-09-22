import { useEffect, useState } from 'react'
import { useAuth } from '@/hooks/use-auth'
import pb from '@/lib/pocketbase/client'
import { useRealtime } from '@/hooks/use-realtime'
import { Card, CardContent } from '@/components/ui/card'
import { Users, UserCheck, MessageCircle } from 'lucide-react'
import { ProgramPerceptionBars } from '@/components/ProgramPerceptionBars'
import { UpcomingBirthdays } from '@/components/UpcomingBirthdays'
import { FinancialReceivablesOverview } from '@/components/FinancialReceivablesOverview'
import { EstradaDosProgramas } from '@/components/EstradaDosProgramas'
import { getPrograms } from '@/services/programs'
import { getPerceptionStats } from '@/services/conversations'
import { getFinancialOverview, type FinancialOverviewSummary } from '@/services/contracts'

export default function Dashboard() {
  const { user } = useAuth()
  const isEducatorOrAdmin = user?.role === 'educador' || user?.role === 'admin'

  const [stats, setStats] = useState({
    registeredParticipants: 0,
    activeParticipants: 0,
    myConversations: 0,
  })
  const [programs, setPrograms] = useState<any[]>([])
  const [allParticipants, setAllParticipants] = useState<any[]>([])
  const [participantPrograms, setParticipantPrograms] = useState<any[]>([])
  const [allUsers, setAllUsers] = useState<any[]>([])
  const [perceptionConversations, setPerceptionConversations] = useState<any[]>([])
  const [loadingPerception, setLoadingPerception] = useState(true)
  const [financialSummary, setFinancialSummary] = useState<FinancialOverviewSummary | null>(null)
  const [loadingFinancial, setLoadingFinancial] = useState(true)

  const loadData = async () => {
    try {
      // 1. Fetch ALL participants (for general statistics, birthdays and perception index)
      // 2. Fetch all programs
      // 3. Fetch user accessible conversations (for educator's myConversations stat)
      // 4. Fetch perception stats (all programs aggregated perception index)
      // 5. Fetch all users (for educator/team birthdays)
      // 6. Fetch participant_programs links (multi-program memberships)
      const [
        participantsSettled,
        progsSettled,
        convsSettled,
        perceptionSettled,
        usersSettled,
        financialSettled,
        participantProgramsSettled,
      ] = await Promise.allSettled([
        pb.collection('participants').getFullList({
          sort: 'name',
          expand: 'program_id,educador_id',
        }),
        getPrograms(),
        pb.collection('conversations').getFullList({
          expand: 'participant_id',
          sort: '-date',
        }),
        getPerceptionStats(),
        pb.collection('users').getFullList({
          sort: 'name',
        }),
        isEducatorOrAdmin ? getFinancialOverview() : Promise.resolve(null),
        pb.collection('participant_programs').getFullList({
          sort: 'created',
        }),
      ])

      const participants =
        participantsSettled.status === 'fulfilled' ? participantsSettled.value : []
      const progs = progsSettled.status === 'fulfilled' ? progsSettled.value : []
      const convs = convsSettled.status === 'fulfilled' ? convsSettled.value : []
      const perceptionConvs =
        perceptionSettled.status === 'fulfilled' && perceptionSettled.value?.conversations
          ? perceptionSettled.value.conversations
          : convs
      const usersList = usersSettled.status === 'fulfilled' ? usersSettled.value : []
      const ppList =
        participantProgramsSettled.status === 'fulfilled' ? participantProgramsSettled.value : []

      setPrograms(progs)
      setAllParticipants(participants)
      setParticipantPrograms(ppList)
      setAllUsers(usersList)
      setPerceptionConversations(perceptionConvs)
      setLoadingPerception(false)

      if (financialSettled.status === 'fulfilled' && financialSettled.value) {
        setFinancialSummary(financialSettled.value)
      }
      setLoadingFinancial(false)

      // Calculate stats:
      // - "Participantes registrados" = total de clientes cadastrados (todos os participantes)
      const registeredCount = participants.length

      // - "Participantes ativos" = total de participantes que possuem conversas registradas (pelo menos 1 conversa)
      const participantsWithConversations = new Set<string>()
      // Check from both perception stats and user convs to ensure completeness
      perceptionConvs.forEach((c: any) => {
        const pId = c.participant_id || c.expand?.participant_id?.id
        if (pId) {
          participantsWithConversations.add(pId)
        }
      })
      convs.forEach((c: any) => {
        const pId = c.participant_id || c.expand?.participant_id?.id
        if (pId) {
          participantsWithConversations.add(pId)
        }
      })
      const activeCount = participants.filter((p) => participantsWithConversations.has(p.id)).length

      // - "Conversas registradas" = total de conversas registradas (todos os clientes)
      const myConversationsCount = convs.length

      setStats({
        registeredParticipants: registeredCount,
        activeParticipants: activeCount,
        myConversations: myConversationsCount,
      })
    } catch (e) {
      console.error('Error loading dashboard data:', e)
      setLoadingPerception(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [user?.id, user?.role])

  useRealtime('participants', () => loadData())
  useRealtime('participant_programs', () => loadData())
  useRealtime('conversations', () => loadData())
  useRealtime('programs', () => loadData())
  useRealtime('users', () => loadData())
  useRealtime('contracts', () => loadData())
  useRealtime('contract_installments', () => loadData())

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-serif font-bold text-primary mb-2">
          Olá, {user?.name || 'Visitante'}
        </h1>
        <p className="text-muted-foreground">
          Aqui está a visão consolidada dos participantes e indicadores de percepção.
        </p>
      </div>

      {/* Estatísticas Principais */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard
          title="Participantes registrados"
          value={stats.registeredParticipants}
          icon={Users}
          color="text-stone-700"
          bg="bg-stone-100"
        />
        <StatCard
          title="Participantes ativos"
          value={stats.activeParticipants}
          icon={UserCheck}
          color="text-blue-600"
          bg="bg-blue-50"
        />
        <StatCard
          title="Conversas registradas"
          value={stats.myConversations}
          icon={MessageCircle}
          color="text-metanoia-green-500"
          bg="bg-metanoia-green-50"
        />
      </div>

      {/* Bloco Estrada dos Programas (Educador / Admin) */}
      {isEducatorOrAdmin && (
        <EstradaDosProgramas
          programs={programs}
          participants={allParticipants}
          participantPrograms={participantPrograms}
          conversations={perceptionConversations}
          loading={loadingPerception}
        />
      )}

      {/* Bloco de Recebíveis das Obras (Educador / Admin) */}
      {isEducatorOrAdmin && (
        <FinancialReceivablesOverview data={financialSummary} loading={loadingFinancial} />
      )}

      {/* Bloco de Próximos Aniversariantes */}
      <UpcomingBirthdays
        participants={allParticipants}
        users={allUsers}
        loading={loadingPerception}
      />

      {/* Caixa de Indicadores: Índice de Percepção de Progresso por Programa (visível para todos os educadores) */}
      <ProgramPerceptionBars
        programs={programs}
        participants={allParticipants}
        conversations={perceptionConversations}
        loading={loadingPerception}
      />
    </div>
  )
}

function StatCard({ title, value, icon: Icon, color, bg }: any) {
  return (
    <Card>
      <CardContent className="p-6 flex items-center gap-4">
        <div className={`p-3 rounded-full ${bg} ${color}`}>
          <Icon className="w-6 h-6" />
        </div>
        <div>
          <p className="text-sm font-medium text-muted-foreground">{title}</p>
          <h3 className="text-2xl font-bold">{value}</h3>
        </div>
      </CardContent>
    </Card>
  )
}
