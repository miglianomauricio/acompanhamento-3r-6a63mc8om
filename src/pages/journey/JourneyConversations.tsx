import { useEffect, useState } from 'react'
import { useOutletContext, Link } from 'react-router-dom'
import { getParticipantJourneyData, ParticipantJourneyData } from '@/services/journey'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Calendar,
  Clock,
  MessageSquare,
  Sparkles,
  Lightbulb,
  Target,
  TrendingUp,
  CheckCircle2,
  Briefcase,
  ChevronDown,
  ChevronUp,
  User,
  Loader2,
} from 'lucide-react'
import { format } from 'date-fns'
import { isAltaPotenciaProgram } from '@/lib/program-utils'
import { AltaPotenciaSpeedometer } from '@/components/AltaPotenciaSpeedometer'

export default function JourneyConversations() {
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
        // expand first conversation by default
        if (res?.conversations?.[0]) {
          setExpandedIds({ [res.conversations[0].id]: true })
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

  if (loadingParticipant || loading) {
    return (
      <div className="flex items-center justify-center py-24 text-muted-foreground">
        <Loader2 className="w-8 h-8 animate-spin text-primary mr-2" />
        Carregando suas conversas...
      </div>
    )
  }

  const conversations = data?.conversations || []
  const isAltaPotencia = isAltaPotenciaProgram(participant?.expand?.program_id?.name)

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-16">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-serif font-bold text-stone-900 flex items-center gap-2.5">
          <MessageSquare className="w-6 h-6 text-primary" /> Minhas Conversas
        </h1>
        <p className="text-sm text-stone-600 mt-1 max-w-2xl leading-relaxed">
          Histórico cronológico das suas conversas e encontros de desenvolvimento. Aqui você
          encontra a síntese dos temas abordados, reflexões, escolhas e próximos passos acordados.
        </p>
      </div>

      {conversations.length === 0 ? (
        <Card className="border-dashed border-stone-200 bg-white">
          <CardContent className="py-16 text-center space-y-3">
            <MessageSquare className="w-10 h-10 mx-auto text-stone-300" />
            <h3 className="font-serif font-bold text-stone-800 text-lg">
              Nenhuma conversa registrada ainda
            </h3>
            <p className="text-xs sm:text-sm text-stone-500 max-w-md mx-auto">
              Assim que o seu primeiro encontro de acompanhamento for realizado com o educador
              Metanoia, o registro estruturado estará disponível aqui.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {conversations.map((conv, idx) => {
            const isExpanded = !!expandedIds[conv.id]
            const convDate = conv.date
              ? format(new Date(conv.date), 'dd/MM/yyyy')
              : 'Data não informada'
            const educadorName = participant?.expand?.educador_id?.name || 'Educador Metanoia'

            return (
              <Card
                key={conv.id}
                className="overflow-hidden border-stone-200 bg-white shadow-sm hover:shadow-md transition-all"
              >
                {/* Header Clickable */}
                <CardHeader
                  onClick={() => toggleExpand(conv.id)}
                  className="bg-stone-50/70 border-b border-stone-100 py-4 px-6 cursor-pointer select-none hover:bg-stone-100/60 transition-colors"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 flex-wrap">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-primary" />
                        <span className="font-serif font-bold text-lg text-stone-900">
                          {convDate}
                        </span>
                      </div>
                      <Badge variant="outline" className="bg-white text-stone-700 text-xs">
                        {conv.format === 'video'
                          ? 'Vídeo'
                          : conv.format === 'presencial'
                            ? 'Presencial'
                            : conv.format || 'Conversa'}
                      </Badge>
                      {conv.duration && (
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" /> {conv.duration} min
                        </span>
                      )}
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <User className="w-3.5 h-3.5" /> com {educadorName}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 self-end sm:self-auto">
                      {conv.self_perception_index != null && (
                        <Badge
                          variant="secondary"
                          className="bg-stone-200/80 text-stone-800 text-xs font-semibold"
                        >
                          Índice: {conv.self_perception_index}/10
                        </Badge>
                      )}
                      <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-stone-500">
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </Button>
                    </div>
                  </div>

                  {conv.synthesis && (
                    <div className="mt-2 text-xs sm:text-sm text-stone-700 italic line-clamp-2">
                      "{conv.synthesis}"
                    </div>
                  )}
                </CardHeader>

                {/* Details Accordion Content */}
                {isExpanded && (
                  <CardContent className="p-6 space-y-6">
                    {/* Síntese Expandida */}
                    {conv.synthesis && (
                      <div className="p-4 bg-metanoia-orange-50/60 rounded-xl text-stone-800 border-l-4 border-metanoia-orange-400">
                        <span className="text-xs font-bold uppercase tracking-wider text-metanoia-orange-800 block mb-1">
                          Síntese da Conversa
                        </span>
                        <p className="italic text-sm sm:text-base leading-relaxed">
                          "{conv.synthesis}"
                        </p>
                      </div>
                    )}

                    {/* Grid Prosa e 3R */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Revelação / Consciência */}
                      {conv.consciencia && (
                        <div className="p-4 rounded-xl bg-stone-50/60 border border-stone-200/80 space-y-1.5">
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
                        <div className="p-4 rounded-xl bg-stone-50/60 border border-stone-200/80 space-y-1.5">
                          <div className="flex items-center gap-1.5 text-primary font-semibold text-sm">
                            <Lightbulb className="w-4 h-4" />
                            <span>Significação & Decisão (Escolha)</span>
                          </div>
                          <p className="text-xs sm:text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                            {conv.escolha}
                          </p>
                        </div>
                      )}

                      {/* Experimentação / Realização prática */}
                      {conv.realizacao && (
                        <div className="p-4 rounded-xl bg-stone-50/60 border border-stone-200/80 space-y-1.5">
                          <div className="flex items-center gap-1.5 text-metanoia-orange-700 font-semibold text-sm">
                            <Target className="w-4 h-4" />
                            <span>Experimentação Prática</span>
                          </div>
                          <p className="text-xs sm:text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                            {conv.realizacao}
                          </p>
                        </div>
                      )}

                      {/* Incorporação / Impacto */}
                      {conv.impacto && (
                        <div className="p-4 rounded-xl bg-stone-50/60 border border-stone-200/80 space-y-1.5">
                          <div className="flex items-center gap-1.5 text-metanoia-orange-700 font-semibold text-sm">
                            <TrendingUp className="w-4 h-4" />
                            <span>Incorporação & Impacto</span>
                          </div>
                          <p className="text-xs sm:text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                            {conv.impacto}
                          </p>
                        </div>
                      )}

                      {/* Realizações Percebidas (3R) */}
                      {conv.realizacoes && (
                        <div className="p-4 rounded-xl bg-metanoia-green-50/40 border border-metanoia-green-200/60 space-y-1.5 md:col-span-2">
                          <div className="flex items-center gap-1.5 text-metanoia-green-800 font-semibold text-sm">
                            <CheckCircle2 className="w-4 h-4 text-metanoia-green-600" />
                            <span>Realizações Percebidas</span>
                          </div>
                          <p className="text-xs sm:text-sm text-stone-800 whitespace-pre-wrap leading-relaxed">
                            {conv.realizacoes}
                          </p>
                        </div>
                      )}

                      {/* Resultados concretos (3R) */}
                      {conv.resultados && (
                        <div className="p-4 rounded-xl bg-metanoia-green-50/40 border border-metanoia-green-200/60 space-y-1.5 md:col-span-2">
                          <div className="flex items-center gap-1.5 text-metanoia-green-800 font-semibold text-sm">
                            <Briefcase className="w-4 h-4 text-metanoia-green-600" />
                            <span>Resultados Concretos</span>
                          </div>
                          <p className="text-xs sm:text-sm text-stone-800 whitespace-pre-wrap leading-relaxed">
                            {conv.resultados}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Próximos Passos & Continuidade */}
                    {conv.continuidade && (
                      <div className="p-4 bg-stone-100/70 rounded-xl text-stone-800 border border-stone-200/60 space-y-1.5">
                        <span className="text-xs font-bold uppercase tracking-wider text-stone-700 block">
                          Compromissos & Próximos Passos
                        </span>
                        <p className="text-xs sm:text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                          {conv.continuidade}
                        </p>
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
