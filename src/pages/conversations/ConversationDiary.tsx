import { useEffect, useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
import { useRealtime } from '@/hooks/use-realtime'
import { useAuth } from '@/hooks/use-auth'
import { useEducatorPrograms } from '@/hooks/use-educator-programs'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Plus,
  Calendar,
  Clock,
  Sparkles,
  TrendingUp,
  Target,
  Briefcase,
  Lightbulb,
  CheckCircle2,
  CheckCircle,
  Pencil,
  ArrowLeft,
  BookOpen,
  Loader2,
  Cake,
  Phone,
  Mail,
  ShieldAlert,
} from 'lucide-react'
import { format } from 'date-fns'
import { ParticipantAvatar } from '@/components/ParticipantAvatar'
import { ProgramName } from '@/components/ProgramName'
import { isAltaPotenciaProgram } from '@/lib/program-utils'
import { AltaPotenciaSpeedometer } from '@/components/AltaPotenciaSpeedometer'
import { DeleteConfirmationDialog } from '@/components/DeleteConfirmationDialog'
import { CalendarExport } from '@/components/CalendarExport'
import { deleteConversation } from '@/services/conversations'
import { deleteCommitment } from '@/services/commitments'
import { canDeleteConversation, canDeleteCommitment } from '@/lib/delete-permissions'

const FORMAT_LABELS: Record<string, string> = {
  presencial: 'Presencial',
  video: 'Vídeo',
  telefone: 'Telefone',
}

