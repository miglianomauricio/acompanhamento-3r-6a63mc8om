import { MessageSquare, Lightbulb, TrendingUp } from 'lucide-react'
import type { ReportIndicators } from '@/services/reports'
import type { MergulhosReportData } from '@/services/content-access'

export interface ReportIndicatorsBarProps {
  indicators: ReportIndicators
  mergulhos?: MergulhosReportData | null
}

export function ReportIndicatorsBar({ indicators, mergulhos }: ReportIndicatorsBarProps) {
  // Mapeamento das 4 etiquetas exatas solicitadas: Podcast, Audiobook, Filmes, Livrete
  const deepenItems: Array<{
    key: 'podcast' | 'audiobook' | 'filmes' | 'livrete'
    label: string
    percentageStr: string
  }> = [
    { key: 'podcast', label: 'Podcast', percentageStr: '—' },
    { key: 'audiobook', label: 'Audiobook', percentageStr: '—' },
    { key: 'filmes', label: 'Filmes', percentageStr: '—' },
    { key: 'livrete', label: 'Livrete', percentageStr: '—' },
  ]

  if (mergulhos && mergulhos.metrics) {
    const metricsMap = new Map(mergulhos.metrics.map((m) => [m.key, m]))
    const podcastMetric = metricsMap.get('podcast')
    const audiobookMetric = metricsMap.get('audiobook')
    const filmeMetric = metricsMap.get('filme')
    const livreteMetric = metricsMap.get('livrete')

    deepenItems[0].percentageStr =
      podcastMetric && podcastMetric.totalAvailable > 0 && podcastMetric.percentage != null
        ? `${podcastMetric.percentage}%`
        : '—'

    deepenItems[1].percentageStr =
      audiobookMetric && audiobookMetric.totalAvailable > 0 && audiobookMetric.percentage != null
        ? `${audiobookMetric.percentage}%`
        : '—'

    deepenItems[2].percentageStr =
      filmeMetric && filmeMetric.totalAvailable > 0 && filmeMetric.percentage != null
        ? `${filmeMetric.percentage}%`
        : '—'

    deepenItems[3].percentageStr =
      livreteMetric && livreteMetric.totalAvailable > 0 && livreteMetric.percentage != null
        ? `${livreteMetric.percentage}%`
        : '—'
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 print:grid-cols-12 gap-2.5 print:gap-2 pt-1 break-inside-avoid">
      {/* 1. Conversas realizadas */}
      <div className="lg:col-span-2 print:col-span-2 bg-stone-50/90 rounded-xl border border-stone-200/80 p-2.5 print:p-2 flex items-center gap-2 print:gap-1.5 shadow-2xs break-inside-avoid">
        <div className="w-8 h-8 print:w-6 print:h-6 rounded-lg bg-white border border-stone-200/80 flex items-center justify-center text-stone-700 shrink-0 shadow-2xs">
          <MessageSquare className="w-4 h-4 print:w-3 print:h-3 text-[#004538]" />
        </div>
        <div className="min-w-0 flex-1">
          <span className="text-[10px] print:text-[8px] font-semibold text-stone-500 block leading-tight truncate print:whitespace-normal">
            Conversas
          </span>
          <span className="text-lg print:text-sm font-serif font-bold text-stone-900 block leading-tight mt-0.5">
            {indicators.conversations_count}
          </span>
        </div>
      </div>

      {/* 2. Descobertas registradas */}
      <div className="lg:col-span-2 print:col-span-2 bg-stone-50/90 rounded-xl border border-stone-200/80 p-2.5 print:p-2 flex items-center gap-2 print:gap-1.5 shadow-2xs break-inside-avoid">
        <div className="w-8 h-8 print:w-6 print:h-6 rounded-lg bg-white border border-stone-200/80 flex items-center justify-center text-stone-700 shrink-0 shadow-2xs">
          <Lightbulb className="w-4 h-4 print:w-3 print:h-3 text-[#D76B00]" />
        </div>
        <div className="min-w-0 flex-1">
          <span className="text-[10px] print:text-[8px] font-semibold text-stone-500 block leading-tight truncate print:whitespace-normal">
            Descobertas
          </span>
          <span className="text-lg print:text-sm font-serif font-bold text-stone-900 block leading-tight mt-0.5">
            {indicators.discoveries_count}
          </span>
        </div>
      </div>

      {/* 3. Progresso geral da jornada */}
      <div className="lg:col-span-3 print:col-span-3 bg-stone-50/90 rounded-xl border border-stone-200/80 p-2.5 print:p-2 flex items-center gap-2 print:gap-1.5 shadow-2xs break-inside-avoid">
        <div className="w-8 h-8 print:w-6 print:h-6 rounded-lg bg-white border border-stone-200/80 flex items-center justify-center text-stone-700 shrink-0 shadow-2xs">
          <TrendingUp className="w-4 h-4 print:w-3 print:h-3 text-[#004538]" />
        </div>
        <div className="min-w-0 flex-1">
          <span className="text-[10px] print:text-[8px] font-semibold text-stone-500 block leading-tight truncate print:whitespace-normal">
            Progresso geral
          </span>
          <div className="flex items-baseline gap-1 leading-tight mt-0.5 flex-wrap">
            <span className="text-lg print:text-sm font-serif font-bold text-[#004538] leading-none">
              {indicators.journey_average_score != null
                ? indicators.journey_average_score.toLocaleString('pt-BR', {
                    minimumFractionDigits: 1,
                    maximumFractionDigits: 1,
                  })
                : '—'}
            </span>
            <span className="text-[10px] print:text-[8px] text-stone-400 font-medium leading-none">
              /10
            </span>
            <span className="text-[9px] print:text-[7.5px] text-stone-400 truncate print:whitespace-nowrap leading-none">
              média
            </span>
          </div>
        </div>
      </div>

      {/* 4. Conteúdos acessados (Podcast, Audiobook, Filmes, Livrete) */}
      <div className="lg:col-span-5 print:col-span-5 bg-stone-50/90 rounded-xl border border-stone-200/80 p-2.5 print:p-1.5 flex flex-col justify-between shadow-2xs gap-1.5 print:gap-1 break-inside-avoid">
        <span className="text-[10px] print:text-[7.5px] font-semibold uppercase tracking-wider text-stone-500 block leading-tight truncate print:whitespace-normal">
          Conteúdos acessados
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-4 print:grid-cols-4 gap-1.5 print:gap-1">
          {deepenItems.map((item) => (
            <div
              key={item.key}
              className="bg-white rounded-lg border border-stone-200/90 px-2 py-1 print:px-1 print:py-0.5 flex items-center justify-between gap-1 shadow-2xs min-w-0"
            >
              <span className="text-[11px] print:text-[7.5px] font-medium text-stone-700 truncate print:text-ellipsis">
                {item.label}
              </span>
              <span className="text-[11px] print:text-[7.5px] font-bold font-mono text-[#004538] shrink-0">
                {item.percentageStr}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
