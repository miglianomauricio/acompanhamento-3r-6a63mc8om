import { Sparkles, Lightbulb, Wrench, CheckCircle2, TrendingUp, Award, Compass } from 'lucide-react'

export interface JourneyStageItem {
  key: string
  label: string
  subtitle: string
  icon: typeof Sparkles
  description: string
}

export const JOURNEY_7_STAGES: JourneyStageItem[] = [
  {
    key: 'consciencia',
    label: 'Consciência',
    subtitle: 'Revelação',
    icon: Sparkles,
    description: 'Tomada de consciência e percepção do contexto',
  },
  {
    key: 'escolha',
    label: 'Escolha',
    subtitle: 'Significado',
    icon: Lightbulb,
    description: 'Definição de intenção e caminhos de valor',
  },
  {
    key: 'experimentacao',
    label: 'Experimentação',
    subtitle: 'Prática',
    icon: Wrench,
    description: 'Testes de novas posturas e iniciativas',
  },
  {
    key: 'realizacao',
    label: 'Realização',
    subtitle: 'Conquista',
    icon: CheckCircle2,
    description: 'Ações concretas executadas no dia a dia',
  },
  {
    key: 'impacto',
    label: 'Impacto',
    subtitle: 'Resultado',
    icon: TrendingUp,
    description: 'Efeitos no negócio, equipe e liderança',
  },
  {
    key: 'evidencia',
    label: 'Evidência',
    subtitle: 'Constatação',
    icon: Award,
    description: 'Fatos e métricas que comprovam a mudança',
  },
  {
    key: 'expansao',
    label: 'Expansão',
    subtitle: 'Multiplicação',
    icon: Compass,
    description: 'Cultura enraizada e desdobramento contínuo',
  },
]

interface JourneyVisualMapProps {
  currentStage?: string
  className?: string
}

