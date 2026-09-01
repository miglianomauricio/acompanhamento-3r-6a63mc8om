import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ParticipantProgressChart } from '@/components/ParticipantProgressChart'
import { getParticipantReport, type ReportData } from '@/services/reports'
import {
  ArrowLeft,
  Printer,
  Loader2,
  CheckCircle,
  Clock,
  Sparkles,
  ShieldAlert,
} from 'lucide-react'
import { useAuth } from '@/hooks/use-auth'
import { useEducatorPrograms } from '@/hooks/use-educator-programs'
import { format } from 'date-fns'
import { ProgramName } from '@/components/ProgramName'

const STAGE_LABELS: Record<string, string> = {
  sem_aplicacao: 'Sem Aplicação',
  consciencia: 'Consciência',
  escolha: 'Escolha',
  experimentacao: 'Experimentação',
  realizacao: 'Realização',
  impacto: 'Impacto',
  evidencia: 'Evidência',
  expansao: 'Expansão',
}

const STATUS_LABELS: Record<string, string> = {
  ativo: 'Ativo',
  concluido: 'Concluído',
  pausado: 'Pausado',
}
const FORMAT_LABELS: Record<string, string> = {
  presencial: 'Presencial',
  video: 'Vídeo',
  telefone: 'Telefone',
}
const COMM_STATUS_LABELS: Record<string, string> = {
  agendado: 'Agendado',
  realizado: 'Realizado',
  cancelado: 'Cancelado',
}

function fmt(dateStr: string): string {
  if (!dateStr) return '—'
  try {
    return format(new Date(dateStr), 'dd/MM/yyyy')
  } catch {
    return '—'
  }
}

