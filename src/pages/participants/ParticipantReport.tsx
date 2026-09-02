import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ParticipantAvatar } from '@/components/ParticipantAvatar'
import { ProgramName } from '@/components/ProgramName'
import { AltaPotenciaSpeedometer } from '@/components/AltaPotenciaSpeedometer'
import { ParticipantProgressChart } from '@/components/ParticipantProgressChart'
import { isAltaPotenciaProgram } from '@/lib/program-utils'
import { getParticipantReport, type ReportData } from '@/services/reports'
import pb from '@/lib/pocketbase/client'
import {
  ArrowLeft,
  Printer,
  Loader2,
  Calendar,
  Clock,
  Sparkles,
  Lightbulb,
  Target,
  TrendingUp,
  CheckCircle2,
  Briefcase,
  Layers,
  Cake,
  Phone,
  Mail,
  UserCheck,
  Building,
  GraduationCap,
  Award,
  ShieldAlert,
  Compass,
} from 'lucide-react'
import { format } from 'date-fns'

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

function fmtDateTime(dateStr: string): string {
  if (!dateStr) return '—'
  try {
    return format(new Date(dateStr), 'dd/MM/yyyy HH:mm')
  } catch {
    return '—'
  }
}

export default function ParticipantReport() {
  const { id } = useParams()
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
      <div className="flex flex-col items-center justify-center py-28 text-muted-foreground space-y-3">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
        <p className="text-sm font-medium">Carregando relatório da jornada...</p>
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

  const p = data.participant
  const isAltaPotencia = isAltaPotenciaProgram(p.program_name)
  const chartConvs = data.conversations.filter((c) => c.self_perception_index != null)

  // Sort conversations chronological descending for cards (like diary) or keep order
  // Let's keep chronological descending (most recent first) matching ConversationDiary, with count
  const sortedConversations = [...data.conversations].sort((a, b) => {
    const timeA = a.date ? new Date(a.date).getTime() : 0
    const timeB = b.date ? new Date(b.date).getTime() : 0
    return timeB - timeA
  })

  // Full avatar URL resolution
  let avatarUrl: string | null = null
  if (p.avatar_url) {
    avatarUrl = pb.baseUrl ? `${pb.baseUrl}${p.avatar_url}` : p.avatar_url
  } else if (p.avatar) {
    avatarUrl = `/api/files/participants/${p.id}/${p.avatar}`
  }

  const completedCommitments = data.commitments.filter((c) => c.status === 'realizado')
  const pendingCommitments = data.commitments.filter((c) => c.status !== 'realizado')

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-16 print:p-0 print:m-0 print:space-y-6 print:max-w-none">
      {/* Top action bar - Hidden during print */}
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden bg-white p-4 rounded-xl border shadow-xs">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link to={`/usuarios/${p.id || id}`}>
              <ArrowLeft className="w-4 h-4 mr-2" /> Voltar para Ficha do Cliente
            </Link>
          </Button>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/usuarios">Nossas pessoas</Link>
          </Button>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="default"
            size="sm"
            onClick={() => window.print()}
            className="bg-primary hover:bg-primary/90 text-white shadow-xs"
          >
            <Printer className="w-4 h-4 mr-2" /> Imprimir Relatório / Salvar PDF
          </Button>
        </div>
      </div>

      {/* 1. Capa / Cabeçalho com Identidade Metanoia */}
      <div className="bg-white rounded-2xl border border-stone-200/90 shadow-sm overflow-hidden print:border-stone-300 print:shadow-none break-inside-avoid">
        {/* Top brand accent bar */}
        <div className="h-3 bg-gradient-to-r from-metanoia-green-600 via-metanoia-green-500 to-metanoia-orange-500 print:h-2" />

        <div className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-stone-100 pb-5">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-widest text-primary bg-primary/10 px-2.5 py-1 rounded-md">
                  Metanoia • Acompanhamento 3R
                </span>
                <span className="text-xs text-muted-foreground">
                  Gerado em {format(new Date(), 'dd/MM/yyyy')}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-serif font-bold text-stone-900 mt-2">
                Relatório de Jornada
              </h1>
            </div>
            {p.program_name && (
              <div className="self-start sm:self-center">
                <Badge
                  variant="outline"
                  className="px-3 py-1.5 text-sm font-semibold border-stone-300 bg-stone-50/80 shadow-2xs"
                >
                  <ProgramName name={p.program_name} />
                </Badge>
              </div>
            )}
          </div>

          {/* Participant Profile Card */}
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 bg-stone-50/60 p-5 rounded-xl border border-stone-200/80">
            <div className="flex items-center gap-5">
              <ParticipantAvatar
                name={p.name}
                avatarUrl={avatarUrl}
                size="lg"
                className="w-20 h-20 text-2xl border-2 border-white shadow-sm ring-2 ring-primary/20"
              />
              <div className="space-y-1">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="text-2xl font-serif font-bold text-stone-900">{p.name}</h2>
                  <Badge
                    variant="outline"
                    className={
                      p.status === 'ativo'
                        ? 'border-metanoia-green-300 bg-metanoia-green-50 text-metanoia-green-800'
                        : p.status === 'concluido'
                          ? 'border-blue-300 bg-blue-50 text-blue-700'
                          : 'border-stone-300 bg-stone-100 text-stone-700'
                    }
                  >
                    {STATUS_LABELS[p.status] || p.status || 'Ativo'}
                  </Badge>
                </div>
                <p className="text-stone-600 font-medium text-sm sm:text-base flex items-center gap-2 flex-wrap">
                  {p.role && <span>{p.role}</span>}
                  {p.role && p.company && <span className="text-stone-300">•</span>}
                  {p.company && (
                    <span className="flex items-center gap-1 text-stone-700">
                      <Building className="w-3.5 h-3.5 text-stone-400" />
                      {p.company}
                    </span>
                  )}
                  {p.team && (
                    <>
                      <span className="text-stone-300">•</span>
                      <span className="text-stone-500 text-xs">Equipe: {p.team}</span>
                    </>
                  )}
                </p>

                <div className="flex flex-wrap items-center gap-3.5 text-xs text-muted-foreground pt-1">
                  {p.birth_date && (
                    <span className="flex items-center gap-1">
                      <Cake className="w-3.5 h-3.5 text-primary" />
                      {fmt(p.birth_date)}
                    </span>
                  )}
                  {p.celular && (
                    <span className="flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5 text-primary" />
                      {p.celular}
                    </span>
                  )}
                  {p.email && (
                    <span className="flex items-center gap-1">
                      <Mail className="w-3.5 h-3.5 text-primary" />
                      {p.email}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Quick badges/summary info */}
            <div className="grid grid-cols-2 gap-3 w-full md:w-auto shrink-0 pt-2 md:pt-0">
              <div className="bg-white p-3 rounded-lg border border-stone-200/80 shadow-2xs space-y-0.5">
                <span className="text-[11px] font-semibold text-muted-foreground uppercase flex items-center gap-1">
                  <UserCheck className="w-3 h-3 text-primary" /> Educador
                </span>
                <p className="font-semibold text-xs sm:text-sm text-stone-900 truncate max-w-[150px]">
                  {p.educador_name || 'Não atribuído'}
                </p>
              </div>
              <div className="bg-white p-3 rounded-lg border border-stone-200/80 shadow-2xs space-y-0.5">
                <span className="text-[11px] font-semibold text-muted-foreground uppercase flex items-center gap-1">
                  <Compass className="w-3 h-3 text-metanoia-orange-500" /> Estágio
                </span>
                <p className="font-semibold text-xs sm:text-sm text-stone-900 truncate max-w-[150px]">
                  {STAGE_LABELS[p.stage] || p.stage || 'Em andamento'}
                </p>
              </div>
            </div>
          </div>

          {/* Goals / Objetivos da Jornada se houver */}
          {p.goals && (
            <div className="p-4 rounded-xl bg-amber-50/40 border border-amber-200/60 text-stone-800 space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-900 flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-metanoia-orange-500" /> Objetivos de
                Desenvolvimento
              </span>
              <p className="text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                {p.goals}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* 2. Resumo Visual da Jornada & Gráfico de Evolução do Índice de Percepção */}
      <Card className="print:shadow-none print:border-stone-300 overflow-hidden break-inside-avoid">
        <CardHeader className="bg-stone-50/80 border-b border-stone-100 py-4 px-6">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-primary" />
              <h2 className="font-serif font-bold text-lg text-stone-900">
                Evolução do Índice de Percepção de Progresso
              </h2>
            </div>
            <span className="text-xs font-medium text-muted-foreground">
              Total de {data.conversations.length} conversa(s) registrada(s)
            </span>
          </div>
        </CardHeader>
        <CardContent className="p-6 space-y-6">
          {chartConvs.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground bg-stone-50/50 rounded-lg border border-dashed text-sm">
              Nenhum índice de percepção registrado nas conversas até o momento.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              {/* Left side: Chart */}
              <div className="lg:col-span-7 bg-stone-50/40 p-4 rounded-xl border border-stone-200/80">
                <ParticipantProgressChart conversations={chartConvs} />
              </div>

              {/* Right side: Current score card with Speedometer or Progress Bar */}
              <div className="lg:col-span-5 bg-white p-5 rounded-xl border border-stone-200 shadow-2xs flex flex-col items-center justify-center text-center space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-stone-600">
                  <Award className="w-4 h-4 text-metanoia-orange-500" />
                  <span>Índice Mais Recente</span>
                </div>

                {(() => {
                  const latestIndex = chartConvs[chartConvs.length - 1].self_perception_index
                  const firstIndex = chartConvs[0].self_perception_index
                  const diff = latestIndex - firstIndex

                  return (
                    <div className="w-full flex flex-col items-center space-y-3">
                      {isAltaPotencia ? (
                        <div className="py-2 flex flex-col items-center">
                          <AltaPotenciaSpeedometer
                            value={latestIndex}
                            max={10}
                            size="md"
                            showNeedle
                            showScaleLabels
                            showValueText
                          />
                          <div className="mt-2 flex items-center gap-2">
                            <Badge className="bg-metanoia-green-500 hover:bg-metanoia-green-600 text-white text-xs font-bold px-2.5 py-0.5">
                              {latestIndex} / 10
                            </Badge>
                            <span className="text-xs text-stone-500">
                              {diff > 0
                                ? `+${diff} pts de evolução`
                                : diff < 0
                                  ? `${diff} pts`
                                  : 'Estável'}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="w-full space-y-3 py-2 px-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-medium text-stone-500">
                              Progresso Atual
                            </span>
                            <Badge className="bg-primary text-white text-xs font-bold px-2.5 py-0.5">
                              {latestIndex} / 10
                            </Badge>
                          </div>
                          <div className="relative w-full h-3.5 bg-stone-100 rounded-full overflow-hidden border border-stone-200">
                            <div
                              className="h-full bg-gradient-to-r from-metanoia-green-600 to-metanoia-orange-500 rounded-full transition-all duration-500"
                              style={{ width: `${(latestIndex / 10) * 100}%` }}
                            />
                          </div>
                          <div className="flex justify-between text-[11px] text-muted-foreground font-mono">
                            <span>0 (Início)</span>
                            <span>5 (Moderado)</span>
                            <span>10 (Pleno)</span>
                          </div>
                          <p className="text-xs text-stone-600 italic text-center pt-1">
                            {diff > 0
                              ? `Evolução positiva de +${diff} pontos desde o primeiro encontro.`
                              : diff < 0
                                ? `Variação de ${diff} pontos ao longo da jornada.`
                                : `Índice mantido estável ao longo da jornada.`}
                          </p>
                        </div>
                      )}
                    </div>
                  )
                })()}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 3. Linha do Tempo Didática de Conversas */}
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-stone-200 pb-2">
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-primary" />
            <h2 className="text-xl font-serif font-bold text-stone-900">
              Diário da Jornada — Linha do Tempo de Conversas
            </h2>
          </div>
          <span className="text-xs font-medium text-muted-foreground">
            {sortedConversations.length} encontro(s) detalhado(s)
          </span>
        </div>

        {sortedConversations.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground bg-stone-50/60 border rounded-xl border-dashed">
            Nenhuma conversa registrada na jornada deste cliente.
          </div>
        ) : (
          <div className="space-y-6">
            {sortedConversations.map((conv, index) => {
              const convDateFormatted = conv.date ? fmt(conv.date) : 'Data não definida'

              return (
                <Card
                  key={conv.id}
                  className="overflow-hidden border-stone-200/90 shadow-2xs hover:shadow-sm transition-all print:shadow-none print:border-stone-300 break-inside-avoid"
                >
                  {/* Header do Card de Conversa */}
                  <CardHeader className="bg-stone-50/90 border-b border-stone-200/70 py-3.5 px-6">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                      <div className="flex items-center gap-3 flex-wrap">
                        <div className="flex items-center gap-2">
                          <Calendar className="w-4 h-4 text-primary" />
                          <span className="font-serif font-bold text-lg text-stone-900">
                            {convDateFormatted}
                          </span>
                        </div>
                        <Badge
                          variant="secondary"
                          className="text-xs bg-stone-200/70 text-stone-800 font-medium"
                        >
                          Encontro #{sortedConversations.length - index}
                        </Badge>
                        <Badge
                          variant={conv.is_draft ? 'outline' : 'secondary'}
                          className={`text-xs ${
                            conv.is_draft
                              ? 'border-amber-300 bg-amber-50 text-amber-800'
                              : 'bg-emerald-50 text-emerald-800 border-emerald-200 border'
                          }`}
                        >
                          {conv.is_draft ? 'Rascunho' : 'Registrado'}
                        </Badge>
                        <Badge
                          variant="outline"
                          className="text-xs border-stone-300 text-stone-700"
                        >
                          {FORMAT_LABELS[conv.format] || conv.format || 'Conversa'}
                        </Badge>
                        {conv.duration ? (
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" /> {conv.duration} min
                          </span>
                        ) : null}
                      </div>

                      {/* Right indicator if present */}
                      {conv.self_perception_index != null && (
                        <div className="flex items-center gap-1.5 self-end sm:self-auto bg-white px-2.5 py-1 rounded-md border border-stone-200 text-xs shadow-2xs">
                          <span className="text-stone-500 font-medium">Índice:</span>
                          <span
                            className={`font-bold ${
                              isAltaPotencia ? 'text-metanoia-green-600' : 'text-primary'
                            }`}
                          >
                            {conv.self_perception_index} / 10
                          </span>
                        </div>
                      )}
                    </div>
                  </CardHeader>

                  <CardContent className="p-6 space-y-6">
                    {/* Síntese da Conversa */}
                    {conv.synthesis && (
                      <div className="p-4 bg-metanoia-orange-50/60 rounded-xl text-stone-800 border-l-4 border-metanoia-orange-400">
                        <span className="text-xs font-bold uppercase tracking-wider text-metanoia-orange-800 block mb-1">
                          Síntese do Encontro
                        </span>
                        <p className="italic text-sm leading-relaxed text-stone-800">
                          "{conv.synthesis}"
                        </p>
                      </div>
                    )}

                    {/* Blocos Metodologia Prosa & 3R em Grid Elegante com Ícones */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Revelação */}
                      <div className="p-4 rounded-xl bg-stone-50/60 border border-stone-200/80 space-y-1.5">
                        <div className="flex items-center gap-1.5 text-primary font-semibold text-sm">
                          <Sparkles className="w-4 h-4 text-primary" />
                          <span>Revelação</span>
                        </div>
                        <p className="text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                          {conv.consciencia || (
                            <span className="text-stone-400 italic">Não informado</span>
                          )}
                        </p>
                      </div>

                      {/* Significado */}
                      <div className="p-4 rounded-xl bg-stone-50/60 border border-stone-200/80 space-y-1.5">
                        <div className="flex items-center gap-1.5 text-primary font-semibold text-sm">
                          <Lightbulb className="w-4 h-4 text-primary" />
                          <span>Significado</span>
                        </div>
                        <p className="text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                          {conv.escolha || (
                            <span className="text-stone-400 italic">Não informado</span>
                          )}
                        </p>
                      </div>

                      {/* Experimentação */}
                      <div className="p-4 rounded-xl bg-stone-50/60 border border-stone-200/80 space-y-1.5">
                        <div className="flex items-center gap-1.5 text-metanoia-orange-700 font-semibold text-sm">
                          <Target className="w-4 h-4 text-metanoia-orange-600" />
                          <span>Experimentação</span>
                        </div>
                        <p className="text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                          {conv.realizacao || (
                            <span className="text-stone-400 italic">Não informado</span>
                          )}
                        </p>
                      </div>

                      {/* Incorporação */}
                      <div className="p-4 rounded-xl bg-stone-50/60 border border-stone-200/80 space-y-1.5">
                        <div className="flex items-center gap-1.5 text-metanoia-orange-700 font-semibold text-sm">
                          <TrendingUp className="w-4 h-4 text-metanoia-orange-600" />
                          <span>Incorporação</span>
                        </div>
                        <p className="text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                          {conv.impacto || (
                            <span className="text-stone-400 italic">Não informado</span>
                          )}
                        </p>
                      </div>

                      {/* Realizações (3R) */}
                      <div className="p-4 rounded-xl bg-stone-50/60 border border-stone-200/80 space-y-1.5">
                        <div className="flex items-center gap-1.5 text-stone-900 font-semibold text-sm">
                          <CheckCircle2 className="w-4 h-4 text-metanoia-green-600" />
                          <span>Realizações (3R)</span>
                        </div>
                        <p className="text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                          {conv.realizacoes || (
                            <span className="text-stone-400 italic">Não informado</span>
                          )}
                        </p>
                      </div>

                      {/* Resultados (3R) */}
                      <div className="p-4 rounded-xl bg-stone-50/60 border border-stone-200/80 space-y-1.5">
                        <div className="flex items-center gap-1.5 text-stone-900 font-semibold text-sm">
                          <Briefcase className="w-4 h-4 text-metanoia-green-600" />
                          <span>Resultados (3R)</span>
                        </div>
                        <p className="text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                          {conv.resultados || (
                            <span className="text-stone-400 italic">Não informado</span>
                          )}
                        </p>
                      </div>

                      {/* Região de Lucro (3R) */}
                      <div className="p-4 rounded-xl bg-stone-50/60 border border-stone-200/80 space-y-1.5">
                        <div className="flex items-center gap-1.5 text-stone-900 font-semibold text-sm">
                          <TrendingUp className="w-4 h-4 text-metanoia-green-600" />
                          <span>Região de Lucro (3R)</span>
                        </div>
                        <p className="text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                          {conv.regiao_de_lucro || (
                            <span className="text-stone-400 italic">Não informado</span>
                          )}
                        </p>
                      </div>

                      {/* Percepção Individual deste Encontro */}
                      <div className="p-4 rounded-xl bg-stone-50/60 border border-stone-200/80 space-y-1.5 flex flex-col justify-between">
                        <div className="flex items-center justify-between">
                          <span className="text-stone-900 font-semibold text-sm">
                            Índice de Percepção
                          </span>
                          {conv.self_perception_index != null && (
                            <Badge
                              variant="default"
                              className={
                                isAltaPotencia
                                  ? 'bg-metanoia-green-500 text-xs font-bold'
                                  : 'bg-primary text-xs font-bold'
                              }
                            >
                              {conv.self_perception_index} / 10
                            </Badge>
                          )}
                        </div>

                        {conv.self_perception_index != null ? (
                          isAltaPotencia ? (
                            <div className="pt-1 flex flex-col items-center">
                              <AltaPotenciaSpeedometer
                                value={conv.self_perception_index}
                                max={10}
                                size="sm"
                                showNeedle
                                showScaleLabels
                                showValueText
                                className="w-28"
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
                              <div className="flex justify-between mt-1 text-[10px] text-muted-foreground font-mono">
                                <span>0</span>
                                <span>5 (Moderado)</span>
                                <span>10</span>
                              </div>
                            </div>
                          )
                        ) : (
                          <p className="text-sm text-stone-400 italic">Não informado</p>
                        )}
                      </div>
                    </div>

                    {/* Continuidade / Próximos Passos */}
                    {conv.continuidade && (
                      <div className="p-3.5 bg-stone-100/70 rounded-xl text-xs sm:text-sm text-stone-700 space-y-1 border border-stone-200/60">
                        <span className="font-semibold text-stone-900 block flex items-center gap-1.5">
                          <Target className="w-3.5 h-3.5 text-primary" />
                          Continuidade & Próximos Passos:
                        </span>
                        <p className="whitespace-pre-wrap leading-relaxed">{conv.continuidade}</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </div>

      {/* 4. Síntese Inteligente da Jornada (IA Metanoia) */}
      {data.synthesis && (
        <Card className="border-metanoia-green-200 bg-gradient-to-br from-metanoia-green-50/40 via-white to-amber-50/20 shadow-xs print:shadow-none print:border-stone-300 break-inside-avoid">
          <CardHeader className="border-b border-metanoia-green-100/60 py-4 px-6">
            <div className="flex items-center gap-2 text-primary">
              <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                <Sparkles className="w-4 h-4 text-metanoia-orange-500" />
              </div>
              <div>
                <h2 className="font-serif font-bold text-lg text-stone-900">
                  Síntese Inteligente da Jornada
                </h2>
                <p className="text-xs text-muted-foreground">
                  Análise narrativa e consolidação dos avanços pelo Assistente Metanoia
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-6">
            <div className="prose prose-stone max-w-none text-stone-800 text-sm sm:text-base leading-relaxed space-y-3">
              {data.synthesis.split('\n\n').map((paragraph, pIdx) => (
                <p key={pIdx} className="leading-relaxed whitespace-pre-wrap">
                  {paragraph}
                </p>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* 5. Compromissos e Desdobramentos da Jornada */}
      <Card className="print:shadow-none print:border-stone-300 break-inside-avoid">
        <CardHeader className="bg-stone-50/80 border-b border-stone-100 py-4 px-6">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-metanoia-green-600" />
              <h2 className="font-serif font-bold text-lg text-stone-900">
                Compromissos & Próximos Desafios
              </h2>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <Badge
                variant="outline"
                className="bg-white border-metanoia-green-200 text-metanoia-green-800"
              >
                {completedCommitments.length} concluído(s)
              </Badge>
              <Badge variant="outline" className="bg-white border-amber-200 text-amber-800">
                {pendingCommitments.length} em aberto
              </Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-6 space-y-4">
          {data.commitments.length === 0 ? (
            <p className="text-muted-foreground text-center py-6 text-sm">
              Nenhum compromisso registrado para este cliente.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {data.commitments.map((c) => {
                const isCompleted = c.status === 'realizado'
                return (
                  <div
                    key={c.id}
                    className={`p-4 rounded-xl border transition-all flex items-start gap-3.5 ${
                      isCompleted
                        ? 'bg-stone-50/70 border-stone-200 text-stone-600'
                        : 'bg-white border-amber-200/80 shadow-2xs text-stone-900'
                    }`}
                  >
                    <div className="shrink-0 mt-0.5">
                      {isCompleted ? (
                        <CheckCircle2 className="w-5 h-5 text-metanoia-green-600" />
                      ) : (
                        <Clock className="w-5 h-5 text-metanoia-orange-500" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <p
                          className={`font-semibold text-sm leading-snug ${
                            isCompleted ? 'line-through text-stone-500' : 'text-stone-900'
                          }`}
                        >
                          {c.description}
                        </p>
                        <Badge
                          variant="outline"
                          className={`shrink-0 text-[10px] font-semibold uppercase ${
                            isCompleted
                              ? 'border-metanoia-green-300 bg-metanoia-green-50 text-metanoia-green-800'
                              : 'border-amber-300 bg-amber-50 text-amber-800'
                          }`}
                        >
                          {COMM_STATUS_LABELS[c.status] || c.status}
                        </Badge>
                      </div>

                      {c.result_expected && (
                        <p className="text-xs text-stone-600 leading-relaxed">
                          <strong className="text-stone-700">Resultado Esperado:</strong>{' '}
                          {c.result_expected}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground pt-1">
                        {c.deadline && (
                          <span className="flex items-center gap-1 font-mono text-[11px]">
                            <Calendar className="w-3 h-3 text-stone-400" />
                            Prazo: {fmtDateTime(c.deadline)}
                          </span>
                        )}
                        {isCompleted && c.completion_date && (
                          <span className="flex items-center gap-1 text-metanoia-green-700 font-medium text-[11px]">
                            <CheckCircle2 className="w-3 h-3" />
                            Concluído em: {fmt(c.completion_date)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Footer Metanoia para documento impresso */}
      <div className="pt-6 border-t border-stone-200 text-center text-xs text-stone-500 print:block">
        <p className="font-semibold text-stone-700">
          Metanoia — Educação para Realizações & Resultados (Metodologia 3R)
        </p>
        <p className="text-[11px] text-stone-400 mt-0.5">
          Documento confidencial gerado para acompanhamento e desenvolvimento do participante.
        </p>
      </div>
    </div>
  )
}
