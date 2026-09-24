import { useEffect, useState } from 'react'
import pb from '@/lib/pocketbase/client'
import { BookOpen, CheckCircle, Eye, Activity } from 'lucide-react'
import { formatRelativeActivity } from '@/lib/activity-utils'

export interface ParticipantMetrics {
  totalProvided: number
  accessRate: number // % (0 a 100)
  totalAccesses: number
  last30DaysAccesses: number
  lastActiveAt: string | null
}

export interface ParticipantEngagementCardsProps {
  participantId: string
  /**
   * Data de última atividade já conhecida no registro do participante (opcional, para agilizar render inicial ou fallback)
   */
  initialLastActiveAt?: string | null
  className?: string
}

export function ParticipantEngagementCards({
  participantId,
  initialLastActiveAt = null,
  className = '',
}: ParticipantEngagementCardsProps) {
  const [loading, setLoading] = useState(true)
  const [metrics, setMetrics] = useState<ParticipantMetrics>({
    totalProvided: 0,
    accessRate: 0,
    totalAccesses: 0,
    last30DaysAccesses: 0,
    lastActiveAt: initialLastActiveAt ?? null,
  })

  useEffect(() => {
    let cancelled = false

    async function loadMetrics() {
      if (!participantId) return

      setLoading(true)
      try {
        const [providedRecords, accessRecords, participantRecord] = await Promise.all([
          // 1. Vínculos do participante em participant_deepen_contents
          pb
            .collection('participant_deepen_contents')
            .getFullList({
              filter: `participant_id = "${participantId}"`,
              fields: 'id,participant_id,content_id,created',
            })
            .catch(() => []),
          // 2. Registros de acesso do participante em content_access
          pb
            .collection('content_access')
            .getFullList({
              filter: `participant_id = "${participantId}"`,
              fields: 'id,participant_id,content_id,accessed_at,created',
            })
            .catch(() => []),
          // 3. Obter last_active_at mais recente do participante
          pb
            .collection('participants')
            .getOne(participantId, {
              fields: 'id,last_active_at',
            })
            .catch(() => null),
        ])

        if (cancelled) return

        // 1. Total de conteúdos disponibilizados
        const totalProvided = providedRecords.length

        // IDs dos conteúdos acessados pelo participante
        const accessedContentIds = new Set<string>()
        const thirtyDaysAgo = new Date()
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)
        const thirtyDaysAgoMs = thirtyDaysAgo.getTime()

        let last30DaysCount = 0

        accessRecords.forEach((acc: any) => {
          if (acc.content_id) {
            accessedContentIds.add(acc.content_id)
          }

          const rawDate = acc.accessed_at || acc.created
          const dateMs = rawDate ? new Date(rawDate).getTime() : 0
          if (dateMs >= thirtyDaysAgoMs) {
            last30DaysCount++
          }
        })

        // 2. Taxa de acesso: % dos conteúdos disponibilizados que possuem ao menos 1 registro em content_access
        let accessedProvidedCount = 0
        providedRecords.forEach((p: any) => {
          if (p.content_id && accessedContentIds.has(p.content_id)) {
            accessedProvidedCount++
          }
        })

        const accessRate =
          totalProvided > 0 ? Math.round((accessedProvidedCount / totalProvided) * 100) : 0

        // 3. Acessos totais
        const totalAccesses = accessRecords.length

        // 4. Última atividade
        const resolvedLastActiveAt =
          participantRecord?.last_active_at ?? initialLastActiveAt ?? null

        setMetrics({
          totalProvided,
          accessRate,
          totalAccesses,
          last30DaysAccesses: last30DaysCount,
          lastActiveAt: resolvedLastActiveAt,
        })
      } catch (err) {
        console.error('Erro ao calcular indicadores do participante:', err)
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadMetrics()

    return () => {
      cancelled = true
    }
  }, [participantId, initialLastActiveAt])

  const relativeActivityText = metrics.lastActiveAt
    ? formatRelativeActivity(metrics.lastActiveAt)
    : null

  return (
    <div className={`space-y-3 break-inside-avoid ${className}`}>
      {/* 4 Cartões de Indicadores de Engajamento */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Conteúdos disponibilizados */}
        <div className="bg-white rounded-3xl border border-stone-200/90 shadow-2xs p-5 sm:p-6 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
              Conteúdos disponibilizados
            </span>
            <div className="w-9 h-9 rounded-full bg-stone-100 text-stone-700 flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl sm:text-4xl font-serif font-bold text-stone-900">
                {loading ? '—' : metrics.totalProvided}
              </span>
              <span className="text-xs text-stone-500 font-medium">recomendações</span>
            </div>
            <p className="text-xs text-stone-500 mt-1">
              {metrics.totalProvided === 0 && !loading
                ? 'Nenhum conteúdo disponibilizado ainda.'
                : 'Vínculos recomendados pelo educador'}
            </p>
          </div>
        </div>

        {/* Card 2: Taxa de acesso */}
        <div className="bg-white rounded-3xl border border-stone-200/90 shadow-2xs p-5 sm:p-6 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
              Taxa de acesso
            </span>
            <div className="w-9 h-9 rounded-full bg-emerald-50 text-[#004538] flex items-center justify-center shrink-0">
              <CheckCircle className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl sm:text-4xl font-serif font-bold text-[#004538]">
                {loading ? '—' : `${metrics.accessRate}%`}
              </span>
            </div>
            <p className="text-xs text-[#004538]/80 mt-1">
              Dos conteúdos disponibilizados tiveram acessos
            </p>
          </div>
        </div>

        {/* Card 3: Acessos totais */}
        <div className="bg-white rounded-3xl border border-stone-200/90 shadow-2xs p-5 sm:p-6 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
              Acessos totais
            </span>
            <div className="w-9 h-9 rounded-full bg-sky-50 text-sky-700 flex items-center justify-center shrink-0">
              <Eye className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl sm:text-4xl font-serif font-bold text-stone-900">
                {loading ? '—' : metrics.totalAccesses}
              </span>
              <span className="text-xs text-stone-500 font-medium">registros</span>
            </div>
            <p className="text-xs text-stone-500 mt-1">
              <strong className="text-sky-800 font-semibold">{metrics.last30DaysAccesses}</strong>{' '}
              nos últimos 30 dias
            </p>
          </div>
        </div>

        {/* Card 4: Última atividade */}
        <div className="bg-white rounded-3xl border border-stone-200/90 shadow-2xs p-5 sm:p-6 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
              Última atividade
            </span>
            <div className="w-9 h-9 rounded-full bg-emerald-50 text-[#004538] flex items-center justify-center shrink-0">
              <Activity className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-serif font-bold text-stone-900 truncate">
                {loading ? '—' : (relativeActivityText ?? 'Sem registro')}
              </span>
            </div>
            <p className="text-xs text-stone-500 mt-1">
              {relativeActivityText
                ? 'Último acesso ou interação na plataforma'
                : 'Nenhuma atividade registrada ainda'}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
