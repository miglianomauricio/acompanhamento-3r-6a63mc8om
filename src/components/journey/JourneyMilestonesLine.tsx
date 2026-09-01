import { CheckCircle2, Circle, Compass, Flag, Sparkles } from 'lucide-react'
import { ProgramName } from '@/components/ProgramName'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

interface JourneyMilestonesLineProps {
  programName?: string
  currentStage?: string
  completedCount?: number
  totalPlannedCount?: number
  nextDate?: string
  lastDate?: string
}

const JOURNEY_STAGES = [
  { key: 'consciencia', label: 'Consciência', desc: 'Descoberta & Revelação' },
  { key: 'escolha', label: 'Escolha', desc: 'Significação de novos caminhos' },
  { key: 'experimentacao', label: 'Experimentação', desc: 'Ações e práticas no dia a dia' },
  { key: 'realizacao', label: 'Realização', desc: 'Evidências concretas de mudança' },
  { key: 'impacto', label: 'Impacto', desc: 'Consolidação e expansão' },
]

export function JourneyMilestonesLine({
  programName = 'Metanoia',
  currentStage = 'experimentacao',
  completedCount = 0,
  totalPlannedCount = 6,
  nextDate,
  lastDate,
}: JourneyMilestonesLineProps) {
  const currentStageIndex = JOURNEY_STAGES.findIndex(
    (s) => s.key === currentStage || currentStage.includes(s.key),
  )
  const activeIndex = currentStageIndex >= 0 ? currentStageIndex : 2

  return (
    <Card className="bg-white border-stone-200/90 shadow-sm overflow-hidden">
      <CardContent className="p-6 sm:p-8 space-y-6">
        {/* Top Info */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-100">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Linha da Jornada
            </span>
            <h2 className="text-xl sm:text-2xl font-serif font-bold text-stone-900 mt-0.5 flex items-center gap-2">
              <ProgramName name={programName} />
            </h2>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <Badge
              variant="outline"
              className="bg-stone-50 border-stone-200 text-stone-700 py-1 px-2.5"
            >
              <span className="font-semibold text-primary mr-1">{completedCount}</span> conversas
              realizadas
            </Badge>
            {nextDate && (
              <Badge
                variant="outline"
                className="bg-metanoia-orange-50/70 border-metanoia-orange-200 text-metanoia-orange-950 py-1 px-2.5"
              >
                Próximo momento: <strong>{nextDate}</strong>
              </Badge>
            )}
          </div>
        </div>

        {/* Visual Milestone Line (Horizontal on Desktop, Vertical on Mobile) */}
        <div className="relative pt-2">
          {/* Desktop Stepper */}
          <div className="hidden md:flex items-center justify-between relative">
            {/* Connecting Line */}
            <div className="absolute left-0 top-1/2 -translate-y-1/2 w-full h-1 bg-stone-100 -z-0" />
            <div
              className="absolute left-0 top-1/2 -translate-y-1/2 h-1 bg-primary/40 -z-0 transition-all duration-700"
              style={{
                width: `${(activeIndex / (JOURNEY_STAGES.length - 1)) * 100}%`,
              }}
            />

            {JOURNEY_STAGES.map((stg, idx) => {
              const isPast = idx < activeIndex
              const isCurrent = idx === activeIndex
              const isFuture = idx > activeIndex

              return (
                <div
                  key={stg.key}
                  className="relative z-10 flex flex-col items-center text-center group"
                >
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 ${
                      isCurrent
                        ? 'bg-primary text-white ring-4 ring-primary/20 shadow-md scale-110'
                        : isPast
                          ? 'bg-primary/90 text-white'
                          : 'bg-white border-2 border-stone-200 text-stone-400'
                    }`}
                  >
                    {isPast ? (
                      <CheckCircle2 className="w-5 h-5" />
                    ) : isCurrent ? (
                      <Compass className="w-5 h-5 animate-pulse" />
                    ) : (
                      <Circle className="w-4 h-4 opacity-50" />
                    )}
                  </div>

                  <div className="mt-3 max-w-[120px]">
                    <p
                      className={`text-xs font-semibold leading-tight ${
                        isCurrent
                          ? 'text-primary font-bold'
                          : isPast
                            ? 'text-stone-800'
                            : 'text-stone-400'
                      }`}
                    >
                      {stg.label}
                    </p>
                    <p className="text-[10px] text-muted-foreground mt-0.5 line-clamp-1">
                      {stg.desc}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Mobile Stepper (Vertical) */}
          <div className="md:hidden space-y-4 relative pl-6 border-l-2 border-stone-200">
            {JOURNEY_STAGES.map((stg, idx) => {
              const isPast = idx < activeIndex
              const isCurrent = idx === activeIndex

              return (
                <div key={stg.key} className="relative flex items-start gap-3">
                  <div
                    className={`absolute -left-[31px] top-0 w-6 h-6 rounded-full flex items-center justify-center text-xs ${
                      isCurrent
                        ? 'bg-primary text-white ring-2 ring-primary/20'
                        : isPast
                          ? 'bg-primary text-white'
                          : 'bg-white border border-stone-300 text-stone-400'
                    }`}
                  >
                    {isPast ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : isCurrent ? (
                      <Compass className="w-3.5 h-3.5" />
                    ) : (
                      <span className="text-[10px]">{idx + 1}</span>
                    )}
                  </div>
                  <div>
                    <p
                      className={`text-sm font-semibold ${
                        isCurrent ? 'text-primary' : isPast ? 'text-stone-800' : 'text-stone-400'
                      }`}
                    >
                      {stg.label}{' '}
                      {isCurrent && (
                        <span className="text-xs font-normal text-primary">(Etapa Atual)</span>
                      )}
                    </p>
                    <p className="text-xs text-muted-foreground">{stg.desc}</p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
