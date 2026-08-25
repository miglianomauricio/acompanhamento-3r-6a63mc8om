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
import {
  Plus,
  Calendar,
  Clock,
  MapPin,
  CheckCircle,
  Trash2,
  Loader2,
  Pencil,
  Mail,
  Phone,
  Cake,
} from 'lucide-react'
import { format } from 'date-fns'
import { CalendarExport } from '@/components/CalendarExport'
import { DeleteConfirmationDialog } from '@/components/DeleteConfirmationDialog'
import { deleteCommitment } from '@/services/commitments'
import { deleteConversation } from '@/services/conversations'
import { getErrorMessage } from '@/lib/pocketbase/errors'
import { canDeleteParticipant } from '@/lib/delete-permissions'
import { useAuth } from '@/hooks/use-auth'
import { useEducatorPrograms } from '@/hooks/use-educator-programs'
import { ParticipantAvatar } from '@/components/ParticipantAvatar'

const FORMAT_LABELS: Record<string, string> = {
  presencial: 'Presencial',
  video: 'Vídeo',
  telefone: 'Telefone',
}

export default function ParticipantDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { toast } = useToast()
  const { user } = useAuth()
  const educatorProgramIds = useEducatorPrograms()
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
        description: getErrorMessage(err),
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
        sort: '-date,-created',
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

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row gap-6 justify-between items-start md:items-end">
        <div className="flex items-center gap-4">
          <ParticipantAvatar
            name={participant.name}
            avatarUrl={participant.avatar ? pb.files.getUrl(participant, participant.avatar) : null}
            size="lg"
          />
          <div>
            <h1 className="text-3xl font-serif font-bold text-gray-900">{participant.name}</h1>
            <p className="text-muted-foreground">
              {participant.role || 'Participante'}
              {participant.company ? ` na ${participant.company}` : ''}
            </p>
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground mt-2">
              {participant.birth_date && (
                <span className="flex items-center gap-1">
                  <Cake className="w-3.5 h-3.5 text-primary" />
                  {format(new Date(participant.birth_date), 'dd/MM/yyyy')}
                </span>
              )}
              {participant.celular && (
                <span className="flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-primary" />
                  {participant.celular}
                </span>
              )}
              {participant.email && (
                <span className="flex items-center gap-1">
                  <Mail className="w-3.5 h-3.5 text-primary" />
                  {participant.email}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" asChild>
            <Link to={`/participants/${id}/edit`}>
              <Pencil className="w-4 h-4 mr-2" /> Editar
            </Link>
          </Button>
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
                  Confirmar
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <Button variant="outline" asChild>
            <Link to={`/participants/${id}/relatorio`}>Gerar Relatório</Link>
          </Button>
          <Button asChild>
            <Link to={`/participants/${id}/conversations/new`}>
              <Plus className="w-4 h-4 mr-2" /> Nova Conversa
            </Link>
          </Button>
        </div>
      </div>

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
              <div className="text-center py-8 space-y-4">
                <p className="text-muted-foreground">Nenhuma conversa registrada ainda.</p>
                <Button asChild>
                  <Link to={`/participants/${id}/conversations/new`}>
                    <Plus className="w-4 h-4 mr-2" /> Nova Conversa
                  </Link>
                </Button>
              </div>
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
                          <div className="flex items-center gap-1">
                            <Button variant="ghost" size="sm" asChild>
                              <Link to={`/conversations/${conv.id}/edit`}>Editar</Link>
                            </Button>
                            {canDeleteParticipant(user, participant, educatorProgramIds) && (
                              <DeleteConfirmationDialog
                                title="Apagar Conversa"
                                description={
                                  <>
                                    Tem certeza que deseja apagar esta conversa? A síntese,
                                    transcrição, notas confidenciais e compromissos vinculados
                                    também serão removidos. Esta ação não pode ser desfeita.
                                  </>
                                }
                                onConfirm={() => deleteConversation(conv.id)}
                                onSuccessMessage="Conversa apagada com sucesso."
                              />
                            )}
                          </div>
                        </div>
                        <div className="flex gap-4 text-xs text-muted-foreground mt-2">
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {conv.duration || 0} min
                          </span>
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3 h-3" />{' '}
                            {FORMAT_LABELS[conv.format] || conv.format}
                          </span>
                        </div>
                      </CardHeader>
                      <CardContent className="text-sm space-y-4">
                        {conv.synthesis && (
                          <div className="p-3 bg-stone-50 rounded-lg text-stone-700 italic border-l-2 border-amber-400">
                            "{conv.synthesis}"
                          </div>
                        )}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <strong className="text-primary block mb-1">Revelação</strong>
                            <p className="text-stone-700">{conv.consciencia || '—'}</p>
                          </div>
                          <div>
                            <strong className="text-primary block mb-1">Significação</strong>
                            <p className="text-stone-700">{conv.escolha || '—'}</p>
                          </div>
                          <div>
                            <strong className="text-primary block mb-1">Experimentação</strong>
                            <p className="text-stone-700">{conv.realizacao || '—'}</p>
                          </div>
                          <div>
                            <strong className="text-primary block mb-1">Incorporação</strong>
                            <p className="text-stone-700">{conv.impacto || '—'}</p>
                          </div>
                          <div>
                            <strong className="text-primary block mb-1">Realizações</strong>
                            <p className="text-stone-700">{conv.realizacoes || '—'}</p>
                          </div>
                          <div>
                            <strong className="text-primary block mb-1">Resultados</strong>
                            <p className="text-stone-700">{conv.resultados || '—'}</p>
                          </div>
                          <div>
                            <strong className="text-primary block mb-1">Região de Lucro</strong>
                            <p className="text-stone-700">{conv.regiao_de_lucro || '—'}</p>
                          </div>
                          <div>
                            <strong className="text-primary block mb-1">
                              Índice de Percepção de Progresso
                            </strong>
                            {conv.self_perception_index != null ? (
                              <div className="mt-1">
                                <div className="flex items-center gap-2 mb-0.5">
                                  <span className="text-lg font-bold text-primary">
                                    {conv.self_perception_index}
                                  </span>
                                  <span className="text-xs text-muted-foreground">/ 10</span>
                                </div>
                                <div className="relative w-full h-2.5 bg-stone-200 rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-primary rounded-full transition-all duration-300"
                                    style={{ width: `${(conv.self_perception_index / 10) * 100}%` }}
                                  />
                                </div>
                                <div className="flex justify-between mt-0.5">
                                  <span className="text-[10px] text-muted-foreground">0</span>
                                  <span className="text-[10px] text-muted-foreground">10</span>
                                </div>
                              </div>
                            ) : (
                              <p className="text-stone-700">—</p>
                            )}
                          </div>
                        </div>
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
                    {canDeleteParticipant(user, participant, educatorProgramIds) && (
                      <div className="mt-2">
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
