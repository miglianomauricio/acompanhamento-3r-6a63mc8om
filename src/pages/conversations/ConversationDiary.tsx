import { useEffect, useState, useMemo } from 'react'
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
  Wrench,
  Coins,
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
  User,
  Building2,
  Heart,
  Paperclip,
  FileText,
  Compass,
} from 'lucide-react'
import { format } from 'date-fns'
import { ClientContextCard } from '@/components/ClientContextCard'
import { isAltaPotenciaProgram } from '@/lib/program-utils'
import { AltaPotenciaSpeedometer } from '@/components/AltaPotenciaSpeedometer'
import { ProgramBadge } from '@/components/ProgramName'
import { DeleteConfirmationDialog } from '@/components/DeleteConfirmationDialog'
import { CalendarExport } from '@/components/CalendarExport'
import { deleteConversation } from '@/services/conversations'
import { deleteCommitment } from '@/services/commitments'
import {
  canDeleteConversation,
  canDeleteDiscovery,
  canDeleteCommitment,
} from '@/lib/delete-permissions'
import { deleteDiscovery, isPdfAttachment } from '@/services/discoveries'
import { RaioXTab, useRaioXData } from '@/components/conversations/RaioXTab'
const FORMAT_LABELS: Record<string, string> = {
  presencial: 'Presencial',
  video: 'Vídeo',
  telefone: 'Telefone',
}

interface DiaryDiscovery {
  type: 'discovery'
  id: string
  date: string | null
  created: string
  personal_history?: string
  company_name?: string
  company_business?: string
  company_challenge?: string
  personal_challenge?: string
  indispensable?: string
  desires?: string
  health_restrictions?: string
  attachment?: string
  attachmentUrl?: string | null
  expand?: {
    program_id?: {
      id?: string
      name?: string
    }
    participant_id?: {
      id?: string
      name?: string
      expand?: {
        program_id?: {
          id?: string
          name?: string
        }
      }
    }
  }
}

type DiaryTimelineItem =
  | { type: 'conversation'; id: string; date: string | null; created: string; record: any }
  | DiaryDiscovery
  | { type: 'raiox'; id: string; date: string | null; created: string }

