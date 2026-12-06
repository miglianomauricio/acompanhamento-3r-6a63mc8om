import React, { useEffect, useState, useCallback, useRef } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useAuth } from '@/hooks/use-auth'
import { useToast } from '@/hooks/use-toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import {
  ArrowLeft,
  Save,
  Loader2,
  Clock,
  History,
  Building2,
  User,
  GraduationCap,
  Calendar,
  Layers,
  Sparkles,
  CheckSquare,
  HelpCircle,
  Eye,
  CheckCircle2,
  FileText,
  AlertCircle,
} from 'lucide-react'
import { CadernoTextarea } from '@/components/caderno/CadernoTextarea'
import { CadernoContextSidebar } from '@/components/caderno/CadernoContextSidebar'
import { CadernoHistoryDialog } from '@/components/caderno/CadernoHistoryDialog'
import { TransformDiscoveryDialog } from '@/components/caderno/TransformDiscoveryDialog'
import { TransformCommitmentDialog } from '@/components/caderno/TransformCommitmentDialog'
import {
  getCadernoContextData,
  saveCadernoDraft,
  type CadernoContextData,
  type CadernoRevision,
} from '@/services/caderno-trabalho'
import type { InteractionPlanRecord, InteractionPlanStatus } from '@/services/educator-workplace'
import pb from '@/lib/pocketbase/client'

const STATUS_CONFIG: Record<string, { label: string; badgeClass: string; color: string }> = {
  em_preparacao: {
    label: 'Em preparação',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
    color: 'amber',
  },
  planejado: {
    label: 'Planejado',
    badgeClass: 'bg-sky-100 text-sky-800 border-sky-200',
    color: 'sky',
  },
  realizado: {
    label: 'Realizado',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    color: 'emerald',
  },
  em_acompanhamento: {
    label: 'Em acompanhamento',
    badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    color: 'indigo',
  },
  concluido: {
    label: 'Concluído',
    badgeClass: 'bg-slate-100 text-slate-800 border-slate-200',
    color: 'slate',
  },
  planejamento: {
    label: 'Planejamento',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
    color: 'amber',
  },
  cancelado: {
    label: 'Cancelado',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-200',
    color: 'rose',
  },
}