export function JourneyVisualMap({
  currentStage = 'experimentacao',
  className = '',
}: JourneyVisualMapProps) {
  // Normalize stage key
  const normalizedKey = (currentStage || '').toLowerCase().trim()
  const activeIndex = JOURNEY_7_STAGES.findIndex((s) => {
    if (s.key === normalizedKey) return true
    if (normalizedKey.includes(s.key)) return true
    if (s.key.includes(normalizedKey) && normalizedKey.length > 3) return true
    return false
  })

  // If not found, default to 2 (Experimentação) or 0
  const currentIndex = activeIndex >= 0 ? activeIndex : 2

  return (
    <div
      className={`w-full bg-white rounded-2xl border border-stone-200 p-5 sm:p-6 shadow-2xs print:shadow-none break-inside-avoid ${className}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-stone-100 mb-6">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-metanoia-orange-700">
            Trilha de Desenvolvimento Metanoia
          </span>
          <h3 className="text-lg font-serif font-bold text-stone-900 mt-0.5">
            Mapa Visual dos Estágios da Jornada
          </h3>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <span className="text-xs text-stone-500">Estágio Atual:</span>
          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-metanoia-green-50 text-metanoia-green-800 border border-metanoia-green-300 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-metanoia-green-600 animate-pulse print:animate-none" />
            {JOURNEY_7_STAGES[currentIndex]?.label || 'Em Desenvolvimento'}
          </span>
        </div>
      </div>

      {/* Desktop / Print horizontal timeline */}
      <div className="hidden md:block">
        <div className="relative pt-4 pb-2">
          {/* Background Connecting Line */}
          <div className="absolute left-6 right-6 top-[34px] h-1 bg-stone-100 -z-0 rounded-full" />
          {/* Active progress fill */}
          <div
            className="absolute left-6 top-[34px] h-1 bg-gradient-to-r from-metanoia-green-600 via-metanoia-green-500 to-metanoia-orange-500 -z-0 rounded-full transition-all duration-700 print:transition-none"
            style={{
              width: `calc(${(currentIndex / (JOURNEY_7_STAGES.length - 1)) * 100}% - ${currentIndex === 0 ? 0 : 24}px)`,
            }}
          />

          <div className="grid grid-cols-7 gap-2 relative z-10">
            {JOURNEY_7_STAGES.map((stage, idx) => {
              const isPast = idx < currentIndex
              const isCurrent = idx === currentIndex
              const isFuture = idx > currentIndex
              const Icon = stage.icon

              return (
                <div key={stage.key} className="flex flex-col items-center text-center group">
                  {/* Circle Node */}
                  <div
                    className={`w-11 h-11 rounded-full flex items-center justify-center transition-all duration-300 ${
                      isCurrent
                        ? 'bg-gradient-to-br from-metanoia-green-600 to-metanoia-green-800 text-white ring-4 ring-metanoia-green-200/80 shadow-md scale-110'
                        : isPast
                          ? 'bg-metanoia-green-600 text-white shadow-2xs'
                          : 'bg-stone-50 border-2 border-stone-200 text-stone-400'
                    }`}
                  >
                    <Icon className={`w-5 h-5 ${isCurrent ? 'animate-bounce-subtle' : ''}`} />
                  </div>

                  {/* Stage Label */}
                  <div className="mt-3 space-y-0.5 max-w-[110px]">
                    <div className="flex items-center justify-center gap-1">
                      <span className="text-[10px] font-mono font-semibold text-stone-400">
                        {idx + 1}.
                      </span>
                      <p
                        className={`text-xs font-bold leading-tight truncate ${
                          isCurrent
                            ? 'text-metanoia-green-800 underline decoration-metanoia-orange-400 decoration-2 underline-offset-2'
                            : isPast
                              ? 'text-stone-800'
                              : 'text-stone-400'
                        }`}
                        title={stage.label}
                      >
                        {stage.label}
                      </p>
                    </div>
                    <span
                      className={`text-[10px] uppercase tracking-wider block font-semibold ${
                        isCurrent
                          ? 'text-metanoia-orange-700 font-bold'
                          : isPast
                            ? 'text-stone-500'
                            : 'text-stone-400'
                      }`}
                    >
                      {stage.subtitle}
                    </span>
                    <p className="text-[9px] text-stone-500 line-clamp-2 leading-tight mt-0.5">
                      {stage.description}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Mobile vertical timeline */}
      <div className="md:hidden space-y-3 relative pl-6 border-l-2 border-stone-200 ml-2">
        {JOURNEY_7_STAGES.map((stage, idx) => {
          const isPast = idx < currentIndex
          const isCurrent = idx === currentIndex
          const Icon = stage.icon

          return (
            <div key={stage.key} className="relative flex items-start gap-3 py-1">
              {/* Node Indicator */}
              <div
                className={`absolute -left-[31px] top-1 w-6 h-6 rounded-full flex items-center justify-center text-xs ${
                  isCurrent
                    ? 'bg-metanoia-green-600 text-white ring-2 ring-metanoia-green-200 shadow-xs'
                    : isPast
                      ? 'bg-metanoia-green-600 text-white'
                      : 'bg-stone-50 border border-stone-300 text-stone-400'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
              </div>

              <div className="flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`text-sm font-bold ${
                      isCurrent
                        ? 'text-metanoia-green-800'
                        : isPast
                          ? 'text-stone-800'
                          : 'text-stone-400'
                    }`}
                  >
                    {idx + 1}. {stage.label}
                  </span>
                  <span className="text-[11px] font-medium text-stone-500">({stage.subtitle})</span>
                  {isCurrent && (
                    <span className="text-[10px] font-bold px-2 py-0.5 bg-metanoia-orange-100 text-metanoia-orange-800 rounded-full">
                      Estágio Atual
                    </span>
                  )}
                </div>
                <p className="text-xs text-stone-500 mt-0.5">{stage.description}</p>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
