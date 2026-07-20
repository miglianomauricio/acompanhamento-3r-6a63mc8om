import { useEffect, useState } from 'react'
import { useAuth } from '@/hooks/use-auth'
import pb from '@/lib/pocketbase/client'
import { useRealtime } from '@/hooks/use-realtime'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Users, MessageCircle, CheckCircle2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { ProgramDistribution } from '@/components/ProgramDistribution'
import { getPrograms } from '@/services/programs'

export default function Dashboard() {
  const { user } = useAuth()
  const [stats, setStats] = useState({ participants: 0, conversations: 0, commitments: 0 })
  const [recentParticipants, setRecentParticipants] = useState<any[]>([])
  const [programs, setPrograms] = useState<any[]>([])
  const [allParticipants, setAllParticipants] = useState<any[]>([])
  const [allConversations, setAllConversations] = useState<any[]>([])

  const loadData = async () => {
    try {
      const progs = await getPrograms()
      setPrograms(progs)

      const filter = user?.role === 'educador' ? `educador_id = "${user.id}"` : ''
      const participants = await pb
        .collection('participants')
        .getFullList({ filter, expand: 'program_id' })
      setAllParticipants(participants)

      const pRes = await pb.collection('participants').getList(1, 5, { sort: '-updated', filter })
      setRecentParticipants(pRes.items)

      const cTotal = await pb.collection('conversations').getList(1, 1)
      const comTotal = await pb
        .collection('commitments')
        .getList(1, 1, { filter: 'status="pendente"' })

      const conversations = await pb.collection('conversations').getFullList()
      setAllConversations(conversations)

      setStats({
        participants: participants.length,
        conversations: cTotal.totalItems,
        commitments: comTotal.totalItems,
      })
    } catch (e) {
      console.error(e)
    }
  }

  useEffect(() => {
    loadData()
  }, [user?.id])
  useRealtime('participants', () => loadData())
  useRealtime('conversations', () => loadData())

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

      <ProgramDistribution
        programs={programs}
        participants={allParticipants}
        conversations={allConversations}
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
                    <p className="text-xs text-muted-foreground">
                      {p.company} • Estágio: {p.stage?.replace('_', ' ')}
                    </p>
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
            <div className="flex flex-col items-center justify-center py-8 text-center text-muted-foreground border border-dashed rounded-lg bg-stone-50/50">
              <CheckCircle2 className="w-10 h-10 mb-2 opacity-20" />
              <p>Nenhum acompanhamento crítico para os próximos 7 dias.</p>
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
