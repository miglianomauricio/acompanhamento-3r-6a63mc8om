import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  getSurveys,
  getSurveyAssignments,
  getSurveyResponses,
  SurveyRecord,
} from '@/services/surveys'
import { getCompany, CompanyRecord } from '@/services/companies'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  ClipboardList,
  Users,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  FileText,
  Building2,
  X,
} from 'lucide-react'

interface SurveyStats {
  survey: SurveyRecord
  assignmentsCount: number
  responsesCount: number
  concludedCount: number
}

export default function SurveysAdmin() {
  const [searchParams, setSearchParams] = useSearchParams()
  const companyId = searchParams.get('company_id') || ''

  const [company, setCompany] = useState<CompanyRecord | null>(null)
  const [loading, setLoading] = useState(true)
  const [surveysStats, setSurveysStats] = useState<SurveyStats[]>([])

  useEffect(() => {
    if (companyId) {
      getCompany(companyId)
        .then(setCompany)
        .catch(() => setCompany(null))
    } else {
      setCompany(null)
    }
  }, [companyId])

  useEffect(() => {
    async function loadData() {
      try {
        const surveys = await getSurveys()
        const statsList = await Promise.all(
          surveys.map(async (s) => {
            try {
              const [assignments, responses] = await Promise.all([
                getSurveyAssignments(s.id),
                getSurveyResponses(s.id),
              ])
              const concluded = responses.filter((r) => r.status === 'concluida')
              return {
                survey: s,
                assignmentsCount: assignments.length,
                responsesCount: responses.length,
                concludedCount: concluded.length,
              }
            } catch {
              return {
                survey: s,
                assignmentsCount: 0,
                responsesCount: 0,
                concludedCount: 0,
              }
            }
          }),
        )
        setSurveysStats(statsList)
      } catch (err) {
        console.error('Erro ao carregar biblioteca de pesquisas:', err)
      } finally {
        setLoading(false)
      }
    }

    loadData()
  }, [])

  if (loading) {
    return (
      <div className="space-y-6 max-w-6xl mx-auto">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-20 w-full" />
        <div className="grid gap-6 md:grid-cols-2">
          <Skeleton className="h-56 w-full" />
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto animate-in fade-in duration-300">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-200 pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary mb-1">
            <ClipboardList className="w-4 h-4" />
            <span>Instrumentos & Diagnósticos</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-stone-900 tracking-tight">
            Biblioteca de Pesquisas
          </h1>
          <p className="text-sm text-stone-600 mt-1">
            Gerencie pesquisas e diagnósticos do piloto Metanoia, atribua manualmente a
            participantes e acompanhe as respostas ordenadas.
          </p>
          {company && (
            <div className="mt-2.5 inline-flex items-center gap-2 px-3 py-1 bg-amber-50 border border-amber-200/80 rounded-lg text-xs text-amber-900">
              <Building2 className="w-3.5 h-3.5 text-amber-700" />
              <span>
                Contexto da Obra: <strong>{company.name}</strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  const next = new URLSearchParams(searchParams)
                  next.delete('company_id')
                  setSearchParams(next)
                }}
                className="ml-1 text-amber-700 hover:text-amber-900"
                title="Limpar contexto da Obra"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Badge
            variant="outline"
            className="text-xs bg-amber-50 text-amber-800 border-amber-200 py-1 px-2.5"
          >
            <ShieldCheck className="w-3.5 h-3.5 mr-1 text-amber-600" />
            Piloto com Atribuição Manual
          </Badge>
        </div>
      </div>

      {/* Grid de Pesquisas */}
      {surveysStats.length === 0 ? (
        <Card className="border-dashed border-stone-300 bg-stone-50/50">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <ClipboardList className="w-10 h-10 text-stone-400 mb-3" />
            <h3 className="font-serif text-lg font-semibold text-stone-800">
              Nenhuma pesquisa cadastrada
            </h3>
            <p className="text-sm text-stone-500 max-w-md mt-1">
              As pesquisas cadastradas no sistema estarão disponíveis para atribuição aqui.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {surveysStats.map(({ survey, assignmentsCount, responsesCount, concludedCount }) => (
            <Card
              key={survey.id}
              className="border-stone-200/90 shadow-2xs hover:shadow-md transition-shadow flex flex-col justify-between bg-white"
            >
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <Badge
                    variant="outline"
                    className={
                      survey.status === 'ativo'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-stone-100 text-stone-600 border-stone-200'
                    }
                  >
                    {survey.status === 'ativo' ? 'Ativo no Piloto' : survey.status}
                  </Badge>

                  <span className="text-xs text-stone-400 font-mono">/{survey.slug}</span>
                </div>

                <CardTitle className="font-serif text-xl text-stone-900 leading-snug">
                  {survey.titulo}
                </CardTitle>

                <CardDescription className="text-xs sm:text-sm text-stone-600 line-clamp-3 mt-1.5">
                  {survey.orientacoes?.split('\n\n')[0] ||
                    'Instrumento de reflexão e ordenação de prioridades.'}
                </CardDescription>
              </CardHeader>

              <CardContent className="pt-0">
                {/* Métricas rápidas */}
                <div className="grid grid-cols-3 gap-2 py-3 my-2 border-y border-stone-100 bg-stone-50/60 rounded-lg px-3">
                  <div className="text-center">
                    <p className="text-[11px] font-medium text-stone-500 uppercase tracking-wider">
                      Atribuídos
                    </p>
                    <p className="text-lg font-bold text-stone-800 flex items-center justify-center gap-1 mt-0.5">
                      <Users className="w-3.5 h-3.5 text-stone-400" />
                      {assignmentsCount}
                    </p>
                  </div>
                  <div className="text-center border-x border-stone-200/70">
                    <p className="text-[11px] font-medium text-stone-500 uppercase tracking-wider">
                      Iniciadas
                    </p>
                    <p className="text-lg font-bold text-stone-800 flex items-center justify-center gap-1 mt-0.5">
                      <FileText className="w-3.5 h-3.5 text-amber-500" />
                      {responsesCount}
                    </p>
                  </div>
                  <div className="text-center">
                    <p className="text-[11px] font-medium text-stone-500 uppercase tracking-wider">
                      Concluídas
                    </p>
                    <p className="text-lg font-bold text-emerald-700 flex items-center justify-center gap-1 mt-0.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      {concludedCount}
                    </p>
                  </div>
                </div>

                {/* Ações */}
                <div className="pt-2 flex items-center justify-between">
                  <span className="text-xs text-stone-500">12 situações • Ordenação 1 a 12</span>

                  <Button
                    asChild
                    size="sm"
                    className="bg-primary hover:bg-primary/90 text-white gap-1.5"
                  >
                    <Link
                      to={
                        companyId
                          ? `/admin/pesquisas/${survey.id}?company_id=${companyId}`
                          : `/admin/pesquisas/${survey.id}`
                      }
                    >
                      <span>Gerenciar & Respostas</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
