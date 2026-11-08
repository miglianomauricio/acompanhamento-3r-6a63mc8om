import { useEffect, useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { VoiceInputButton } from '@/components/VoiceInputButton'
import { Skeleton } from '@/components/ui/skeleton'
import { Separator } from '@/components/ui/separator'
import { Badge } from '@/components/ui/badge'
import { toast } from '@/hooks/use-toast'
import {
  ArrowLeft,
  Sparkles,
  Loader2,
  CheckCircle2,
  Play,
  Square,
  Copy,
  FileText,
  PenLine,
  Lock,
  Send,
  MessageCircle,
  Users,
  Check,
  AlertCircle,
  Plus,
  Trash2,
  HelpCircle,
  ExternalLink,
  MoreVertical,
  Archive,
  ArchiveRestore,
  Copy as CopyIcon,
  XCircle,
  ArrowUp,
  ArrowDown,
  Info,
} from 'lucide-react'
import {
  saveBalancoInvites,
  matchBalancoInvite,
  BalancoInviteItem,
  duplicateBalanco,
  deleteBalanco,
  archiveBalanco,
  unarchiveBalanco,
  cancelBalanco,
} from '@/services/balanco'

type BalancoProposal = {
  transformation_pretendida: string
  dimensions: {
    name: string
    intencao_compreensao?: string
    leader_question: string
    collaborator_question: string
    leader_questions?: { text: string; kind?: string }[]
    collaborator_questions?: { text: string; kind?: string }[]
  }[]
}

type BalancoDetail = {
  id: string
  company_name: string
  challenge_text: string
  transformation_pretendida?: string
  ciclo?: string
  periodo?: string
  status: string
  instrument_version: number
  link_token: string
  proposal?: BalancoProposal | null
  notes?: string
  devolutiva_draft?:
    | string
    | { text?: string; blocks?: { type: string; text?: string; url?: string; caption?: string }[] }
    | null
  consolidation?: {
    points?: { id: string; text: string; category: string; refs?: string[] }[]
    charts?: unknown
  } | null
  counts?: { total: number; concluidas: number }
  stats?: {
    total_convidados: number
    iniciadas: number
    concluidas: number
    em_andamento: number
    sem_participacao: number
    adesao_percent: number | null
    concluidas_unicas: number
    concluidas_sem_match: number
  }
  nominal_list?: {
    id: string
    source: 'invite' | 'participation'
    invite_id?: string
    participation_id?: string
    name: string
    celular?: string
    situacao: 'Aguardando participação' | 'Em andamento' | 'Concluído' | 'Correspondência pendente'
    situacao_raw: string
    last_activity?: string
    match_status: 'none' | 'confirmed' | 'pending' | 'unmatched_participation'
    matched_invite_id?: string
    matched_participation_id?: string
    match_note?: string
  }[]
  participations?: {
    id: string
    role: string
    display_name: string
    celular?: string
    participant_name?: string
    status: string
    instrument_version?: number
    answers: { id: string; question_label: string; answer_text: string }[]
  }[]
}

const STATUS_LABEL: Record<string, string> = {
  rascunho: 'Rascunho',
  coleta_em_andamento: 'Coleta em andamento',
  coleta_encerrada: 'Coleta encerrada',
  consolidacao_disponivel: 'Consolidação disponível',
  curadoria_em_andamento: 'Curadoria em andamento',
  devolutiva_publicada: 'Devolutiva publicada',
}

export default function BalancoDetailAdmin() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [detail, setDetail] = useState<BalancoDetail | null>(null)
  const [proposal, setProposal] = useState<BalancoProposal | null>(null)
  const [loading, setLoading] = useState(true)
  const [working, setWorking] = useState<string | null>(null)
  const [tab, setTab] = useState<'instrumento' | 'consolidacao' | 'curadoria'>('instrumento')
  const [notes, setNotes] = useState('')
  const [devolutivaText, setDevolutivaText] = useState('')
  const [devolutivaBlocks, setDevolutivaBlocks] = useState<
    { type: string; text?: string; url?: string; caption?: string; id?: string; key?: string }[]
  >([])
  const [imageDialog, setImageDialog] = useState(false)
  const [imageUrl, setImageUrl] = useState('')
  const [imageCaption, setImageCaption] = useState('')

  // Chat com IA da Curadoria
  const [chatMessages, setChatMessages] = useState<
    { role: 'user' | 'assistant'; content: string }[]
  >([])
  const [chatInput, setChatInput] = useState('')
  const [chatLoading, setChatLoading] = useState(false)

  // Gestão de Convidados
  const [inviteModalOpen, setInviteModalOpen] = useState(false)
  const [inviteList, setInviteList] = useState<BalancoInviteItem[]>([])
  const [newInviteName, setNewInviteName] = useState('')
  const [newInviteCelular, setNewInviteCelular] = useState('')
  const [bulkNames, setBulkNames] = useState('')
  const [bulkMode, setBulkMode] = useState(false)
  const [savingInvites, setSavingInvites] = useState(false)

  // Diálogos de Gestão do Balanço
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [archiveDialogOpen, setArchiveDialogOpen] = useState(false)
  const [archiving, setArchiving] = useState(false)
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [duplicating, setDuplicating] = useState(false)

  // Mensagem de convite editável
  const defaultInviteMessage = (link: string) =>
    `Olá!\n\nEstamos iniciando o Balanço do Desafio da nossa Obra.\n\nPeço que compartilhe o link abaixo com os colaboradores que você selecionou para participar desta avaliação.\n\nCada pessoa poderá responder diretamente pelo celular, sem precisar criar cadastro ou senha.\n\nO acompanhamento da participação será realizado pela equipe metanoia, e as respostas serão tratadas de forma confidencial, com devolutiva coletiva.\n\n${link}`

  const [inviteMessage, setInviteMessage] = useState('')

  const load = async () => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const res: any = await pb.send(`/backend/v1/balanco/detail?id=${encodeURIComponent(id)}`, {})
      setDetail(res)
      setProposal(res.proposal || null)
      setNotes(res.notes || '')
      const link = res.link_token ? `${window.location.origin}/balanco/${res.link_token}` : ''
      setInviteMessage((prev) => (prev ? prev : link ? defaultInviteMessage(link) : ''))
      if (res.devolutiva_draft) {
        try {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const d =
            typeof res.devolutiva_draft === 'string'
              ? JSON.parse(res.devolutiva_draft as any)
              : res.devolutiva_draft
          setDevolutivaText(d.text || '')
          setDevolutivaBlocks(d.blocks || [])
        } catch {
          setDevolutivaText(String(res.devolutiva_draft || ''))
        }
      }
    } catch {
      toast({ title: 'Erro ao carregar balanço', variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const call = async (action: string, body: Record<string, unknown>) => {
    setWorking(action)
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const res: any = await pb.send(`/backend/v1/balanco/${action}`, {
        method: 'POST',
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        body: JSON.stringify({ balance_id: id, ...body }) as any,
      })
      await load()
      return res
    } catch (e) {
      toast({ title: 'Operação falhou', description: String(e), variant: 'destructive' })
      return null
    } finally {
      setWorking(null)
    }
  }

  if (loading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (!detail) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          Balanço não encontrado.
        </CardContent>
      </Card>
    )
  }

  const st = detail.status
  const dims = proposal?.dimensions || []

  // Validação do instrumento para ativação
  const hasDimensions = Boolean(proposal && proposal.dimensions && proposal.dimensions.length > 0)
  const isInstrumentValid = Boolean(
    hasDimensions &&
    proposal?.dimensions.every((d) => {
      const hasLeaderQ =
        (d.leader_questions &&
          d.leader_questions.some((q) => q.text && q.text.trim().length > 0)) ||
        Boolean(d.leader_question && d.leader_question.trim().length > 0)
      const hasColabQ =
        (d.collaborator_questions &&
          d.collaborator_questions.some((q) => q.text && q.text.trim().length > 0)) ||
        Boolean(d.collaborator_question && d.collaborator_question.trim().length > 0)
      return Boolean(d.name && d.name.trim().length > 0 && hasLeaderQ && hasColabQ)
    }),
  )

  const updateDim = (
    di: number,
    patch: Partial<{
      name: string
      intencao_compreensao: string
      leader_question: string
      collaborator_question: string
    }>,
  ) => {
    if (!proposal) return
    const next = {
      ...proposal,
      dimensions: proposal.dimensions.map((d, i) => (i === di ? { ...d, ...patch } : d)),
    }
    setProposal(next)
  }

  const moveDim = (fromIndex: number, toIndex: number) => {
    if (!proposal) return
    if (toIndex < 0 || toIndex >= proposal.dimensions.length) return
    const arr = [...proposal.dimensions]
    const [moved] = arr.splice(fromIndex, 1)
    arr.splice(toIndex, 0, moved)
    setProposal({ ...proposal, dimensions: arr })
  }
  const updateQ = (
    di: number,
    role: 'leader' | 'collaborator',
    qi: number,
    patch: { text?: string; kind?: string },
  ) => {
    if (!proposal) return
    const next = {
      ...proposal,
      dimensions: proposal.dimensions.map((d, i) => {
        if (i !== di) return d
        const key = role === 'leader' ? 'leader_questions' : 'collaborator_questions'
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const arr: any[] = [...(d[key] || [])]
        arr[qi] = { ...arr[qi], ...patch }
        return { ...d, [key]: arr }
      }),
    }
    setProposal(next)
  }
  const addQ = (di: number, role: 'leader' | 'collaborator') => {
    if (!proposal) return
    const next = {
      ...proposal,
      dimensions: proposal.dimensions.map((d, i) => {
        if (i !== di) return d
        const key = role === 'leader' ? 'leader_questions' : 'collaborator_questions'
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return { ...d, [key]: [...(d[key] || []), { text: '', kind: 'aberta' }] }
      }),
    }
    setProposal(next)
  }
  const removeQ = (di: number, role: 'leader' | 'collaborator', qi: number) => {
    if (!proposal) return
    const next = {
      ...proposal,
      dimensions: proposal.dimensions.map((d, i) => {
        if (i !== di) return d
        const key = role === 'leader' ? 'leader_questions' : 'collaborator_questions'
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return { ...d, [key]: (d[key] || []).filter((_: unknown, j: number) => j !== qi) }
      }),
    }
    setProposal(next)
  }
  const removeDim = (di: number) => {
    if (!proposal) return
    setProposal({ ...proposal, dimensions: proposal.dimensions.filter((_, i) => i !== di) })
  }
  const addDim = () => {
    if (!proposal) return
    setProposal({
      ...proposal,
      dimensions: [
        ...proposal.dimensions,
        {
          name: 'Nova dimensão',
          intencao_compreensao: '',
          leader_question: '',
          collaborator_question: '',
          leader_questions: [{ text: '', kind: 'aberta' }],
          collaborator_questions: [{ text: '', kind: 'aberta' }],
        },
      ],
    })
  }

  // Ações de Gestão
  const handleDuplicate = async () => {
    setDuplicating(true)
    try {
      const res = await duplicateBalanco(id)
      toast({
        title: 'Balanço duplicado com sucesso',
        description: 'Abrindo nova cópia em rascunho...',
      })
      navigate(`/admin/balancos/${res.new_balance_id}`)
    } catch (e) {
      toast({ title: 'Erro ao duplicar', description: String(e), variant: 'destructive' })
    } finally {
      setDuplicating(false)
    }
  }

  const handleDelete = async () => {
    setDeleting(true)
    try {
      await deleteBalanco(id)
      toast({ title: 'Balanço excluído com sucesso' })
      setDeleteDialogOpen(false)
      navigate('/admin/balancos')
    } catch (e) {
      toast({ title: 'Não foi possível excluir', description: String(e), variant: 'destructive' })
    } finally {
      setDeleting(false)
    }
  }

  const handleArchive = async () => {
    setArchiving(true)
    try {
      await archiveBalanco(id)
      toast({ title: 'Balanço arquivado com sucesso' })
      setArchiveDialogOpen(false)
      await load()
    } catch (e) {
      toast({ title: 'Erro ao arquivar', description: String(e), variant: 'destructive' })
    } finally {
      setArchiving(false)
    }
  }

  const handleUnarchive = async () => {
    setArchiving(true)
    try {
      await unarchiveBalanco(id)
      toast({ title: 'Balanço desarquivado com sucesso' })
      await load()
    } catch (e) {
      toast({ title: 'Erro ao desarquivar', description: String(e), variant: 'destructive' })
    } finally {
      setArchiving(false)
    }
  }

  const handleCancel = async () => {
    setCancelling(true)
    try {
      await cancelBalanco(id)
      toast({ title: 'Balanço cancelado' })
      setCancelDialogOpen(false)
      await load()
    } catch (e) {
      toast({ title: 'Erro ao cancelar', description: String(e), variant: 'destructive' })
    } finally {
      setCancelling(false)
    }
  }

  const handleActivate = async () => {
    if (!isInstrumentValid) {
      toast({
        title: 'Instrumento incompleto',
        description:
          'Antes de ativar a coleta, precisamos construir e validar as perguntas deste Balanço.',
        variant: 'destructive',
      })
      return
    }
    await call('activate', { proposal })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Link to="/admin/balancos">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="h-4 w-4" /> Balanços
          </Button>
        </Link>
        <div className="flex-1">
          <h1 className="text-xl font-semibold">{detail.company_name}</h1>
          <p className="text-sm text-muted-foreground">
            Ciclo {detail.ciclo || '—'} · {detail.periodo || 'sem período'} · versão do instrumento
            v{detail.instrument_version}
          </p>
        </div>
        <Badge variant="outline">{STATUS_LABEL[st] || st}</Badge>
        <div className="flex flex-wrap items-center gap-2">
          {st === 'rascunho' && (
            <>
              <Button
                size="sm"
                variant={!proposal || !isInstrumentValid ? 'default' : 'outline'}
                onClick={() => {
                  setTab('instrumento')
                  call('propose', {})
                }}
                disabled={working === 'propose'}
              >
                {working === 'propose' ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-1" />
                ) : (
                  <Sparkles className="h-4 w-4 mr-1" />
                )}
                {proposal ? 'Regerar proposta com IA' : 'Propor com IA'}
              </Button>

              {proposal && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => call('save-instrument', { proposal })}
                  disabled={working === 'save-instrument'}
                >
                  Salvar ajustes
                </Button>
              )}

              <Button
                size="sm"
                onClick={handleActivate}
                disabled={working === 'activate' || !isInstrumentValid}
                title={
                  !isInstrumentValid
                    ? 'Antes de ativar a coleta, precisamos construir e validar as perguntas deste Balanço.'
                    : 'Aprovar e ativar coleta'
                }
              >
                <Play className="h-4 w-4 mr-1" /> Aprovar e ativar coleta
              </Button>
            </>
          )}
          {st === 'coleta_em_andamento' && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => call('close-collection', {})}
              disabled={working === 'close-collection'}
            >
              <Square className="h-4 w-4" /> Encerrar coleta
            </Button>
          )}
          {st === 'coleta_encerrada' && (
            <Button
              size="sm"
              onClick={() => call('consolidate', {})}
              disabled={working === 'consolidate'}
            >
              {working === 'consolidate' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              Gerar consolidação com IA
            </Button>
          )}
          {st === 'consolidacao_disponivel' && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => call('start-curation', {})}
              disabled={working === 'start-curation'}
            >
              <PenLine className="h-4 w-4" /> Iniciar curadoria
            </Button>
          )}
          {st === 'curadoria_em_andamento' && (
            <Button
              size="sm"
              onClick={() =>
                call('publish', { devolutiva: { text: devolutivaText, blocks: devolutivaBlocks } })
              }
              disabled={working === 'publish'}
            >
              <Send className="h-4 w-4" /> Publicar devolutiva
            </Button>
          )}

          {/* Menu de Ações no Cabeçalho */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="h-8 w-8 p-0" title="Mais ações">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              {st === 'rascunho' && (
                <>
                  <DropdownMenuItem onClick={() => setTab('instrumento')}>
                    <PenLine className="mr-2 h-4 w-4" /> Editar instrumento
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={handleDuplicate} disabled={duplicating}>
                    <CopyIcon className="mr-2 h-4 w-4" /> Duplicar balanço
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onClick={() => setDeleteDialogOpen(true)}
                  >
                    <Trash2 className="mr-2 h-4 w-4" /> Excluir balanço
                  </DropdownMenuItem>
                </>
              )}

              {st !== 'rascunho' && st !== 'arquivado' && (
                <>
                  <DropdownMenuItem onClick={handleDuplicate} disabled={duplicating}>
                    <CopyIcon className="mr-2 h-4 w-4" /> Duplicar instrumento
                  </DropdownMenuItem>

                  {st === 'coleta_em_andamento' && (
                    <>
                      <DropdownMenuItem onClick={() => call('close-collection', {})}>
                        <Square className="mr-2 h-4 w-4" /> Encerrar coleta
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        className="text-destructive focus:text-destructive"
                        onClick={() => setCancelDialogOpen(true)}
                      >
                        <XCircle className="mr-2 h-4 w-4" /> Cancelar balanço
                      </DropdownMenuItem>
                    </>
                  )}

                  {st !== 'coleta_em_andamento' && st !== 'cancelado' && (
                    <DropdownMenuItem
                      className="text-destructive focus:text-destructive"
                      onClick={() => setCancelDialogOpen(true)}
                    >
                      <XCircle className="mr-2 h-4 w-4" /> Cancelar balanço
                    </DropdownMenuItem>
                  )}

                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => setArchiveDialogOpen(true)}>
                    <Archive className="mr-2 h-4 w-4" /> Arquivar balanço
                  </DropdownMenuItem>

                  {/* Se for administrador e tentar excluir, haverá bloqueio explicativo no backend */}
                  <DropdownMenuItem
                    className="text-muted-foreground focus:text-destructive text-xs"
                    onClick={() => setDeleteDialogOpen(true)}
                  >
                    <Trash2 className="mr-2 h-3.5 w-3.5" /> Excluir permanentemente...
                  </DropdownMenuItem>
                </>
              )}

              {st === 'arquivado' && (
                <>
                  <DropdownMenuItem onClick={handleUnarchive} disabled={archiving}>
                    <ArchiveRestore className="mr-2 h-4 w-4" /> Desarquivar balanço
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={handleDuplicate} disabled={duplicating}>
                    <CopyIcon className="mr-2 h-4 w-4" /> Duplicar instrumento
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Guia visual de etapas da jornada do Balanço */}
      <Card className="bg-muted/20 border-muted">
        <CardContent className="p-4">
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Jornada do Balanço do Desafio
              </span>
              <span className="text-xs font-medium text-muted-foreground">
                {st === 'rascunho'
                  ? !proposal
                    ? 'Etapa 1 de 5: Proposta inicial'
                    : !isInstrumentValid
                      ? 'Etapa 2 de 5: Revisão do instrumento'
                      : 'Etapa 3 de 5: Pronto para ativação'
                  : st === 'coleta_em_andamento'
                    ? 'Etapa 4 de 5: Coleta de percepções ativa'
                    : 'Etapa 5 de 5: Consolidação e Devolutiva'}
              </span>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-5 gap-2 pt-1 text-xs">
              {/* Etapa 1: Desafio Declarado */}
              <div
                className={`p-2.5 rounded-md border transition-colors ${
                  detail.challenge_text
                    ? 'bg-card border-emerald-300 text-foreground'
                    : 'bg-muted/40 border-muted text-muted-foreground'
                }`}
              >
                <div className="flex items-center gap-1.5 font-medium">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  <span>1. Desafio da Obra</span>
                </div>
                <p className="text-[11px] text-muted-foreground mt-1 line-clamp-1">
                  Declarado pela liderança
                </p>
              </div>

              {/* Etapa 2: Proposta da IA */}
              <div
                className={`p-2.5 rounded-md border transition-colors ${
                  proposal && dims.length > 0
                    ? 'bg-card border-emerald-300 text-foreground'
                    : st === 'rascunho'
                      ? 'bg-amber-50/70 border-amber-300 text-amber-950 font-medium'
                      : 'bg-muted/40 border-muted text-muted-foreground'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1.5 font-medium">
                    {proposal && dims.length > 0 ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                    )}
                    <span>2. Proposta com IA</span>
                  </div>
                </div>
                <p className="text-[11px] text-muted-foreground mt-1">
                  {proposal && dims.length > 0
                    ? `${dims.length} dimensão(ões)`
                    : 'Pendente de geração'}
                </p>
              </div>

              {/* Etapa 3: Validação do Educador */}
              <div
                className={`p-2.5 rounded-md border transition-colors ${
                  isInstrumentValid
                    ? 'bg-card border-emerald-300 text-foreground'
                    : proposal && dims.length > 0
                      ? 'bg-amber-50/70 border-amber-300 text-amber-950 font-medium'
                      : 'bg-muted/40 border-muted text-muted-foreground'
                }`}
              >
                <div className="flex items-center gap-1.5 font-medium">
                  {isInstrumentValid ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <PenLine className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  )}
                  <span>3. Validação</span>
                </div>
                <p className="text-[11px] text-muted-foreground mt-1">
                  {isInstrumentValid
                    ? 'Perguntas completas'
                    : proposal
                      ? 'Revisão pendente'
                      : 'Aguardando proposta'}
                </p>
              </div>

              {/* Etapa 4: Ativação da Coleta */}
              <div
                className={`p-2.5 rounded-md border transition-colors ${
                  st === 'coleta_em_andamento'
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-950 font-medium'
                    : st !== 'rascunho'
                      ? 'bg-card border-emerald-300 text-foreground'
                      : isInstrumentValid
                        ? 'bg-sky-50/70 border-sky-300 text-sky-950'
                        : 'bg-muted/40 border-muted text-muted-foreground'
                }`}
              >
                <div className="flex items-center gap-1.5 font-medium">
                  {st !== 'rascunho' ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <Play className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  )}
                  <span>4. Ativação</span>
                </div>
                <p className="text-[11px] text-muted-foreground mt-1">
                  {st === 'coleta_em_andamento'
                    ? 'Coleta em andamento'
                    : st !== 'rascunho'
                      ? 'Coleta concluída'
                      : isInstrumentValid
                        ? 'Pronto para ativar'
                        : 'Bloqueado'}
                </p>
              </div>

              {/* Etapa 5: Link e Compartilhamento */}
              <div
                className={`p-2.5 rounded-md border transition-colors ${
                  detail.link_token && st === 'coleta_em_andamento'
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-950 font-medium'
                    : detail.link_token
                      ? 'bg-card border-muted text-muted-foreground'
                      : 'bg-muted/40 border-muted text-muted-foreground'
                }`}
              >
                <div className="flex items-center gap-1.5 font-medium">
                  {detail.link_token ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <Lock className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  )}
                  <span>5. Link e Convites</span>
                </div>
                <p className="text-[11px] text-muted-foreground mt-1">
                  {detail.link_token ? 'Link gerado e liberado' : 'Liberado após ativação'}
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium text-muted-foreground">Desafio</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="font-medium leading-relaxed">"{detail.challenge_text}"</p>
          {detail.transformation_pretendida ? (
            <p className="mt-2 text-sm text-muted-foreground">{detail.transformation_pretendida}</p>
          ) : null}
        </CardContent>
      </Card>

      <div className="flex gap-1 rounded-lg bg-muted p-1 w-fit">
        {(['instrumento', 'consolidacao', 'curadoria'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={
              'rounded-md px-3 py-1.5 text-sm font-medium ' +
              (tab === t ? 'bg-background shadow-sm' : 'text-muted-foreground')
            }
          >
            {t === 'instrumento'
              ? 'Instrumento'
              : t === 'consolidacao'
                ? 'Consolidação'
                : 'Curadoria'}
          </button>
        ))}
      </div>

      {tab === 'instrumento' && (
        <div className="space-y-6">
          {!proposal ? (
            <Card className="border-dashed border-2 bg-muted/20">
              <CardContent className="py-12 text-center space-y-4 max-w-lg mx-auto">
                <div className="mx-auto w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                  <Sparkles className="h-6 w-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-semibold text-foreground">
                    Instrumento ainda não proposto
                  </h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    Antes de ativar a coleta, precisamos construir e validar as perguntas deste
                    Balanço. A IA pode ler o desafio declarado da Obra e estruturar a transformação
                    pretendida, as dimensões investigativas e as perguntas de partida.
                  </p>
                </div>
                {st === 'rascunho' && (
                  <Button
                    onClick={() => call('propose', {})}
                    disabled={working === 'propose'}
                    className="shadow-sm"
                  >
                    {working === 'propose' ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    ) : (
                      <Sparkles className="h-4 w-4 mr-2" />
                    )}
                    Propor instrumento com IA
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Parte A: O que este Balanço busca compreender? */}
              <div className="space-y-3">
                <div className="border-l-4 border-primary pl-3">
                  <h2 className="text-base font-semibold">
                    Parte A — O que este Balanço busca compreender?
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Alinhamento entre o desafio original declarado pela Obra e a transformação
                    pretendida estruturada pela IA, sob validação do educador.
                  </p>
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  <Card className="bg-muted/30">
                    <CardHeader className="pb-2">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-xs">
                          Desafio da Obra
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          Preservado integralmente
                        </span>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm font-medium leading-relaxed italic text-foreground">
                        "{detail.challenge_text}"
                      </p>
                      <p className="mt-2 text-xs text-muted-foreground">
                        Expressão autêntica da liderança e da Obra para este ciclo.
                      </p>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary" className="text-xs">
                            Transformação pretendida
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            Proposta pela IA · Editável
                          </span>
                        </div>
                        {st !== 'rascunho' && (
                          <Badge variant="outline" className="text-xs">
                            Fixado
                          </Badge>
                        )}
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      <Textarea
                        rows={3}
                        value={proposal.transformation_pretendida}
                        disabled={st !== 'rascunho'}
                        onChange={(e) =>
                          setProposal({ ...proposal, transformation_pretendida: e.target.value })
                        }
                        placeholder="Descreva a transformação que este Balanço busca compreender..."
                        className="text-sm"
                      />
                      <p className="text-xs text-muted-foreground">
                        A IA nunca substitui a interpretação do educador. Você pode calibrar as
                        expressões para refletir o momento real da Obra.
                      </p>
                    </CardContent>
                  </Card>
                </div>
              </div>

              {/* Parte B: Quais dimensões queremos investigar? */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-l-4 border-primary pl-3">
                  <div>
                    <h2 className="text-base font-semibold">
                      Parte B — Quais dimensões queremos investigar?
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Cada dimensão traduz uma faceta da transformação em perguntas comparáveis
                      entre líder e colaboradores.
                    </p>
                  </div>
                  {st === 'rascunho' && (
                    <Button variant="outline" size="sm" onClick={addDim}>
                      <Plus className="mr-1 h-3.5 w-3.5" /> Nova dimensão
                    </Button>
                  )}
                </div>

                {dims.length === 0 ? (
                  <Card>
                    <CardContent className="py-8 text-center text-sm text-muted-foreground">
                      Nenhuma dimensão cadastrada. Adicione uma dimensão ou clique em "Propor com
                      IA".
                    </CardContent>
                  </Card>
                ) : (
                  dims.map((dim, di) => (
                    <Card key={di} className="overflow-hidden border">
                      <CardHeader className="bg-muted/20 pb-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                            <Badge
                              variant="outline"
                              className="h-6 w-6 rounded-full p-0 flex items-center justify-center text-xs font-semibold shrink-0"
                            >
                              {di + 1}
                            </Badge>
                            <Input
                              value={dim.name}
                              disabled={st !== 'rascunho'}
                              onChange={(e) => updateDim(di, { name: e.target.value })}
                              className="font-semibold text-sm max-w-md bg-background"
                              placeholder="Nome da dimensão (ex: Foco e Priorização)"
                            />
                          </div>

                          {st === 'rascunho' && (
                            <div className="flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0"
                                disabled={di === 0}
                                onClick={() => moveDim(di, di - 1)}
                                title="Mover para cima"
                              >
                                <ArrowUp className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0"
                                disabled={di === dims.length - 1}
                                onClick={() => moveDim(di, di + 1)}
                                title="Mover para baixo"
                              >
                                <ArrowDown className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 px-2 text-xs text-destructive hover:bg-destructive/10"
                                onClick={() => removeDim(di)}
                                title="Remover dimensão"
                              >
                                <Trash2 className="mr-1 h-3.5 w-3.5" /> Excluir
                              </Button>
                            </div>
                          )}
                        </div>

                        {/* O que queremos compreender nesta dimensão */}
                        <div className="mt-3 space-y-1">
                          <label className="text-xs font-semibold text-muted-foreground flex items-center gap-1">
                            <Info className="h-3 w-3 text-primary" /> O que queremos compreender
                            nesta dimensão
                          </label>
                          <Textarea
                            rows={2}
                            value={dim.intencao_compreensao || ''}
                            disabled={st !== 'rascunho'}
                            onChange={(e) =>
                              updateDim(di, { intencao_compreensao: e.target.value })
                            }
                            placeholder="Descreva o propósito educativo e investigativo desta dimensão..."
                            className="text-xs bg-background"
                          />
                        </div>
                      </CardHeader>

                      <CardContent className="pt-4 space-y-4">
                        <div className="grid gap-3 md:grid-cols-2">
                          {(['leader', 'collaborator'] as const).map((role) => {
                            const label =
                              role === 'leader' ? 'Pergunta ao Líder' : 'Pergunta ao Colaborador'
                            const mainKey =
                              role === 'leader' ? 'leader_question' : 'collaborator_question'
                            const listKey =
                              role === 'leader' ? 'leader_questions' : 'collaborator_questions'
                            // eslint-disable-next-line @typescript-eslint/no-explicit-any
                            const list: any[] = dim[listKey] || []
                            return (
                              <div
                                key={role}
                                className="rounded-md border bg-card p-3 space-y-2 shadow-xs"
                              >
                                <div className="flex items-center justify-between">
                                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                    {label}
                                  </p>
                                  <span className="text-[11px] text-muted-foreground">
                                    Central e comparável
                                  </span>
                                </div>
                                <Textarea
                                  rows={2}
                                  value={dim[mainKey]}
                                  disabled={st !== 'rascunho'}
                                  onChange={(e) =>
                                    updateDim(di, { [mainKey]: e.target.value } as never)
                                  }
                                  placeholder={`Pergunta central para o ${role === 'leader' ? 'líder' : 'colaborador'}...`}
                                  className="text-xs font-medium"
                                />

                                {/* Aprofundamentos */}
                                <div className="pt-2 border-t space-y-2">
                                  <p className="text-[11px] font-semibold text-muted-foreground">
                                    Perguntas de aprofundamento (opcionais)
                                  </p>
                                  {list.map((q, qi) => (
                                    <div key={qi} className="flex items-start gap-1">
                                      <Input
                                        value={q.text}
                                        disabled={st !== 'rascunho'}
                                        onChange={(e) =>
                                          updateQ(di, role, qi, { text: e.target.value })
                                        }
                                        placeholder="Pergunta de aprofundamento..."
                                        className="text-xs h-8"
                                      />
                                      {st === 'rascunho' && (
                                        <Button
                                          variant="ghost"
                                          size="sm"
                                          className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                                          onClick={() => removeQ(di, role, qi)}
                                        >
                                          ×
                                        </Button>
                                      )}
                                    </div>
                                  ))}
                                  {st === 'rascunho' && (
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className="text-xs h-7 px-2 text-primary"
                                      onClick={() => addQ(di, role)}
                                    >
                                      + aprofundamento
                                    </Button>
                                  )}
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </CardContent>
                    </Card>
                  ))
                )}

                {st === 'rascunho' && dims.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t">
                    <Button variant="outline" size="sm" onClick={addDim}>
                      <Plus className="mr-1 h-3.5 w-3.5" /> Adicionar outra dimensão
                    </Button>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => call('save-instrument', { proposal })}
                        disabled={working === 'save-instrument'}
                      >
                        {working === 'save-instrument' ? (
                          <Loader2 className="h-4 w-4 animate-spin mr-1" />
                        ) : null}
                        Salvar instrumento
                      </Button>
                      <Button
                        size="sm"
                        onClick={handleActivate}
                        disabled={working === 'activate' || !isInstrumentValid}
                        title={
                          !isInstrumentValid
                            ? 'Antes de ativar a coleta, precisamos construir e validar as perguntas deste Balanço.'
                            : 'Validar e ativar coleta agora'
                        }
                      >
                        {working === 'activate' ? (
                          <Loader2 className="h-4 w-4 animate-spin mr-1" />
                        ) : (
                          <Play className="h-4 w-4 mr-1" />
                        )}
                        Validar e ativar coleta
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {tab === 'consolidacao' && (
        <div className="space-y-3">
          {!detail.consolidation ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                Consolidação ainda não gerada. Encerre a coleta e gere com IA.
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Consolidação da IA
                </CardTitle>
                <CardDescription>
                  Cada ponto referencia as respostas que o fundamentam — clique para ver as
                  respostas originais.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {(
                  [
                    'percepcao_relatada',
                    'evidencia_apresentada',
                    'interpretacao_sugerida',
                    'informacao_desconhecida',
                  ] as const
                ).map((cat) => {
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  const list: any[] =
                    detail.consolidation?.points?.filter((p: any) => p.category === cat) || []
                  if (list.length === 0) return null
                  const labels: Record<string, string> = {
                    percepcao_relatada: 'Percepção relatada',
                    evidencia_apresentada: 'Evidência apresentada',
                    interpretacao_sugerida: 'Interpretação sugerida',
                    informacao_desconhecida: 'Informação desconhecida',
                  }
                  return (
                    <div key={cat} className="rounded-md border p-3 space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {labels[cat]}
                      </p>
                      {list.map((p: { id: string; text: string; refs?: string[] }, i: number) => (
                        <PointWithRefs
                          key={i}
                          point={p}
                          balanceId={id}
                          onAproveitar={(txt) => {
                            setDevolutivaBlocks((b) => [...b, { type: 'texto', text: txt }])
                            setTab('curadoria')
                            toast({ title: 'Trecho adicionado à devolutiva' })
                          }}
                        />
                      ))}
                    </div>
                  )
                })}
                {/* gráficos simples da consolidação (para inserir na devolutiva) */}
                {detail.consolidation?.charts ? (
                  <div className="rounded-md border p-3 text-sm text-muted-foreground">
                    Gráficos disponíveis: distribuição por dimensão.
                  </div>
                ) : null}
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {tab === 'curadoria' && (
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Coluna da esquerda: Anotações privadas e Diálogo investigativo com IA */}
          <div className="space-y-4">
            {/* Anotações privadas — isoladas, nunca publicadas */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <Lock className="h-4 w-4" /> Anotações privadas
                  </span>
                  <div className="flex items-center gap-2">
                    <VoiceInputButton
                      currentValue={notes}
                      onValueChange={setNotes}
                      onTranscript={(transcript) => {
                        const base = notes.trim()
                        setNotes(base ? `${base} ${transcript}` : transcript)
                      }}
                      title="Ditar anotações privadas (pt-BR)"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => call('save-notes', { notes })}
                      disabled={working === 'save-notes'}
                    >
                      Salvar anotações
                    </Button>
                  </div>
                </CardTitle>
                <CardDescription>Somente para você. Nunca aparecem na devolutiva.</CardDescription>
              </CardHeader>
              <CardContent>
                <Textarea
                  rows={6}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  onBlur={() => call('save-notes', { notes })}
                  placeholder="Suas anotações privadas de curadoria..."
                />
              </CardContent>
            </Card>

            {/* Chat de Curadoria com IA */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-primary" /> Diálogo com a IA
                </CardTitle>
                <CardDescription>
                  Investigue as respostas, aprofunde contradições e explore hipóteses educativas.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="max-h-60 overflow-y-auto space-y-2 rounded-md border p-2 text-xs bg-muted/20">
                  {chatMessages.length === 0 ? (
                    <p className="text-muted-foreground italic text-center py-4">
                      Pergunte sobre as respostas dos participantes, divergências ou lacunas.
                    </p>
                  ) : (
                    chatMessages.map((m, idx) => (
                      <div
                        key={idx}
                        className={
                          m.role === 'user'
                            ? 'ml-auto w-fit max-w-[85%] rounded-lg bg-primary px-3 py-2 text-primary-foreground'
                            : 'mr-auto w-fit max-w-[85%] rounded-lg bg-muted px-3 py-2 text-foreground'
                        }
                      >
                        <p className="font-semibold text-[10px] mb-0.5 uppercase tracking-wider opacity-75">
                          {m.role === 'user' ? 'Você (Educador)' : 'IA da Curadoria'}
                        </p>
                        <p className="whitespace-pre-line text-xs">{m.content}</p>
                      </div>
                    ))
                  )}
                  {chatLoading && (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground py-1">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Analisando respostas e fundamentando...</span>
                    </div>
                  )}
                </div>
                <div className="flex gap-2">
                  <Input
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    onKeyDown={async (e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault()
                        if (!chatInput.trim() || chatLoading) return
                        const userMsg = { role: 'user' as const, content: chatInput.trim() }
                        const next = [...chatMessages, userMsg]
                        setChatMessages(next)
                        setChatInput('')
                        setChatLoading(true)
                        try {
                          // eslint-disable-next-line @typescript-eslint/no-explicit-any
                          const res: any = await pb.send('/backend/v1/balanco/chat', {
                            method: 'POST',
                            // eslint-disable-next-line @typescript-eslint/no-explicit-any
                            body: JSON.stringify({ balance_id: id, messages: next }) as any,
                          })
                          if (res?.speech) {
                            setChatMessages([...next, { role: 'assistant', content: res.speech }])
                          }
                        } catch {
                          toast({ title: 'Erro no chat com a IA', variant: 'destructive' })
                        } finally {
                          setChatLoading(false)
                        }
                      }
                    }}
                    placeholder="Faça uma pergunta sobre os resultados..."
                    disabled={chatLoading}
                    className="text-xs"
                  />
                  <Button
                    size="sm"
                    disabled={!chatInput.trim() || chatLoading}
                    onClick={async () => {
                      if (!chatInput.trim() || chatLoading) return
                      const userMsg = { role: 'user' as const, content: chatInput.trim() }
                      const next = [...chatMessages, userMsg]
                      setChatMessages(next)
                      setChatInput('')
                      setChatLoading(true)
                      try {
                        // eslint-disable-next-line @typescript-eslint/no-explicit-any
                        const res: any = await pb.send('/backend/v1/balanco/chat', {
                          method: 'POST',
                          // eslint-disable-next-line @typescript-eslint/no-explicit-any
                          body: JSON.stringify({ balance_id: id, messages: next }) as any,
                        })
                        if (res?.speech) {
                          setChatMessages([...next, { role: 'assistant', content: res.speech }])
                        }
                      } catch {
                        toast({ title: 'Erro no chat com a IA', variant: 'destructive' })
                      } finally {
                        setChatLoading(false)
                      }
                    }}
                  >
                    <Send className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Coluna da direita: Editor da devolutiva */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <FileText className="h-4 w-4" /> Devolutiva
              </CardTitle>
              <CardDescription>
                Títulos, seções, negrito, imagens e gráficos. Rascunho salvo a qualquer momento.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    call('save-devolutiva', {
                      devolutiva: { text: devolutivaText, blocks: devolutivaBlocks },
                    })
                  }
                  disabled={working === 'save-devolutiva'}
                >
                  Salvar rascunho
                </Button>
                <Button variant="outline" size="sm" onClick={() => setImageDialog(true)}>
                  + imagem
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setDevolutivaBlocks((b) => [...b, { type: 'titulo', text: 'Novo título' }])
                  }
                >
                  + título
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setDevolutivaBlocks((b) => [...b, { type: 'negrito', text: '' }])}
                >
                  + negrito
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setDevolutivaBlocks((b) => [
                      ...b,
                      { type: 'grafico', text: 'Distribuição por dimensão' },
                    ])
                  }
                >
                  + gráfico da consolidação
                </Button>
                <VoiceInputButton
                  currentValue={devolutivaText}
                  onValueChange={setDevolutivaText}
                  onTranscript={(transcript) => {
                    const base = devolutivaText.trim()
                    setDevolutivaText(base ? `${base} ${transcript}` : transcript)
                  }}
                  showLabel
                  title="Ditar texto da devolutiva (pt-BR)"
                />
              </div>
              <Textarea
                rows={4}
                value={devolutivaText}
                onChange={(e) => setDevolutivaText(e.target.value)}
                placeholder="Texto principal da devolutiva (reescreva com suas palavras)..."
              />
              {devolutivaBlocks.map((b, i) => (
                <div key={i} className="flex items-start gap-1">
                  <Badge variant="secondary" className="mt-1 shrink-0">
                    {b.type}
                  </Badge>
                  {b.type === 'imagem' ? (
                    <div className="flex-1">
                      <img
                        src={b.url}
                        alt={b.caption || ''}
                        className="max-h-40 rounded-md object-contain"
                      />
                      <Input
                        value={b.caption || ''}
                        onChange={(e) =>
                          setDevolutivaBlocks((bs) =>
                            bs.map((x, j) => (j === i ? { ...x, caption: e.target.value } : x)),
                          )
                        }
                        placeholder="Legenda"
                        className="mt-1 text-xs"
                      />
                    </div>
                  ) : (
                    <Textarea
                      rows={2}
                      value={b.text || ''}
                      onChange={(e) =>
                        setDevolutivaBlocks((bs) =>
                          bs.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)),
                        )
                      }
                    />
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setDevolutivaBlocks((bs) => bs.filter((_, j) => j !== i))}
                  >
                    ×
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      <Separator />

      {/* BLOCO 1: Convidar colaboradores */}
      <Card className="border-primary/20 bg-card">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-lg flex items-center gap-2 text-foreground">
                <Users className="h-5 w-5 text-primary" /> Convidar colaboradores
              </CardTitle>
              <CardDescription>
                Compartilhe o link de acolhimento para o Balanço do Desafio e defina os
                colaboradores convidados.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {st === 'rascunho' && (
                <div className="flex items-center gap-2">
                  {!isInstrumentValid && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setTab('instrumento')
                        if (!proposal) {
                          call('propose', {})
                        }
                      }}
                    >
                      <Sparkles className="h-4 w-4 mr-1" />
                      {!proposal ? 'Propor instrumento com IA' : 'Revisar instrumento'}
                    </Button>
                  )}
                  <Button
                    size="sm"
                    onClick={handleActivate}
                    disabled={working === 'activate' || !isInstrumentValid}
                    title={
                      !isInstrumentValid
                        ? 'Antes de ativar a coleta, precisamos construir e validar as perguntas deste Balanço.'
                        : 'Ativar coleta'
                    }
                  >
                    <Play className="h-4 w-4 mr-1" /> Ativar coleta
                  </Button>
                </div>
              )}
              {st === 'coleta_em_andamento' && (
                <Button
                  size="sm"
                  variant="outline"
                  className="text-destructive hover:bg-destructive/10"
                  onClick={() => call('close-collection', {})}
                  disabled={working === 'close-collection'}
                >
                  <Square className="h-4 w-4 mr-1" /> Encerrar coleta
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={async () => {
                  setNewInviteName('')
                  setNewInviteCelular('')
                  setBulkNames('')
                  setBulkMode(false)
                  // Carrega lista atual do backend
                  try {
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    const res: any = await pb.send(
                      `/backend/v1/balanco/detail?id=${encodeURIComponent(id)}`,
                      {},
                    )
                    const currentInvites = (res.invites || []).map((inv: any) => ({
                      id: inv.id,
                      name: inv.name,
                      celular: inv.celular || '',
                      status: inv.status,
                      matched_participation_id: inv.matched_participation_id,
                      match_confirmed: inv.match_confirmed,
                      notes: inv.notes,
                    }))
                    setInviteList(currentInvites)
                  } catch {
                    setInviteList([])
                  }
                  setInviteModalOpen(true)
                }}
              >
                <Users className="h-4 w-4 mr-1" /> Colaboradores convidados (
                {detail.stats?.total_convidados ?? 0})
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {st === 'rascunho' && (
            <div className="rounded-md border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-900 flex items-start gap-2.5">
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
              <div className="flex-1 space-y-1">
                <p className="font-medium text-amber-950">
                  Coleta ainda não iniciada (balanço em preparação)
                </p>
                <p className="leading-relaxed">
                  {isInstrumentValid
                    ? 'O instrumento já está estruturado e validado! Clique em "Ativar coleta" acima para liberar o link público seguro e iniciar os convites aos colaboradores.'
                    : 'Antes de ativar a coleta, precisamos construir e validar as perguntas deste Balanço.'}
                </p>
                {!isInstrumentValid && (
                  <div className="pt-1">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs bg-white text-amber-950 border-amber-300 hover:bg-amber-100"
                      onClick={() => {
                        setTab('instrumento')
                        if (!proposal) {
                          call('propose', {})
                        }
                      }}
                    >
                      <Sparkles className="h-3 w-3 mr-1" />
                      {!proposal
                        ? 'Propor instrumento com IA agora'
                        : 'Completar perguntas no instrumento'}
                    </Button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Link público e ações */}
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
              <span>Link público seguro do Balanço</span>
              <span className="text-[11px] font-normal text-muted-foreground">
                {st === 'coleta_em_andamento'
                  ? 'Coleta ativa — link aberto'
                  : st === 'rascunho'
                    ? 'Rascunho — link bloqueado até ativação'
                    : 'Coleta inativa/encerrada'}
              </span>
            </label>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <code className="flex-1 break-all rounded border bg-muted/50 px-3 py-2 text-xs font-mono select-all">
                {detail.link_token
                  ? `${window.location.origin}/balanco/${detail.link_token}`
                  : 'Link indisponível — ative a coleta para gerar e liberar o link seguro.'}
              </code>
              <Button
                variant="outline"
                size="sm"
                disabled={!detail.link_token}
                onClick={() => {
                  if (!detail.link_token) {
                    toast({
                      title: 'Coleta ainda não ativada',
                      description: 'Ative a coleta antes de copiar o link.',
                      variant: 'destructive',
                    })
                    return
                  }
                  navigator.clipboard.writeText(
                    `${window.location.origin}/balanco/${detail.link_token}`,
                  )
                  toast({ title: 'Link copiado para a área de transferência!' })
                }}
              >
                <Copy className="h-4 w-4 mr-1" /> Copiar link
              </Button>
              {detail.link_token ? (
                <a
                  href={`${window.location.origin}/balanco/${detail.link_token}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex"
                >
                  <Button variant="ghost" size="sm" title="Abrir em nova aba">
                    <ExternalLink className="h-4 w-4" />
                  </Button>
                </a>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled
                  title="Ative a coleta antes de abrir o link"
                >
                  <ExternalLink className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>

          {/* Mensagem para o Líder da Obra */}
          <div className="space-y-2 pt-2 border-t">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Mensagem de convite para o Líder da Obra (editável)
              </label>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs"
                disabled={!detail.link_token}
                onClick={() => {
                  if (!detail.link_token) {
                    toast({
                      title: 'Coleta não ativada',
                      description: 'Ative a coleta para gerar o link do balanço.',
                      variant: 'destructive',
                    })
                    return
                  }
                  const link = `${window.location.origin}/balanco/${detail.link_token}`
                  setInviteMessage(defaultInviteMessage(link))
                  toast({ title: 'Mensagem restaurada para o padrão' })
                }}
              >
                Restaurar padrão
              </Button>
            </div>
            <Textarea
              rows={6}
              value={
                inviteMessage ||
                (detail.link_token
                  ? defaultInviteMessage(`${window.location.origin}/balanco/${detail.link_token}`)
                  : 'Ative a coleta para gerar o link e a mensagem de convite.')
              }
              onChange={(e) => setInviteMessage(e.target.value)}
              className="font-sans text-xs sm:text-sm leading-relaxed"
            />
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button
                variant="outline"
                size="sm"
                disabled={!detail.link_token}
                onClick={() => {
                  if (!detail.link_token) {
                    toast({
                      title: 'Coleta ainda não ativada',
                      description: 'Ative a coleta antes de copiar a mensagem.',
                      variant: 'destructive',
                    })
                    return
                  }
                  const msg =
                    inviteMessage ||
                    defaultInviteMessage(`${window.location.origin}/balanco/${detail.link_token}`)
                  navigator.clipboard.writeText(msg)
                  toast({ title: 'Mensagem copiada para a área de transferência!' })
                }}
              >
                <Copy className="h-4 w-4 mr-1" /> Copiar mensagem
              </Button>
              <Button
                size="sm"
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
                disabled={!detail.link_token}
                onClick={() => {
                  if (!detail.link_token) {
                    toast({
                      title: 'Coleta ainda não ativada',
                      description: 'Ative a coleta no Bloco 1 antes de enviar pelo WhatsApp.',
                      variant: 'destructive',
                    })
                    return
                  }
                  const msg =
                    inviteMessage ||
                    defaultInviteMessage(`${window.location.origin}/balanco/${detail.link_token}`)
                  const url = `https://wa.me/?text=${encodeURIComponent(msg)}`
                  window.open(url, '_blank', 'noopener,noreferrer')
                }}
              >
                <MessageCircle className="h-4 w-4 mr-1" /> Enviar pelo WhatsApp
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* BLOCO 3: Acompanhamento nominal */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-lg flex items-center gap-2">
                <Users className="h-5 w-5 text-primary" /> Acompanhamento Nominal de Participação
              </CardTitle>
              <CardDescription>
                Acompanhe o engajamento dos colaboradores sem expor respostas individuais ao líder.
              </CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={load} disabled={loading}>
              Atualizar dados
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* Indicadores do Balanço */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="rounded-lg border bg-card p-3">
              <p className="text-xs text-muted-foreground uppercase font-medium">Convidados</p>
              <p className="text-2xl font-bold mt-1">{detail.stats?.total_convidados ?? 0}</p>
            </div>
            <div className="rounded-lg border bg-card p-3">
              <p className="text-xs text-muted-foreground uppercase font-medium">Iniciadas</p>
              <p className="text-2xl font-bold mt-1 text-blue-600">
                {detail.stats?.iniciadas ?? 0}
              </p>
            </div>
            <div className="rounded-lg border bg-card p-3">
              <p className="text-xs text-muted-foreground uppercase font-medium">Concluídas</p>
              <p className="text-2xl font-bold mt-1 text-emerald-600">
                {detail.stats?.concluidas ?? 0}
              </p>
            </div>
            <div className="rounded-lg border bg-card p-3">
              <p className="text-xs text-muted-foreground uppercase font-medium">Em andamento</p>
              <p className="text-2xl font-bold mt-1 text-amber-600">
                {detail.stats?.em_andamento ?? 0}
              </p>
            </div>
            <div className="rounded-lg border bg-card p-3">
              <p className="text-xs text-muted-foreground uppercase font-medium">
                Sem participação
              </p>
              <p className="text-2xl font-bold mt-1 text-muted-foreground">
                {detail.stats?.sem_participacao ?? 0}
              </p>
            </div>
            <div className="rounded-lg border bg-card p-3">
              <p className="text-xs text-muted-foreground uppercase font-medium">% Adesão</p>
              <p className="text-2xl font-bold mt-1 text-primary">
                {detail.stats?.adesao_percent !== null && detail.stats?.adesao_percent !== undefined
                  ? `${detail.stats.adesao_percent}%`
                  : '—'}
              </p>
              {detail.stats?.total_convidados === 0 && (
                <p className="text-[10px] text-muted-foreground mt-0.5">Sem lista de convidados</p>
              )}
            </div>
          </div>

          {/* Aviso quando há correspondências pendentes ou fora da lista */}
          {(detail.stats?.concluidas_sem_match ?? 0) > 0 && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
              <div>
                <span className="font-semibold">Atenção para correspondências pendentes:</span> Há{' '}
                {detail.stats?.concluidas_sem_match} participação(ões) concluída(s) sem
                correspondência exata confirmada na lista de convidados. A adesão só pode atingir
                100% após a confirmação manual dessas correspondências.
              </div>
            </div>
          )}

          {/* Tabela Nome | Celular | Situação | Última atividade */}
          <div className="rounded-lg border overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-muted/50 border-b text-muted-foreground font-semibold">
                  <tr>
                    <th className="py-2.5 px-3">Nome</th>
                    <th className="py-2.5 px-3">Celular</th>
                    <th className="py-2.5 px-3">Situação</th>
                    <th className="py-2.5 px-3">Última atividade</th>
                    <th className="py-2.5 px-3 text-right">Ação / Associação</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {!detail.nominal_list || detail.nominal_list.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-muted-foreground">
                        Nenhum colaborador convidado ou participação registrada até o momento.
                        <div className="mt-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setInviteModalOpen(true)}
                          >
                            <Plus className="h-3.5 w-3.5 mr-1" /> Adicionar convidados
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    detail.nominal_list.map((row) => (
                      <tr key={row.id} className="hover:bg-muted/20">
                        <td className="py-2.5 px-3 font-medium">
                          <div className="flex items-center gap-2">
                            <span>{row.name}</span>
                            {row.source === 'participation' && (
                              <Badge variant="outline" className="text-[10px] py-0">
                                Fora da lista
                              </Badge>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-muted-foreground font-mono text-xs">
                          {row.celular || '—'}
                        </td>
                        <td className="py-2.5 px-3">
                          <Badge
                            variant={
                              row.situacao === 'Concluído'
                                ? 'default'
                                : row.situacao === 'Em andamento'
                                  ? 'secondary'
                                  : row.situacao === 'Correspondência pendente'
                                    ? 'destructive'
                                    : 'outline'
                            }
                            className={
                              row.situacao === 'Concluído'
                                ? 'bg-emerald-600 hover:bg-emerald-700'
                                : row.situacao === 'Em andamento'
                                  ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 hover:bg-amber-500/30'
                                  : row.situacao === 'Correspondência pendente'
                                    ? 'bg-amber-600 text-white'
                                    : 'text-muted-foreground'
                            }
                          >
                            {row.situacao}
                          </Badge>
                          {row.match_note && (
                            <p className="text-[10px] text-muted-foreground mt-0.5">
                              {row.match_note}
                            </p>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-muted-foreground text-xs">
                          {row.last_activity
                            ? new Date(row.last_activity).toLocaleString('pt-BR', {
                                dateStyle: 'short',
                                timeStyle: 'short',
                              })
                            : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          {row.source === 'invite' && row.match_status === 'pending' && (
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs text-emerald-600 hover:bg-emerald-50"
                                onClick={async () => {
                                  try {
                                    await matchBalancoInvite(
                                      row.invite_id!,
                                      row.matched_participation_id,
                                      'confirm',
                                    )
                                    toast({ title: 'Correspondência confirmada!' })
                                    load()
                                  } catch {
                                    toast({
                                      title: 'Erro ao confirmar correspondência',
                                      variant: 'destructive',
                                    })
                                  }
                                }}
                              >
                                <Check className="h-3 w-3 mr-1" /> Confirmar
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 text-xs text-destructive"
                                onClick={async () => {
                                  try {
                                    await matchBalancoInvite(row.invite_id!, undefined, 'unmatch')
                                    toast({ title: 'Associação desfeita' })
                                    load()
                                  } catch {
                                    toast({ title: 'Erro ao desassociar', variant: 'destructive' })
                                  }
                                }}
                              >
                                Desfazer
                              </Button>
                            </div>
                          )}
                          {row.source === 'invite' && row.match_status === 'confirmed' && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 text-xs text-muted-foreground"
                              onClick={async () => {
                                try {
                                  await matchBalancoInvite(row.invite_id!, undefined, 'unmatch')
                                  toast({ title: 'Correspondência desfeita' })
                                  load()
                                } catch {
                                  toast({ title: 'Erro ao desassociar', variant: 'destructive' })
                                }
                              }}
                            >
                              Desassociar
                            </Button>
                          )}
                          {row.source === 'participation' && (
                            <span className="text-[11px] text-muted-foreground italic">
                              Responder pelo link
                            </span>
                          )}
                          {row.source === 'invite' && row.match_status === 'none' && (
                            <span className="text-[11px] text-muted-foreground">Aguardando</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Rastreabilidade e Respostas das Participações (Apenas Educador/Admin) */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center justify-between">
            <span>Respostas Individuais (Acesso exclusivo da equipe metanoia)</span>
            <Badge variant="outline" className="text-xs">
              Confidencial · Não visível ao Líder
            </Badge>
          </CardTitle>
          <CardDescription>
            {detail.counts?.total ?? 0} no total · {detail.counts?.concluidas ?? 0} concluídas
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {detail.participations?.map((p) => (
              <div key={p.id} className="rounded-md border p-3">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <Badge variant={p.role === 'lider' ? 'default' : 'secondary'}>{p.role}</Badge>
                  <span className="font-medium">{p.display_name || 'Sem nome'}</span>
                  {p.celular && (
                    <span className="text-xs font-mono text-muted-foreground">({p.celular})</span>
                  )}
                  <Badge variant="outline" className="text-xs">
                    {p.status}
                  </Badge>
                  {p.participant_name ? (
                    <span className="text-xs text-muted-foreground">({p.participant_name})</span>
                  ) : null}
                  {p.instrument_version ? (
                    <span className="text-xs text-muted-foreground">v{p.instrument_version}</span>
                  ) : null}
                </div>
                {p.answers.length > 0 ? (
                  <details className="mt-2">
                    <summary className="cursor-pointer text-xs text-muted-foreground">
                      Ver respostas individuais ({p.answers.length})
                    </summary>
                    <div className="mt-2 space-y-2">
                      {p.answers.map((a) => (
                        <div key={a.id} className="rounded bg-muted/40 p-2 text-xs">
                          <p className="font-medium">{a.question_label}</p>
                          <p className="mt-1 whitespace-pre-line">
                            {a.answer_text || <em>(sem resposta)</em>}
                          </p>
                        </div>
                      ))}
                    </div>
                  </details>
                ) : null}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Dialog open={imageDialog} onOpenChange={setImageDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Imagem na devolutiva</DialogTitle>
          </DialogHeader>
          <Input
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="URL da imagem"
          />
          <Input
            value={imageCaption}
            onChange={(e) => setImageCaption(e.target.value)}
            placeholder="Legenda (opcional)"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setImageDialog(false)}>
              Cancelar
            </Button>
            <Button
              onClick={() => {
                setDevolutivaBlocks((b) => [
                  ...b,
                  { type: 'imagem', url: imageUrl, caption: imageCaption },
                ])
                setImageUrl('')
                setImageCaption('')
                setImageDialog(false)
              }}
            >
              Inserir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* DIÁLOGO: Gestão de Colaboradores Convidados (Individual e Colagem em Lote) */}
      <Dialog open={inviteModalOpen} onOpenChange={setInviteModalOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <span>Colaboradores Convidados</span>
              <Badge variant="secondary" className="text-xs">
                Total: {inviteList.length}
              </Badge>
            </DialogTitle>
            <DialogDescription>
              Defina os colaboradores selecionados para o Balanço. Cole vários nomes (um por linha)
              ou adicione individualmente com celular opcional. A coleta funciona normalmente mesmo
              sem lista.
            </DialogDescription>
          </DialogHeader>

          <div className="flex items-center gap-2 border-b pb-2">
            <Button
              type="button"
              size="sm"
              variant={!bulkMode ? 'default' : 'ghost'}
              onClick={() => setBulkMode(false)}
              className="text-xs"
            >
              Adicionar individualmente
            </Button>
            <Button
              type="button"
              size="sm"
              variant={bulkMode ? 'default' : 'ghost'}
              onClick={() => setBulkMode(true)}
              className="text-xs"
            >
              Colar vários nomes (em lote)
            </Button>
          </div>

          <div className="flex-1 overflow-y-auto space-y-4 py-2 pr-1">
            {bulkMode ? (
              <div className="space-y-2">
                <label className="text-xs font-medium text-muted-foreground">
                  Cole a lista de nomes (um por linha). Se desejar, inclua o celular separado por
                  vírgula ou ponto-e-vírgula (ex: <code>Maria Souza, (11) 99999-8888</code>):
                </label>
                <Textarea
                  rows={8}
                  value={bulkNames}
                  onChange={(e) => setBulkNames(e.target.value)}
                  placeholder="Carlos Alberto&#10;Fernanda Lima, (11) 98765-4321&#10;João Mendes"
                  className="font-mono text-xs"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const lines = bulkNames.split('\n')
                    const newItems: BalancoInviteItem[] = []
                    for (const line of lines) {
                      const trimmed = line.trim()
                      if (!trimmed) continue
                      const parts = trimmed.split(/[,;]/)
                      const name = parts[0]?.trim() || ''
                      const cel = parts[1]?.trim() || ''
                      if (name) {
                        newItems.push({
                          name,
                          celular: cel,
                          status: 'aguardando',
                        })
                      }
                    }
                    if (newItems.length === 0) {
                      toast({
                        title: 'Nenhum nome válido encontrado na colagem',
                        variant: 'destructive',
                      })
                      return
                    }
                    setInviteList((prev) => [...prev, ...newItems])
                    setBulkNames('')
                    setBulkMode(false)
                    toast({ title: `${newItems.length} convidados adicionados à lista` })
                  }}
                >
                  <Plus className="h-3.5 w-3.5 mr-1" /> Processar e adicionar à lista
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end bg-muted/30 p-3 rounded-lg border">
                <div className="sm:col-span-6 space-y-1">
                  <label className="text-xs font-medium text-muted-foreground">
                    Nome do colaborador *
                  </label>
                  <Input
                    placeholder="Nome completo"
                    value={newInviteName}
                    onChange={(e) => setNewInviteName(e.target.value)}
                    className="h-8 text-xs"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        if (!newInviteName.trim()) return
                        setInviteList((prev) => [
                          ...prev,
                          {
                            name: newInviteName.trim(),
                            celular: newInviteCelular.trim(),
                            status: 'aguardando',
                          },
                        ])
                        setNewInviteName('')
                        setNewInviteCelular('')
                      }
                    }}
                  />
                </div>
                <div className="sm:col-span-4 space-y-1">
                  <label className="text-xs font-medium text-muted-foreground">
                    Celular (opcional)
                  </label>
                  <Input
                    placeholder="(XX) 9XXXX-XXXX"
                    value={newInviteCelular}
                    onChange={(e) => setNewInviteCelular(e.target.value)}
                    className="h-8 text-xs font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <Button
                    type="button"
                    size="sm"
                    className="w-full h-8 text-xs"
                    onClick={() => {
                      if (!newInviteName.trim()) {
                        toast({ title: 'Informe o nome do colaborador', variant: 'destructive' })
                        return
                      }
                      setInviteList((prev) => [
                        ...prev,
                        {
                          name: newInviteName.trim(),
                          celular: newInviteCelular.trim(),
                          status: 'aguardando',
                        },
                      ])
                      setNewInviteName('')
                      setNewInviteCelular('')
                    }}
                  >
                    <Plus className="h-3.5 w-3.5 mr-1" /> Adicionar
                  </Button>
                </div>
              </div>
            )}

            {/* Lista com correção e remoção */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>Lista atual ({inviteList.length})</span>
                {inviteList.length > 0 && (
                  <span className="text-[11px]">
                    Você pode editar nomes e celulares diretamente
                  </span>
                )}
              </div>

              {inviteList.length === 0 ? (
                <div className="text-center py-6 border rounded-md text-xs text-muted-foreground bg-muted/10">
                  Nenhum colaborador adicionado ainda. Cole uma lista ou insira individualmente
                  acima.
                </div>
              ) : (
                <div className="border rounded-md divide-y max-h-60 overflow-y-auto">
                  {inviteList.map((item, idx) => (
                    <div
                      key={item.id || `idx-${idx}`}
                      className="p-2 flex items-center gap-2 hover:bg-muted/20 text-xs"
                    >
                      <span className="w-6 text-center text-muted-foreground font-mono text-[11px]">
                        {idx + 1}.
                      </span>
                      <Input
                        value={item.name}
                        onChange={(e) => {
                          const val = e.target.value
                          setInviteList((prev) =>
                            prev.map((it, i) => (i === idx ? { ...it, name: val } : it)),
                          )
                        }}
                        className="h-7 text-xs flex-1"
                        placeholder="Nome do colaborador"
                      />
                      <Input
                        value={item.celular || ''}
                        onChange={(e) => {
                          const val = e.target.value
                          setInviteList((prev) =>
                            prev.map((it, i) => (i === idx ? { ...it, celular: val } : it)),
                          )
                        }}
                        className="h-7 text-xs font-mono w-32"
                        placeholder="Celular"
                      />
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-destructive hover:bg-destructive/10 shrink-0"
                        onClick={() => {
                          setInviteList((prev) => prev.filter((_, i) => i !== idx))
                        }}
                        title="Remover da lista"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <DialogFooter className="border-t pt-3 flex flex-row items-center justify-between sm:justify-between">
            <span className="text-xs text-muted-foreground">
              Total: <strong>{inviteList.length}</strong> colaborador(es)
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setInviteModalOpen(false)}
                disabled={savingInvites}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={async () => {
                  setSavingInvites(true)
                  try {
                    // delete_missing = true para refletir remoções feitas pelo educador
                    await saveBalancoInvites(id, inviteList, true)
                    toast({ title: 'Lista de convidados salva com sucesso!' })
                    setInviteModalOpen(false)
                    await load()
                  } catch (err) {
                    toast({
                      title: 'Erro ao salvar convidados',
                      description: String(err),
                      variant: 'destructive',
                    })
                  } finally {
                    setSavingInvites(false)
                  }
                }}
                disabled={savingInvites}
              >
                {savingInvites ? 'Salvando...' : 'Salvar lista'}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* DIÁLOGO: Excluir Balanço (com confirmação explícita e regras de integridade) */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <Trash2 className="h-5 w-5" /> Excluir balanço
            </DialogTitle>
            <DialogDescription>
              {st === 'rascunho'
                ? 'Esta ação é definitiva e removerá este balanço em rascunho e suas dimensões e perguntas propostas.'
                : 'Balanços com participações, respostas coletadas ou devolutivas publicadas não podem ser excluídos para proteger o histórico educativo da Obra.'}
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-md bg-destructive/10 p-3 text-xs text-destructive space-y-1">
            <p className="font-semibold">Atenção:</p>
            <p>
              {st === 'rascunho'
                ? 'Balanços em rascunho sem participações podem ser excluídos com segurança.'
                : 'Se este balanço já tiver iniciado a coleta ou recebido participações, a exclusão será bloqueada e a opção recomendada é Arquivar.'}
            </p>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setDeleteDialogOpen(false)}
              disabled={deleting}
            >
              Cancelar
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
              {deleting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Confirmar exclusão
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* DIÁLOGO: Arquivar Balanço */}
      <Dialog open={archiveDialogOpen} onOpenChange={setArchiveDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Archive className="h-5 w-5 text-primary" /> Arquivar balanço
            </DialogTitle>
            <DialogDescription>
              Preserva integralmente o instrumento, convites, participações, consolidação e
              devolutivas.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-md bg-muted p-3 text-xs text-muted-foreground space-y-2">
            <p>
              Ao arquivar, o balanço deixa de aparecer na listagem principal de ativos, mas
              permanece <strong>100% preservado e recuperável</strong> através do filtro
              "Arquivados".
            </p>
            <p>Nenhum dado é perdido ou apagado.</p>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setArchiveDialogOpen(false)}
              disabled={archiving}
            >
              Cancelar
            </Button>
            <Button onClick={handleArchive} disabled={archiving}>
              {archiving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Confirmar arquivamento
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* DIÁLOGO: Cancelar Balanço */}
      <Dialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <XCircle className="h-5 w-5" /> Cancelar ciclo de balanço
            </DialogTitle>
            <DialogDescription>
              Interrompe o ciclo em definitivo. O link público deixará de receber novas respostas.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-md bg-destructive/10 p-3 text-xs text-destructive space-y-1">
            <p className="font-semibold">Efeito do cancelamento:</p>
            <p>
              O balanço é marcado como <strong>Cancelado</strong>. As respostas e convites já
              registrados são preservados para auditoria histórica da Obra, mas a coleta não poderá
              ser reaberta.
            </p>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setCancelDialogOpen(false)}
              disabled={cancelling}
            >
              Voltar
            </Button>
            <Button variant="destructive" onClick={handleCancel} disabled={cancelling}>
              {cancelling ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Confirmar cancelamento
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function PointWithRefs({
  point,
  balanceId,
  onAproveitar,
}: {
  point: { id: string; text: string; refs?: string[] }
  balanceId: string
  onAproveitar?: (text: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [answers, setAnswers] = useState<
    { id: string; answer_text: string; question_label: string; display_name: string }[] | null
  >(null)
  return (
    <div className="rounded bg-muted/30 p-2">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm flex-1">{point.text}</p>
        {onAproveitar && (
          <Button
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-xs text-primary shrink-0"
            onClick={() => onAproveitar(point.text)}
            title="Inserir este trecho no editor da devolutiva"
          >
            Aproveitar trecho
          </Button>
        )}
      </div>
      {point.refs && point.refs.length > 0 ? (
        <>
          <button
            className="mt-1 text-xs text-primary underline-offset-4 hover:underline"
            onClick={async () => {
              if (open) {
                setOpen(false)
                return
              }
              try {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const res: any = await pb.send(
                  `/backend/v1/balanco/refs?balance_id=${encodeURIComponent(balanceId)}&ids=${encodeURIComponent(point.refs.join(','))}`,
                  {},
                )
                setAnswers(res?.answers || [])
                setOpen(true)
              } catch {
                toast({ title: 'Erro ao carregar respostas', variant: 'destructive' })
              }
            }}
          >
            {open ? 'Ocultar' : `Ver ${point.refs.length} resposta(s) que fundamentam este ponto`}
          </button>
          {open && answers ? (
            <div className="mt-2 space-y-1">
              {answers.map((a) => (
                <div key={a.id} className="rounded bg-background p-2 text-xs">
                  <p className="font-medium">
                    {a.question_label} · {a.display_name || 'Anônimo'}
                  </p>
                  <p className="mt-1 whitespace-pre-line">{a.answer_text}</p>
                </div>
              ))}
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  )
}
