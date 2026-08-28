import { useEffect, useState } from 'react'
import { useAuth } from '@/hooks/use-auth'
import pb from '@/lib/pocketbase/client'
import { useRealtime } from '@/hooks/use-realtime'
import { Card, CardContent } from '@/components/ui/card'
import { Users, UserCheck, MessageCircle } from 'lucide-react'
import { ProgramPerceptionBars } from '@/components/ProgramPerceptionBars'
import { getPrograms } from '@/services/programs'

export default function Dashboard() {
  const { user } = useAuth()
  const [stats, setStats] = useState({
    registeredParticipants: 0,
    activeParticipants: 0,
    myConversations: 0,
  })
  const [programs, setPrograms] = useState<any[]>([])
  const [allParticipants, setAllParticipants] = useState<any[]>([])
  const [allConversations, setAllConversations] = useState<any[]>([])
  const [loadingPerception, setLoadingPerception] = useState(true)

  const loadData = async () => {
    try {
      // 1. Fetch ALL participants (for general statistics and perception index)
      // 2. Fetch all programs
      // 3. Fetch all conversations
      const [participants, progs, convs] = await Promise.all([
        pb.collection('participants').getFullList({
          sort: 'name',
          expand: 'program_id,educador_id',
        }),
        getPrograms(),
        pb.collection('conversations').getFullList({
          expand: 'participant_id',
          sort: '-date',
        }),
      ])

      setPrograms(progs)
      setAllParticipants(participants)
      setAllConversations(convs)
      setLoadingPerception(false)

      // Calculate stats exactly as requested:
      // - "Participantes registrados" = total de clientes cadastrados (todos os participantes)
      const registeredCount = participants.length

      // - "Participantes ativos" = total de participantes que possuem conversas registradas (pelo menos 1 conversa)
      const participantsWithConversations = new Set<string>()
      convs.forEach((c) => {
        const pId = c.participant_id || c.expand?.participant_id?.id
        if (pId) {
          participantsWithConversations.add(pId)
        }
      })
      const activeCount = participants.filter((p) => participantsWithConversations.has(p.id)).length

      // - "Conversas registradas" = total de conversas registradas pelo educador que está acessando
      //   (se admin/lider conta todas as conversas; se educador conta as conversas dos participantes atribuídos ao educador ou associados aos seus programas)
      const isEducator = user?.role === 'educador'
      const myParticipantIds = new Set(
        participants
          .filter((p) => {
            if (!isEducator) return true
            // Participante cujo educador responsável é o usuário logado
            const educadorId = p.educador_id || p.expand?.educador_id?.id
            return educadorId === user?.id
          })
          .map((p) => p.id),
      )

      // Se for educador, conta conversas de seus participantes diretos. Se não tiver nenhum participante direto atribuído por educador_id (mas educador registrou conversas nos seus programas), convs já contém as conversas que o educador pode acessar/registrou.
      const myConversationsCount = isEducator
        ? convs.filter((c) => {
            const pId = c.participant_id || c.expand?.participant_id?.id
            return pId && myParticipantIds.has(pId)
          }).length
        : convs.length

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
  useRealtime('conversations', () => loadData())
  useRealtime('programs', () => loadData())

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-serif font-bold text-primary mb-2">Acompanhamento 3R</h1>
        <p className="text-muted-foreground">
          Olá, {user?.name}. Aqui está a visão consolidada dos participantes e indicadores de
          percepção.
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
          color="text-teal-600"
          bg="bg-teal-50"
        />
      </div>

      {/* Caixa de Indicadores: Índice de Percepção de Progresso por Programa (visível para todos os educadores) */}
      <ProgramPerceptionBars
        programs={programs}
        participants={allParticipants}
        conversations={allConversations}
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