export function CadernoTrabalho() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { toast } = useToast()

  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [contextData, setContextData] = useState<CadernoContextData | null>(null)
  const [activeMoment, setActiveMoment] = useState<
    'preparar' | 'interagir' | 'reconhecer' | 'cultivar'
  >('preparar')

  // Estado do formulário editável
  const [title, setTitle] = useState('')
  const [status, setStatus] = useState<InteractionPlanStatus>('em_preparacao')
  const [plannedDate, setPlannedDate] = useState('')
  const [conductedDate, setConductedDate] = useState('')
  const [contextText, setContextText] = useState('')
  const [peopleInvolved, setPeopleInvolved] = useState('')

  // Momento A: Preparar
  const [educationalIntention, setEducationalIntention] = useState('')
  const [plannedQuestions, setPlannedQuestions] = useState('')
  const [plannedExperiences, setPlannedExperiences] = useState('')
  const [resourcesMaterials, setResourcesMaterials] = useState('')
  const [freeNotes, setFreeNotes] = useState('')

  // Momento B: Interagir
  const [whatHappened, setWhatHappened] = useState('')
  const [interactionReactions, setInteractionReactions] = useState('')
  const [interactionUnexpected, setInteractionUnexpected] = useState('')
  const [interactionChanges, setInteractionChanges] = useState('')

  // Momento C: Reconhecer
  const [recognitionsLearnings, setRecognitionsLearnings] = useState('')
  const [recognitionsHypotheses, setRecognitionsHypotheses] = useState('')

  // Momento D: Cultivar
  const [cultivateNextQuestions, setCultivateNextQuestions] = useState('')
  const [nextMovements, setNextMovements] = useState('')

  // Controle de diálogos modais
  const [isHistoryOpen, setIsHistoryOpen] = useState(false)
  const [discoverySnippet, setDiscoverySnippet] = useState('')
  const [isDiscoveryDialogOpen, setIsDiscoveryDialogOpen] = useState(false)
  const [commitmentSnippet, setCommitmentSnippet] = useState('')
  const [isCommitmentDialogOpen, setIsCommitmentDialogOpen] = useState(false)

  // Status de salvamento e última alteração
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null)
  const hasPendingChanges = useRef(false)

  // Carrega dados do plano e do contexto
  const loadPlan = useCallback(async () => {
    if (!id) return
    setIsLoading(true)
    try {
      const data = await getCadernoContextData(id)
      setContextData(data)
      const p = data.plan as any

      setTitle(p.title || '')
      setStatus(p.status || 'em_preparacao')
      setPlannedDate(p.planned_date ? p.planned_date.substring(0, 10) : '')
      setConductedDate(p.conducted_date ? p.conducted_date.substring(0, 10) : '')
      setContextText(p.context || '')
      setPeopleInvolved(p.people_involved || '')

      setEducationalIntention(p.educational_intention || '')
      setPlannedQuestions(p.planned_questions || p.planned_questions_experiences || '')
      setPlannedExperiences(p.planned_experiences || '')
      setResourcesMaterials(p.resources_materials || '')
      setFreeNotes(p.free_notes || '')

      setWhatHappened(p.what_happened || '')
      setInteractionReactions(p.interaction_reactions || '')
      setInteractionUnexpected(p.interaction_unexpected || p.unexpected_discoveries || '')
      setInteractionChanges(p.interaction_changes || '')

      setRecognitionsLearnings(p.recognitions_learnings || '')
      setRecognitionsHypotheses(p.recognitions_hypotheses || '')

      setCultivateNextQuestions(p.cultivate_next_questions || '')
      setNextMovements(p.next_movements || '')

      setLastSavedAt(p.updated ? new Date(p.updated).toLocaleTimeString('pt-BR') : null)
      hasPendingChanges.current = false
    } catch (err: any) {
      console.error('Erro ao carregar caderno:', err)
      toast({
        title: 'Não foi possível carregar o caderno',
        description: err?.message || 'Verifique se o planejamento existe e se você tem permissão.',
        variant: 'destructive',
      })
    } finally {
      setIsLoading(false)
    }
  }, [id, toast])

  useEffect(() => {
    loadPlan()
  }, [loadPlan])

  // Salvar rascunho
  const handleSave = async (summaryNote = 'Salvo pelo educador') => {
    if (!id) return
    setIsSaving(true)
    try {
      const patch: Partial<InteractionPlanRecord> = {
        title: title.trim() || 'Planejamento sem título',
        status,
        planned_date: plannedDate ? `${plannedDate} 12:00:00` : undefined,
        conducted_date: conductedDate ? `${conductedDate} 12:00:00` : undefined,
        context: contextText,
        people_involved: peopleInvolved,
        educational_intention: educationalIntention,
        free_notes: freeNotes,
        what_happened: whatHappened,
        next_movements: nextMovements,
        ...({
          planned_questions: plannedQuestions,
          planned_experiences: plannedExperiences,
          resources_materials: resourcesMaterials,
          interaction_reactions: interactionReactions,
          interaction_unexpected: interactionUnexpected,
          interaction_changes: interactionChanges,
          recognitions_learnings: recognitionsLearnings,
          recognitions_hypotheses: recognitionsHypotheses,
          cultivate_next_questions: cultivateNextQuestions,
        } as any),
      }

      const updated = await saveCadernoDraft(id, patch, {
        authorName: user?.name,
        authorId: user?.id,
        summary: summaryNote,
      })

      setLastSavedAt(new Date().toLocaleTimeString('pt-BR'))
      hasPendingChanges.current = false
      toast({
        title: 'Caderno salvo com sucesso',
        description: 'Todo o conteúdo e revisões foram preservados.',
      })

      // Atualiza contexto sem reload agressivo
      setContextData((prev) => (prev ? { ...prev, plan: updated } : null))
    } catch (err: any) {
      console.error('Erro ao salvar caderno:', err)
      toast({
        title: 'Erro ao salvar rascunho',
        description: err?.message || 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setIsSaving(false)
    }
  }

  // Restaura snapshot a partir do histórico
  const handleRestoreSnapshot = (snap: CadernoRevision['snapshot']) => {
    if (snap.title) setTitle(snap.title)
    if (snap.educational_intention !== undefined)
      setEducationalIntention(snap.educational_intention)
    if (snap.planned_questions !== undefined) setPlannedQuestions(snap.planned_questions)
    if (snap.planned_experiences !== undefined) setPlannedExperiences(snap.planned_experiences)
    if (snap.resources_materials !== undefined) setResourcesMaterials(snap.resources_materials)
    if (snap.free_notes !== undefined) setFreeNotes(snap.free_notes)
    if (snap.what_happened !== undefined) setWhatHappened(snap.what_happened)
    if (snap.interaction_reactions !== undefined)
      setInteractionReactions(snap.interaction_reactions)
    if (snap.interaction_unexpected !== undefined)
      setInteractionUnexpected(snap.interaction_unexpected)
    if (snap.interaction_changes !== undefined) setInteractionChanges(snap.interaction_changes)
    if (snap.recognitions_learnings !== undefined)
      setRecognitionsLearnings(snap.recognitions_learnings)
    if (snap.recognitions_hypotheses !== undefined)
      setRecognitionsHypotheses(snap.recognitions_hypotheses)
    if (snap.cultivate_next_questions !== undefined)
      setCultivateNextQuestions(snap.cultivate_next_questions)
    if (snap.next_movements !== undefined) setNextMovements(snap.next_movements)

    toast({
      title: 'Versão restaurada no editor',
      description: 'Clique em "Salvar alterações" para persistir a restauração.',
    })
  }

  // Prepara lista de participantes vinculados para os diálogos
  const linkedParticipants: Array<{ id: string; name: string }> = []
  if (contextData?.primaryParticipant) {
    linkedParticipants.push({
      id: contextData.primaryParticipant.id,
      name: contextData.primaryParticipant.name,
    })
  }

  // Link de retorno contextual para a mesa de origem
  const backUrl = contextData?.company?.id
    ? `/mesa/empresa/${contextData.company.id}`
    : contextData?.primaryParticipant?.id
      ? `/universo-de-pessoas/${contextData.primaryParticipant.id}`
      : contextData?.primaryProgram?.id
        ? `/mesa/programa/${contextData.primaryProgram.id}`
        : '/acompanhamento'

  const currentRevisions: CadernoRevision[] = Array.isArray(contextData?.plan?.revisions)
    ? contextData!.plan!.revisions
    : []

  if (isLoading) {
    return (
      <div className="flex h-96 flex-col items-center justify-center gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-amber-600" />
        <p className="text-sm text-muted-foreground font-serif">
          Abrindo Caderno de Trabalho do Educador...
        </p>
      </div>
    )
  }

  if (!contextData) {
    return (
      <div className="p-8 text-center space-y-3">
        <AlertCircle className="h-10 w-10 text-amber-600 mx-auto" />
        <h2 className="text-lg font-serif text-slate-800">Caderno não encontrado</h2>
        <p className="text-sm text-muted-foreground">
          O planejamento solicitado não pôde ser localizado ou foi removido.
        </p>
        <Button asChild variant="outline">
          <Link to="/acompanhamento">Voltar ao Acompanhamento</Link>
        </Button>
      </div>
    )
  }

  const currentStatusConfig = STATUS_CONFIG[status] || STATUS_CONFIG.em_preparacao

  return (
    <div className="space-y-6 pb-16">
      {/* Topo / Barra de Ações Superior */}
      <div className="sticky top-0 z-10 -mx-4 sm:-mx-6 -mt-4 sm:-mt-6 px-4 sm:px-6 py-3 bg-white/95 backdrop-blur border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
        <div className="flex items-center gap-3">
          <Button asChild variant="ghost" size="sm" className="gap-1.5 text-slate-600">
            <Link to={backUrl}>
              <ArrowLeft className="h-4 w-4" />
              Voltar à Mesa
            </Link>
          </Button>

          <span className="h-4 w-px bg-slate-200 hidden sm:inline" />

          <div className="flex items-center gap-2">
            <Badge
              variant="outline"
              className={`text-xs px-2.5 py-0.5 font-medium ${currentStatusConfig.badgeClass}`}
            >
              {currentStatusConfig.label}
            </Badge>

            {lastSavedAt && (
              <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                <Clock className="h-3 w-3" />
                Salvo às {lastSavedAt}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsHistoryOpen(true)}
            className="gap-1.5 text-slate-700"
          >
            <History className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Histórico</span> ({currentRevisions.length})
          </Button>

          <Button
            type="button"
            onClick={() => handleSave()}
            disabled={isSaving}
            className="bg-amber-600 hover:bg-amber-700 text-white gap-1.5 shadow-2xs"
          >
            {isSaving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Salvando...
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                Salvar alterações
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Cabeçalho do Planejamento: Título e Contextos Vinculados */}
      <Card className="border-slate-200 shadow-2xs bg-linear-to-b from-amber-50/20 to-white">
        <CardContent className="p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2 space-y-1.5">
              <Label htmlFor="plan-title" className="text-xs text-muted-foreground">
                Título da Interação ou Encontro *
              </Label>
              <Input
                id="plan-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex.: Diálogo de Alinhamento Estratégico com Diretoria"
                className="text-base sm:text-lg font-serif font-semibold border-slate-300 bg-white"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="plan-status" className="text-xs text-muted-foreground">
                Estado do Planejamento
              </Label>
              <Select value={status} onValueChange={(val: any) => setStatus(val)}>
                <SelectTrigger id="plan-status" className="bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="em_preparacao">Em preparação</SelectItem>
                  <SelectItem value="planejado">Planejado</SelectItem>
                  <SelectItem value="realizado">Realizado</SelectItem>
                  <SelectItem value="em_acompanhamento">Em acompanhamento</SelectItem>
                  <SelectItem value="concluido">Concluído</SelectItem>
                  <SelectItem value="cancelado">Cancelado</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Vínculos e Metadados */}
          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100 text-xs">
            {contextData.company && (
              <Badge variant="outline" className="gap-1 bg-white text-slate-700 py-1">
                <Building2 className="h-3 w-3 text-slate-500" />
                Obra: <strong>{contextData.company.name}</strong>
              </Badge>
            )}

            {contextData.primaryParticipant && (
              <Badge variant="outline" className="gap-1 bg-white text-slate-700 py-1">
                <User className="h-3 w-3 text-slate-500" />
                Líder: <strong>{contextData.primaryParticipant.name}</strong>
              </Badge>
            )}

            {contextData.primaryProgram && (
              <Badge variant="outline" className="gap-1 bg-white text-slate-700 py-1">
                <GraduationCap className="h-3 w-3 text-slate-500" />
                Programa: <strong>{contextData.primaryProgram.name}</strong>
              </Badge>
            )}

            {contextData.primarySession && (
              <Badge variant="outline" className="gap-1 bg-white text-slate-700 py-1">
                <Calendar className="h-3 w-3 text-slate-500" />
                Encontro: <strong>{contextData.primarySession.title}</strong>
              </Badge>
            )}

            <div className="ml-auto flex items-center gap-3 text-[11px] text-muted-foreground">
              <div className="flex items-center gap-1.5">
                <span>Data prevista:</span>
                <input
                  type="date"
                  value={plannedDate}
                  onChange={(e) => setPlannedDate(e.target.value)}
                  className="rounded border border-slate-200 px-1.5 py-0.5 text-xs text-slate-800 bg-white"
                />
              </div>

              {status === 'realizado' || status === 'concluido' || conductedDate ? (
                <div className="flex items-center gap-1.5">
                  <span>Data realizada:</span>
                  <input
                    type="date"
                    value={conductedDate}
                    onChange={(e) => setConductedDate(e.target.value)}
                    className="rounded border border-slate-200 px-1.5 py-0.5 text-xs text-slate-800 bg-white"
                  />
                </div>
              ) : null}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Grid Principal: Editor em 4 Momentos + Barra Lateral Contextual */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Coluna do Editor (8 colunas) */}
        <div className="lg:col-span-8 space-y-4">
          <Tabs
            value={activeMoment}
            onValueChange={(val: any) => setActiveMoment(val)}
            className="w-full"
          >
            <TabsList className="grid w-full grid-cols-2 sm:grid-cols-4 h-auto p-1 bg-slate-100/90 rounded-lg">
              <TabsTrigger
                value="preparar"
                className="py-2.5 text-xs font-medium data-[state=active]:bg-white data-[state=active]:text-amber-900 data-[state=active]:shadow-2xs"
              >
                1. PREPARAR
              </TabsTrigger>
              <TabsTrigger
                value="interagir"
                className="py-2.5 text-xs font-medium data-[state=active]:bg-white data-[state=active]:text-indigo-900 data-[state=active]:shadow-2xs"
              >
                2. INTERAGIR
              </TabsTrigger>
              <TabsTrigger
                value="reconhecer"
                className="py-2.5 text-xs font-medium data-[state=active]:bg-white data-[state=active]:text-amber-800 data-[state=active]:shadow-2xs"
              >
                3. RECONHECER
              </TabsTrigger>
              <TabsTrigger
                value="cultivar"
                className="py-2.5 text-xs font-medium data-[state=active]:bg-white data-[state=active]:text-emerald-900 data-[state=active]:shadow-2xs"
              >
                4. CULTIVAR
              </TabsTrigger>
            </TabsList>

            {/* MOMENTO A: PREPARAR */}
            <TabsContent value="preparar" className="space-y-4 mt-4">
              <div className="rounded-lg border border-amber-200/80 bg-amber-50/40 p-3 text-xs text-amber-950">
                <span className="font-semibold block font-serif text-sm text-amber-900">
                  Preparar — "O que pretendo provocar nesta interação?"
                </span>
                <p className="text-amber-800/90 text-[11px] mt-0.5">
                  Organize suas intenções educativas, perguntas essenciais, experiências e
                  materiais. Nenhum campo é obrigatório.
                </p>
              </div>

              {/* Intenção Educativa */}
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-800">Intenção Educativa</Label>
                <CadernoTextarea
                  value={educationalIntention}
                  onChange={setEducationalIntention}
                  placeholder="Qual é a transformação ou provocação que busco despertar neste momento?"
                  rows={4}
                  helperText="O eixo que guia toda a interação."
                />
              </div>

              {/* Perguntas a Explorar */}
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-800">Perguntas a Explorar</Label>
                <CadernoTextarea
                  value={plannedQuestions}
                  onChange={setPlannedQuestions}
                  placeholder="Quais perguntas poderosas devem abrir novos caminhos de consciência?"
                  rows={4}
                  helperText="Use listas (- pergunta) para estruturar os pontos de reflexão."
                />
              </div>

              {/* Experiências e Atividades Planejadas */}
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-800">
                  Experiências e Atividades Planejadas
                </Label>
                <CadernoTextarea
                  value={plannedExperiences}
                  onChange={setPlannedExperiences}
                  placeholder="Dinâmicas, exercícios, conversas em duplas, construções conjuntas..."
                  rows={3}
                />
              </div>

              {/* Recursos, Materiais e Observações Livres */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-slate-800">Recursos e Materiais</Label>
                  <CadernoTextarea
                    value={resourcesMaterials}
                    onChange={setResourcesMaterials}
                    placeholder="Slides, livros, Código de Nobreza, formulários, links..."
                    rows={3}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-slate-800">Observações Livres</Label>
                  <CadernoTextarea
                    value={freeNotes}
                    onChange={setFreeNotes}
                    placeholder="Notas pessoais, lembretes de postura, nuances do momento..."
                    rows={3}
                  />
                </div>
              </div>
            </TabsContent>

            {/* MOMENTO B: INTERAGIR */}
            <TabsContent value="interagir" className="space-y-4 mt-4">
              <div className="rounded-lg border border-indigo-200/80 bg-indigo-50/40 p-3 text-xs text-indigo-950">
                <span className="font-semibold block font-serif text-sm text-indigo-900">
                  Interagir — "O que aconteceu, inclusive aquilo que não esperávamos?"
                </span>
                <p className="text-indigo-800/90 text-[11px] mt-0.5">
                  Registre os acontecimentos preservando o planejamento original. Nunca sobrescreva
                  as intenções iniciais com o que ocorreu.
                </p>
              </div>

              {/* O que aconteceu */}
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-800">
                  Acontecimentos Relevantes e Assuntos Tratados
                </Label>
                <CadernoTextarea
                  value={whatHappened}
                  onChange={setWhatHappened}
                  placeholder="Como se desenrolou a conversa ou o encontro? Principais temas e momentos de virada..."
                  rows={6}
                />
              </div>

              {/* Reações e Percepções */}
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-800">
                  Reações e Percepções dos Participantes
                </Label>
                <CadernoTextarea
                  value={interactionReactions}
                  onChange={setInteractionReactions}
                  placeholder="Engajamento, resistências, momentos de clareza, silêncios significativos..."
                  rows={4}
                />
              </div>

              {/* Situações inesperadas e Mudanças em relação ao planejado */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-slate-800">
                    Situações Inesperadas
                  </Label>
                  <CadernoTextarea
                    value={interactionUnexpected}
                    onChange={setInteractionUnexpected}
                    placeholder="Imprevistos, revelações espontâneas, temas não antecipados..."
                    rows={4}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-slate-800">
                    Mudanças em Relação ao Planejado
                  </Label>
                  <CadernoTextarea
                    value={interactionChanges}
                    onChange={setInteractionChanges}
                    placeholder="O que foi adaptado na hora? O que decidimos não fazer ou adiar?"
                    rows={4}
                  />
                </div>
              </div>
            </TabsContent>

            {/* MOMENTO C: RECONHECER */}
            <TabsContent value="reconhecer" className="space-y-4 mt-4">
              <div className="rounded-lg border border-amber-200/80 bg-amber-50/40 p-3 text-xs text-amber-950">
                <span className="font-semibold block font-serif text-sm text-amber-900">
                  Reconhecer — "O que estamos reconhecendo a partir dessa experiência?"
                </span>
                <p className="text-amber-800/90 text-[11px] mt-0.5">
                  Descobertas, aprendizagens, questões a aprofundar e hipóteses. Você pode
                  transformar qualquer trecho selecionado em uma <strong>Descoberta</strong> oficial
                  na base de dados.
                </p>
              </div>

              {/* Aprendizagens e Descobertas com Botão de Ação */}
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-800">
                  Aprendizagens e Descobertas
                </Label>
                <CadernoTextarea
                  value={recognitionsLearnings}
                  onChange={setRecognitionsLearnings}
                  placeholder="O que se tornou visível? Quais padrões ou contradições foram percebidos?"
                  rows={6}
                  transformActionLabel="Transformar em Descoberta"
                  onTransformAction={(snippet) => {
                    setDiscoverySnippet(snippet)
                    setIsDiscoveryDialogOpen(true)
                  }}
                  helperText="Selecione um trecho e clique no botão acima para registrar como Descoberta oficial vinculada."
                />
              </div>

              {/* Hipóteses Educativas */}
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-800">
                  Hipóteses e Questões a Aprofundar
                </Label>
                <CadernoTextarea
                  value={recognitionsHypotheses}
                  onChange={setRecognitionsHypotheses}
                  placeholder="Quais hipóteses metodológicas levantamos? O que precisa de maior investigação nas próximas interações?"
                  rows={4}
                  transformActionLabel="Transformar em Descoberta"
                  onTransformAction={(snippet) => {
                    setDiscoverySnippet(snippet)
                    setIsDiscoveryDialogOpen(true)
                  }}
                />
              </div>

              {/* Lista de Descobertas Originadas deste Caderno */}
              {contextData.createdDiscoveries.length > 0 && (
                <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
                  <span className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                    Descobertas Originadas deste Planejamento (
                    {contextData.createdDiscoveries.length})
                  </span>
                  <div className="space-y-1.5">
                    {contextData.createdDiscoveries.map((disc) => (
                      <div
                        key={disc.id}
                        className="rounded border border-amber-100 bg-amber-50/50 p-2 text-xs"
                      >
                        <p className="text-slate-800">
                          {disc.personal_challenge ||
                            disc.company_challenge ||
                            'Descoberta sem descrição'}
                        </p>
                        <span className="text-[10px] text-muted-foreground block mt-1">
                          Registrada em {new Date(disc.created).toLocaleString('pt-BR')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </TabsContent>

            {/* MOMENTO D: CULTIVAR */}
            <TabsContent value="cultivar" className="space-y-4 mt-4">
              <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/40 p-3 text-xs text-emerald-950">
                <span className="font-semibold block font-serif text-sm text-emerald-900">
                  Cultivar — "O que merece acontecer a partir daqui?"
                </span>
                <p className="text-emerald-800/90 text-[11px] mt-0.5">
                  Compromissos combinados, responsáveis, prazos e próximos movimentos. Você pode
                  transformar qualquer trecho selecionado em um <strong>Compromisso</strong> na
                  base.
                </p>
              </div>

              {/* Próximos Movimentos e Continuidade com Botão de Ação */}
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-800">
                  Próximos Movimentos e Continuidade
                </Label>
                <CadernoTextarea
                  value={nextMovements}
                  onChange={setNextMovements}
                  placeholder="Quais ações práticas foram pactuadas? O que faremos até o próximo encontro?"
                  rows={6}
                  transformActionLabel="Transformar em Compromisso"
                  onTransformAction={(snippet) => {
                    setCommitmentSnippet(snippet)
                    setIsCommitmentDialogOpen(true)
                  }}
                  helperText="Selecione um trecho e clique no botão acima para registrar como Compromisso oficial com prazo."
                />
              </div>

              {/* Questões para a Próxima Interação */}
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-800">
                  Questões para a Próxima Interação
                </Label>
                <CadernoTextarea
                  value={cultivateNextQuestions}
                  onChange={setCultivateNextQuestions}
                  placeholder="O que devemos checar ou retomar no próximo diálogo?"
                  rows={4}
                />
              </div>

              {/* Lista de Compromissos Originados deste Caderno */}
              {contextData.createdCommitments.length > 0 && (
                <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
                  <span className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                    <CheckSquare className="h-3.5 w-3.5 text-emerald-600" />
                    Compromissos Originados deste Planejamento (
                    {contextData.createdCommitments.length})
                  </span>
                  <div className="space-y-1.5">
                    {contextData.createdCommitments.map((comm) => (
                      <div
                        key={comm.id}
                        className="rounded border border-emerald-100 bg-emerald-50/50 p-2 text-xs flex items-center justify-between"
                      >
                        <div>
                          <p className="text-slate-800 font-medium">{comm.description}</p>
                          {comm.deadline && (
                            <span className="text-[10px] text-muted-foreground block mt-0.5">
                              Prazo: {new Date(comm.deadline).toLocaleDateString('pt-BR')}
                            </span>
                          )}
                        </div>
                        <Badge variant="outline" className="text-[10px]">
                          {comm.status}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>

        {/* Coluna Lateral Contextual (4 colunas) */}
        <div className="lg:col-span-4">
          <CadernoContextSidebar data={contextData} />
        </div>
      </div>

      {/* Diálogos Modais */}
      <CadernoHistoryDialog
        open={isHistoryOpen}
        onOpenChange={setIsHistoryOpen}
        revisions={currentRevisions}
        onRestoreSnapshot={handleRestoreSnapshot}
      />

      <TransformDiscoveryDialog
        open={isDiscoveryDialogOpen}
        onOpenChange={setIsDiscoveryDialogOpen}
        planId={id!}
        initialSnippet={discoverySnippet}
        participants={linkedParticipants}
        primaryParticipantId={contextData.primaryParticipant?.id}
        programId={contextData.primaryProgram?.id}
        onSuccess={(created) => {
          setContextData((prev) =>
            prev
              ? {
                  ...prev,
                  createdDiscoveries: [created, ...prev.createdDiscoveries],
                }
              : null,
          )
        }}
      />

      <TransformCommitmentDialog
        open={isCommitmentDialogOpen}
        onOpenChange={setIsCommitmentDialogOpen}
        planId={id!}
        initialDescription={commitmentSnippet}
        participants={linkedParticipants}
        primaryParticipantId={contextData.primaryParticipant?.id}
        programId={contextData.primaryProgram?.id}
        onSuccess={(created) => {
          setContextData((prev) =>
            prev
              ? {
                  ...prev,
                  createdCommitments: [created, ...prev.createdCommitments],
                }
              : null,
          )
        }}
      />
    </div>
  )
}
