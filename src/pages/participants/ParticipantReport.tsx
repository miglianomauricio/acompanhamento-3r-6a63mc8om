import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ReportCover } from '@/components/ReportCover'
import {
  getParticipantReport,
  type ReportData,
  type ReportMonth,
  type ReportDiscovery,
} from '@/services/reports'
import pb from '@/lib/pocketbase/client'
import {
  ArrowLeft,
  Printer,
  Loader2,
  Calendar,
  Clock,
  Sparkles,
  Lightbulb,
  Compass,
  CheckCircle2,
  Briefcase,
  TrendingUp,
  FileText,
  DollarSign,
  MessageSquare,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
  ExternalLink,
} from 'lucide-react'
import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'

function formatMonthBadge(monthKey: string): { month: string; year: string } {
  if (!monthKey || monthKey === 'sem-data' || monthKey.length < 7) {
    return { month: 'GERAL', year: '' }
  }
  try {
    const parts = monthKey.split('-')
    const year = parts[0]
    const monthNum = parseInt(parts[1], 10) - 1
    const date = new Date(parseInt(year, 10), monthNum, 1)
    const monthStr = format(date, 'MMM', { locale: ptBR }).toUpperCase().replace('.', '')
    return { month: monthStr, year }
  } catch {
    return { month: monthKey, year: '' }
  }
}

function fmtDate(dateStr?: string): string {
  if (!dateStr) return '—'
  try {
    return format(new Date(dateStr), 'dd/MM/yyyy')
  } catch {
    return '—'
  }
}

function getEvidenceName(disc: ReportDiscovery): string {
  if (disc.company_name) return disc.company_name
  if (disc.personal_history) {
    const firstLine = disc.personal_history.split('\n')[0].trim()
    if (firstLine.length > 0 && firstLine.length <= 40) return firstLine
  }
  if (disc.attachment) {
    const clean = disc.attachment
      .replace(/_[a-zA-Z0-9]{10}\./, '.')
      .replace(/_/g, ' ')
      .replace(/\.[^/.]+$/, '')
    if (clean.length > 0) return clean
  }
  return 'Evidência Registrada'
}

function isImageFile(filename?: string): boolean {
  if (!filename) return false
  const cleanName = filename.split('?')[0].toLowerCase()
  return (
    cleanName.endsWith('.png') ||
    cleanName.endsWith('.jpg') ||
    cleanName.endsWith('.jpeg') ||
    cleanName.endsWith('.webp') ||
    cleanName.endsWith('.gif') ||
    cleanName.endsWith('.svg') ||
    cleanName.endsWith('.bmp') ||
    cleanName.endsWith('.avif')
  )
}

function resolveAttachmentUrl(ev: ReportDiscovery): string | null {
  if (ev.attachment_url) {
    if (ev.attachment_url.startsWith('http://') || ev.attachment_url.startsWith('https://')) {
      return ev.attachment_url
    }
    const base = pb.baseUrl || ''
    return base
      ? `${base.replace(/\/$/, '')}${ev.attachment_url.startsWith('/') ? '' : '/'}${ev.attachment_url}`
      : ev.attachment_url
  }
  if (ev.id && ev.attachment) {
    return pb.files.getUrl(
      { collectionId: 'pbc_1730285025', collectionName: 'discoveries', id: ev.id },
      ev.attachment,
    )
  }
  return null
}