export default function ConversationDiary() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const educatorProgramIds = useEducatorPrograms()

  const [participant, setParticipant] = useState<any>(null)
  const [conversations, setConversations] = useState<any[]>([])
  const [discoveries, setDiscoveries] = useState<DiaryDiscovery[]>([])
  const [futureConversations, setFutureConversations] = useState<any[]>([])
  const [commitments, setCommitments] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [accessDenied, setAccessDenied] = useState(false)
  const [activeTab, setActiveTab] = useState('diary')

  // Raio-X (anamnese Alta Potência): o hook resolve o vínculo ativo em
  // participant_programs (status='ativo') e carrega sessão, mensagens, Ponto A e Ponto B.
  const raiox = useRaioXData(id)

  // Guarda: educador/admin + vínculo ativo com Alta Potência. O hook devolve
  // eligible=null quando não há vínculo ativo, então basta checá-lo.
  const isEducatorOrAdmin = user?.role === 'admin' || user?.role === 'educador'
  const canSeeRaioX = Boolean(isEducatorOrAdmin && raiox.eligible?.isEligible)
  // Marco datado na linha do tempo apenas quando o Raio-X está concluído.
  const showRaioXMilestone = canSeeRaioX && raiox.status === 'concluido'
  const raioxMilestoneDate =
    raiox.session?.validated_at || raiox.pointA?.registrado_em || raiox.lastActivityAt

  const loadData = async () => {
    if (!id) return
    try {
      const p = await pb.collection('participants').getOne(id, {
        expand: 'program_id,educador_id',
      })
      setParticipant(p)

      // Educador pode abrir o diário de QUALQUER cliente — sem checagem de acesso por programa.
      setAccessDenied(false)

      // Diário de conversas ordenado por data (mais recente primeiro)
      const convs = await pb.collection('conversations').getFullList({
        filter: `participant_id = "${id}"`,
        sort: '-date,-created',
      })
      setConversations(convs)
      setFutureConversations(convs.filter((c: any) => c.status === 'agendada'))

      // Descobertas do cliente (mescladas na mesma linha do tempo do diário)
      const discs = await pb
        .collection('discoveries')
        .getFullList({
          filter: `participant_id = "${id}"`,
          sort: '-discovery_date,-created',
        })
        .catch(() => [])
      setDiscoveries(
        discs.map((d: any) => ({
          type: 'discovery' as const,
          id: d.id,
          date: (d.discovery_date || d.created || '').split(' ')[0] || null,
          created: d.created,
          personal_history: d.personal_history || '',
          company_name: d.company_name || '',
          company_business: d.company_business || '',
          company_challenge: d.company_challenge || '',
          personal_challenge: d.personal_challenge || '',
          indispensable: d.indispensable || '',
          desires: d.desires || '',
          health_restrictions: d.health_restrictions || '',
          attachment: d.attachment || '',
          attachmentUrl: d.attachment ? pb.files.getUrl(d, d.attachment) : null,
          expand: d.expand,
        })),
      )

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
  useRealtime('discoveries', () => loadData())
  useRealtime('commitments', () => loadData())
  useRealtime('participants', () => loadData())

  // Linha do tempo unificada: conversas (por date) + descobertas (por discovery_date,
  // com fallback para created), mais recente primeiro — mesma ordenação da História.
  const timeline = useMemo<DiaryTimelineItem[]>(() => {
    const convItems: DiaryTimelineItem[] = conversations.map((c) => ({
      type: 'conversation' as const,
      id: c.id,
      date: c.date || null,
      created: c.created,
      record: c,
    }))
    const raioxItems: DiaryTimelineItem[] =
      showRaioXMilestone && raioxMilestoneDate
        ? [
            {
              type: 'raiox' as const,
              id: 'raiox-milestone',
              date: raioxMilestoneDate.split(' ')[0] || raioxMilestoneDate,
              created: raioxMilestoneDate,
            },
          ]
        : []
    return [...convItems, ...discoveries, ...raioxItems].sort((a, b) => {
      const dateA = a.date || a.created || ''
      const dateB = b.date || b.created || ''
      return new Date(dateB).getTime() - new Date(dateA).getTime()
    })
  }, [conversations, discoveries, showRaioXMilestone, raioxMilestoneDate])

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

  if (accessDenied) {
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
      <ClientContextCard participant={participant} />

      {/* Tabs: Diário [Cliente] | Diário de Conversas | Diário de Descobertas | Compromissos | Raio-X */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b pb-2">
          <TabsList className="bg-transparent border-0 rounded-none h-auto p-0 space-x-6">
            <TabsTrigger
              value="diary"
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-1 py-2 font-medium text-base"
            >
              Diário {participant.name} ({timeline.length})
            </TabsTrigger>
            <TabsTrigger
              value="conversations"
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-1 py-2 font-medium text-base"
            >
              Diário de Conversas ({conversations.length})
            </TabsTrigger>
            <TabsTrigger
              value="discoveries"
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-1 py-2 font-medium text-base"
            >
              Diário de Descobertas ({discoveries.length})
            </TabsTrigger>
            <TabsTrigger
              value="commitments"
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-1 py-2 font-medium text-base"
            >
              Compromissos ({commitments.length + futureConversations.length})
            </TabsTrigger>
            {canSeeRaioX && (
              <TabsTrigger
                value="raiox"
                className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-1 py-2 font-medium text-base"
              >
                Raio-X
              </TabsTrigger>
            )}
          </TabsList>
        </div>

        {/* Tab 1: Diário [Cliente] — linha do tempo completa (conversas + descobertas + Raio-X) */}
        <TabsContent value="diary" className="space-y-6 pt-2">
          <ChronologicalList
            items={timeline}
            user={user}
            participant={participant}
            educatorProgramIds={educatorProgramIds}
            onOpenRaioX={() => setActiveTab('raiox')}
          />
        </TabsContent>

        {/* Tab 2: Diário de Conversas — somente conversas */}
        <TabsContent value="conversations" className="space-y-6 pt-2">
          <ChronologicalList
            items={timeline.filter((i) => i.type === 'conversation')}
            user={user}
            participant={participant}
            educatorProgramIds={educatorProgramIds}
          />
        </TabsContent>

        {/* Tab 3: Diário de Descobertas — somente descobertas */}
        <TabsContent value="discoveries" className="space-y-6 pt-2">
          {discoveries.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground bg-stone-50/60 border rounded-xl border-dashed">
              <Sparkles className="w-10 h-10 mx-auto text-stone-300 mb-2" />
              <p className="font-medium">Nenhuma descoberta registrada para este cliente ainda.</p>
              <p className="text-sm text-stone-500 mt-1">
                Use o botão "Novas Descobertas" acima para registrar a primeira descoberta.
              </p>
            </div>
          ) : (
            <ChronologicalList
              items={timeline.filter((i) => i.type === 'discovery')}
              user={user}
              participant={participant}
              educatorProgramIds={educatorProgramIds}
            />
          )}{' '}
        </TabsContent>

        {/* Tab 4: Compromissos */}
        <TabsContent value="commitments" className="pt-2">
          <div className="space-y-6">
            {/* Conversas Futuras agendadas */}
            {futureConversations.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-stone-900 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-metanoia-orange-600" />
                  Conversas Futuras Agendadas ({futureConversations.length})
                </h3>
                <div className="grid sm:grid-cols-2 gap-4">
                  {futureConversations.map((conv) => {
                    const rawDate = conv.future_date || conv.date
                    const convDate = rawDate ? new Date(rawDate) : null
                    const formattedDate = convDate
                      ? format(convDate, 'dd/MM/yyyy')
                      : 'Data a definir'

                    return (
                      <Card
                        key={`future-${conv.id}`}
                        className="border-metanoia-orange-200 bg-amber-50/30 hover:border-metanoia-orange-400 hover:shadow-sm transition-all"
                      >
                        <CardContent className="p-4 flex flex-col justify-between gap-3 h-full">
                          <div className="space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <Link
                                to={`/conversations/${conv.id}/edit`}
                                className="group inline-flex items-center gap-1.5"
                              >
                                <span className="font-semibold text-base text-stone-900 group-hover:text-primary transition-colors underline-offset-2 hover:underline">
                                  Conversa — {participant.name}
                                </span>
                              </Link>
                              <Badge
                                variant="outline"
                                className="text-xs font-semibold border-amber-300 bg-amber-100 text-amber-900 shrink-0"
                              >
                                Conversa futura
                              </Badge>
                            </div>

                            <div className="flex items-center gap-2 text-sm font-semibold text-amber-900">
                              <Calendar className="w-4 h-4 text-metanoia-orange-600 shrink-0" />
                              <span>Data prevista: {formattedDate}</span>
                            </div>

                            {conv.confidential_notes && (
                              <p className="text-xs text-stone-600 line-clamp-3 bg-white/70 p-2 rounded border border-amber-100 italic">
                                "{conv.confidential_notes}"
                              </p>
                            )}
                          </div>

                          <div className="pt-2 border-t border-amber-200/60 flex items-center justify-between gap-2 flex-wrap">
                            <Button variant="ghost" size="sm" className="h-8 text-xs px-2" asChild>
                              <Link to={`/conversations/${conv.id}/edit`}>
                                <Pencil className="w-3.5 h-3.5 mr-1" /> Abrir Registro
                              </Link>
                            </Button>

                            {convDate && (
                              <CalendarExport
                                title={`Conversa — ${participant.name}`}
                                description={
                                  conv.confidential_notes || `Conversa com ${participant.name}`
                                }
                                startDate={convDate}
                                durationMinutes={conv.duration || 60}
                              />
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Outros Compromissos do Participante */}
            <div className="space-y-3">
              {futureConversations.length > 0 && (
                <h3 className="text-sm font-semibold text-stone-900 flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-stone-500" />
                  Outros Compromissos & Metas ({commitments.length})
                </h3>
              )}
              <div className="grid sm:grid-cols-2 gap-4">
                {commitments.map((c) => (
                  <Card
                    key={c.id}
                    className={c.status === 'realizado' ? 'bg-stone-50 opacity-70' : ''}
                  >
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
                {commitments.length === 0 && futureConversations.length === 0 && (
                  <div className="col-span-full text-center py-12 text-muted-foreground bg-stone-50 border rounded-lg border-dashed">
                    Nenhum compromisso registrado para este cliente.
                  </div>
                )}
              </div>
            </div>
          </div>
        </TabsContent>

        {/* Tab 5: Raio-X — apenas educador/admin com vínculo ativo em Alta Potência */}
        {canSeeRaioX && (
          <TabsContent value="raiox" className="pt-2">
            <RaioXTab participant={participant} data={raiox} />
          </TabsContent>
        )}
      </Tabs>
    </div>
  )
}

/** Lista cronológica (mais recente primeiro) de conversas + descobertas + Raio-X. */
function ChronologicalList({
  items,
  user,
  participant,
  educatorProgramIds,
  onOpenRaioX,
}: {
  items: DiaryTimelineItem[]
  user: any
  participant: any
  educatorProgramIds: string[]
  onOpenRaioX?: () => void
}) {
  return (
    <>
      {items.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground bg-stone-50/60 border rounded-xl border-dashed">
          <BookOpen className="w-10 h-10 mx-auto text-stone-300 mb-2" />
          <p className="font-medium">Nenhum registro encontrado neste diário ainda.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {items.map((item) => (
            <DiaryTimelineEntry
              key={item.type === 'discovery' ? `disc-${item.id}` : item.id}
              item={item}
              user={user}
              participant={participant}
              educatorProgramIds={educatorProgramIds}
              onOpenRaioX={onOpenRaioX}
            />
          ))}
        </div>
      )}
    </>
  )
}

/** Entrada única da linha do tempo: card de conversa, descoberta ou marco do Raio-X. */
function DiaryTimelineEntry({
  item,
  user,
  participant,
  educatorProgramIds,
  onOpenRaioX,
}: {
  item: DiaryTimelineItem
  user: any
  participant: any
  educatorProgramIds: string[]
  onOpenRaioX?: () => void
}) {
  if (item.type === 'discovery') {
    return <DiscoveryTimelineCard discovery={item} />
  }
  if (item.type === 'raiox') {
    return <RaioXTimelineCard date={item.date} onOpen={onOpenRaioX} />
  }

  const conv = item.record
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
              {conv.status === 'agendada' ? 'Conversa futura' : 'Realizada'}
            </Badge>
            <Badge variant="secondary" className="text-xs">
              {FORMAT_LABELS[conv.format] || conv.format || 'Conversa'}
            </Badge>
            {/* Selinho colorido do programa originador */}
            {(conv.expand?.program_id?.name || participant?.expand?.program_id?.name) && (
              <ProgramBadge
                name={conv.expand?.program_id?.name || participant?.expand?.program_id?.name}
                size="sm"
              />
            )}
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
                    Tem certeza que deseja apagar a conversa de <strong>{convDateFormatted}</strong>
                    ? Esta ação não pode ser desfeita.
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
            <p className="italic text-sm sm:text-base leading-relaxed">"{conv.synthesis}"</p>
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
              {conv.consciencia || <span className="text-stone-400 italic">Não informado</span>}
            </p>
          </div>

          {/* Significado */}
          <div className="p-4 rounded-lg bg-stone-50/50 border border-stone-200/80 space-y-1.5">
            <div className="flex items-center gap-1.5 text-primary font-semibold text-sm">
              <Lightbulb className="w-4 h-4" />
              <span>Significado</span>
            </div>
            <p className="text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
              {conv.escolha || <span className="text-stone-400 italic">Não informado</span>}
            </p>
          </div>

          {/* Experimentação */}
          <div className="p-4 rounded-lg bg-stone-50/50 border border-stone-200/80 space-y-1.5">
            <div className="flex items-center gap-1.5 text-metanoia-orange-700 font-semibold text-sm">
              <Wrench className="w-4 h-4" />
              <span>Experimentação</span>
            </div>
            <p className="text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
              {conv.realizacao || <span className="text-stone-400 italic">Não informado</span>}
            </p>
          </div>

          {/* Incorporação */}
          <div className="p-4 rounded-lg bg-stone-50/50 border border-stone-200/80 space-y-1.5">
            <div className="flex items-center gap-1.5 text-metanoia-orange-700 font-semibold text-sm">
              <Target className="w-4 h-4" />
              <span>Incorporação</span>
            </div>
            <p className="text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
              {conv.impacto || <span className="text-stone-400 italic">Não informado</span>}
            </p>
          </div>

          {/* Realizações (3R) */}
          <div className="p-4 rounded-lg bg-stone-50/50 border border-stone-200/80 space-y-1.5">
            <div className="flex items-center gap-1.5 text-stone-900 font-semibold text-sm">
              <CheckCircle2 className="w-4 h-4 text-metanoia-green-600" />
              <span>Realizações (3R)</span>
            </div>
            <p className="text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
              {conv.realizacoes || <span className="text-stone-400 italic">Não informado</span>}
            </p>
          </div>

          {/* Resultados (3R) */}
          <div className="p-4 rounded-lg bg-stone-50/50 border border-stone-200/80 space-y-1.5">
            <div className="flex items-center gap-1.5 text-stone-900 font-semibold text-sm">
              <TrendingUp className="w-4 h-4 text-metanoia-green-600" />
              <span>Resultados (3R)</span>
            </div>
            <p className="text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
              {conv.resultados || <span className="text-stone-400 italic">Não informado</span>}
            </p>
          </div>

          {/* Região de Lucro (3R) */}
          <div className="p-4 rounded-lg bg-stone-50/50 border border-stone-200/80 space-y-1.5">
            <div className="flex items-center gap-1.5 text-stone-900 font-semibold text-sm">
              <Coins className="w-4 h-4 text-[#D76B00]" />
              <span>Região de Lucro (3R)</span>
            </div>
            <p className="text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
              {conv.regiao_de_lucro || <span className="text-stone-400 italic">Não informado</span>}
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
              <p className="text-sm text-stone-400 italic">Sem registro</p>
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
}

/**
 * Marco do Raio-X concluído na linha do tempo do Diário [Cliente] —
 * mesmo padrão dos cards de descobertas, com link para o detalhe (aba Raio-X).
 */
function RaioXTimelineCard({ date, onOpen }: { date: string | null; onOpen?: () => void }) {
  const dateFormatted = date ? format(new Date(date), 'dd/MM/yyyy') : 'Data não definida'

  return (
    <Card className="overflow-hidden border-metanoia-green-200 shadow-sm hover:shadow transition-all">
      {/* Header: Data do marco + Badge Raio-X */}
      <CardHeader className="bg-metanoia-green-50/70 border-b border-metanoia-green-100 py-3.5 px-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-metanoia-green-600" />
              <span className="font-serif font-bold text-lg text-stone-900">{dateFormatted}</span>
            </div>
            <Badge
              variant="secondary"
              className="text-xs bg-metanoia-green-100 text-metanoia-green-800 border border-metanoia-green-200 flex items-center gap-1 font-semibold"
            >
              <Compass className="w-3 h-3 text-metanoia-green-600" />
              Raio-X
            </Badge>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-6 space-y-3">
        <div className="p-4 bg-metanoia-green-50/50 rounded-lg text-stone-800 border-l-4 border-metanoia-green-400">
          <span className="text-xs font-bold uppercase tracking-wider text-metanoia-green-800 block mb-1">
            Raio-X concluído
          </span>
          <p className="text-sm sm:text-base leading-relaxed">
            O cliente concluiu o Raio-X: a síntese "Meu Ponto de Partida" foi validada e os
            registros datados (Ponto A e Ponto B) foram criados nesta data.
          </p>
        </div>
        <Button variant="outline" size="sm" className="h-8 text-xs" onClick={onOpen}>
          <Compass className="w-3.5 h-3.5 mr-1" /> Ver Raio-X completo
        </Button>
      </CardContent>
    </Card>
  )
}

/**
 * Card de descoberta na linha do tempo do diário — consistente com o card
 * de descobertas da página de História (History.tsx).
 */
function DiscoveryTimelineCard({ discovery }: { discovery: DiaryDiscovery }) {
  const { user } = useAuth()
  const disc = discovery
  const dateFormatted = disc.date
    ? format(new Date(disc.date), 'dd/MM/yyyy')
    : disc.created
      ? format(new Date(disc.created), 'dd/MM/yyyy')
      : 'Data não definida'

  return (
    <Card className="overflow-hidden border-metanoia-orange-200/90 shadow-sm hover:shadow transition-all">
      {/* Header: Data informada + Badge Descobertas */}
      <CardHeader className="bg-metanoia-orange-50/70 border-b border-metanoia-orange-100 py-3.5 px-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-metanoia-orange-600" />
              <span className="font-serif font-bold text-lg text-stone-900">{dateFormatted}</span>
            </div>
            <Badge
              variant="secondary"
              className="text-xs bg-metanoia-orange-100 text-metanoia-orange-800 border border-metanoia-orange-200 flex items-center gap-1 font-semibold"
            >
              <Sparkles className="w-3 h-3 text-metanoia-orange-600" />
              Descobertas
            </Badge>
            {/* Selinho colorido com o programa originador */}
            {(disc.expand?.program_id?.name ||
              disc.expand?.participant_id?.expand?.program_id?.name) && (
              <ProgramBadge
                name={
                  disc.expand?.program_id?.name ||
                  disc.expand?.participant_id?.expand?.program_id?.name
                }
                size="sm"
              />
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <Link
              to={`/conversations/discoveries/${disc.id}/edit`}
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" /> Editar
            </Link>
            {canDeleteDiscovery(user) && (
              <DeleteConfirmationDialog
                title="Apagar Descoberta"
                description={
                  <>
                    Tem certeza que deseja apagar a descoberta de <strong>{dateFormatted}</strong>?
                    Esta ação não pode ser desfeita.
                  </>
                }
                onConfirm={() => deleteDiscovery(disc.id)}
                onSuccessMessage="Descoberta apagada com sucesso."
              />
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-6 space-y-4">
        {/* Experiências */}
        {disc.personal_history && (
          <div className="p-3.5 bg-stone-50/80 rounded-lg border border-stone-200/80 space-y-1">
            <div className="flex items-center gap-1.5 text-stone-900 font-semibold text-xs sm:text-sm">
              <User className="w-4 h-4 text-primary shrink-0" />
              <span>Experiências</span>
            </div>
            <p className="text-xs sm:text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
              {disc.personal_history}
            </p>
          </div>
        )}

        {/* Obra & Negócio */}
        {(disc.company_name || disc.company_business || disc.company_challenge) && (
          <div className="p-3.5 bg-stone-50/80 rounded-lg border border-stone-200/80 space-y-2">
            <div className="flex items-center gap-1.5 text-stone-900 font-semibold text-xs sm:text-sm">
              <Building2 className="w-4 h-4 text-primary shrink-0" />
              <span>Obra & Negócio</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs sm:text-sm">
              {disc.company_name && (
                <div>
                  <span className="font-semibold text-stone-700 block">Obra:</span>
                  <span className="text-stone-600">{disc.company_name}</span>
                </div>
              )}
              {disc.company_business && (
                <div>
                  <span className="font-semibold text-stone-700 block">Negócio da obra:</span>
                  <span className="text-stone-600">{disc.company_business}</span>
                </div>
              )}
            </div>
            {disc.company_challenge && (
              <div className="pt-1 text-xs sm:text-sm">
                <span className="font-semibold text-stone-700 block">Desafio da obra:</span>
                <p className="text-stone-600 whitespace-pre-wrap leading-relaxed">
                  {disc.company_challenge}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Desafio Pessoal, Indispensável e Desejos */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {disc.personal_challenge && (
            <div className="p-3 bg-metanoia-orange-50/40 rounded-lg border border-metanoia-orange-200/80 space-y-1">
              <div className="flex items-center gap-1 text-metanoia-orange-950 font-semibold text-xs sm:text-sm">
                <Target className="w-3.5 h-3.5 text-metanoia-orange-600 shrink-0" />
                <span>Desafio Pessoal</span>
              </div>
              <p className="text-xs sm:text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                {disc.personal_challenge}
              </p>
            </div>
          )}

          {disc.indispensable && (
            <div className="p-3 bg-stone-50/80 rounded-lg border border-stone-200/80 space-y-1">
              <div className="flex items-center gap-1 text-stone-900 font-semibold text-xs sm:text-sm">
                <Sparkles className="w-3.5 h-3.5 text-primary shrink-0" />
                <span>Indispensável</span>
              </div>
              <p className="text-xs sm:text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                {disc.indispensable}
              </p>
            </div>
          )}

          {disc.desires && (
            <div className="p-3 bg-metanoia-green-50/40 rounded-lg border border-metanoia-green-200/80 space-y-1">
              <div className="flex items-center gap-1 text-metanoia-green-950 font-semibold text-xs sm:text-sm">
                <Heart className="w-3.5 h-3.5 text-metanoia-green-600 shrink-0" />
                <span>Desejos</span>
              </div>
              <p className="text-xs sm:text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                {disc.desires}
              </p>
            </div>
          )}
        </div>

        {/* Anexo (Imagem inline ou PDF como link) */}
        {disc.attachmentUrl && (
          <div className="p-3 bg-stone-50/80 rounded-lg border border-stone-200/80 space-y-2">
            <div className="flex items-center gap-1.5 text-stone-900 font-semibold text-xs sm:text-sm">
              <Paperclip className="w-4 h-4 text-primary shrink-0" />
              <span>Anexo</span>
            </div>
            {!isPdfAttachment(disc.attachment) ? (
              <img
                src={disc.attachmentUrl}
                alt="Anexo da descoberta"
                className="max-h-96 w-auto rounded-md border border-stone-100 object-contain"
              />
            ) : (
              <a
                href={disc.attachmentUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 text-xs sm:text-sm text-primary underline"
              >
                <FileText className="w-4 h-4 text-red-500" />
                Abrir PDF anexado
              </a>
            )}
          </div>
        )}

        {/* Outras informações importantes */}
        {disc.health_restrictions && (
          <div className="p-3 bg-red-50/40 rounded-lg border border-red-200/80 space-y-1">
            <div className="flex items-center gap-1.5 text-red-950 font-semibold text-xs sm:text-sm">
              <Heart className="w-3.5 h-3.5 text-red-600 shrink-0" />
              <span>Outras informações importantes</span>
            </div>
            <p className="text-xs sm:text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
              {disc.health_restrictions}
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