export default function ParticipantReport() {
  const { id } = useParams()
  const { user } = useAuth()
  const educatorProgramIds = useEducatorPrograms()
  const [data, setData] = useState<ReportData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!id) return
    getParticipantReport(id)
      .then(setData)
      .catch((err) => setError(err?.message || 'Erro ao gerar relatório'))
      .finally(() => setLoading(false))
  }, [id])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    )
  }
  if (error) {
    return (
      <div className="max-w-2xl mx-auto py-12 px-4">
        <Card className="border-red-200 bg-red-50/30 p-8 text-center space-y-4">
          <div className="w-12 h-12 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-serif font-bold text-red-950">Acesso Não Autorizado</h2>
            <p className="text-stone-600 text-sm mt-2 max-w-md mx-auto">{error}</p>
          </div>
          <div className="pt-2 flex justify-center gap-3">
            <Button variant="outline" asChild>
              <Link to="/participants">
                <ArrowLeft className="w-4 h-4 mr-1.5" /> Lista de Clientes
              </Link>
            </Button>
          </div>
        </Card>
      </div>
    )
  }
  if (!data) return null

  const chartConvs = data.conversations.filter((c) => c.self_perception_index != null)

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex justify-between print:hidden">
        <Button variant="outline" asChild>
          <Link to={`/participants/${id}`}>
            <ArrowLeft className="w-4 h-4 mr-2" /> Voltar
          </Link>
        </Button>
        <Button variant="outline" onClick={() => window.print()}>
          <Printer className="w-4 h-4 mr-2" /> Imprimir
        </Button>
      </div>

      <div className="text-center pb-4 border-b">
        <h1 className="text-3xl font-serif font-bold text-primary">Relatório de Jornada</h1>
        <p className="text-sm text-muted-foreground">
          Gerado em {format(new Date(), 'dd/MM/yyyy')}
        </p>
      </div>

      <Card className="print:shadow-none print:border-0">
        <CardHeader>
          <CardTitle className="text-xl font-serif">{data.participant.name}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
            <div>
              <span className="text-muted-foreground">Cargo:</span> {data.participant.role || '—'}
            </div>
            <div>
              <span className="text-muted-foreground">Empresa:</span>{' '}
              {data.participant.company || '—'}
            </div>
            <div>
              <span className="text-muted-foreground">Programa:</span>{' '}
              {data.participant.program_name ? (
                <ProgramName name={data.participant.program_name} display={false} />
              ) : (
                '—'
              )}
            </div>
            <div>
              <span className="text-muted-foreground">Estágio:</span>{' '}
              {STAGE_LABELS[data.participant.stage] || '—'}
            </div>
            <div>
              <span className="text-muted-foreground">Status:</span>{' '}
              {STATUS_LABELS[data.participant.status] || '—'}
            </div>
            <div>
              <span className="text-muted-foreground">Educador:</span>{' '}
              {data.participant.educador_name || '—'}
            </div>
          </div>
        </CardContent>
      </Card>

      {chartConvs.length > 0 && (
        <Card className="print:shadow-none print:border-0">
          <CardHeader>
            <CardTitle className="text-lg">Índice de Percepção de Progresso</CardTitle>
          </CardHeader>
          <CardContent>
            <ParticipantProgressChart conversations={chartConvs} />
          </CardContent>
        </Card>
      )}

      <Card className="print:shadow-none print:border-0">
        <CardHeader>
          <CardTitle className="text-lg">Linha do Tempo de Evolução</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {data.conversations.length === 0 ? (
            <p className="text-muted-foreground">Nenhuma conversa registrada.</p>
          ) : (
            data.conversations.map((c, i) => (
              <div key={c.id} className="border-l-2 border-stone-200 pl-4 pb-4 relative">
                <div className="absolute -left-[5px] top-1 w-2 h-2 rounded-full bg-primary" />
                <p className="font-semibold text-sm">
                  {fmt(c.date)} {c.duration ? `· ${c.duration} min` : ''}{' '}
                  {c.format ? `· ${FORMAT_LABELS[c.format] || c.format}` : ''}
                </p>
                {c.synthesis && (
                  <p className="text-sm italic text-stone-600 mt-1">"{c.synthesis}"</p>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2 text-sm">
                  {c.consciencia && (
                    <div>
                      <strong className="text-primary">Revelação:</strong> {c.consciencia}
                    </div>
                  )}
                  {c.escolha && (
                    <div>
                      <strong className="text-primary">Significação:</strong> {c.escolha}
                    </div>
                  )}
                  {c.realizacao && (
                    <div>
                      <strong className="text-primary">Experimentação:</strong> {c.realizacao}
                    </div>
                  )}
                  {c.impacto && (
                    <div>
                      <strong className="text-primary">Incorporação:</strong> {c.impacto}
                    </div>
                  )}
                  {c.realizacoes && (
                    <div>
                      <strong className="text-primary">Realizações:</strong> {c.realizacoes}
                    </div>
                  )}
                  {c.resultados && (
                    <div>
                      <strong className="text-primary">Resultados:</strong> {c.resultados}
                    </div>
                  )}
                  {c.regiao_de_lucro && (
                    <div>
                      <strong className="text-primary">Região de Lucro:</strong> {c.regiao_de_lucro}
                    </div>
                  )}
                  {c.self_perception_index != null && (
                    <div>
                      <strong className="text-primary">Índice:</strong> {c.self_perception_index}/10
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {data.synthesis && (
        <Card className="print:shadow-none print:border-0">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-primary" /> Síntese Inteligente
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm whitespace-pre-wrap text-stone-700 leading-relaxed">
              {data.synthesis}
            </p>
          </CardContent>
        </Card>
      )}

      <Card className="print:shadow-none print:border-0">
        <CardHeader>
          <CardTitle className="text-lg">Compromissos</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {data.commitments.length === 0 ? (
            <p className="text-muted-foreground">Nenhum compromisso registrado.</p>
          ) : (
            data.commitments.map((c) => (
              <div key={c.id} className="flex items-start gap-2 text-sm py-1">
                {c.status === 'realizado' ? (
                  <CheckCircle className="w-4 h-4 text-metanoia-green-600 shrink-0 mt-0.5" />
                ) : (
                  <Clock className="w-4 h-4 text-metanoia-orange-500 shrink-0 mt-0.5" />
                )}
                <div className="flex-1">
                  <span className={c.status === 'realizado' ? 'line-through text-stone-500' : ''}>
                    {c.description}
                  </span>
                  <span className="text-xs text-muted-foreground ml-2">
                    ({COMM_STATUS_LABELS[c.status] || c.status})
                  </span>
                  {c.deadline && (
                    <span className="text-xs text-muted-foreground block">
                      Prazo: {fmt(c.deadline)}
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  )
}
