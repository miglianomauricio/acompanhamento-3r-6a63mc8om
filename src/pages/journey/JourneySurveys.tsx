import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { useAuth } from '@/hooks/use-auth'
import {
  getParticipantSurveyAssignments,
  getParticipantResponse,
  SurveyAssignmentRecord,
  SurveyResponseRecord,
} from '@/services/surveys'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ClipboardList, ArrowRight, CheckCircle2, Clock, Sparkles } from 'lucide-react'

interface ContextType {
  participant: any
  loadingParticipant: boolean
}

interface EnrichedSurveyItem {
  assignment: SurveyAssignmentRecord
  response: SurveyResponseRecord | null
}

export default function JourneySurveys() {
  const { user } = useAuth()
  const { participant, loadingParticipant } = useOutletContext<ContextType>()
  const [loading, setLoading] = useState(true)
  const [items, setItems] = useState<EnrichedSurveyItem[]>([])

  useEffect(() => {
    async function loadData() {
      if (!participant?.id) {
        if (!loadingParticipant) setLoading(false)
        return
      }

      try {
        const assignments = await getParticipantSurveyAssignments(participant.id)
        const enriched: EnrichedSurveyItem[] = await Promise.all(
          assignments.map(async (assign) => {
            const resp = await getParticipantResponse(assign.survey, participant.id)
            return {
              assignment: assign,
              response: resp,
            }
          }),
        )
        setItems(enriched)
      } catch (err) {
        console.error('Erro ao carregar pesquisas atribuídas:', err)
      } finally {
        setLoading(false)
      }
    }

    loadData()
  }, [participant?.id, loadingParticipant])

  if (loadingParticipant || loading) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-24 w-full" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-44 w-full" />
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 sm:space-y-8 animate-in fade-in duration-300">
      {/* Cabeçalho */}
      <div className="border-b border-stone-200/80 pb-5">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary mb-1">
          <ClipboardList className="w-4 h-4" />
          <span>Reflexões & Diagnósticos</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-serif font-bold text-stone-900 tracking-tight">
          Pesquisas
        </h1>
        <p className="text-sm sm:text-base text-stone-600 mt-1 max-w-2xl">
          Espaço dedicado para mapear percepções, prioridades e situações que apoiam suas conversas
          de valor e desenvolvimento na Metanoia.
        </p>
      </div>

      {/* Lista de pesquisas atribuídas ou estado vazio */}
      {items.length === 0 ? (
        <Card className="border-dashed border-stone-300 bg-stone-50/50">
          <CardContent className="flex flex-col items-center justify-center py-12 px-4 text-center">
            <div className="w-14 h-14 rounded-full bg-stone-100 flex items-center justify-center text-stone-400 mb-4">
              <ClipboardList className="w-7 h-7" />
            </div>
            <h3 className="font-serif text-lg font-semibold text-stone-800">
              Nenhuma pesquisa atribuída no momento
            </h3>
            <p className="text-sm text-stone-500 max-w-md mt-1 mb-6">
              Quando seu educador disponibilizar uma pesquisa ou diagnóstico piloto para você, ela
              aparecerá aqui para você responder com calma.
            </p>
            <Button variant="outline" asChild size="sm">
              <Link to="/jornada">Voltar para Minha Jornada</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2">
          {items.map(({ assignment, response }) => {
            const survey = assignment.expand?.survey
            if (!survey) return null

            const isConcluded = response?.status === 'concluida'
            const isInProgress = response?.status === 'em_andamento'

            return (
              <Card
                key={assignment.id}
                className="flex flex-col justify-between border-stone-200/90 shadow-2xs hover:shadow-md transition-shadow bg-white"
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                      Piloto Metanoia
                    </span>
                    {isConcluded ? (
                      <Badge
                        variant="secondary"
                        className="bg-emerald-50 text-emerald-700 border-emerald-200 gap-1 text-[11px]"
                      >
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        Concluída
                      </Badge>
                    ) : isInProgress ? (
                      <Badge
                        variant="secondary"
                        className="bg-amber-50 text-amber-700 border-amber-200 gap-1 text-[11px]"
                      >
                        <Clock className="w-3 h-3 text-amber-600" />
                        Em andamento
                      </Badge>
                    ) : (
                      <Badge
                        variant="secondary"
                        className="bg-blue-50 text-blue-700 border-blue-200 gap-1 text-[11px]"
                      >
                        <Sparkles className="w-3 h-3 text-blue-600" />
                        Disponível
                      </Badge>
                    )}
                  </div>
                  <CardTitle className="font-serif text-lg sm:text-xl text-stone-900 leading-snug">
                    {survey.titulo}
                  </CardTitle>
                  <CardDescription className="text-xs sm:text-sm text-stone-500 line-clamp-3 mt-1">
                    {survey.orientacoes?.split('\n\n')[0] ||
                      'Organize as situações de acordo com sua percepção e prioridade.'}
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="pt-4 border-t border-stone-100 flex items-center justify-between">
                    <span className="text-xs text-stone-400">
                      {isConcluded ? 'Resultado registrado' : '12 situações para ordenar'}
                    </span>
                    <Button asChild size="sm" variant={isConcluded ? 'outline' : 'default'}>
                      <Link
                        to={`/jornada/pesquisas/${survey.slug}`}
                        className="flex items-center gap-1.5"
                      >
                        <span>
                          {isConcluded
                            ? 'Ver meu resultado'
                            : isInProgress
                              ? 'Continuar'
                              : 'Iniciar pesquisa'}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
