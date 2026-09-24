import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ReportCover } from '@/components/ReportCover'
import { ReportIndicatorsBar } from '@/components/ReportIndicatorsBar'
import { ParticipantEngagementCards } from '@/components/participants/ParticipantEngagementCards'
import {
  getParticipantReport,
  type ReportData,
  type ReportMonth,
  type ReportDiscovery,
} from '@/services/reports'
import { updateParticipant } from '@/services/participants'
import { getCurrentParticipant } from '@/services/journey'
import { getMergulhosData, type MergulhosReportData } from '@/services/content-access'
import { useAuth } from '@/hooks/use-auth'
import { Textarea } from '@/components/ui/textarea'
import pb from '@/lib/pocketbase/client'
import {
  ArrowLeft,
  Printer,
  Loader2,
  Calendar,
  Clock,
  Sparkles,
  Lightbulb,
  CheckCircle2,
  TrendingUp,
  Wrench,
  Target,
  Coins,
  FileText,
  MessageSquare,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  GraduationCap,
  Save,
  Check,
  Compass,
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

const EMPTY_PLACEHOLDER = 'Não identificado neste período.'

function hasRealText(text?: string | null): boolean {
  if (!text) return false
  const clean = text.trim()
  return clean.length > 0 && clean !== EMPTY_PLACEHOLDER
}

function hasRealList(list?: string[] | null): boolean {
  if (!list || !Array.isArray(list) || list.length === 0) return false
  return list.some((item) => hasRealText(item))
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

export interface ParticipantReportProps {
  /**
   * Quando fornecido explicitamente (por exemplo na rota do cliente /jornada/meu-percurso),
   * força o ID do participante e ignora parâmetros de URL para segurança.
   */
  participantId?: string
  /**
   * Indica se a renderização ocorre dentro da área do cliente (/jornada).
   */
  isClientView?: boolean
}

export default function ParticipantReport({
  participantId: forcedParticipantId,
  isClientView: forcedIsClientView,
}: ParticipantReportProps = {}) {
  const params = useParams<{ id?: string }>()
  const { user } = useAuth()
  const isClientRole = user?.role === 'cliente' || user?.role === 'participante'
  const isClientView = forcedIsClientView ?? isClientRole
  const isEducatorOrAdmin = (user?.role === 'admin' || user?.role === 'educador') && !isClientView

  const [data, setData] = useState<ReportData | null>(null)
  const [mergulhos, setMergulhos] = useState<MergulhosReportData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showCoverPage, setShowCoverPage] = useState(false)
  const [resolvedParticipantId, setResolvedParticipantId] = useState<string | null>(
    forcedParticipantId || null,
  )

  // Recomendações do Educador
  const [recommendations, setRecommendations] = useState('')
  const [initialRecommendations, setInitialRecommendations] = useState('')
  const [isSavingRecommendations, setIsSavingRecommendations] = useState(false)
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saved' | 'error'>('idle')

  const loadReportForId = async (targetId: string) => {
    try {
      setLoading(true)
      setError('')
      const res = await getParticipantReport(targetId)
      setData(res)
      const recText = res.participant?.educador_recommendations || ''
      setRecommendations(recText)
      setInitialRecommendations(recText)

      const participantRecordId = res.participant?.id || targetId
      const programId = res.participant?.program_id || null
      if (participantRecordId) {
        try {
          const mData = await getMergulhosData(participantRecordId, programId)
          setMergulhos(mData)
        } catch (mErr) {
          console.error('Erro ao carregar dados de aprofundamentos:', mErr)
          setMergulhos(null)
        }
      } else {
        setMergulhos(null)
      }
    } catch (err: any) {
      console.error('Erro ao gerar relatório:', err)
      const errorMsg =
        err?.data?.error || err?.data?.message || err?.message || 'Erro ao gerar relatório'
      setError(errorMsg)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    async function resolveAndLoad() {
      // Regra de segurança: se for visão do cliente ou papel de cliente,
      // NUNCA aceitar ID arbitrário vindo de parâmetro de URL — buscar sempre o participante do usuário logado (@request.auth)
      if (isClientView || isClientRole) {
        if (forcedParticipantId) {
          setResolvedParticipantId(forcedParticipantId)
          loadReportForId(forcedParticipantId)
          return
        }

        try {
          setLoading(true)
          setError('')
          const currentPart = await getCurrentParticipant(user?.id, user?.email)
          if (!currentPart?.id) {
            setError('Nenhum cadastro de participante vinculado ao seu usuário foi encontrado.')
            setLoading(false)
            return
          }
          setResolvedParticipantId(currentPart.id)
          loadReportForId(currentPart.id)
        } catch (pErr: any) {
          console.error('Erro ao identificar participante logado:', pErr)
          setError('Não foi possível identificar a sua inscrição na Jornada.')
          setLoading(false)
        }
        return
      }

      // Visão de educador/admin: usar ID da URL ou ID forçado
      const educatorTargetId = forcedParticipantId || params.id
      if (educatorTargetId) {
        setResolvedParticipantId(educatorTargetId)
        loadReportForId(educatorTargetId)
      } else {
        setLoading(false)
      }
    }

    resolveAndLoad()
  }, [forcedParticipantId, params.id, isClientView, isClientRole, user?.id, user?.email])

  const handleSaveRecommendations = async (valueToSave?: string) => {
    const participantId = data?.participant?.id || resolvedParticipantId || params.id
    if (!participantId || !isEducatorOrAdmin) return

    const textToSave = valueToSave !== undefined ? valueToSave : recommendations
    if (textToSave === initialRecommendations && saveStatus === 'saved') return

    try {
      setIsSavingRecommendations(true)
      await updateParticipant(participantId, {
        educador_recommendations: textToSave,
      })
      setInitialRecommendations(textToSave)
      setSaveStatus('saved')
      // Atualizar também no estado local de data.participant para consistência
      setData((prev) =>
        prev
          ? {
              ...prev,
              participant: {
                ...prev.participant,
                educador_recommendations: textToSave,
              },
            }
          : prev,
      )
      setTimeout(() => {
        setSaveStatus((current) => (current === 'saved' ? 'idle' : current))
      }, 3500)
    } catch (saveErr) {
      console.error('Erro ao salvar recomendações do educador:', saveErr)
      setSaveStatus('error')
    } finally {
      setIsSavingRecommendations(false)
    }
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-28 text-muted-foreground space-y-3">
        <Loader2 className="w-8 h-8 animate-spin text-[#004538]" />
        <p className="text-sm font-medium">
          {isClientView
            ? 'Carregando o relatório do seu percurso...'
            : 'Carregando relatório da jornada Metanoia...'}
        </p>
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

    if (isClientView) {
      return (
        <div className="max-w-2xl mx-auto py-12 px-4">
          <Card className="border-amber-200 bg-amber-50/40 p-8 text-center space-y-4">
            <div className="w-12 h-12 bg-amber-100 text-amber-800 rounded-full flex items-center justify-center mx-auto">
              <Compass className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-serif font-bold text-stone-900">Meu percurso</h2>
              <p className="text-stone-600 text-sm mt-2 max-w-md mx-auto">{error}</p>
            </div>
            <div className="pt-2 flex justify-center gap-3">
              <Button
                variant="default"
                onClick={() => {
                  if (resolvedParticipantId) {
                    loadReportForId(resolvedParticipantId)
                  } else {
                    window.location.reload()
                  }
                }}
                className="bg-[#004538] hover:bg-[#00342a] text-white"
              >
                Tentar Novamente
              </Button>
              <Button variant="outline" asChild>
                <Link to="/jornada">
                  <ArrowLeft className="w-4 h-4 mr-1.5" /> Voltar à Jornada
                </Link>
              </Button>
            </div>
          </Card>
        </div>
      )
    }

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
                const retryId = resolvedParticipantId || params.id
                if (retryId) loadReportForId(retryId)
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

  // Garantir que apenas meses com registros reais (conversas ou descobertas/evidências) sejam exibidos
  const months: ReportMonth[] = (data.months || []).filter(
    (m) =>
      (m.conversations_count && m.conversations_count > 0) ||
      (m.evidences && m.evidences.length > 0),
  )

  const handlePrint = () => {
    const originalTitle = document.title
    const clientName = p?.name?.trim() || (isClientView ? 'Meu Percurso' : 'Cliente')
    const reportTitle = isClientView
      ? `Meu Percurso — ${clientName}`
      : `Relatório da Jornada — ${clientName}`

    document.title = reportTitle

    const restoreTitle = () => {
      document.title = originalTitle
      window.removeEventListener('afterprint', restoreTitle)
    }

    window.addEventListener('afterprint', restoreTitle)

    // Dar tempo adequado para desvirtualização de layout, fontes e imagens
    setTimeout(() => {
      window.print()
    }, 150)

    // Fallback caso afterprint não dispare em alguns browsers/modais
    setTimeout(() => {
      if (document.title === reportTitle) {
        document.title = originalTitle
      }
    }, 2500)
  }

  return (
    <div
      className={`report-print-container max-w-6xl mx-auto space-y-6 pb-20 print:p-0 print:m-0 print:space-y-4 print:max-w-none print:w-full print:bg-white ${isClientView ? 'bg-transparent' : 'bg-stone-50/40'} min-h-screen print:min-h-0`}
    >
      {/* Barra de Ações Superior (Oculta na Impressão) */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden bg-white p-3.5 sm:p-4 rounded-2xl border border-stone-200/90 shadow-2xs">
        {isClientView ? (
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-[#004538] shrink-0">
              <Compass className="w-4 h-4 text-[#004538]" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-stone-900 leading-tight">Meu percurso</h2>
              <p className="text-xs text-stone-500">
                Relatório consolidado da sua Jornada Metanoia
              </p>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link to={`/usuarios/${p.id || resolvedParticipantId || params.id}`}>
                <ArrowLeft className="w-4 h-4 mr-1.5" /> Ficha do Cliente
              </Link>
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/usuarios">Nossas pessoas</Link>
            </Button>
          </div>
        )}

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
            onClick={handlePrint}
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
      <main className="report-print-sheet bg-white rounded-3xl border border-stone-200/90 shadow-xs p-6 sm:p-10 print:p-0 print:border-none print:shadow-none print:rounded-none space-y-8 print:space-y-5">
        {/* ========================================================================= */}
        {/* A. CABEÇALHO EXECUTIVO                                                    */}
        {/* ========================================================================= */}
        <section
          aria-label="Cabeçalho Executivo do Relatório"
          className="report-executive-header border-b border-stone-200 pb-8 print:pb-3 space-y-6 print:space-y-3 break-inside-avoid print:block"
        >
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-6 print:flex-row print:items-start print:justify-between print:gap-4">
            {/* Esquerda: Nome do cliente em destaque + Obra e Programa */}
            <div className="flex-1 text-left space-y-1">
              <span className="text-[11px] print:text-[9px] font-bold uppercase tracking-[0.18em] text-stone-500 block">
                RELATÓRIO DA JORNADA
              </span>
              <h1 className="text-3xl sm:text-4xl print:text-2xl font-serif font-bold text-stone-900 tracking-tight leading-tight">
                {p.name}
              </h1>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm print:text-xs text-stone-700 pt-0.5">
                {p.company && (
                  <span className="font-semibold text-stone-900">
                    Obra: <span className="font-normal text-stone-700">{p.company}</span>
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
            <div className="shrink-0 flex flex-col items-start md:items-end print:items-end gap-3 print:gap-1.5 text-xs print:text-[10px] text-stone-600">
              {/* Período da Jornada */}
              <div className="flex items-start md:items-center print:items-center gap-2 print:gap-1.5">
                <Calendar className="w-4 h-4 print:w-3.5 print:h-3.5 text-stone-500 mt-0.5 md:mt-0" />
                <div className="text-left md:text-right print:text-right">
                  <span className="font-semibold text-stone-800 block text-[11px] print:text-[9px]">
                    Período da Jornada
                  </span>
                  <span className="text-stone-600 text-xs print:text-[10px] font-mono">
                    {periodRange}
                  </span>
                </div>
              </div>

              {/* Data de Geração */}
              <div className="flex items-start md:items-center print:items-center gap-2 print:gap-1.5">
                <Clock className="w-4 h-4 print:w-3.5 print:h-3.5 text-stone-500 mt-0.5 md:mt-0" />
                <div className="text-left md:text-right print:text-right">
                  <span className="font-semibold text-stone-800 block text-[11px] print:text-[9px]">
                    Relatório gerado em
                  </span>
                  <span className="text-stone-600 text-xs print:text-[10px] font-mono">
                    {generationDate}
                  </span>
                </div>
              </div>

              {/* Chip Laranja do Programa */}
              {p.program_name && (
                <div className="mt-1 print:mt-0 flex flex-col items-start md:items-end print:items-end">
                  <span className="text-[10px] print:text-[8px] text-stone-500 font-medium print:hidden">
                    Programa
                  </span>
                  <Badge className="bg-[#D76B00] hover:bg-[#c16000] text-white font-bold text-xs print:text-[9px] px-3 print:px-2 py-1 print:py-0.5 uppercase tracking-wider rounded-md shadow-2xs border-0 print-preserve-colors">
                    {p.program_name.replace(/^metanoia\s+/i, '')}
                  </Badge>
                </div>
              )}
            </div>
          </div>

          {/* ========================================================================= */}
          {/* B. FAIXA HORIZONTAL DE INDICADORES (3 CONTADORES COMPACTOS + CONTEÚDOS)   */}
          {/* ========================================================================= */}
          <ReportIndicatorsBar indicators={indicators} mergulhos={mergulhos} />

          {/* ========================================================================= */}
          {/* B.2 BLOCO DE 4 CARTÕES DE INDICADORES DE ENGAJAMENTO (ESTILO CONVERSATIONS) */}
          {/* ========================================================================= */}
          <div className="pt-2">
            <ParticipantEngagementCards
              participantId={p.id || resolvedParticipantId || ''}
              initialLastActiveAt={p.last_active_at}
            />
          </div>
        </section>

        {/* ========================================================================= */}
        {/* C. LINHA DO TEMPO MENSAL CONSOLIDADA (ESTAÇÕES MENSAIS)                    */}
        {/* ========================================================================= */}
        {months.length === 0 && conversations.length === 0 && discoveries.length === 0 ? (
          <div className="text-center py-16 print:py-8 text-muted-foreground bg-stone-50/60 border rounded-3xl border-dashed space-y-2">
            <div className="w-12 h-12 bg-white rounded-full border border-stone-200 flex items-center justify-center mx-auto text-[#004538] shadow-2xs">
              <Compass className="w-6 h-6 text-[#004538]" />
            </div>
            <p className="font-serif font-bold text-stone-800 text-base">
              {isClientView
                ? 'Seu percurso está no início'
                : 'Nenhum encontro mensal registrado ainda.'}
            </p>
            <p className="text-xs text-stone-500 max-w-md mx-auto leading-relaxed">
              {isClientView
                ? 'Assim que você e seu educador realizarem as primeiras conversas de acompanhamento e registrarem descobertas e evidências, o mapa completo das suas estações mensais e sínteses metodológicas aparecerá consolidado aqui.'
                : 'As conversas e evidências serão agrupadas por mês conforme forem registradas no sistema.'}
            </p>
          </div>
        ) : months.length === 0 ? (
          <div className="text-center py-12 print:py-6 text-muted-foreground bg-stone-50/60 border rounded-3xl border-dashed space-y-1">
            <MessageSquare className="w-8 h-8 text-stone-300 mx-auto mb-2" />
            <p className="font-medium text-stone-700">Encontros em consolidação.</p>
            <p className="text-xs text-stone-500 max-w-md mx-auto">
              Seus registros estão sendo estruturados por mês na linha do tempo.
            </p>
          </div>
        ) : (
          <div className="relative pt-4 print:pt-1">
            {/* Linha vertical contínua conectando as estações */}
            <div
              className="absolute left-[39px] sm:left-[43px] top-6 bottom-6 w-0.5 bg-stone-300 pointer-events-none hidden md:block print:hidden"
              aria-hidden="true"
            />

            <div className="space-y-12 sm:space-y-16 print:space-y-5">
              {months.map((m, index) => {
                const { month, year } = formatMonthBadge(m.key)
                const isEven = index % 2 === 0
                const badgeBg = isEven ? 'bg-[#004538]' : 'bg-[#D76B00]'

                return (
                  <section
                    key={m.key}
                    className="station-break-avoid relative flex flex-col md:flex-row items-start gap-5 sm:gap-8 print:gap-2.5 print:pt-1 print:flex-row print:items-start"
                  >
                    {/* Badge do Mês na Linha do Tempo */}
                    <div className="station-badge-col shrink-0 flex md:flex-col items-center gap-2 print:gap-1 self-start z-10 w-full md:w-24 print:w-14 print:flex-col print:items-center break-inside-avoid">
                      {/* Círculo destacado */}
                      <div
                        className={`w-20 h-20 sm:w-[86px] sm:h-[86px] print:w-12 print:h-12 rounded-full ${badgeBg} text-white flex flex-col items-center justify-center shadow-md print:shadow-none ring-4 print:ring-1 ring-white border-2 border-white/20 select-none print-preserve-colors shrink-0`}
                      >
                        <span className="font-serif font-extrabold text-sm sm:text-base print:text-[10px] tracking-wider uppercase leading-tight">
                          {month}
                        </span>
                        {year && (
                          <span className="text-[11px] print:text-[7.5px] font-medium text-white/85 tracking-widest leading-none mt-0.5">
                            {year}
                          </span>
                        )}
                      </div>

                      {/* Contagem de conversas abaixo do círculo (Apenas se > 0) */}
                      {m.conversations_count > 0 && (
                        <div className="flex items-center gap-1 text-[11px] print:text-[7.5px] font-semibold text-stone-600 bg-white px-2 print:px-1 py-0.5 rounded-full border border-stone-200/80 shadow-2xs print:mt-0.5 print:bg-white whitespace-nowrap">
                          <MessageSquare className="w-3 h-3 text-stone-400 print:w-2 print:h-2" />
                          <span>
                            {m.conversations_count}{' '}
                            {m.conversations_count === 1 ? 'conversa' : 'conversas'}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Conteúdo da Estação: Síntese Consolidada do Mês (Largura Total 12/12) */}
                    {(() => {
                      const isOnlyDiscoveries =
                        !m.conversations_count || m.conversations_count === 0

                      // Verificação de conteúdo real dos 7 cards:
                      const hasRev = hasRealText(m.synthesis?.revelacao)
                      const hasSig = hasRealText(m.synthesis?.significado)
                      const hasExp = hasRealText(m.synthesis?.experimentacao)
                      const hasInc = hasRealText(m.synthesis?.incorporacao)
                      const hasRz = hasRealList(m.synthesis?.realizacoes)
                      const hasRes = hasRealList(m.synthesis?.resultados)
                      const hasRl = hasRealList(m.synthesis?.regiao_de_lucro)

                      const anyCardHasContent =
                        hasRev || hasSig || hasExp || hasInc || hasRz || hasRes || hasRl

                      const hasLine1Any = hasRev || hasSig || hasExp || hasInc
                      const hasLine2Any = hasRz || hasRes || hasRl

                      return (
                        <div
                          className={`station-content-col flex-1 w-full bg-white rounded-2xl border border-stone-200/80 shadow-2xs print:shadow-none print:p-2.5 print:space-y-2 ${isOnlyDiscoveries ? 'p-4 sm:p-5 space-y-3' : 'p-5 sm:p-6 space-y-5'}`}
                        >
                          {/* Topo do Bloco da Síntese: Título + Média do Mês */}
                          <div className="flex items-center justify-between gap-4 border-b border-stone-100 pb-3 print:pb-1.5">
                            <div className="flex items-center gap-2">
                              <Sparkles className="w-4 h-4 print:w-3.5 print:h-3.5 text-[#D76B00]" />
                              <h3 className="text-xs print:text-[10px] font-bold uppercase tracking-wider text-[#D76B00]">
                                {isOnlyDiscoveries
                                  ? 'Descobertas & Evidências do Mês'
                                  : 'Síntese Consolidada do Mês'}
                              </h3>
                            </div>

                            {/* Média do Mês (1 casa decimal) */}
                            {m.average_score != null && (
                              <div className="flex items-center gap-1.5 bg-stone-50 px-3 py-1 rounded-full border border-stone-200/80 text-xs print:text-[10px] shadow-2xs print:shadow-none print:py-0.5 print:px-2">
                                <span className="text-stone-500 font-medium text-[11px] print:text-[9px]">
                                  Média do mês:
                                </span>
                                <span className="font-serif font-bold text-stone-900 text-sm print:text-xs">
                                  {`${m.average_score.toLocaleString('pt-BR', {
                                    minimumFractionDigits: 1,
                                    maximumFractionDigits: 1,
                                  })}/10`}
                                </span>
                              </div>
                            )}
                          </div>

                          {/* FRASE SÍNTESE DO MÊS */}
                          {m.synthesis?.frase_sintese && (
                            <div className="space-y-1 station-card-avoid">
                              <span className="text-[11px] print:text-[9px] font-bold uppercase tracking-wider text-[#D76B00] block">
                                FRASE SÍNTESE DO MÊS
                              </span>
                              <p className="text-stone-800 text-sm sm:text-base print:text-[11px] print:leading-snug font-medium leading-relaxed">
                                {m.synthesis.frase_sintese}
                              </p>
                            </div>
                          )}

                          {/* Se TODOS os 7 cards estiverem vazios, omitir a fileira de cards inteira */}
                          {anyCardHasContent && (
                            <div className="space-y-3 pt-1 print:space-y-2">
                              {/* Linha 1: Cards Revelação / Significado / Experimentação / Incorporação */}
                              {hasLine1Any && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 print:grid-cols-4 gap-3 print:gap-2">
                                  {/* Revelação */}
                                  {hasRev && (
                                    <div className="bg-stone-50/60 rounded-xl p-3.5 print:p-2 border border-stone-200/80 space-y-1.5 print:space-y-1 flex flex-col justify-start station-card-avoid">
                                      <div className="flex items-center gap-1.5 text-stone-900 font-bold text-xs print:text-[10px]">
                                        <Sparkles className="w-3.5 h-3.5 print:w-3 print:h-3 text-[#004538]" />
                                        <span>Revelação</span>
                                      </div>
                                      <p className="text-xs print:text-[10px] print:leading-tight text-stone-700 leading-relaxed whitespace-pre-wrap">
                                        {m.synthesis?.revelacao}
                                      </p>
                                    </div>
                                  )}

                                  {/* Significado */}
                                  {hasSig && (
                                    <div className="bg-stone-50/60 rounded-xl p-3.5 print:p-2 border border-stone-200/80 space-y-1.5 print:space-y-1 flex flex-col justify-start station-card-avoid">
                                      <div className="flex items-center gap-1.5 text-stone-900 font-bold text-xs print:text-[10px]">
                                        <Lightbulb className="w-3.5 h-3.5 print:w-3 print:h-3 text-[#004538]" />
                                        <span>Significado</span>
                                      </div>
                                      <p className="text-xs print:text-[10px] print:leading-tight text-stone-700 leading-relaxed whitespace-pre-wrap">
                                        {m.synthesis?.significado}
                                      </p>
                                    </div>
                                  )}

                                  {/* Experimentação */}
                                  {hasExp && (
                                    <div className="bg-stone-50/60 rounded-xl p-3.5 print:p-2 border border-stone-200/80 space-y-1.5 print:space-y-1 flex flex-col justify-start station-card-avoid">
                                      <div className="flex items-center gap-1.5 text-stone-900 font-bold text-xs print:text-[10px]">
                                        <Wrench className="w-3.5 h-3.5 print:w-3 print:h-3 text-[#D76B00]" />
                                        <span>Experimentação</span>
                                      </div>
                                      <p className="text-xs print:text-[10px] print:leading-tight text-stone-700 leading-relaxed whitespace-pre-wrap">
                                        {m.synthesis?.experimentacao}
                                      </p>
                                    </div>
                                  )}

                                  {/* Incorporação */}
                                  {hasInc && (
                                    <div className="bg-stone-50/60 rounded-xl p-3.5 print:p-2 border border-stone-200/80 space-y-1.5 print:space-y-1 flex flex-col justify-start station-card-avoid">
                                      <div className="flex items-center gap-1.5 text-stone-900 font-bold text-xs print:text-[10px]">
                                        <Target className="w-3.5 h-3.5 print:w-3 print:h-3 text-[#D76B00]" />
                                        <span>Incorporação</span>
                                      </div>
                                      <p className="text-xs print:text-[10px] print:leading-tight text-stone-700 leading-relaxed whitespace-pre-wrap">
                                        {m.synthesis?.incorporacao}
                                      </p>
                                    </div>
                                  )}
                                </div>
                              )}

                              {/* Linha 2: Cards Realizações (3R) / Resultados (3R) / Região de Lucro (3R) */}
                              {hasLine2Any &&
                                (() => {
                                  const line2Count =
                                    (hasRz ? 1 : 0) + (hasRes ? 1 : 0) + (hasRl ? 1 : 0)
                                  const gridClass =
                                    line2Count === 3
                                      ? 'grid grid-cols-1 sm:grid-cols-3 print:grid-cols-3 gap-3 print:gap-2'
                                      : line2Count === 2
                                        ? 'grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-3 print:gap-2'
                                        : 'grid grid-cols-1 gap-3 print:gap-2'

                                  return (
                                    <div className={gridClass}>
                                      {/* Realizações (3R) */}
                                      {hasRz && (
                                        <div className="bg-stone-50/60 rounded-xl p-3.5 print:p-2 border border-stone-200/80 space-y-2 print:space-y-1 station-card-avoid">
                                          <div className="flex items-center gap-1.5 text-stone-900 font-bold text-xs print:text-[10px]">
                                            <CheckCircle2 className="w-3.5 h-3.5 print:w-3 print:h-3 text-[#004538]" />
                                            <span>Realizações (3R)</span>
                                          </div>
                                          <ul className="space-y-1 print:space-y-0.5 text-xs print:text-[10px] text-stone-700">
                                            {m.synthesis.realizacoes
                                              .filter(hasRealText)
                                              .map((item, rIdx) => (
                                                <li key={rIdx} className="flex items-start gap-1.5">
                                                  <span className="text-stone-400 mt-0.5 leading-none">
                                                    •
                                                  </span>
                                                  <span className="leading-tight">{item}</span>
                                                </li>
                                              ))}
                                          </ul>
                                        </div>
                                      )}

                                      {/* Resultados (3R) */}
                                      {hasRes && (
                                        <div className="bg-stone-50/60 rounded-xl p-3.5 print:p-2 border border-stone-200/80 space-y-2 print:space-y-1 station-card-avoid">
                                          <div className="flex items-center gap-1.5 text-stone-900 font-bold text-xs print:text-[10px]">
                                            <TrendingUp className="w-3.5 h-3.5 print:w-3 print:h-3 text-[#004538]" />
                                            <span>Resultados (3R)</span>
                                          </div>
                                          <ul className="space-y-1 print:space-y-0.5 text-xs print:text-[10px] text-stone-700">
                                            {m.synthesis.resultados
                                              .filter(hasRealText)
                                              .map((item, resIdx) => (
                                                <li
                                                  key={resIdx}
                                                  className="flex items-start gap-1.5"
                                                >
                                                  <span className="text-stone-400 mt-0.5 leading-none">
                                                    •
                                                  </span>
                                                  <span className="leading-tight">{item}</span>
                                                </li>
                                              ))}
                                          </ul>
                                        </div>
                                      )}

                                      {/* Região de Lucro (3R) */}
                                      {hasRl && (
                                        <div className="bg-stone-50/60 rounded-xl p-3.5 print:p-2 border border-stone-200/80 space-y-2 print:space-y-1 station-card-avoid">
                                          <div className="flex items-center gap-1.5 text-stone-900 font-bold text-xs print:text-[10px]">
                                            <Coins className="w-3.5 h-3.5 print:w-3 print:h-3 text-[#D76B00]" />
                                            <span>Região de Lucro (3R)</span>
                                          </div>
                                          <ul className="space-y-1 print:space-y-0.5 text-xs print:text-[10px] text-stone-700">
                                            {m.synthesis.regiao_de_lucro
                                              .filter(hasRealText)
                                              .map((item, rlIdx) => (
                                                <li
                                                  key={rlIdx}
                                                  className="flex items-start gap-1.5"
                                                >
                                                  <span className="text-stone-400 mt-0.5 leading-none">
                                                    •
                                                  </span>
                                                  <span className="leading-tight">{item}</span>
                                                </li>
                                              ))}
                                          </ul>
                                        </div>
                                      )}
                                    </div>
                                  )
                                })()}
                            </div>
                          )}

                          {/* Descobertas e Evidências Integradas à Síntese (Abaixo da linha de cards 3R como último elemento) */}
                          {m.evidences && m.evidences.length > 0 && (
                            <div
                              className={`space-y-3 print:space-y-2 ${isOnlyDiscoveries ? 'pt-1' : 'pt-2 print:pt-1'} station-card-avoid`}
                            >
                              <div
                                className={`flex items-center justify-between ${isOnlyDiscoveries ? '' : 'border-t border-stone-100 pt-3 print:pt-1.5'}`}
                              >
                                <div className="flex items-center gap-2">
                                  <Lightbulb className="w-4 h-4 print:w-3 print:h-3 text-[#D76B00]" />
                                  <span className="text-[11px] print:text-[9px] font-bold uppercase tracking-wider text-[#D76B00]">
                                    {isOnlyDiscoveries
                                      ? 'Evidências Registradas'
                                      : 'Descobertas e Evidências Integradas à Síntese'}
                                  </span>
                                </div>
                                <span className="text-[10px] print:text-[8px] text-stone-500 font-mono">
                                  {m.evidences.length}{' '}
                                  {m.evidences.length === 1 ? 'registro' : 'registros'}
                                </span>
                              </div>

                              <div className="grid grid-cols-1 md:grid-cols-2 print:grid-cols-2 gap-4 print:gap-2.5">
                                {m.evidences.map((ev, evIdx) => {
                                  const evTitle = getEvidenceName(ev)
                                  const evDate = fmtDate(ev.discovery_date || ev.created)
                                  const hasImg = isImageFile(ev.attachment)
                                  const resolvedUrl = resolveAttachmentUrl(ev)

                                  return (
                                    <div
                                      key={ev.id || evIdx}
                                      className={`bg-stone-50/70 rounded-xl border border-stone-200/90 flex flex-col justify-between hover:bg-stone-50 transition-colors shadow-2xs print:shadow-none station-card-avoid ${
                                        isOnlyDiscoveries
                                          ? 'p-3 print:p-2 space-y-2 print:space-y-1'
                                          : 'p-4 print:p-2.5 space-y-3 print:space-y-1.5'
                                      }`}
                                    >
                                      {' '}
                                      <div className="space-y-2 print:space-y-1">
                                        {/* Cabeçalho do Card da Descoberta */}
                                        <div className="flex items-start justify-between gap-2">
                                          <div className="flex items-center gap-2">
                                            <span className="w-2 h-2 print:w-1.5 print:h-1.5 rounded-full bg-[#D76B00] shrink-0" />
                                            <h4 className="text-xs print:text-[10px] font-bold text-stone-900 leading-snug">
                                              {evTitle}
                                            </h4>
                                          </div>
                                          <span className="text-[10px] print:text-[8px] text-stone-500 font-mono shrink-0">
                                            {evDate}
                                          </span>
                                        </div>

                                        {/* Imagem em tamanho compacto para impressão */}
                                        {hasImg && resolvedUrl && (
                                          <div className="rounded-lg overflow-hidden border border-stone-200 bg-white shadow-2xs print:shadow-none group station-card-avoid">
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
                                                className={`w-full ${isOnlyDiscoveries ? 'max-h-[260px] print:max-h-[170px]' : 'max-h-[380px] print:max-h-[190px]'} object-contain object-center bg-stone-100 hover:scale-[1.01] transition-transform duration-200`}
                                                loading="eager"
                                              />
                                              <div className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity bg-black/75 text-white text-[10px] px-2 py-1 rounded flex items-center gap-1 shadow print:hidden">
                                                <ExternalLink className="w-3 h-3" />
                                                <span>Ampliar</span>
                                              </div>
                                            </a>
                                            <div className="p-2 print:p-1 bg-stone-50/90 border-t border-stone-200 flex items-center justify-between text-[11px] print:text-[8px]">
                                              <span className="truncate max-w-[220px] print:max-w-none font-mono text-[10px] print:text-[8px] text-stone-500">
                                                {ev.attachment}
                                              </span>
                                              <a
                                                href={resolvedUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="text-[#004538] font-semibold hover:underline inline-flex items-center gap-1 shrink-0 ml-2 text-xs print:hidden"
                                              >
                                                <ExternalLink className="w-3 h-3" />
                                                Ver original
                                              </a>
                                            </div>
                                          </div>
                                        )}

                                        {/* Anexo não imagem (PDF / arquivo) */}
                                        {!hasImg && ev.attachment && (
                                          <div className="p-3 print:p-1.5 rounded-lg border border-stone-200 bg-white flex items-center justify-between gap-2 shadow-2xs print:shadow-none">
                                            <div className="flex items-center gap-2 min-w-0">
                                              <FileText className="w-4 h-4 print:w-3 print:h-3 text-stone-500 shrink-0" />
                                              <span className="text-xs print:text-[9px] text-stone-700 truncate font-mono">
                                                {ev.attachment}
                                              </span>
                                            </div>
                                            {resolvedUrl && (
                                              <a
                                                href={resolvedUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="text-xs print:text-[9px] text-[#004538] font-semibold hover:underline inline-flex items-center gap-1 shrink-0 print:hidden"
                                              >
                                                <ExternalLink className="w-3 h-3" />
                                                Abrir anexo
                                              </a>
                                            )}
                                          </div>
                                        )}

                                        {/* Textos informativos da descoberta */}
                                        <div className="space-y-1.5 print:space-y-0.5 text-xs print:text-[9.5px] text-stone-700 pt-1 print:pt-0.5">
                                          {ev.personal_history && (
                                            <p className="leading-relaxed print:leading-tight whitespace-pre-wrap">
                                              <strong className="text-stone-900 font-semibold">
                                                Experiências:
                                              </strong>{' '}
                                              {ev.personal_history}
                                            </p>
                                          )}
                                          {ev.company_challenge && (
                                            <p className="leading-relaxed print:leading-tight">
                                              <strong className="text-stone-900 font-semibold">
                                                Desafio da obra:
                                              </strong>{' '}
                                              {ev.company_challenge}
                                            </p>
                                          )}
                                          {ev.personal_challenge && (
                                            <p className="leading-relaxed print:leading-tight">
                                              <strong className="text-stone-900 font-semibold">
                                                Desafio pessoal:
                                              </strong>{' '}
                                              {ev.personal_challenge}
                                            </p>
                                          )}
                                          {ev.indispensable && (
                                            <p className="leading-relaxed print:leading-tight">
                                              <strong className="text-stone-900 font-semibold">
                                                Indispensável:
                                              </strong>{' '}
                                              {ev.indispensable}
                                            </p>
                                          )}
                                          {ev.desires && (
                                            <p className="leading-relaxed print:leading-tight">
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
                      )
                    })()}
                  </section>
                )
              })}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* D. RECOMENDAÇÕES DO EDUCADOR                                              */}
        {/* ========================================================================= */}
        <section
          aria-label="Recomendações do Educador"
          className="pt-6 print:pt-3 border-t border-stone-200 space-y-3 print:space-y-2 break-inside-avoid print:block"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 print:w-5 print:h-5 rounded-lg bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-[#004538] shrink-0 print:border-none print:p-0">
                <GraduationCap className="w-4 h-4 print:w-3.5 print:h-3.5 text-[#004538]" />
              </div>
              <div>
                <h3 className="text-xs print:text-[10px] font-bold uppercase tracking-wider text-stone-900 flex items-center gap-2">
                  <span>Recomendações do Educador</span>
                  {isEducatorOrAdmin && (
                    <Badge
                      variant="outline"
                      className="print:hidden text-[10px] font-semibold text-stone-500 border-stone-200 bg-stone-50"
                    >
                      Exclusivo Educador & Gestão
                    </Badge>
                  )}
                </h3>
                <p className="text-[11px] text-stone-500 print:hidden">
                  {isClientView
                    ? 'Orientações pedagógicas, pontos de atenção e próximos passos sugeridos pelo seu educador.'
                    : 'Orientações de desenvolvimento contínuo, próximos passos sugeridos e percepções pedagógicas do educador.'}
                </p>
              </div>
            </div>

            {/* Controles de salvamento na tela (ocultos na impressão, visíveis apenas se educator/admin em tela de gestão) */}
            {isEducatorOrAdmin && (
              <div className="flex items-center gap-2 self-end sm:self-center print:hidden">
                {saveStatus === 'saved' && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200/80 transition-all">
                    <Check className="w-3.5 h-3.5" /> Salvo ✓
                  </span>
                )}
                {saveStatus === 'error' && (
                  <span className="text-xs font-medium text-red-600 bg-red-50 px-2 py-1 rounded-md">
                    Erro ao salvar
                  </span>
                )}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isSavingRecommendations || recommendations === initialRecommendations}
                  onClick={() => handleSaveRecommendations()}
                  className="h-8 text-xs gap-1.5 border-stone-300 hover:bg-stone-100"
                >
                  {isSavingRecommendations ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" /> Salvando...
                    </>
                  ) : (
                    <>
                      <Save className="w-3.5 h-3.5" /> Salvar
                    </>
                  )}
                </Button>
              </div>
            )}
          </div>

          {/* Versão Interativa na Tela (Textarea com autosave onBlur se educator/admin na visão do educador) */}
          {isEducatorOrAdmin ? (
            <div className="print:hidden space-y-1.5">
              <Textarea
                value={recommendations}
                onChange={(e) => {
                  setRecommendations(e.target.value)
                  if (saveStatus !== 'idle') setSaveStatus('idle')
                }}
                onBlur={() => {
                  if (recommendations !== initialRecommendations) {
                    handleSaveRecommendations(recommendations)
                  }
                }}
                rows={4}
                className="w-full text-xs sm:text-sm bg-white border-stone-300 focus-visible:ring-[#004538] focus-visible:border-[#004538] resize-y rounded-xl leading-relaxed placeholder:text-stone-400 p-3 shadow-2xs"
              />
              <div className="flex items-center justify-between text-[11px] text-stone-400 px-1">
                <span>Salvamento automático ao sair do campo (onBlur) ou pelo botão Salvar.</span>
                {recommendations && <span>{recommendations.length} caracteres</span>}
              </div>
            </div>
          ) : (
            <div className="print:hidden bg-stone-50/70 rounded-2xl p-4 sm:p-5 border border-stone-200/90 text-xs sm:text-sm text-stone-800 leading-relaxed whitespace-pre-wrap shadow-2xs">
              {recommendations && recommendations.trim().length > 0 ? (
                recommendations
              ) : (
                <span className="italic text-stone-400 text-xs">
                  Nenhuma recomendação registrada pelo educador até o momento.
                </span>
              )}
            </div>
          )}

          {/* Versão Impressa (Somente Leitura, estilizada compacta com break-inside: avoid) */}
          <div className="hidden print:block bg-stone-50/50 rounded-xl p-3 border border-stone-200/90 break-inside-avoid">
            {recommendations && recommendations.trim().length > 0 ? (
              <div className="text-[10px] text-stone-800 font-sans leading-relaxed whitespace-pre-wrap">
                {recommendations}
              </div>
            ) : (
              <p className="text-[9.5px] italic text-stone-400">
                Nenhuma recomendação registrada pelo educador até o momento.
              </p>
            )}
          </div>
        </section>

        {/* ========================================================================= */}
        {/* E. COMPROMISSOS DA JORNADA                                                */}
        {/* ========================================================================= */}
        {commitments.length > 0 && (
          <div className="pt-6 print:pt-3 border-t border-stone-200 space-y-3 print:space-y-2 break-inside-avoid">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 print:w-3.5 print:h-3.5 text-[#004538]" />
                <h3 className="text-xs print:text-[10px] font-bold uppercase tracking-wider text-stone-800">
                  Compromissos & Próximos Desafios da Jornada
                </h3>
              </div>
              <span className="text-xs print:text-[9px] text-stone-500 font-mono">
                {commitments.filter((c) => c.status === 'realizado').length} concluído(s) de{' '}
                {commitments.length}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 print:grid-cols-2 gap-3 print:gap-2">
              {commitments.map((c) => {
                const isCompleted = c.status === 'realizado'
                return (
                  <div
                    key={c.id}
                    className={`p-3 print:p-2 rounded-xl border flex items-start gap-2.5 print:gap-2 break-inside-avoid ${
                      isCompleted
                        ? 'bg-stone-50/60 border-stone-200 text-stone-600'
                        : 'bg-white border-stone-200 shadow-2xs print:shadow-none text-stone-900'
                    }`}
                  >
                    <div className="shrink-0 mt-0.5">
                      {isCompleted ? (
                        <CheckCircle2 className="w-4 h-4 print:w-3.5 print:h-3.5 text-[#004538]" />
                      ) : (
                        <Clock className="w-4 h-4 print:w-3.5 print:h-3.5 text-[#D76B00]" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0 space-y-1 print:space-y-0.5">
                      <div className="flex items-start justify-between gap-2">
                        <p
                          className={`font-semibold text-xs print:text-[10px] leading-snug ${
                            isCompleted ? 'line-through text-stone-500' : 'text-stone-900'
                          }`}
                        >
                          {c.description}
                        </p>
                        <Badge
                          variant="outline"
                          className={`shrink-0 text-[10px] print:text-[8px] font-semibold uppercase px-1.5 py-0.5 ${
                            isCompleted
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                              : 'border-amber-300 bg-amber-50 text-amber-800'
                          }`}
                        >
                          {c.status}
                        </Badge>
                      </div>
                      {c.result_expected && (
                        <p className="text-[11px] print:text-[9px] print:leading-tight text-stone-600">
                          <strong className="text-stone-700">Resultado esperado:</strong>{' '}
                          {c.result_expected}
                        </p>
                      )}
                      {c.deadline && (
                        <span className="text-[10px] print:text-[8px] text-stone-400 font-mono block">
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
        <div className="pt-4 print:pt-2 border-t border-stone-100 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] print:text-[9px] text-stone-400 break-inside-avoid">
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
