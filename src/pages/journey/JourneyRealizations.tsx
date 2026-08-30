import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { getParticipantJourneyData, ParticipantJourneyData } from '@/services/journey'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Trophy,
  CheckCircle2,
  Calendar,
  Sparkles,
  TrendingUp,
  Briefcase,
  Compass,
  Loader2,
} from 'lucide-react'
import { format } from 'date-fns'

interface RealizationItem {
  id: string
  date?: string
  title: string
  description: string
  type: 'pratica' | 'conversa' | 'decisao' | 'mudanca' | 'resultado'
  conversationSynthesis?: string
}

export default function JourneyRealizations() {
  const outletContext = useOutletContext<{ participant: any; loadingParticipant: boolean }>()
  const participant = outletContext?.participant
  const loadingParticipant = outletContext?.loadingParticipant

  const [data, setData] = useState<ParticipantJourneyData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      if (participant?.id) {
        setLoading(true)
        const res = await getParticipantJourneyData(participant.id)
        setData(res)
        setLoading(false)
      } else if (!loadingParticipant) {
        setLoading(false)
      }
    }
    load()
  }, [participant?.id, loadingParticipant])

  if (loadingParticipant || loading) {
    return (
      <div className="flex items-center justify-center py-24 text-muted-foreground">
        <Loader2 className="w-8 h-8 animate-spin text-primary mr-2" />
        Carregando suas realizações...
      </div>
    )
  }

  // Extrair itens de realizações das conversas
  const conversations = data?.conversations || []
  const realizationsList: RealizationItem[] = []

  conversations.forEach((conv) => {
    // 1. Campo 3R 'realizacoes'
    if (conv.realizacoes) {
      realizationsList.push({
        id: `${conv.id}-realizacoes`,
        date: conv.date,
        title: 'Realização Percebida',
        description: conv.realizacoes,
        type: 'pratica',
        conversationSynthesis: conv.synthesis,
      })
    }

    // 2. Campo Prosa 'realizacao'
    if (conv.realizacao && conv.realizacao !== conv.realizacoes) {
      realizationsList.push({
        id: `${conv.id}-realizacao-prosa`,
        date: conv.date,
        title: 'Experimentação & Aplicação Prática',
        description: conv.realizacao,
        type: 'mudanca',
        conversationSynthesis: conv.synthesis,
      })
    }

    // 3. Campo 3R 'resultados'
    if (conv.resultados) {
      realizationsList.push({
        id: `${conv.id}-resultados`,
        date: conv.date,
        title: 'Resultado Concreto Percebido',
        description: conv.resultados,
        type: 'resultado',
        conversationSynthesis: conv.synthesis,
      })
    }
  })

  // Compromissos marcados como realizados
  const completedCommitments = (data?.commitments || []).filter((c) => c.status === 'realizado')
  completedCommitments.forEach((comm) => {
    realizationsList.push({
      id: `${comm.id}-commitment`,
      date: comm.completion_date || comm.deadline,
      title: 'Compromisso Realizado',
      description: comm.description,
      type: 'decisao',
    })
  })

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-16">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-serif font-bold text-stone-900 flex items-center gap-2.5">
          <Trophy className="w-6 h-6 text-emerald-600" /> Minhas Realizações
        </h1>
        <p className="text-sm text-stone-600 mt-1 max-w-2xl leading-relaxed">
          Evidências concretas de transformação ao longo da sua jornada no programa. Este espaço
          reúne o que você colocou em prática, as conversas que realizou, as decisões que tomou e os
          resultados que começou a perceber.
        </p>
      </div>

      {realizationsList.length === 0 ? (
        <Card className="border-dashed border-stone-200 bg-white">
          <CardContent className="py-16 text-center space-y-3">
            <Trophy className="w-10 h-10 mx-auto text-stone-300" />
            <h3 className="font-serif font-bold text-stone-800 text-lg">
              Suas realizações serão registradas aqui
            </h3>
            <p className="text-xs sm:text-sm text-stone-500 max-w-md mx-auto">
              Ao longo dos encontros e das práticas implementadas no seu dia a dia, cada evidência
              de avanço será documentada para que você acompanhe a sua evolução.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {/* Summary Banner */}
          <div className="p-5 bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-50 rounded-2xl border border-emerald-200/80 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold">
                {realizationsList.length}
              </div>
              <div>
                <h3 className="font-serif font-bold text-emerald-950 text-base">
                  Evidências de Desenvolvimento
                </h3>
                <p className="text-xs text-emerald-800">
                  Avanços consolidados na sua prática de liderança e gestão
                </p>
              </div>
            </div>
            <Sparkles className="w-6 h-6 text-emerald-500 opacity-60 hidden sm:block" />
          </div>

          {/* Chronological Timeline */}
          <div className="space-y-4 relative pl-6 sm:pl-8 border-l-2 border-emerald-300/80 ml-3 sm:ml-4">
            {realizationsList.map((item, idx) => {
              const formattedDate = item.date
                ? format(new Date(item.date), 'dd/MM/yyyy')
                : 'Registrado na jornada'

              return (
                <div key={item.id || idx} className="relative group">
                  {/* Timeline dot */}
                  <div className="absolute -left-[31px] sm:-left-[39px] top-4 w-4 h-4 rounded-full bg-emerald-600 ring-4 ring-white border-2 border-emerald-100 group-hover:scale-125 transition-transform" />

                  <Card className="border-stone-200 bg-white hover:border-emerald-300 hover:shadow-sm transition-all overflow-hidden">
                    <CardContent className="p-5 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                        <div className="flex items-center gap-2">
                          <Badge
                            variant="outline"
                            className="bg-emerald-50 text-emerald-800 border-emerald-200 font-medium text-[11px]"
                          >
                            <CheckCircle2 className="w-3 h-3 mr-1 text-emerald-600" />
                            {item.title}
                          </Badge>
                        </div>
                        <span className="text-muted-foreground flex items-center gap-1 text-[11px]">
                          <Calendar className="w-3 h-3 text-stone-400" />
                          {formattedDate}
                        </span>
                      </div>

                      <p className="text-sm sm:text-base text-stone-800 font-normal leading-relaxed whitespace-pre-wrap">
                        {item.description}
                      </p>

                      {item.conversationSynthesis && (
                        <div className="pt-2 border-t border-stone-100 text-xs text-stone-500 italic">
                          Contexto da conversa: "{item.conversationSynthesis}"
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