export default function ParticipantReport() {
  const { id } = useParams()
  const [data, setData] = useState<ReportData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showCoverPage, setShowCoverPage] = useState(false)

  useEffect(() => {
    if (!id) return
    getParticipantReport(id)
      .then(setData)
      .catch((err) => {
        const errorMsg =
          err?.data?.error || err?.data?.message || err?.message || 'Erro ao gerar relatório'
        setError(errorMsg)
      })
      .finally(() => setLoading(false))
  }, [id])

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-28 text-muted-foreground space-y-3">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
        <p className="text-sm font-medium">Carregando relatório da jornada Metanoia...</p>
      </div>
    )
  }

  if (error) {
    const isPermissionError =
      error.toLowerCase().includes('permissão') ||
      error.toLowerCase().includes('autorizad') ||
      error.toLowerCase().includes('não autorizado') ||
      error.toLowerCase().includes('403') ||
      error.toLowerCase().includes('401')

    return (
      <div className="max-w-2xl mx-auto py-12 px-4">
        <Card className="border-red-200 bg-red-50/30 p-8 text-center space-y-4">
          <div className="w-12 h-12 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-serif font-bold text-red-950">
              {isPermissionError
                ? 'Acesso Não Autorizado'
                : 'Não foi possível carregar o relatório'}
            </h2>
            <p className="text-stone-600 text-sm mt-2 max-w-md mx-auto">{error}</p>
          </div>
          <div className="pt-2 flex justify-center gap-3">
            <Button
              variant="default"
              onClick={() => {
                setError('')
                setLoading(true)
                if (id) {
                  getParticipantReport(id)
                    .then(setData)
                    .catch((err) =>
                      setError(err?.data?.error || err?.message || 'Erro ao gerar relatório'),
                    )
                    .finally(() => setLoading(false))
                }
              }}
              className="bg-primary hover:bg-primary/90"
            >
              Tentar Novamente
            </Button>
            <Button variant="outline" asChild>
              <Link to="/usuarios">
                <ArrowLeft className="w-4 h-4 mr-1.5" /> Nossas pessoas
              </Link>
            </Button>
          </div>
        </Card>
      </div>
    )
  }

  if (!data) return null

  const p = data.participant
  const conversations = data.conversations || []
  const commitments = data.commitments || []
  const discoveries = data.discoveries || []

  let periodRange = 'Jornada em andamento'
  if (conversations.length > 0) {
    const validDateConvs = conversations
      .filter((c) => c.date)
      .map((c) => new Date(c.date).getTime())
      .sort((a, b) => a - b)

    if (validDateConvs.length === 1) {
      periodRange = `Início em ${format(new Date(validDateConvs[0]), 'dd/MM/yyyy')}`
    } else if (validDateConvs.length > 1) {
      const first = format(new Date(validDateConvs[0]), 'dd/MM/yyyy')
      const last = format(new Date(validDateConvs[validDateConvs.length - 1]), 'dd/MM/yyyy')
      periodRange = `${first} a ${last}`
    }
  }

  const generationDate = format(new Date(), 'dd/MM/yyyy')

  let avatarUrl: string | null = null
  if (p?.avatar_url) {
    avatarUrl = pb.baseUrl ? `${pb.baseUrl}${p.avatar_url}` : p.avatar_url
  } else if (p?.avatar) {
    avatarUrl = `/api/files/participants/${p.id}/${p.avatar}`
  }

  const indicators = data.indicators || {
    conversations_count: conversations.length,
    discoveries_count: discoveries.length,
    active_commitments_count: commitments.filter((c) => c.status !== 'realizado').length,
    total_commitments_count: commitments.length,
    evidences_count: discoveries.filter((d) => Boolean(d.attachment)).length || discoveries.length,
    journey_average_score: null,
  }

  const months: ReportMonth[] = data.months || []

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-20 print:p-0 print:m-0 print:space-y-6 print:max-w-none bg-stone-50/40 min-h-screen">
      {/* Barra de Ações Superior (Oculta na Impressão) */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden bg-white p-3.5 sm:p-4 rounded-2xl border border-stone-200/90 shadow-2xs">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link to={`/usuarios/${p.id || id}`}>
              <ArrowLeft className="w-4 h-4 mr-1.5" /> Ficha do Cliente
            </Link>
          </Button>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/usuarios">Nossas pessoas</Link>
          </Button>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowCoverPage(!showCoverPage)}
            className="text-xs"
          >
            {showCoverPage ? (
              <>
                <ChevronUp className="w-3.5 h-3.5 mr-1" /> Ocultar Capa
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5 mr-1" /> Ver Capa Dedicada
              </>
            )}
          </Button>
          <Button
            variant="default"
            size="sm"
            onClick={() => window.print()}
            className="bg-[#004538] hover:bg-[#00342a] text-white shadow-xs"
          >
            <Printer className="w-4 h-4 mr-2" /> Imprimir Relatório / Salvar PDF
          </Button>
        </div>
      </div>

      {/* Capa Opcional dedicada (se expandida pelo usuário) */}
      {showCoverPage && (
        <div className="print:hidden">
          <ReportCover
            participant={p}
            avatarUrl={avatarUrl}
            periodRange={periodRange}
            generationDate={generationDate}
            completedConversationsCount={conversations.length}
          />
        </div>
      )}

      {/* DOCUMENTO PRINCIPAL / MAPA DA JORNADA */}
      <main className="bg-white rounded-3xl border border-stone-200/90 shadow-xs p-6 sm:p-10 print:p-8 print:border-none print:shadow-none space-y-8">
        {/* ========================================================================= */}
        {/* A. CABEÇALHO EXECUTIVO                                                    */}
        {/* ========================================================================= */}
        <header className="border-b border-stone-200 pb-8 space-y-6">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
            {/* Esquerda: Nome do cliente em destaque + Empresa e Programa */}
            <div className="flex-1 text-left space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-stone-500 block">
                RELATÓRIO DA JORNADA
              </span>
              <h1 className="text-3xl sm:text-4xl font-serif font-bold text-stone-900 tracking-tight leading-tight">
                {p.name}
              </h1>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-stone-700 pt-0.5">
                {p.company && (
                  <span className="font-semibold text-stone-900">
                    Empresa: <span className="font-normal text-stone-700">{p.company}</span>
                  </span>
                )}
                {p.company && p.program_name && <span className="text-stone-300">|</span>}
                {p.program_name && (
                  <span className="font-semibold text-stone-900">
                    Programa: <span className="font-normal text-stone-700">{p.program_name}</span>
                  </span>
                )}
              </div>
            </div>

            {/* Direita: Metadados (Período, Geração) + Chip Laranja do Programa */}
            <div className="shrink-0 flex flex-col items-start md:items-end gap-3 text-xs text-stone-600">
              {/* Período da Jornada */}
              <div className="flex items-start md:items-center gap-2">
                <Calendar className="w-4 h-4 text-stone-500 mt-0.5 md:mt-0" />
                <div className="text-left md:text-right">
                  <span className="font-semibold text-stone-800 block text-[11px]">
                    Período da Jornada
                  </span>
                  <span className="text-stone-600 text-xs font-mono">{periodRange}</span>
                </div>
              </div>

              {/* Data de Geração */}
              <div className="flex items-start md:items-center gap-2">
                <Clock className="w-4 h-4 text-stone-500 mt-0.5 md:mt-0" />
                <div className="text-left md:text-right">
                  <span className="font-semibold text-stone-800 block text-[11px]">
                    Relatório gerado em
                  </span>
                  <span className="text-stone-600 text-xs font-mono">{generationDate}</span>
                </div>
              </div>

              {/* Chip Laranja do Programa */}
              {p.program_name && (
                <div className="mt-1 flex flex-col items-start md:items-end">
                  <span className="text-[10px] text-stone-500 font-medium">Programa</span>
                  <Badge className="bg-[#D76B00] hover:bg-[#c16000] text-white font-bold text-xs px-3 py-1 uppercase tracking-wider rounded-md shadow-2xs border-0">
                    {p.program_name.replace(/^metanoia\s+/i, '')}
                  </Badge>
                </div>
              )}
            </div>
          </div>

          {/* ========================================================================= */}
          {/* B. FAIXA HORIZONTAL DE INDICADORES (3 CARDS COM ÍCONES)                   */}
          {/* ========================================================================= */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            {/* 1. Conversas realizadas */}
            <div className="bg-stone-50/80 rounded-2xl border border-stone-200/80 p-3.5 sm:p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white border border-stone-200/80 flex items-center justify-center text-stone-700 shrink-0 shadow-2xs">
                <MessageSquare className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <span className="text-[11px] font-semibold text-stone-600 block leading-tight truncate">
                  Conversas realizadas
                </span>
                <span className="text-2xl font-serif font-bold text-stone-900 block mt-0.5">
                  {indicators.conversations_count}
                </span>
              </div>
            </div>

            {/* 2. Descobertas registradas */}
            <div className="bg-stone-50/80 rounded-2xl border border-stone-200/80 p-3.5 sm:p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white border border-stone-200/80 flex items-center justify-center text-stone-700 shrink-0 shadow-2xs">
                <Lightbulb className="w-5 h-5 text-[#D76B00]" />
              </div>
              <div className="min-w-0">
                <span className="text-[11px] font-semibold text-stone-600 block leading-tight truncate">
                  Descobertas registradas
                </span>
                <span className="text-2xl font-serif font-bold text-stone-900 block mt-0.5">
                  {indicators.discoveries_count}
                </span>
              </div>
            </div>

            {/* 3. Progresso geral da jornada */}
            <div className="bg-stone-50/80 rounded-2xl border border-stone-200/80 p-3.5 sm:p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white border border-stone-200/80 flex items-center justify-center text-stone-700 shrink-0 shadow-2xs">
                <TrendingUp className="w-5 h-5 text-[#004538]" />
              </div>
              <div className="min-w-0">
                <span className="text-[11px] font-semibold text-stone-600 block leading-tight truncate">
                  Progresso geral da jornada
                </span>
                <div className="flex items-baseline gap-1 mt-0.5">
                  <span className="text-2xl font-serif font-bold text-[#004538]">
                    {indicators.journey_average_score != null
                      ? indicators.journey_average_score.toLocaleString('pt-BR', {
                          minimumFractionDigits: 1,
                          maximumFractionDigits: 1,
                        })
                      : '—'}
                  </span>
                  <span className="text-xs text-stone-500 font-medium">/10</span>
                </div>
                <span className="text-[10px] text-stone-400 block -mt-0.5">média da jornada</span>
              </div>
            </div>
          </div>
        </header>

        {/* ========================================================================= */}
        {/* C. LINHA DO TEMPO MENSAL CONSOLIDADA (ESTAÇÕES MENSAIS)                    */}
        {/* ========================================================================= */}
        {months.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground bg-stone-50/60 border rounded-3xl border-dashed">
            <MessageSquare className="w-8 h-8 text-stone-300 mx-auto mb-2" />
            <p className="font-medium text-stone-700">Nenhum encontro mensal registrado.</p>
            <p className="text-xs text-stone-500 mt-1">
              As conversas e evidências serão agrupadas por mês conforme forem registradas.
            </p>
          </div>
        ) : (
          <div className="relative pt-4">
            {/* Linha vertical contínua conectando as estações */}
            <div
              className="absolute left-[39px] sm:left-[43px] top-6 bottom-6 w-0.5 bg-stone-300 pointer-events-none hidden md:block"
              aria-hidden="true"
            />

            <div className="space-y-12 sm:space-y-16">
              {months.map((m, index) => {
                const { month, year } = formatMonthBadge(m.key)
                const isEven = index % 2 === 0
                const badgeBg = isEven ? 'bg-[#004538]' : 'bg-[#D76B00]'
                const hasEvidences = m.evidences && m.evidences.length > 0

                return (
                  <section
                    key={m.key}
                    className="relative flex flex-col md:flex-row items-start gap-5 sm:gap-8 break-inside-avoid print:page-break-after"
                  >
                    {/* Badge do Mês na Linha do Tempo */}
                    <div className="shrink-0 flex md:flex-col items-center gap-2 self-start z-10 w-full md:w-24">
                      {/* Círculo destacado */}
                      <div
                        className={`w-20 h-20 sm:w-[86px] sm:h-[86px] rounded-full ${badgeBg} text-white flex flex-col items-center justify-center shadow-md ring-4 ring-white border-2 border-white/20 select-none`}
                      >
                        <span className="font-serif font-extrabold text-sm sm:text-base tracking-wider uppercase leading-tight">
                          {month}
                        </span>
                        {year && (
                          <span className="text-[11px] font-medium text-white/85 tracking-widest leading-none mt-0.5">
                            {year}
                          </span>
                        )}
                      </div>

                      {/* Contagem de conversas abaixo do círculo */}
                      <div className="flex items-center gap-1 text-[11px] font-semibold text-stone-600 bg-white px-2 py-0.5 rounded-full border border-stone-200/80 shadow-2xs">
                        <MessageSquare className="w-3 h-3 text-stone-400" />
                        <span>
                          {m.conversations_count}{' '}
                          {m.conversations_count === 1 ? 'conversa' : 'conversas'}
                        </span>
                      </div>
                    </div>

                    {/* Conteúdo da Estação: Coluna Esquerda (Evidências) + Coluna Direita (Síntese) */}
                    <div className="flex-1 w-full grid grid-cols-1 lg:grid-cols-12 gap-6 bg-white rounded-2xl border border-stone-200/80 p-5 sm:p-6 shadow-2xs">
                      {/* ============================================================== */}
                      {/* 1. COLUNA ESQUERDA: EVIDÊNCIAS DO PERÍODO (~1/3 DA LARGURA)     */}
                      {/* ============================================================== */}
                      {hasEvidences ? (
                        <div className="lg:col-span-4 space-y-4 border-b lg:border-b-0 lg:border-r border-stone-200/80 pb-6 lg:pb-0 lg:pr-6">
                          <div className="flex items-center gap-2 text-stone-800">
                            <FileText className="w-4 h-4 text-[#004538]" />
                            <h3 className="text-xs font-bold uppercase tracking-wider text-stone-800">
                              Evidências do Período
                            </h3>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
                            {m.evidences.map((ev, evIdx) => {
                              const evTitle = getEvidenceName(ev)
                              const evDate = fmtDate(ev.discovery_date || ev.created)
                              const hasImg = isImageFile(ev.attachment)
                              const resolvedUrl = resolveAttachmentUrl(ev)

                              return (
                                <div
                                  key={ev.id || evIdx}
                                  className="bg-stone-50/70 rounded-xl p-3 border border-stone-200/80 space-y-2.5 hover:bg-stone-50 transition-colors"
                                >
                                  {/* Nome da evidência acima e data à direita */}
                                  <div className="flex items-start justify-between gap-2">
                                    <h4 className="text-xs font-bold text-stone-900 leading-snug line-clamp-2">
                                      {evTitle}
                                    </h4>
                                    <span className="text-[10px] text-stone-500 font-mono shrink-0">
                                      {evDate}
                                    </span>
                                  </div>

                                  {/* Miniatura renderizada para imagens ou ícone + link para outros anexos */}
                                  {ev.attachment && (
                                    <div className="rounded-lg overflow-hidden border border-stone-200 bg-white shadow-2xs">
                                      {hasImg && resolvedUrl ? (
                                        <div className="relative group bg-stone-100">
                                          <a
                                            href={resolvedUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="block overflow-hidden focus:outline-hidden"
                                            title="Clique para abrir imagem original"
                                          >
                                            <img
                                              src={resolvedUrl}
                                              alt={evTitle}
                                              className="w-full h-40 object-cover object-center bg-stone-50 hover:scale-[1.02] transition-transform duration-200"
                                              loading="lazy"
                                            />
                                          </a>
                                          <div className="p-1.5 bg-stone-50/95 border-t border-stone-200/80 flex items-center justify-between text-[10px] text-stone-600">
                                            <span className="truncate max-w-[150px] font-mono text-[10px] text-stone-500">
                                              {ev.attachment}
                                            </span>
                                            <a
                                              href={resolvedUrl}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="text-[#004538] font-semibold hover:underline shrink-0 ml-2"
                                            >
                                              Ver original
                                            </a>
                                          </div>
                                        </div>
                                      ) : (
                                        <div className="p-3.5 flex items-center gap-2.5 bg-stone-100/50">
                                          <FileText className="w-5 h-5 text-stone-500 shrink-0" />
                                          <div className="min-w-0 flex-1">
                                            <p className="text-xs font-medium text-stone-800 truncate">
                                              {ev.attachment}
                                            </p>
                                            {resolvedUrl && (
                                              <a
                                                href={resolvedUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="text-[11px] text-[#004538] font-semibold hover:underline"
                                              >
                                                Abrir anexo
                                              </a>
                                            )}
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  )}

                                  {/* Conteúdo textual da descoberta (se houver) */}
                                  {ev.personal_history && (
                                    <p className="text-xs text-stone-600 line-clamp-3 leading-relaxed pt-0.5">
                                      {ev.personal_history}
                                    </p>
                                  )}
                                </div>
                              )
                            })}
                          </div>
                        </div>
                      ) : null}

                      {/* ============================================================== */}
                      {/* 2. COLUNA DIREITA: SÍNTESE CONSOLIDADA DO MÊS (~2/3 OU TOTAL)    */}
                      {/* ============================================================== */}
                      <div
                        className={`${hasEvidences ? 'lg:col-span-8' : 'lg:col-span-12'} space-y-5`}
                      >
                        {/* Topo do Bloco da Síntese: Título + Média do Mês */}
                        <div className="flex items-center justify-between gap-4 border-b border-stone-100 pb-3">
                          <div className="flex items-center gap-2">
                            <Sparkles className="w-4 h-4 text-[#D76B00]" />
                            <h3 className="text-xs font-bold uppercase tracking-wider text-[#D76B00]">
                              Síntese Consolidada do Mês
                            </h3>
                          </div>

                          {/* Média do Mês (1 casa decimal) */}
                          <div className="flex items-center gap-1.5 bg-stone-50 px-3 py-1 rounded-full border border-stone-200/80 text-xs shadow-2xs">
                            <span className="text-stone-500 font-medium">Média do mês:</span>
                            <span className="font-serif font-bold text-stone-900 text-sm">
                              {m.average_score != null
                                ? `${m.average_score.toLocaleString('pt-BR', {
                                    minimumFractionDigits: 1,
                                    maximumFractionDigits: 1,
                                  })}/10`
                                : '—'}
                            </span>
                          </div>
                        </div>

                        {/* FRASE SÍNTESE DO MÊS */}
                        {m.synthesis?.frase_sintese && (
                          <div className="space-y-1">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#D76B00] block">
                              FRASE SÍNTESE DO MÊS
                            </span>
                            <p className="text-stone-800 text-sm sm:text-base font-medium leading-relaxed">
                              {m.synthesis.frase_sintese}
                            </p>
                          </div>
                        )}

                        {/* Linha 1: Cards Revelação / Significado / Experimentação / Incorporação */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 pt-1">
                          {/* Revelação */}
                          <div className="bg-stone-50/60 rounded-xl p-3.5 border border-stone-200/80 space-y-1.5 flex flex-col justify-start">
                            <div className="flex items-center gap-1.5 text-stone-900 font-bold text-xs">
                              <Sparkles className="w-3.5 h-3.5 text-[#004538]" />
                              <span>Revelação</span>
                            </div>
                            <p className="text-xs text-stone-700 leading-relaxed whitespace-pre-wrap">
                              {m.synthesis?.revelacao || 'Não identificado neste período.'}
                            </p>
                          </div>

                          {/* Significado */}
                          <div className="bg-stone-50/60 rounded-xl p-3.5 border border-stone-200/80 space-y-1.5 flex flex-col justify-start">
                            <div className="flex items-center gap-1.5 text-stone-900 font-bold text-xs">
                              <Lightbulb className="w-3.5 h-3.5 text-[#004538]" />
                              <span>Significado</span>
                            </div>
                            <p className="text-xs text-stone-700 leading-relaxed whitespace-pre-wrap">
                              {m.synthesis?.significado || 'Não identificado neste período.'}
                            </p>
                          </div>

                          {/* Experimentação */}
                          <div className="bg-stone-50/60 rounded-xl p-3.5 border border-stone-200/80 space-y-1.5 flex flex-col justify-start">
                            <div className="flex items-center gap-1.5 text-stone-900 font-bold text-xs">
                              <Compass className="w-3.5 h-3.5 text-[#D76B00]" />
                              <span>Experimentação</span>
                            </div>
                            <p className="text-xs text-stone-700 leading-relaxed whitespace-pre-wrap">
                              {m.synthesis?.experimentacao || 'Não identificado neste período.'}
                            </p>
                          </div>

                          {/* Incorporação */}
                          <div className="bg-stone-50/60 rounded-xl p-3.5 border border-stone-200/80 space-y-1.5 flex flex-col justify-start">
                            <div className="flex items-center gap-1.5 text-stone-900 font-bold text-xs">
                              <TrendingUp className="w-3.5 h-3.5 text-[#D76B00]" />
                              <span>Incorporação</span>
                            </div>
                            <p className="text-xs text-stone-700 leading-relaxed whitespace-pre-wrap">
                              {m.synthesis?.incorporacao || 'Não identificado neste período.'}
                            </p>
                          </div>
                        </div>

                        {/* Linha 2: Cards Realizações (3R) / Resultados (3R) / Região de Lucro (3R) */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                          {/* Realizações (3R) */}
                          <div className="bg-stone-50/60 rounded-xl p-3.5 border border-stone-200/80 space-y-2">
                            <div className="flex items-center gap-1.5 text-stone-900 font-bold text-xs">
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#004538]" />
                              <span>Realizações (3R)</span>
                            </div>
                            {m.synthesis?.realizacoes && m.synthesis.realizacoes.length > 0 ? (
                              <ul className="space-y-1 text-xs text-stone-700">
                                {m.synthesis.realizacoes.map((item, rIdx) => (
                                  <li key={rIdx} className="flex items-start gap-1.5">
                                    <span className="text-stone-400 mt-1">•</span>
                                    <span className="leading-tight">{item}</span>
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <p className="text-xs text-stone-400 italic">
                                Não identificado neste período.
                              </p>
                            )}
                          </div>

                          {/* Resultados (3R) */}
                          <div className="bg-stone-50/60 rounded-xl p-3.5 border border-stone-200/80 space-y-2">
                            <div className="flex items-center gap-1.5 text-stone-900 font-bold text-xs">
                              <Briefcase className="w-3.5 h-3.5 text-[#004538]" />
                              <span>Resultados (3R)</span>
                            </div>
                            {m.synthesis?.resultados && m.synthesis.resultados.length > 0 ? (
                              <ul className="space-y-1 text-xs text-stone-700">
                                {m.synthesis.resultados.map((item, resIdx) => (
                                  <li key={resIdx} className="flex items-start gap-1.5">
                                    <span className="text-stone-400 mt-1">•</span>
                                    <span className="leading-tight">{item}</span>
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <p className="text-xs text-stone-400 italic">
                                Não identificado neste período.
                              </p>
                            )}
                          </div>

                          {/* Região de Lucro (3R) */}
                          <div className="bg-stone-50/60 rounded-xl p-3.5 border border-stone-200/80 space-y-2">
                            <div className="flex items-center gap-1.5 text-stone-900 font-bold text-xs">
                              <DollarSign className="w-3.5 h-3.5 text-[#D76B00]" />
                              <span>Região de Lucro (3R)</span>
                            </div>
                            {m.synthesis?.regiao_de_lucro &&
                            m.synthesis.regiao_de_lucro.length > 0 ? (
                              <ul className="space-y-1 text-xs text-stone-700">
                                {m.synthesis.regiao_de_lucro.map((item, rlIdx) => (
                                  <li key={rlIdx} className="flex items-start gap-1.5">
                                    <span className="text-stone-400 mt-1">•</span>
                                    <span className="leading-tight">{item}</span>
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <p className="text-xs text-stone-400 italic">
                                Não identificado neste período.
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Linha 3: Descobertas do Mês na Síntese Consolidada (com imagens legíveis ~300-400px e textos) */}
                        {m.evidences && m.evidences.length > 0 && (
                          <div className="pt-2 space-y-3">
                            <div className="flex items-center justify-between border-t border-stone-100 pt-3">
                              <div className="flex items-center gap-2">
                                <Lightbulb className="w-4 h-4 text-[#D76B00]" />
                                <span className="text-[11px] font-bold uppercase tracking-wider text-[#D76B00]">
                                  Descobertas e Evidências Integradas à Síntese
                                </span>
                              </div>
                              <span className="text-[10px] text-stone-500 font-mono">
                                {m.evidences.length}{' '}
                                {m.evidences.length === 1 ? 'registro' : 'registros'}
                              </span>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              {m.evidences.map((ev, evIdx) => {
                                const evTitle = getEvidenceName(ev)
                                const evDate = fmtDate(ev.discovery_date || ev.created)
                                const hasImg = isImageFile(ev.attachment)
                                const resolvedUrl = resolveAttachmentUrl(ev)

                                return (
                                  <div
                                    key={ev.id || evIdx}
                                    className="bg-stone-50/70 rounded-xl p-4 border border-stone-200/90 space-y-3 flex flex-col justify-between hover:bg-stone-50 transition-colors shadow-2xs"
                                  >
                                    <div className="space-y-2">
                                      {/* Cabeçalho do Card da Descoberta */}
                                      <div className="flex items-start justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                          <span className="w-2 h-2 rounded-full bg-[#D76B00] shrink-0" />
                                          <h4 className="text-xs font-bold text-stone-900 leading-snug">
                                            {evTitle}
                                          </h4>
                                        </div>
                                        <span className="text-[10px] text-stone-500 font-mono shrink-0">
                                          {evDate}
                                        </span>
                                      </div>

                                      {/* Imagem em tamanho legível (~300-400px de largura) */}
                                      {hasImg && resolvedUrl && (
                                        <div className="rounded-lg overflow-hidden border border-stone-200 bg-white shadow-2xs group">
                                          <a
                                            href={resolvedUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="block overflow-hidden relative cursor-zoom-in"
                                            title="Clique para abrir imagem original em tela cheia"
                                          >
                                            <img
                                              src={resolvedUrl}
                                              alt={evTitle}
                                              className="w-full max-h-[380px] object-contain object-center bg-stone-100 hover:scale-[1.01] transition-transform duration-200"
                                              loading="lazy"
                                            />
                                            <div className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity bg-black/75 text-white text-[10px] px-2 py-1 rounded flex items-center gap-1 shadow">
                                              <ExternalLink className="w-3 h-3" />
                                              <span>Ampliar</span>
                                            </div>
                                          </a>
                                          <div className="p-2 bg-stone-50/90 border-t border-stone-200 flex items-center justify-between text-[11px]">
                                            <span className="truncate max-w-[220px] font-mono text-[10px] text-stone-500">
                                              {ev.attachment}
                                            </span>
                                            <a
                                              href={resolvedUrl}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="text-[#004538] font-semibold hover:underline inline-flex items-center gap-1 shrink-0 ml-2 text-xs"
                                            >
                                              <ExternalLink className="w-3 h-3" />
                                              Ver original
                                            </a>
                                          </div>
                                        </div>
                                      )}

                                      {/* Anexo não imagem (PDF / arquivo) */}
                                      {!hasImg && ev.attachment && (
                                        <div className="p-3 rounded-lg border border-stone-200 bg-white flex items-center justify-between gap-2 shadow-2xs">
                                          <div className="flex items-center gap-2 min-w-0">
                                            <FileText className="w-4 h-4 text-stone-500 shrink-0" />
                                            <span className="text-xs text-stone-700 truncate font-mono">
                                              {ev.attachment}
                                            </span>
                                          </div>
                                          {resolvedUrl && (
                                            <a
                                              href={resolvedUrl}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="text-xs text-[#004538] font-semibold hover:underline inline-flex items-center gap-1 shrink-0"
                                            >
                                              <ExternalLink className="w-3 h-3" />
                                              Abrir anexo
                                            </a>
                                          )}
                                        </div>
                                      )}

                                      {/* Textos informativos da descoberta */}
                                      <div className="space-y-1.5 text-xs text-stone-700 pt-1">
                                        {ev.personal_history && (
                                          <p className="leading-relaxed whitespace-pre-wrap">
                                            <strong className="text-stone-900 font-semibold">
                                              Histórico:
                                            </strong>{' '}
                                            {ev.personal_history}
                                          </p>
                                        )}
                                        {ev.company_challenge && (
                                          <p className="leading-relaxed">
                                            <strong className="text-stone-900 font-semibold">
                                              Desafio da empresa:
                                            </strong>{' '}
                                            {ev.company_challenge}
                                          </p>
                                        )}
                                        {ev.personal_challenge && (
                                          <p className="leading-relaxed">
                                            <strong className="text-stone-900 font-semibold">
                                              Desafio pessoal:
                                            </strong>{' '}
                                            {ev.personal_challenge}
                                          </p>
                                        )}
                                        {ev.indispensable && (
                                          <p className="leading-relaxed">
                                            <strong className="text-stone-900 font-semibold">
                                              Indispensável:
                                            </strong>{' '}
                                            {ev.indispensable}
                                          </p>
                                        )}
                                        {ev.desires && (
                                          <p className="leading-relaxed">
                                            <strong className="text-stone-900 font-semibold">
                                              Desejos:
                                            </strong>{' '}
                                            {ev.desires}
                                          </p>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                )
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </section>
                )
              })}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* D. COMPROMISSOS DA JORNADA                                                */}
        {/* ========================================================================= */}
        {commitments.length > 0 && (
          <div className="pt-8 border-t border-stone-200 space-y-4 break-inside-avoid">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#004538]" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-800">
                  Compromissos & Próximos Desafios da Jornada
                </h3>
              </div>
              <span className="text-xs text-stone-500 font-mono">
                {commitments.filter((c) => c.status === 'realizado').length} concluído(s) de{' '}
                {commitments.length}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {commitments.map((c) => {
                const isCompleted = c.status === 'realizado'
                return (
                  <div
                    key={c.id}
                    className={`p-3.5 rounded-xl border flex items-start gap-3 ${
                      isCompleted
                        ? 'bg-stone-50/60 border-stone-200 text-stone-600'
                        : 'bg-white border-stone-200 shadow-2xs text-stone-900'
                    }`}
                  >
                    <div className="shrink-0 mt-0.5">
                      {isCompleted ? (
                        <CheckCircle2 className="w-4 h-4 text-[#004538]" />
                      ) : (
                        <Clock className="w-4 h-4 text-[#D76B00]" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <p
                          className={`font-semibold text-xs leading-snug ${
                            isCompleted ? 'line-through text-stone-500' : 'text-stone-900'
                          }`}
                        >
                          {c.description}
                        </p>
                        <Badge
                          variant="outline"
                          className={`shrink-0 text-[10px] font-semibold uppercase ${
                            isCompleted
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                              : 'border-amber-300 bg-amber-50 text-amber-800'
                          }`}
                        >
                          {c.status}
                        </Badge>
                      </div>
                      {c.result_expected && (
                        <p className="text-[11px] text-stone-600">
                          <strong className="text-stone-700">Resultado esperado:</strong>{' '}
                          {c.result_expected}
                        </p>
                      )}
                      {c.deadline && (
                        <span className="text-[10px] text-stone-400 font-mono block">
                          Prazo: {fmtDate(c.deadline)}
                        </span>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Rodapé institucional impresso */}
        <div className="pt-6 border-t border-stone-100 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-stone-400">
          <div className="flex items-center gap-2">
            <span className="font-serif font-bold text-stone-600 lowercase">metanoia</span>
            <span>• Educação para Realizações & Resultados</span>
          </div>
          <span>Documento confidencial gerado em {generationDate}</span>
        </div>
      </main>
    </div>
  )
}
