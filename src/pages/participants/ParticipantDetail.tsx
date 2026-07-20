import { useEffect, useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
import { useRealtime } from '@/hooks/use-realtime'
import { useToast } from '@/hooks/use-toast'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Plus, Calendar, Clock, MapPin, CheckCircle, Trash2, Loader2 } from 'lucide-react'
import { format } from 'date-fns'
import { CalendarExport } from '@/components/CalendarExport'

export default function ParticipantDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { toast } = useToast()
  const [participant, setParticipant] = useState<any>(null)
  const [conversations, setConversations] = useState<any[]>([])
  const [commitments, setCommitments] = useState<any[]>([])
  const [deleting, setDeleting] = useState(false)

  const handleDelete = async (e: React.MouseEvent) => {
    e.preventDefault()
    if (!id) return
    setDeleting(true)
    try {
      await pb.collection('participants').delete(id)
      toast({ description: 'Participante excluído com sucesso.' })
      navigate('/participants')
    } catch (err) {
      console.error(err)
      toast({
        description: 'Erro ao excluir participante. Verifique suas permissões.',
        variant: 'destructive',
      })
    } finally {
      setDeleting(false)
    }
  }

  const loadData = async () => {
    if (!id) return
    try {
      const p = await pb.collection('participants').getOne(id, { expand: 'program_id,educador_id' })
      setParticipant(p)

      const convs = await pb.collection('conversations').getFullList({
        filter: `participant_id = "${id}"`,
        sort: '-date',
      })
      setConversations(convs)

      const comms = await pb.collection('commitments').getFullList({
        filter: `participant_id = "${id}"`,
        sort: 'deadline',
      })
      setCommitments(comms)
    } catch (e) {
      console.error(e)
    }
  }

  useEffect(() => {
    loadData()
  }, [id])
  useRealtime('conversations', () => loadData())
  useRealtime('commitments', () => loadData())

  if (!participant) return <div>Carregando...</div>

  const stages = [
    'sem_aplicacao',
    'consciencia',
    'escolha',
    'experimentacao',
    'realizacao',
    'impacto',
    'evidencia',
    'expansao',
  ]
  const currentStageIndex = stages.indexOf(participant.stage)

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row gap-6 justify-between items-start md:items-end">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-primary text-white flex items-center justify-center text-2xl font-bold">
            {participant.name.charAt(0)}
          </div>
          <div>
            <h1 className="text-3xl font-serif font-bold text-gray-900">{participant.name}</h1>
            <p className="text-muted-foreground">
              {participant.role} na {participant.company}
            </p>
          </div>
        </div>
        <div className="flex gap-3">
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" className="text-red-600 border-red-300 hover:bg-red-50">
                <Trash2 className="w-4 h-4 mr-2" /> Excluir
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Excluir Participante</AlertDialogTitle>
                <AlertDialogDescription>
                  Tem certeza que deseja excluir este participante? Esta ação não pode ser desfeita.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction
                  onClick={handleDelete}
                  disabled={deleting}
                  className="bg-red-600 hover:bg-red-700"
                >
                  {deleting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  Excluir
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <Button variant="outline">Gerar Relatório</Button>
          <Button asChild>
            <Link to={`/participants/${id}/conversations/new`}>
              <Plus className="w-4 h-4 mr-2" /> Nova Conversa
            </Link>
          </Button>
        </div>
      </div>

      {/* Régua da Jornada */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex justify-between relative">
            <div className="absolute top-1/2 left-0 w-full h-1 bg-stone-200 -translate-y-1/2 z-0 rounded"></div>
            <div
              className="absolute top-1/2 left-0 h-1 journey-gradient -translate-y-1/2 z-0 rounded transition-all duration-1000"
              style={{ width: `${(currentStageIndex / (stages.length - 1)) * 100}%` }}
            ></div>

            {stages.map((stage, i) => (
              <div key={stage} className="relative z-10 flex flex-col items-center gap-2 group">
                <div
                  className={`w-4 h-4 rounded-full border-2 bg-white transition-colors
                  ${i <= currentStageIndex ? 'border-primary' : 'border-stone-300'}
                  ${i === currentStageIndex ? 'ring-4 ring-primary/20 scale-125' : ''}
                `}
                />
                <span
                  className={`text-[10px] sm:text-xs uppercase tracking-wider font-medium max-w-[60px] text-center
                  ${i <= currentStageIndex ? 'text-primary' : 'text-stone-400'}
                `}
                >
                  {stage.replace('_', ' ')}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="timeline">
        <TabsList className="w-full justify-start bg-transparent border-b rounded-none h-auto p-0 space-x-6">
          <TabsTrigger
            value="timeline"
            className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-0 py-2"
          >
            Linha do Tempo
          </TabsTrigger>
          <TabsTrigger
            value="commitments"
            className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-0 py-2"
          >
            Compromissos ({commitments.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="timeline" className="pt-6">
          <div className="space-y-6">
            {conversations.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">
                Nenhuma conversa registrada ainda.
              </p>
            ) : (
              <div className="relative border-l-2 border-stone-200 ml-4 space-y-8 pb-4">
                {conversations.map((conv) => (
                  <div key={conv.id} className="relative pl-6">
                    <div className="absolute -left-[9px] top-1 w-4 h-4 rounded-full bg-white border-2 border-primary" />
                    <Card className="hover:shadow-md transition-shadow">
                      <CardHeader className="py-4">
                        <div className="flex justify-between items-center">
                          <CardTitle className="text-lg font-serif">
                            Conversa em{' '}
                            {conv.date
                              ? format(new Date(conv.date), 'dd/MM/yyyy')
                              : 'Data não definida'}
                          </CardTitle>
                          <Button variant="ghost" size="sm" asChild>
                            <Link to={`/conversations/${conv.id}`}>Editar</Link>
                          </Button>
                        </div>
                        <div className="flex gap-4 text-xs text-muted-foreground mt-2">
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {conv.duration || 0} min
                          </span>
                          <span className="flex items-center gap-1 capitalize">
                            <MapPin className="w-3 h-3" /> {conv.format}
                          </span>
                        </div>
                      </CardHeader>
                      <CardContent className="text-sm space-y-4">
                        {conv.synthesis && (
                          <div className="p-3 bg-stone-50 rounded-lg text-stone-700 italic border-l-2 border-amber-400">
                            "{conv.synthesis}"
                          </div>
                        )}
                        <div className="grid sm:grid-cols-2 gap-4">
                          {conv.consciencia && (
                            <div>
                              <strong className="text-primary block mb-1">Consciência:</strong>
                              <p>{conv.consciencia}</p>
                            </div>
                          )}
                          {conv.escolha && (
                            <div>
                              <strong className="text-primary block mb-1">Escolha:</strong>
                              <p>{conv.escolha}</p>
                            </div>
                          )}
                          {conv.realizacao && (
                            <div>
                              <strong className="text-primary block mb-1">Realização:</strong>
                              <p>{conv.realizacao}</p>
                            </div>
                          )}
                          {conv.impacto && (
                            <div>
                              <strong className="text-primary block mb-1">Impacto:</strong>
                              <p>{conv.impacto}</p>
                            </div>
                          )}
                        </div>
                        {conv.self_perception_index != null && (
                          <div className="pt-3 border-t">
                            <div className="flex items-center justify-between mb-1.5">
                              <span className="text-xs font-medium text-muted-foreground">
                                Índice de Percepção de Progresso
                              </span>
                              <span className="text-sm font-bold text-primary">
                                {conv.self_perception_index}/10
                              </span>
                            </div>
                            <div className="w-full bg-stone-200 rounded-full h-2.5 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${
                                  conv.self_perception_index <= 3
                                    ? 'bg-red-500'
                                    : conv.self_perception_index <= 6
                                      ? 'bg-amber-500'
                                      : 'bg-green-500'
                                }`}
                                style={{
                                  width: `${(conv.self_perception_index / 10) * 100}%`,
                                }}
                              />
                            </div>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </div>
                ))}
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="commitments" className="pt-6">
          <div className="grid sm:grid-cols-2 gap-4">
            {commitments.map((c) => (
              <Card key={c.id} className={c.status === 'realizado' ? 'bg-stone-50 opacity-70' : ''}>
                <CardContent className="p-4 flex gap-3">
                  <CheckCircle
                    className={`w-5 h-5 shrink-0 ${c.status === 'realizado' ? 'text-green-500' : 'text-stone-300'}`}
                  />
                  <div className="flex-1">
                    <p
                      className={`font-medium ${c.status === 'realizado' ? 'line-through text-stone-500' : ''}`}
                    >
                      {c.description}
                    </p>
                    {c.deadline && (
                      <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                        <Calendar className="w-3 h-3" />{' '}
                        {format(new Date(c.deadline), 'dd/MM/yyyy HH:mm')}
                      </p>
                    )}
                    {c.deadline && (
                      <div className="mt-2">
                        <CalendarExport
                          title={`${c.description} — ${participant.name}`}
                          description={`Reunião com ${participant.name}: ${c.description}`}
                          startDate={new Date(c.deadline)}
                        />
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
            {commitments.length === 0 && (
              <p className="text-muted-foreground">Nenhum compromisso.</p>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
