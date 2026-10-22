import React, { useEffect, useState, useRef, useCallback } from 'react'
import { useParams, useNavigate, Link, useOutletContext } from 'react-router-dom'
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { useAuth } from '@/hooks/use-auth'
import {
  getSurveyBySlug,
  getSurveyItems,
  checkParticipantAssignment,
  getParticipantResponse,
  saveDraftResponse,
  completeSurveyResponse,
  SurveyRecord,
  SurveyItemRecord,
  SurveyResponseRecord,
} from '@/services/surveys'
import { SortableSurveyItemCard } from '@/components/surveys/SortableSurveyItemCard'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/hooks/use-toast'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Sparkles,
  RotateCcw,
  ShieldAlert,
  Loader2,
  Lock,
} from 'lucide-react'

interface ContextType {
  participant: any
  loadingParticipant: boolean
}

type StepMode = 'ordering' | 'review' | 'concluded'

export default function JourneySurveyDetail() {
  const { slug } = useParams<{ slug: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { participant, loadingParticipant } = useOutletContext<ContextType>()
  const { toast } = useToast()

  const [loading, setLoading] = useState(true)
  const [hasAssignment, setHasAssignment] = useState<boolean | null>(null)
  const [survey, setSurvey] = useState<SurveyRecord | null>(null)
  const [items, setItems] = useState<SurveyItemRecord[]>([])
  const [orderedStableIds, setOrderedStableIds] = useState<string[]>([])
  const [response, setResponse] = useState<SurveyResponseRecord | null>(null)
  const [stepMode, setStepMode] = useState<StepMode>('ordering')
  const [autoSaveStatus, setAutoSaveStatus] = useState<'saved' | 'saving' | 'idle'>('idle')
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Debounce ref para auto-save
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const responseIdRef = useRef<string | undefined>(undefined)

  // Sensores DnD Kit para touch e mouse fluido
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5, // 5px de tolerância para diferenciar clique/scroll de drag
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  )

  // 1. Carregamento inicial com validação de atribuição
  useEffect(() => {
    async function init() {
      if (!slug) return
      if (!participant?.id) {
        if (!loadingParticipant) {
          setLoading(false)
          setHasAssignment(false)
        }
        return
      }

      try {
        const s = await getSurveyBySlug(slug)
        if (!s) {
          setLoading(false)
          return
        }
        setSurvey(s)

        // Validação de atribuição (apenas participantes atribuídos veem a pesquisa no piloto)
        const isAssigned = await checkParticipantAssignment(s.id, participant.id)
        setHasAssignment(isAssigned)

        if (!isAssigned) {
          setLoading(false)
          return
        }

        // Buscar afirmações originais
        const loadedItems = await getSurveyItems(s.id)
        setItems(loadedItems)

        // Buscar resposta existente
        const existingResp = await getParticipantResponse(s.id, participant.id)
        setResponse(existingResp)
        if (existingResp?.id) {
          responseIdRef.current = existingResp.id
        }

        if (existingResp?.status === 'concluida') {
          // Se já concluída, carrega a ordenação e vai para tela de conclusão
          if (Array.isArray(existingResp.ordenacao) && existingResp.ordenacao.length > 0) {
            setOrderedStableIds(existingResp.ordenacao)
          } else {
            setOrderedStableIds(loadedItems.map((i) => i.stable_id))
          }
          setStepMode('concluded')
        } else if (existingResp?.status === 'em_andamento') {
          // Retoma ordenação rascunho
          if (Array.isArray(existingResp.ordenacao) && existingResp.ordenacao.length > 0) {
            // Garante que todos os stable_ids existam sem duplicidade
            const validIds = existingResp.ordenacao.filter((id) =>
              loadedItems.some((item) => item.stable_id === id),
            )
            // Se faltar algum item novo porventura adicionado, anexa no fim
            const missing = loadedItems
              .map((i) => i.stable_id)
              .filter((id) => !validIds.includes(id))
            setOrderedStableIds([...validIds, ...missing])
          } else {
            setOrderedStableIds(loadedItems.map((i) => i.stable_id))
          }
          setStepMode('ordering')
        } else {
          // Primeira vez abrindo: ordem original 1..12
          setOrderedStableIds(loadedItems.map((i) => i.stable_id))
          setStepMode('ordering')
        }
      } catch (err) {
        console.error('Erro ao inicializar pesquisa:', err)
        toast({
          title: 'Erro ao carregar pesquisa',
          description: 'Não foi possível carregar as informações da pesquisa.',
          variant: 'destructive',
        })
      } finally {
        setLoading(false)
      }
    }

    init()
  }, [slug, participant?.id, loadingParticipant, toast])

  // 2. Auto-save debounced da ordenação enquanto em 'ordering'
  const scheduleAutoSave = useCallback(
    (newOrder: string[]) => {
      if (!survey?.id || !participant?.id) return
      if (response?.status === 'concluida') return

      setAutoSaveStatus('saving')
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current)
      }

      autoSaveTimerRef.current = setTimeout(async () => {
        try {
          const updated = await saveDraftResponse({
            surveyId: survey.id,
            participantId: participant.id,
            userId: user?.id,
            ordenacao: newOrder,
            existingResponseId: responseIdRef.current,
          })
          if (updated?.id) {
            responseIdRef.current = updated.id
            setResponse(updated)
          }
          setAutoSaveStatus('saved')
          setTimeout(() => setAutoSaveStatus('idle'), 2500)
        } catch (err) {
          console.error('Falha no auto-save:', err)
          setAutoSaveStatus('idle')
        }
      }, 700)
    },
    [survey?.id, participant?.id, user?.id, response?.status],
  )

  // 3. Handlers de movimentação: Drag End
  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return

    setOrderedStableIds((prev) => {
      const oldIndex = prev.indexOf(String(active.id))
      const newIndex = prev.indexOf(String(over.id))
      if (oldIndex === -1 || newIndex === -1) return prev
      const nextOrder = arrayMove(prev, oldIndex, newIndex)
      scheduleAutoSave(nextOrder)
      return nextOrder
    })
  }

  // 4. Handlers de movimentação: Botões Subir / Descer
  const handleMoveUp = (index: number) => {
    if (index <= 0) return
    setOrderedStableIds((prev) => {
      const nextOrder = arrayMove(prev, index, index - 1)
      scheduleAutoSave(nextOrder)
      return nextOrder
    })
  }

  const handleMoveDown = (index: number) => {
    if (index >= orderedStableIds.length - 1) return
    setOrderedStableIds((prev) => {
      const nextOrder = arrayMove(prev, index, index + 1)
      scheduleAutoSave(nextOrder)
      return nextOrder
    })
  }

  // Reset para a ordem original dada
  const handleResetOrder = () => {
    const original = items.map((i) => i.stable_id)
    setOrderedStableIds(original)
    scheduleAutoSave(original)
    toast({
      title: 'Ordem redefinida',
      description: 'As situações voltaram para a sequência inicial de apresentação.',
    })
  }

  // 5. Finalização e Conclusão
  const handleConfirmCompletion = async () => {
    if (!survey?.id || !participant?.id) return
    setIsSubmitting(true)
    try {
      const finished = await completeSurveyResponse({
        responseId: responseIdRef.current,
        surveyId: survey.id,
        participantId: participant.id,
        userId: user?.id,
        ordenacao: orderedStableIds,
      })
      setResponse(finished)
      responseIdRef.current = finished.id
      setStepMode('concluded')
      toast({
        title: 'Pesquisa concluída com sucesso!',
        description: 'Sua ordenação foi registrada com segurança.',
      })
    } catch (err) {
      console.error('Erro ao concluir pesquisa:', err)
      toast({
        title: 'Erro ao concluir pesquisa',
        description: 'Não foi possível registrar a finalização. Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  // Mapa de itens por stable_id para renderização veloz
  const itemsMap = new Map(items.map((i) => [i.stable_id, i]))

  // Loading Skeleton
  if (loadingParticipant || loading) {
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 w-full" />
        <div className="space-y-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      </div>
    )
  }

  // Se pesquisa não existe
  if (!survey) {
    return (
      <div className="max-w-md mx-auto text-center py-12">
        <h2 className="text-xl font-serif font-bold text-stone-800">Pesquisa não encontrada</h2>
        <p className="text-sm text-stone-500 mt-2 mb-6">
          A pesquisa solicitada não existe ou foi desativada.
        </p>
        <Button asChild variant="outline">
          <Link to="/jornada/pesquisas">Voltar para Pesquisas</Link>
        </Button>
      </div>
    )
  }

  // Se o participante não tem atribuição manual (Regra Piloto)
  if (!hasAssignment) {
    return (
      <div className="max-w-lg mx-auto py-10 animate-in fade-in duration-300">
        <Card className="border-amber-200 bg-amber-50/40">
          <CardContent className="pt-6 text-center">
            <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mx-auto mb-4">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <h2 className="font-serif text-lg font-bold text-stone-900">
              Acesso Restrito ao Piloto
            </h2>
            <p className="text-sm text-stone-600 mt-2 mb-6 leading-relaxed">
              Esta pesquisa faz parte de um <strong>projeto piloto com atribuição manual</strong>.
              Você ainda não foi designado para respondê-la. Caso deseje participar, solicite ao seu
              educador Metanoia.
            </p>
            <Button asChild variant="outline">
              <Link to="/jornada">Voltar para Minha Jornada</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  // ==========================================
  // TELA 3: PESQUISA CONCLUÍDA
  // ==========================================
  if (stepMode === 'concluded') {
    return (
      <div className="max-w-2xl mx-auto space-y-6 sm:space-y-8 animate-in fade-in duration-300">
        <Card className="border-emerald-200 bg-white shadow-sm overflow-hidden">
          <div className="bg-emerald-50/80 border-b border-emerald-100 p-6 text-center">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto mb-3">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <div className="mt-2 text-sm sm:text-base text-stone-800 leading-relaxed font-sans max-w-xl mx-auto space-y-1">
              <p className="text-xl sm:text-2xl font-serif font-bold text-stone-900 mb-2">
                Pesquisa concluída!
              </p>
              <p>
                Você organizou as 12 situações de acordo com aquilo que considera mais importante.
                Suas escolhas poderão contribuir para uma conversa sobre o que favorece sua
                motivação no trabalho.
              </p>
            </div>
          </div>

          <CardHeader className="pb-3 pt-6 border-b border-stone-100">
            <div className="flex items-center justify-between">
              <CardTitle className="font-serif text-base sm:text-lg text-stone-800">
                Sua ordenação final registrada:
              </CardTitle>
              <Badge variant="outline" className="text-stone-500 text-xs">
                {orderedStableIds.length} situações
              </Badge>
            </div>
            <CardDescription className="text-xs text-stone-500">
              Da situação que você mais valoriza (1) para a menos valorizada (12).
            </CardDescription>
          </CardHeader>

          <CardContent className="pt-4 divide-y divide-stone-100">
            {orderedStableIds.map((sid, index) => {
              const item = itemsMap.get(sid)
              if (!item) return null
              const pos = index + 1
              return (
                <div key={sid} className="py-2.5 sm:py-3 flex items-start gap-3">
                  <span
                    className={`w-6 h-6 sm:w-7 sm:h-7 shrink-0 rounded-full flex items-center justify-center font-serif font-bold text-xs ${
                      pos <= 3
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-stone-100 text-stone-600'
                    }`}
                  >
                    {pos}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-stone-800">{item.texto}</p>
                    {pos === 1 && (
                      <span className="text-[11px] font-semibold text-primary">
                        ★ O que você mais valoriza
                      </span>
                    )}
                    {pos === 12 && (
                      <span className="text-[11px] text-stone-400">O que menos valoriza</span>
                    )}
                  </div>
                </div>
              )
            })}
          </CardContent>
        </Card>

        <div className="flex justify-center gap-3">
          <Button asChild variant="outline">
            <Link to="/jornada/pesquisas">
              <ArrowLeft className="w-4 h-4 mr-1.5" />
              Voltar para Pesquisas
            </Link>
          </Button>
          <Button asChild>
            <Link to="/jornada">Ir para Minha Jornada</Link>
          </Button>
        </div>
      </div>
    )
  }

  // ==========================================
  // TELA 2: REVISÃO ANTES DE CONCLUIR
  // ==========================================
  if (stepMode === 'review') {
    return (
      <div className="max-w-2xl mx-auto space-y-6 animate-in fade-in duration-300">
        <div className="flex items-center justify-between border-b border-stone-200 pb-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setStepMode('ordering')}
            className="text-stone-600 hover:text-stone-900"
          >
            <ArrowLeft className="w-4 h-4 mr-1" />
            Retornar e modificar
          </Button>
          <Badge variant="secondary" className="bg-primary/10 text-primary">
            Etapa 2 de 2: Revisão
          </Badge>
        </div>

        <div>
          <h1 className="font-serif text-2xl font-bold text-stone-900 tracking-tight">
            Revise sua classificação
          </h1>
          <p className="text-sm text-stone-600 mt-1">
            Confira abaixo a ordem que você definiu, da situação que você mais valoriza (número 1)
            até a que menos valoriza (número 12). Se precisar ajustar qualquer posição, clique em
            "Retornar e modificar".
          </p>
        </div>

        <Card className="border-stone-200/90 shadow-2xs bg-white">
          <CardHeader className="pb-3 border-b border-stone-100 bg-stone-50/50">
            <span className="text-xs font-semibold uppercase tracking-wider text-primary">
              Eu mais valorizo...
            </span>
          </CardHeader>
          <CardContent className="pt-2 divide-y divide-stone-100">
            {orderedStableIds.map((sid, index) => {
              const item = itemsMap.get(sid)
              if (!item) return null
              const pos = index + 1
              return (
                <div key={sid} className="py-2.5 sm:py-3 flex items-start gap-3">
                  <div
                    className={`w-7 h-7 shrink-0 rounded-full flex items-center justify-center font-serif font-bold text-xs ${
                      pos <= 3
                        ? 'bg-primary text-primary-foreground shadow-2xs'
                        : pos >= 10
                          ? 'bg-stone-100 text-stone-500'
                          : 'bg-stone-50 text-stone-700 border border-stone-200'
                    }`}
                  >
                    {pos}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-stone-800 leading-snug">{item.texto}</p>
                    {pos === 1 && (
                      <span className="text-[11px] font-semibold text-primary">
                        ★ Posição 1 — Mais valorizada
                      </span>
                    )}
                    {pos === 12 && (
                      <span className="text-[11px] text-stone-400">
                        Posição 12 — Menos valorizada
                      </span>
                    )}
                  </div>
                </div>
              )
            })}
          </CardContent>
        </Card>

        <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200/80 flex items-start gap-3 text-xs text-amber-900">
          <Lock className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
          <p>
            No projeto piloto, a conclusão é definitiva para registrar seu momento. Ao clicar em
            "Confirmar e concluir", sua ordenação será gravada para apoiar as conversas com seu
            educador.
          </p>
        </div>

        <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3 pt-2">
          <Button
            variant="outline"
            onClick={() => setStepMode('ordering')}
            className="w-full sm:w-auto"
            disabled={isSubmitting}
          >
            <ArrowLeft className="w-4 h-4 mr-1.5" />
            Retornar e modificar
          </Button>

          <Button
            onClick={handleConfirmCompletion}
            className="w-full sm:w-auto bg-primary hover:bg-primary/90 text-white gap-2"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Gravando conclusão...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Confirmar e concluir pesquisa</span>
              </>
            )}
          </Button>
        </div>
      </div>
    )
  }

  // ==========================================
  // TELA 1: ETAPA DE ORDENAÇÃO (DRAG + BOTÕES)
  // ==========================================
  return (
    <div className="max-w-3xl mx-auto space-y-6 sm:space-y-8 animate-in fade-in duration-300 pb-16">
      {/* Top Bar de navegação e auto-save */}
      <div className="flex items-center justify-between border-b border-stone-200/80 pb-3">
        <Link
          to="/jornada/pesquisas"
          className="inline-flex items-center text-xs font-medium text-stone-500 hover:text-stone-900 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5 mr-1" />
          <span>Voltar para Pesquisas</span>
        </Link>

        {/* Indicador sutil de Auto-save */}
        <div className="flex items-center gap-1.5 text-xs text-stone-500">
          {autoSaveStatus === 'saving' && (
            <span className="flex items-center gap-1 text-amber-600 font-medium">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Salvando...
            </span>
          )}
          {autoSaveStatus === 'saved' && (
            <span className="flex items-center gap-1 text-emerald-600 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Salvo
            </span>
          )}
          {autoSaveStatus === 'idle' && (
            <span className="flex items-center gap-1 text-stone-400">
              <Clock className="w-3.5 h-3.5" />
              Auto-save ativo
            </span>
          )}
        </div>
      </div>

      {/* Título e Orientações VERBATIM */}
      <div className="space-y-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-widest text-primary">
            PROJETO PILOTO METANOIA
          </span>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-stone-900 tracking-tight uppercase mt-0.5">
            {survey.titulo}
          </h1>
        </div>

        {/* Orientações Verbatim em Card elegante */}
        <Card className="border-stone-200 bg-stone-50/80 shadow-2xs">
          <CardHeader className="pb-2 pt-4 px-4 sm:px-6">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-stone-500 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-primary" />
              Orientações
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 sm:px-6 pb-4 pt-1">
            <div className="text-sm sm:text-base text-stone-700 whitespace-pre-line leading-relaxed font-sans">
              {survey.orientacoes}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Seção de Ordenação */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2">
          <div>
            <h2 className="font-serif text-lg sm:text-xl font-bold text-stone-900">
              Eu mais valorizo...
            </h2>
            <p className="text-xs text-stone-500">
              Arraste os cartões pela alça vertical ou use os botões de seta para subir ou descer.
            </p>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleResetOrder}
            className="text-stone-500 hover:text-stone-800 text-xs self-start sm:self-auto gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Ordem inicial</span>
          </Button>
        </div>

        {/* Lista Reordenável via DnD Kit */}
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={orderedStableIds} strategy={verticalListSortingStrategy}>
            <div className="space-y-2.5">
              {orderedStableIds.map((sid, index) => {
                const item = itemsMap.get(sid)
                if (!item) return null
                return (
                  <SortableSurveyItemCard
                    key={sid}
                    id={sid}
                    item={item}
                    position={index + 1}
                    isFirst={index === 0}
                    isLast={index === orderedStableIds.length - 1}
                    onMoveUp={() => handleMoveUp(index)}
                    onMoveDown={() => handleMoveDown(index)}
                  />
                )
              })}
            </div>
          </SortableContext>
        </DndContext>
      </div>

      {/* Botão de Conclusão / Revisão */}
      <div className="pt-4 border-t border-stone-200 flex flex-col sm:flex-row items-center justify-between gap-4">
        <p className="text-xs text-stone-500 text-center sm:text-left">
          Todas as 12 situações estão ordenadas. Você poderá revisar antes da gravação final.
        </p>
        <Button
          onClick={() => setStepMode('review')}
          size="lg"
          className="w-full sm:w-auto bg-primary hover:bg-primary/90 text-white font-medium shadow-sm gap-2"
        >
          <span>Concluir minha pesquisa</span>
          <ArrowRight className="w-4 h-4" />
        </Button>
      </div>
    </div>
  )
}
