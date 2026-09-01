import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { getParticipantJourneyData, ParticipantJourneyData } from '@/services/journey'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Trophy,
  CheckCircle2,
  Calendar,
  Clock,
  Sparkles,
  TrendingUp,
  Briefcase,
  Lightbulb,
  Target,
  User,
  Loader2,
  ChevronDown,
  ChevronUp,
  Compass,
  ArrowRight,
} from 'lucide-react'
import { format } from 'date-fns'

const FORMAT_LABELS: Record<string, string> = {
  presencial: 'Presencial',
  video: 'Vídeo',
  telefone: 'Telefone',
}

export default function JourneyRealizations() {
  const outletContext = useOutletContext<{ participant: any; loadingParticipant: boolean }>()
  const participant = outletContext?.participant
  const loadingParticipant = outletContext?.loadingParticipant

  const [data, setData] = useState<ParticipantJourneyData | null>(null)
  const [loading, setLoading] = useState(true)
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({})

  useEffect(() => {
    async function load() {
      if (participant?.id) {
        setLoading(true)
        const res = await getParticipantJourneyData(participant.id)
        setData(res)
        // Por padrão, expande a conversa mais recente para visualização imediata
        if (res?.conversations && res.conversations.length > 0) {
          const initialExpanded: Record<string, boolean> = {}
          res.conversations.forEach((c) => {
            initialExpanded[c.id] = true
          })
          setExpandedIds(initialExpanded)
        }
        setLoading(false)
      } else if (!loadingParticipant) {
        setLoading(false)
      }
    }
    load()
  }, [participant?.id, loadingParticipant])

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const toggleAll = (expand: boolean) => {
    if (!data?.conversations) return
    const newState: Record<string, boolean> = {}
    data.conversations.forEach((c) => {
      newState[c.id] = expand
    })
    setExpandedIds(newState)
  }

  if (loadingParticipant || loading) {
    return (
      <div className="flex items-center justify-center py-24 text-muted-foreground">
        <Loader2 className="w-8 h-8 animate-spin text-primary mr-2" />
        Carregando suas realizações e histórico de conversas...
      </div>
    )
  }

  // Garantia de permissão: o participante logado só visualiza os próprios registros
  const conversations = data?.conversations || []
  const educadorName =
    participant?.expand?.educador_id?.name ||
    participant?.expand?.educador_id?.email ||
    'Educador Metanoia'

  const totalRealizacoes = conversations.filter((c) => c.realizacoes || c.realizacao).length
  const totalResultados = conversations.filter((c) => c.resultados).length

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-16">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-serif font-bold text-stone-900 flex items-center gap-2.5">
          <Trophy className="w-6 h-6 text-metanoia-green-600" /> Minhas Realizações
        </h1>
        <p className="text-sm text-stone-600 mt-1 max-w-2xl leading-relaxed">
          História completa e cronológica de cada conversa do seu programa, com a síntese dos temas,
          reflexões de consciência e escolha, realizações práticas, resultados alcançados e próximos
          passos pactuados.
        </p>
      </div>

      {/* Summary Banner */}
      {conversations.length > 0 && (
        <div className="p-5 bg-gradient-to-r from-metanoia-green-50 via-metanoia-green-100/50 to-metanoia-green-50 rounded-2xl border border-metanoia-green-200/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xs">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-full bg-metanoia-green-500 text-white flex items-center justify-center font-bold text-lg shadow-sm shrink-0">
              {conversations.length}
            </div>
            <div>
              <h3 className="font-serif font-bold text-metanoia-green-950 text-base">
                História Completa de Transformação
              </h3>
              <p className="text-xs text-metanoia-green-800">
                {conversations.length}{' '}
                {conversations.length === 1 ? 'conversa registrada' : 'conversas registradas'}
                {totalRealizacoes > 0 && ` • ${totalRealizacoes} com realizações documentadas`}
                {totalResultados > 0 && ` • ${totalResultados} com resultados práticos`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto text-xs">
            <Button
              variant="outline"
              size="sm"
              onClick={() => toggleAll(true)}
              className="h-7 text-[11px] bg-white/80 border-metanoia-green-300 text-metanoia-green-950 hover:bg-white"
            >
              Expandir todas
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => toggleAll(false)}
              className="h-7 text-[11px] bg-white/80 border-metanoia-green-300 text-metanoia-green-950 hover:bg-white"
            >
              Recolher todas
            </Button>
          </div>
        </div>
      )}

      {/* Conversations History List */}
      {conversations.length === 0 ? (
        <Card className="border-dashed border-stone-200 bg-white">
          <CardContent className="py-16 text-center space-y-3">
            <Trophy className="w-10 h-10 mx-auto text-stone-300" />
            <h3 className="font-serif font-bold text-stone-800 text-lg">
              Sua história de conversas e realizações será documentada aqui
            </h3>
            <p className="text-xs sm:text-sm text-stone-500 max-w-md mx-auto">
              Assim que o seu primeiro encontro de acompanhamento for realizado com o educador
              Metanoia, o registro completo com data, síntese, reflexões, realizações, resultados e
              próximos passos estará disponível nesta página.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {conversations.map((conv, index) => {
            const isExpanded = !!expandedIds[conv.id]
            const convDate = conv.date
              ? format(new Date(conv.date), 'dd/MM/yyyy')
              : 'Data não informada'
            const conversationEducador =
              conv.expand?.participant_id?.expand?.educador_id?.name || educadorName

            const hasReflections = conv.consciencia || conv.escolha
            const hasRealizations = conv.realizacoes || conv.realizacao
            const hasResults = conv.resultados || conv.regiao_de_lucro
            const hasNextSteps = conv.continuidade

            return (
              <Card
                key={conv.id}
                className="overflow-hidden border-stone-200 bg-white shadow-xs hover:shadow-md transition-all duration-200"
              >
                {/* Header Clickable */}
                <CardHeader
                  onClick={() => toggleExpand(conv.id)}
                  className="bg-stone-50/80 border-b border-stone-100 py-4 px-5 sm:px-6 cursor-pointer select-none hover:bg-stone-100/70 transition-colors"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap">
                      {/* Badge / Indicator da Conversa */}
                      <div className="flex items-center gap-1.5 bg-metanoia-green-100/70 text-metanoia-green-800 text-xs font-semibold px-2.5 py-1 rounded-md">
                        <Calendar className="w-3.5 h-3.5 text-metanoia-green-600" />
                        <span className="font-serif font-bold text-stone-900 text-sm sm:text-base">
                          {convDate}
                        </span>
                      </div>

                      <Badge
                        variant="outline"
                        className="bg-white text-stone-700 border-stone-300 text-xs font-normal"
                      >
                        {FORMAT_LABELS[conv.format] || conv.format || 'Conversa'}
                      </Badge>

                      {conv.duration ? (
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-stone-400" /> {conv.duration} min
                        </span>
                      ) : null}

                      <span className="text-xs text-stone-600 flex items-center gap-1 bg-stone-100/80 px-2 py-0.5 rounded">
                        <User className="w-3.5 h-3.5 text-stone-400" />
                        <span className="font-medium text-stone-700">{conversationEducador}</span>
                      </span>
                    </div>

                    <div className="flex items-center gap-3 self-end sm:self-auto">
                      {conv.self_perception_index != null && (
                        <Badge
                          variant="secondary"
                          className="bg-metanoia-green-50 text-metanoia-green-800 border border-metanoia-green-200/80 text-xs font-semibold"
                        >
                          Índice: {conv.self_perception_index}/10
                        </Badge>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0 text-stone-500 hover:text-stone-900"
                        aria-label={isExpanded ? 'Recolher detalhes' : 'Expandir detalhes'}
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </Button>
                    </div>
                  </div>

                  {/* Prévia da Síntese quando recolhido */}
                  {conv.synthesis && !isExpanded && (
                    <div className="mt-2 text-xs sm:text-sm text-stone-700 italic line-clamp-2 pl-1 border-l-2 border-primary/40">
                      "{conv.synthesis}"
                    </div>
                  )}
                </CardHeader>

                {/* Details Complete Body */}
                {isExpanded && (
                  <CardContent className="p-5 sm:p-6 space-y-6">
                    {/* 1. SÍNTESE DA CONVERSA */}
                    {conv.synthesis ? (
                      <div className="p-4 bg-metanoia-orange-50/70 rounded-xl text-stone-800 border-l-4 border-metanoia-orange-400 shadow-2xs space-y-1">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-metanoia-orange-900 flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-metanoia-orange-500" />
                          Síntese da Conversa
                        </span>
                        <p className="italic text-sm sm:text-base leading-relaxed text-stone-900">
                          "{conv.synthesis}"
                        </p>
                      </div>
                    ) : (
                      <div className="p-3 bg-stone-50 rounded-lg text-xs text-stone-500 italic">
                        Síntese geral não registrada para este encontro.
                      </div>
                    )}

                    {/* 2. REFLEXÕES & CONSCIÊNCIA / ESCOLHA */}
                    {hasReflections && (
                      <div className="space-y-3">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-stone-500 flex items-center gap-1.5">
                          <Lightbulb className="w-3.5 h-3.5 text-primary" />
                          Reflexões & Tomadas de Consciência
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {/* Revelação / Consciência */}
                          {conv.consciencia && (
                            <div className="p-4 rounded-xl bg-stone-50/70 border border-stone-200/80 space-y-1.5">
                              <div className="flex items-center gap-1.5 text-primary font-semibold text-sm">
                                <Sparkles className="w-4 h-4" />
                                <span>Revelação (Consciência)</span>
                              </div>
                              <p className="text-xs sm:text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                                {conv.consciencia}
                              </p>
                            </div>
                          )}

                          {/* Escolha / Significação */}
                          {conv.escolha && (
                            <div className="p-4 rounded-xl bg-stone-50/70 border border-stone-200/80 space-y-1.5">
                              <div className="flex items-center gap-1.5 text-primary font-semibold text-sm">
                                <Lightbulb className="w-4 h-4" />
                                <span>Significação & Decisão (Escolha)</span>
                              </div>
                              <p className="text-xs sm:text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                                {conv.escolha}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* 3. REALIZAÇÕES & EXPERIMENTAÇÃO PRÁTICA */}
                    <div className="space-y-3">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-metanoia-green-800 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-metanoia-green-600" />
                        Realizações & Aplicação Prática
                      </h4>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Realizações Percebidas (3R) */}
                        {conv.realizacoes && (
                          <div className="p-4 rounded-xl bg-metanoia-green-50/50 border border-metanoia-green-200/80 space-y-1.5 md:col-span-2">
                            <div className="flex items-center gap-1.5 text-metanoia-green-950 font-semibold text-sm">
                              <CheckCircle2 className="w-4 h-4 text-metanoia-green-600" />
                              <span>Realizações Percebidas</span>
                            </div>
                            <p className="text-xs sm:text-sm text-stone-800 whitespace-pre-wrap leading-relaxed">
                              {conv.realizacoes}
                            </p>
                          </div>
                        )}

                        {/* Experimentação Prática (Prosa) */}
                        {conv.realizacao && conv.realizacao !== conv.realizacoes && (
                          <div className="p-4 rounded-xl bg-stone-50/70 border border-stone-200/80 space-y-1.5 md:col-span-2">
                            <div className="flex items-center gap-1.5 text-metanoia-orange-800 font-semibold text-sm">
                              <Target className="w-4 h-4 text-metanoia-orange-500" />
                              <span>Experimentação Prática & Ações de Campo</span>
                            </div>
                            <p className="text-xs sm:text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                              {conv.realizacao}
                            </p>
                          </div>
                        )}

                        {!hasRealizations && (
                          <div className="p-3 bg-stone-50 rounded-lg text-xs text-stone-500 italic md:col-span-2">
                            Nenhuma realização ou experimentação específica destacada nesta
                            conversa.
                          </div>
                        )}
                      </div>
                    </div>

                    {/* 4. RESULTADOS & IMPACTO */}
                    {hasResults && (
                      <div className="space-y-3">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-metanoia-green-800 flex items-center gap-1.5">
                          <Briefcase className="w-3.5 h-3.5 text-metanoia-green-600" />
                          Resultados Concretos & Impacto
                        </h4>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {/* Resultados Concretos (3R) */}
                          {conv.resultados && (
                            <div className="p-4 rounded-xl bg-metanoia-green-50/50 border border-metanoia-green-200/80 space-y-1.5 md:col-span-2">
                              <div className="flex items-center gap-1.5 text-metanoia-green-950 font-semibold text-sm">
                                <Briefcase className="w-4 h-4 text-metanoia-green-600" />
                                <span>Resultados Concretos</span>
                              </div>
                              <p className="text-xs sm:text-sm text-stone-800 whitespace-pre-wrap leading-relaxed">
                                {conv.resultados}
                              </p>
                            </div>
                          )}

                          {/* Incorporação & Impacto */}
                          {conv.impacto && (
                            <div className="p-4 rounded-xl bg-stone-50/70 border border-stone-200/80 space-y-1.5">
                              <div className="flex items-center gap-1.5 text-metanoia-orange-700 font-semibold text-sm">
                                <TrendingUp className="w-4 h-4" />
                                <span>Incorporação & Impacto</span>
                              </div>
                              <p className="text-xs sm:text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                                {conv.impacto}
                              </p>
                            </div>
                          )}

                          {/* Região de Lucro */}
                          {conv.regiao_de_lucro && (
                            <div className="p-4 rounded-xl bg-stone-50/70 border border-stone-200/80 space-y-1.5">
                              <div className="flex items-center gap-1.5 text-stone-800 font-semibold text-sm">
                                <TrendingUp className="w-4 h-4 text-metanoia-green-600" />
                                <span>Região de Lucro</span>
                              </div>
                              <p className="text-xs sm:text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                                {conv.regiao_de_lucro}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* 5. PRÓXIMOS PASSOS & CONTINUIDADE */}
                    {hasNextSteps ? (
                      <div className="p-4 bg-stone-100/80 rounded-xl text-stone-800 border border-stone-200/80 space-y-1.5">
                        <span className="text-xs font-bold uppercase tracking-wider text-stone-800 flex items-center gap-1.5">
                          <Compass className="w-3.5 h-3.5 text-primary" />
                          Próximos Passos & Compromissos de Continuidade
                        </span>
                        <p className="text-xs sm:text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                          {conv.continuidade}
                        </p>
                      </div>
                    ) : (
                      <div className="p-3 bg-stone-50 rounded-lg text-xs text-stone-500 italic">
                        Próximos passos não documentados para esta conversa.
                      </div>
                    )}
                  </CardContent>
                )}
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
