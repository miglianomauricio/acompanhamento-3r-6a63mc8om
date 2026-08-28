import { useEffect, useState } from 'react'
import { useAuth } from '@/hooks/use-auth'
import pb from '@/lib/pocketbase/client'
import { useRealtime } from '@/hooks/use-realtime'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Users, MessageCircle, CheckCircle2, Calendar, Clock } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { format } from 'date-fns'
import { ProgramPerceptionBars } from '@/components/ProgramPerceptionBars'
import { getPrograms } from '@/services/programs'
const statusConfig: Record<string, { label: string; color: string }> = {
  pendente: { label: 'Pendente', color: 'bg-amber-100 text-amber-700' },
  em_andamento: { label: 'Em andamento', color: 'bg-blue-100 text-blue-700' },
  realizado: { label: 'Realizado', color: 'bg-green-100 text-green-700' },
  adiado: { label: 'Adiado', color: 'bg-orange-100 text-orange-700' },
  abandonado: { label: 'Abandonado', color: 'bg-stone-100 text-stone-500' },
}

export default function Dashboard() {
  const { user } = useAuth()
  const [stats, setStats] = useState({ participants: 0, conversations: 0, commitments: 0 })
  const [recentParticipants, setRecentParticipants] = useState<any[]>([])
  const [upcomingCommitments, setUpcomingCommitments] = useState<any[]>([])
  const [programs, setPrograms] = useState<any[]>([])
  const [allParticipants, setAllParticipants] = useState<any[]>([])
  const [allConversations, setAllConversations] = useState<any[]>([])
  const [loadingPerception, setLoadingPerception] = useState(true)

  const loadData = async () => {
    try {
      const filter = user?.role === 'educador' ? `educador_id = "${user.id}"` : ''
      const [participants, progs, convs] = await Promise.all([
        pb.collection('participants').getFullList({ filter, expand: 'program_id' }),
        getPrograms(),
        pb.collection('conversations').getFullList({
          filter: 'self_perception_index != null',
          expand: 'participant_id',
          sort: '-date',
        }),
      ])

      setPrograms(progs)
      setAllParticipants(participants)
      setAllConversations(convs)
      setLoadingPerception(false)

      const pRes = await pb.collection('participants').getList(1, 5, { sort: '-updated', filter })
      setRecentParticipants(pRes.items)

      const cTotal = await pb.collection('conversations').getList(1, 1)
      const comTotal = await pb
        .collection('commitments')
        .getList(1, 1, { filter: 'status="pendente"' })

      setStats({
        participants: participants.length,
        conversations: cTotal.totalItems,
        commitments: comTotal.totalItems,
      })

      const participantIds = new Set(participants.map((p) => p.id))
      const comms = await pb.collection('commitments').getFullList({
        sort: 'deadline',
        expand: 'participant_id',
      })
      setUpcomingCommitments(
        comms
          .filter((c) => participantIds.has(c.participant_id))
          .sort((a, b) => {
            if (!a.deadline) return 1
            if (!b.deadline) return -1
            return new Date(a.deadline).getTime() - new Date(b.deadline).getTime()
          }),
      )
    } catch (e) {
      console.error(e)
      setLoadingPerception(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [user?.id])
  useRealtime('participants', () => loadData())
  useRealtime('conversations', () => loadData())
  useRealtime('commitments', () => loadData())

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-serif font-bold text-primary mb-2">Acompanhamento 3R</h1>
        <p className="text-muted-foreground">
          Olá, {user?.name}. Aqui está o resumo dos seus participantes.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard
          title="Participantes Ativos"
          value={stats.participants}
          icon={Users}
          color="text-blue-500"
          bg="bg-blue-50"
        />
        <StatCard
          title="Conversas Registradas"
          value={stats.conversations}
          icon={MessageCircle}
          color="text-teal-600"
          bg="bg-teal-50"
        />
        <StatCard
          title="Compromissos Pendentes"
          value={stats.commitments}
          icon={CheckCircle2}
          color="text-amber-500"
          bg="bg-amber-50"
        />
      </div>

      {/* Caixa de Indicadores: 3 Barras de Percepção por Programa */}
      <ProgramPerceptionBars
        programs={programs}
        participants={allParticipants}
        conversations={allConversations}
        loading={loadingPerception}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Participantes Recentes</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {recentParticipants.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between p-3 border rounded-lg hover:bg-stone-50 transition-colors"
                >
                  <div>
                    <p className="font-medium text-sm">{p.name}</p>
                    <p className="text-xs text-muted-foreground">{p.company}</p>
                  </div>
                  <Button variant="ghost" size="sm" asChild>
                    <Link to={`/participants/${p.id}`}>Ver Ficha</Link>
                  </Button>
                </div>
              ))}
              {recentParticipants.length === 0 && (
                <p className="text-sm text-muted-foreground">Nenhum participante encontrado.</p>
              )}
            </div>
            <div className="mt-4">
              <Button variant="outline" className="w-full" asChild>
                <Link to="/participants">Ver Todos</Link>
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Próximos Passos</CardTitle>
          </CardHeader>
          <CardContent>
            {upcomingCommitments.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center text-muted-foreground border border-dashed rounded-lg bg-stone-50/50">
                <CheckCircle2 className="w-10 h-10 mb-2 opacity-20" />
                <p>Nenhum compromisso agendado.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {upcomingCommitments.slice(0, 8).map((c) => {
                  const deadline = c.deadline ? new Date(c.deadline) : null
                  const participantName = c.expand?.participant_id?.name || 'Participante'
                  const cfg = statusConfig[c.status] || statusConfig.pendente
                  return (
                    <div
                      key={c.id}
                      className="flex items-center justify-between p-3 border rounded-lg hover:bg-stone-50 transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-sm truncate">{c.description}</p>
                        <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1 flex-wrap">
                          <span>{participantName}</span>
                          {deadline && (
                            <>
                              <span className="flex items-center gap-1">
                                <Calendar className="w-3 h-3" />
                                {format(deadline, 'dd/MM/yyyy')}
                              </span>
                              <span className="flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {format(deadline, 'HH:mm')}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                      <Badge variant="secondary" className={cfg.color + ' ml-2 shrink-0'}>
                        {cfg.label}
                      </Badge>
                    </div>
                  )
                })}
              </div>
            )}
            <div className="mt-4">
              <Button variant="outline" className="w-full" asChild>
                <Link to="/commitments">Ver Todos</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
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