export default function ConversationDiary() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const educatorProgramIds = useEducatorPrograms()

  const [participant, setParticipant] = useState<any>(null)
  const [conversations, setConversations] = useState<any[]>([])
  const [commitments, setCommitments] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [accessDenied, setAccessDenied] = useState(false)

  const loadData = async () => {
    if (!id) return
    try {
      const p = await pb.collection('participants').getOne(id, {
        expand: 'program_id,educador_id',
      })
      setParticipant(p)

      // Check educator program access
      if (user?.role === 'educador') {
        const pProgramId = p.program_id || p.expand?.program_id?.id
        if (!pProgramId || !educatorProgramIds.includes(pProgramId)) {
          setAccessDenied(true)
          setLoading(false)
          return
        }
      }

      setAccessDenied(false)

      // Diário de conversas ordenado por data (mais recente primeiro)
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
    } catch (e: any) {
      console.error('Error loading diary data:', e)
      if (e?.status === 403 || e?.status === 404) {
        setAccessDenied(true)
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [id, user?.role, educatorProgramIds])

  useRealtime('conversations', () => loadData())
  useRealtime('commitments', () => loadData())
  useRealtime('participants', () => loadData())

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-muted-foreground">
        <Loader2 className="w-6 h-6 animate-spin mr-2" />
        Carregando diário de conversas...
      </div>
    )
  }

  if (!participant) {
    return (
      <div className="text-center py-16 text-muted-foreground bg-stone-50 border rounded-lg border-dashed max-w-2xl mx-auto">
        <p className="font-semibold text-lg">Cliente não encontrado</p>
        <Button className="mt-4" onClick={() => navigate('/conversations')}>
          Voltar para Conversas
        </Button>
      </div>
    )
  }

  if (
    accessDenied ||
    (user?.role === 'educador' && !educatorProgramIds.includes(participant.program_id))
  ) {
    return (
      <div className="max-w-2xl mx-auto py-12 px-4">
        <Card className="border-red-200 bg-red-50/30 p-8 text-center space-y-4">
          <div className="w-12 h-12 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-serif font-bold text-red-950">Acesso Não Autorizado</h2>
            <p className="text-stone-600 text-sm mt-2 max-w-md mx-auto">
              Como educador, você só pode acessar o diário de conversas de clientes dos programas
              onde você está registrado como colaborador.
            </p>
          </div>
          <div className="pt-2 flex justify-center gap-3">
            <Button variant="outline" onClick={() => navigate('/participants')}>
              <ArrowLeft className="w-4 h-4 mr-1.5" /> Lista de Clientes
            </Button>
            <Button onClick={() => navigate('/conversations')}>Voltar para Conversas</Button>
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-16">
      {/* Top Header Card */}
      <div className="flex flex-col md:flex-row gap-6 justify-between items-start md:items-center bg-white p-6 rounded-xl border shadow-sm">
        <div className="flex items-center gap-5">
          <ParticipantAvatar
            name={participant.name}
            avatarUrl={participant.avatar ? pb.files.getUrl(participant, participant.avatar) : null}
            size="lg"
          />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl sm:text-3xl font-serif font-bold text-gray-900">
                {participant.name}
              </h1>
              <Badge
                variant="outline"
                className={
                  participant.status === 'ativo'
                    ? 'border-metanoia-green-300 bg-metanoia-green-50 text-metanoia-green-800'
                    : participant.status === 'concluido'
                      ? 'border-blue-300 bg-blue-50 text-blue-700'
                      : 'border-stone-300 bg-stone-50 text-stone-700'
                }
              >
                {participant.status === 'ativo'
                  ? 'Ativo'
                  : participant.status === 'concluido'
                    ? 'Concluído'
                    : 'Pausado'}
              </Badge>
            </div>
            <p className="text-muted-foreground mt-0.5 text-sm sm:text-base">
              {participant.role || 'Cliente'}
              {participant.company ? ` • ${participant.company}` : ''}
              {participant.expand?.program_id?.name ? (
                <>
                  {' '}
                  •{' '}
                  <ProgramName
                    name={participant.expand.program_id.name}
                    className="text-primary font-medium"
                  />
                </>
              ) : null}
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

        <div className="flex flex-wrap gap-2 sm:gap-3 w-full md:w-auto justify-start md:justify-end">
          <Button variant="outline" size="sm" asChild>
            <Link to="/conversations">
              <ArrowLeft className="w-4 h-4 mr-1.5" /> Lista de Conversas
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link to={`/participants/${id}/relatorio`}>
              <BookOpen className="w-4 h-4 mr-1.5" /> Relatório
            </Link>
          </Button>
          <Button size="sm" asChild className="bg-primary hover:bg-primary/90">
            <Link to={`/conversations/discoveries/new?participant=${id}`}>
              <Sparkles className="w-4 h-4 mr-1.5 text-metanoia-orange-500" /> Novas Descobertas
            </Link>
          </Button>
          <Button size="sm" asChild className="bg-primary hover:bg-primary/90">
            <Link to={`/conversations/new?participant=${id}`}>
              <Plus className="w-4 h-4 mr-1.5" /> Adicionar Conversa
            </Link>
          </Button>
        </div>
      </div>

      {/* Tabs: Diário de Conversas (Chronological Journal) & Compromissos */}
      <Tabs defaultValue="diary" className="space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b pb-2">
          <TabsList className="bg-transparent border-0 rounded-none h-auto p-0 space-x-6">
            <TabsTrigger
              value="diary"
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-1 py-2 font-medium text-base"
            >
              Diário de Conversas ({conversations.length})
            </TabsTrigger>
            <TabsTrigger
              value="commitments"
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-1 py-2 font-medium text-base"
            >
              Compromissos ({commitments.length})
            </TabsTrigger>
          </TabsList>
        </div>

        {/* Tab 1: Diário de Conversas */}
        <TabsContent value="diary" className="space-y-6 pt-2">
          {/* Top Add Conversation Action Box */}
          <Link
            to={`/conversations/new?participant=${id}`}
            className="block group focus:outline-none"
          >
            <div className="border-2 border-dashed border-primary/40 group-hover:border-primary group-hover:bg-primary/5 transition-all rounded-xl p-5 sm:p-6 bg-stone-50/50 flex items-center justify-between gap-4 shadow-sm">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-primary/10 group-hover:bg-primary group-hover:text-white text-primary flex items-center justify-center transition-colors">
                  <Plus className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-semibold text-lg text-gray-900 group-hover:text-primary transition-colors">
                    Adicionar Conversa
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    Registrar nova conversa no diário de <strong>{participant.name}</strong> com
                    transcrição ou preenchimento guiado.
                  </p>
                </div>
              </div>
              <Button className="shrink-0 group-hover:bg-primary bg-primary/90 pointer-events-none hidden sm:inline-flex">
                <Plus className="w-4 h-4 mr-1.5" /> Nova Conversa
              </Button>
            </div>
          </Link>

          {/* Chronological List of Conversations (Most recent first) */}
          {conversations.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground bg-stone-50/60 border rounded-xl border-dashed">
              <BookOpen className="w-10 h-10 mx-auto text-stone-300 mb-2" />
              <p className="font-medium">Nenhuma conversa registrada no diário ainda.</p>
              <p className="text-sm text-stone-500 mt-1">
                Clique na caixa acima para adicionar a primeira conversa com este cliente.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {conversations.map((conv) => {
                const convDateFormatted = conv.date
                  ? format(new Date(conv.date), 'dd/MM/yyyy')
                  : 'Data não definida'

                return (
                  <Card
                    key={conv.id}
                    className="overflow-hidden border-stone-200 shadow-sm hover:shadow transition-all"
                  >
                    {/* Header with Date and Meta */}
                    <CardHeader className="bg-stone-50/80 border-b border-stone-100 py-3.5 px-6">
                      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                        <div className="flex items-center gap-3 flex-wrap">
                          <div className="flex items-center gap-2">
                            <Calendar className="w-4 h-4 text-primary" />
                            <span className="font-serif font-bold text-lg text-stone-900">
                              {convDateFormatted}
                            </span>
                          </div>
                          <Badge
                            variant={conv.status === 'agendada' ? 'outline' : 'secondary'}
                            className={`text-xs font-medium ${
                              conv.status === 'agendada'
                                ? 'border-metanoia-orange-400 bg-metanoia-orange-50 text-metanoia-orange-800'
                                : 'bg-stone-100 text-stone-700'
                            }`}
                          >
                            {conv.status === 'agendada' ? 'Agendada' : 'Realizada'}
                          </Badge>
                          <Badge variant="secondary" className="text-xs">
                            {FORMAT_LABELS[conv.format] || conv.format || 'Conversa'}
                          </Badge>
                          {conv.duration ? (
                            <span className="text-xs text-muted-foreground flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5" /> {conv.duration} min
                            </span>
                          ) : null}
                        </div>

                        <div className="flex items-center gap-1.5 self-end sm:self-auto">
                          <Button variant="ghost" size="sm" className="h-8 text-xs" asChild>
                            <Link to={`/conversations/${conv.id}/edit`}>
                              <Pencil className="w-3.5 h-3.5 mr-1" /> Editar
                            </Link>
                          </Button>
                          {canDeleteConversation(user, participant, educatorProgramIds) && (
                            <DeleteConfirmationDialog
                              title="Apagar Conversa"
                              description={
                                <>
                                  Tem certeza que deseja apagar a conversa de{' '}
                                  <strong>{convDateFormatted}</strong>? Esta ação não pode ser
                                  desfeita.
                                </>
                              }
                              onConfirm={() => deleteConversation(conv.id)}
                              onSuccessMessage="Conversa apagada com sucesso."
                            />
                          )}
                        </div>
                      </div>
                    </CardHeader>

                    <CardContent className="p-6 space-y-6">
                      {/* Síntese Geral Box */}
                      {conv.synthesis && (
                        <div className="p-4 bg-metanoia-orange-50/50 rounded-lg text-stone-800 border-l-4 border-metanoia-orange-400">
                          <span className="text-xs font-bold uppercase tracking-wider text-metanoia-orange-800 block mb-1">
                            Síntese da Conversa
                          </span>
                          <p className="italic text-sm sm:text-base leading-relaxed">
                            "{conv.synthesis}"
                          </p>
                        </div>
                      )}

                      {/* Boxes: Metodologia Prosa & 3R */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Revelação */}
                        <div className="p-4 rounded-lg bg-stone-50/50 border border-stone-200/80 space-y-1.5">
                          <div className="flex items-center gap-1.5 text-primary font-semibold text-sm">
                            <Sparkles className="w-4 h-4" />
                            <span>Revelação</span>
                          </div>
                          <p className="text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                            {conv.consciencia || (
                              <span className="text-stone-400 italic">Não informado</span>
                            )}
                          </p>
                        </div>

                        {/* Significado */}
                        <div className="p-4 rounded-lg bg-stone-50/50 border border-stone-200/80 space-y-1.5">
                          <div className="flex items-center gap-1.5 text-primary font-semibold text-sm">
                            <Lightbulb className="w-4 h-4" />
                            <span>Significado</span>
                          </div>
                          <p className="text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                            {conv.escolha || (
                              <span className="text-stone-400 italic">Não informado</span>
                            )}
                          </p>
                        </div>

                        {/* Experimentação */}
                        <div className="p-4 rounded-lg bg-stone-50/50 border border-stone-200/80 space-y-1.5">
                          <div className="flex items-center gap-1.5 text-metanoia-orange-700 font-semibold text-sm">
                            <Target className="w-4 h-4" />
                            <span>Experimentação</span>
                          </div>
                          <p className="text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                            {conv.realizacao || (
                              <span className="text-stone-400 italic">Não informado</span>
                            )}
                          </p>
                        </div>

                        {/* Incorporação */}
                        <div className="p-4 rounded-lg bg-stone-50/50 border border-stone-200/80 space-y-1.5">
                          <div className="flex items-center gap-1.5 text-metanoia-orange-700 font-semibold text-sm">
                            <TrendingUp className="w-4 h-4" />
                            <span>Incorporação</span>
                          </div>
                          <p className="text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                            {conv.impacto || (
                              <span className="text-stone-400 italic">Não informado</span>
                            )}
                          </p>
                        </div>

                        {/* Realizações (3R) */}
                        <div className="p-4 rounded-lg bg-stone-50/50 border border-stone-200/80 space-y-1.5">
                          <div className="flex items-center gap-1.5 text-stone-900 font-semibold text-sm">
                            <CheckCircle2 className="w-4 h-4 text-metanoia-green-600" />
                            <span>Realizações (3R)</span>
                          </div>
                          <p className="text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                            {conv.realizacoes || (
                              <span className="text-stone-400 italic">Não informado</span>
                            )}
                          </p>
                        </div>

                        {/* Resultados (3R) */}
                        <div className="p-4 rounded-lg bg-stone-50/50 border border-stone-200/80 space-y-1.5">
                          <div className="flex items-center gap-1.5 text-stone-900 font-semibold text-sm">
                            <Briefcase className="w-4 h-4 text-metanoia-green-600" />
                            <span>Resultados (3R)</span>
                          </div>
                          <p className="text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                            {conv.resultados || (
                              <span className="text-stone-400 italic">Não informado</span>
                            )}
                          </p>
                        </div>

                        {/* Região de Lucro (3R) */}
                        <div className="p-4 rounded-lg bg-stone-50/50 border border-stone-200/80 space-y-1.5">
                          <div className="flex items-center gap-1.5 text-stone-900 font-semibold text-sm">
                            <TrendingUp className="w-4 h-4 text-metanoia-green-600" />
                            <span>Região de Lucro (3R)</span>
                          </div>
                          <p className="text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                            {conv.regiao_de_lucro || (
                              <span className="text-stone-400 italic">Não informado</span>
                            )}
                          </p>
                        </div>

                        {/* Índice de Percepção de Progresso */}
                        <div className="p-4 rounded-lg bg-stone-50/50 border border-stone-200/80 space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-stone-900 font-semibold text-sm">
                              Índice de Percepção de Progresso
                            </span>
                            {conv.self_perception_index != null && (
                              <Badge
                                variant="default"
                                className={
                                  isAltaPotenciaProgram(participant?.expand?.program_id?.name)
                                    ? 'bg-metanoia-green-500 text-xs font-bold'
                                    : 'bg-primary text-xs font-bold'
                                }
                              >
                                {conv.self_perception_index} / 10
                              </Badge>
                            )}
                          </div>
                          {conv.self_perception_index != null ? (
                            isAltaPotenciaProgram(participant?.expand?.program_id?.name) ? (
                              <div className="pt-1 flex flex-col items-center">
                                <AltaPotenciaSpeedometer
                                  value={conv.self_perception_index}
                                  max={10}
                                  size="sm"
                                  showNeedle
                                  showScaleLabels
                                  showValueText
                                  className="w-32"
                                />
                              </div>
                            ) : (
                              <div className="pt-2">
                                <div className="relative w-full h-2.5 bg-stone-200 rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-primary rounded-full transition-all duration-300"
                                    style={{
                                      width: `${(conv.self_perception_index / 10) * 100}%`,
                                    }}
                                  />
                                </div>
                                <div className="flex justify-between mt-1 text-[10px] text-muted-foreground">
                                  <span>0</span>
                                  <span>5 (Moderado)</span>
                                  <span>10</span>
                                </div>
                              </div>
                            )
                          ) : (
                            <p className="text-sm text-stone-400 italic">Não informado</p>
                          )}
                        </div>
                      </div>

                      {/* Continuidade / Próximos Passos if any */}
                      {conv.continuidade && (
                        <div className="p-3 bg-stone-100/70 rounded-lg text-xs sm:text-sm text-stone-700 space-y-1">
                          <span className="font-semibold text-stone-900 block">
                            Continuidade & Próximos Passos:
                          </span>
                          <p className="whitespace-pre-wrap">{conv.continuidade}</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </TabsContent>

        {/* Tab 2: Compromissos */}
        <TabsContent value="commitments" className="pt-2">
          <div className="grid sm:grid-cols-2 gap-4">
            {commitments.map((c) => (
              <Card key={c.id} className={c.status === 'realizado' ? 'bg-stone-50 opacity-70' : ''}>
                <CardContent className="p-4 flex gap-3">
                  <CheckCircle
                    className={`w-5 h-5 shrink-0 ${c.status === 'realizado' ? 'text-metanoia-green-600' : 'text-stone-300'}`}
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
                    {canDeleteCommitment(user, participant, educatorProgramIds) && (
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
              <div className="col-span-full text-center py-12 text-muted-foreground bg-stone-50 border rounded-lg border-dashed">
                Nenhum compromisso registrado para este cliente.
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
