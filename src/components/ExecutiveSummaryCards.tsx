import {
  MessageSquare,
  Award,
  TrendingUp,
  CheckCircle2,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
} from 'lucide-react'

interface ExecutiveSummaryCardsProps {
  totalConversations: number
  currentIndex: number | null
  firstIndex: number | null
  completedCommitmentsCount: number
  totalCommitmentsCount: number
  isAltaPotencia?: boolean
}

export function ExecutiveSummaryCards({
  totalConversations,
  currentIndex,
  firstIndex,
  completedCommitmentsCount,
  totalCommitmentsCount,
  isAltaPotencia = false,
}: ExecutiveSummaryCardsProps) {
  // Score evolution calculation
  const hasEvolution = currentIndex != null && firstIndex != null
  const diff = hasEvolution ? Number((currentIndex - firstIndex).toFixed(1)) : 0

  return (
    <div className="w-full space-y-3 break-inside-avoid">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-metanoia-orange-500" />
          <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-stone-700">
            Resumo Executivo da Jornada
          </h3>
        </div>
        <span className="text-xs text-muted-foreground font-mono">Visão consolidada</span>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        {/* Card 1: Encontros Realizados */}
        <div className="bg-white rounded-2xl border border-stone-200/90 p-4 sm:p-5 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
              Encontros 3R
            </span>
            <div className="w-8 h-8 rounded-lg bg-metanoia-green-50 text-metanoia-green-700 flex items-center justify-center">
              <MessageSquare className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-serif font-bold text-stone-900">
                {totalConversations}
              </span>
              <span className="text-xs text-stone-500 font-medium">sessões</span>
            </div>
            <p className="text-[11px] text-stone-500 mt-1">
              Conversas de desenvolvimento registradas
            </p>
          </div>
        </div>

        {/* Card 2: Índice Atual */}
        <div className="bg-white rounded-2xl border border-stone-200/90 p-4 sm:p-5 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
              Índice Atual
            </span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-metanoia-orange-600 flex items-center justify-center">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span
                className={`text-2xl sm:text-3xl font-serif font-bold ${
                  currentIndex != null
                    ? isAltaPotencia
                      ? 'text-metanoia-green-700'
                      : 'text-metanoia-orange-600'
                    : 'text-stone-400'
                }`}
              >
                {currentIndex != null ? currentIndex : '—'}
              </span>
              <span className="text-xs text-stone-500 font-mono">/ 10</span>
            </div>
            <p className="text-[11px] text-stone-500 mt-1">
              {currentIndex != null
                ? 'Autopercepção de progresso mais recente'
                : 'Ainda sem registro de índice'}
            </p>
          </div>
        </div>

        {/* Card 3: Evolução de Pontos */}
        <div className="bg-white rounded-2xl border border-stone-200/90 p-4 sm:p-5 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
              Evolução
            </span>
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                diff > 0
                  ? 'bg-emerald-50 text-emerald-700'
                  : diff < 0
                    ? 'bg-rose-50 text-rose-700'
                    : 'bg-stone-100 text-stone-600'
              }`}
            >
              {diff > 0 ? (
                <ArrowUpRight className="w-4 h-4" />
              ) : diff < 0 ? (
                <ArrowDownRight className="w-4 h-4" />
              ) : (
                <Minus className="w-4 h-4" />
              )}
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span
                className={`text-2xl sm:text-3xl font-serif font-bold ${
                  diff > 0 ? 'text-emerald-700' : diff < 0 ? 'text-rose-700' : 'text-stone-700'
                }`}
              >
                {hasEvolution ? (diff > 0 ? `+${diff}` : diff) : '0'}
              </span>
              <span className="text-xs text-stone-500 font-medium">pontos</span>
            </div>
            <p className="text-[11px] text-stone-500 mt-1 truncate">
              {hasEvolution
                ? `${firstIndex}/10 (início) → ${currentIndex}/10`
                : 'Necessário 2 encontros com nota'}
            </p>
          </div>
        </div>

        {/* Card 4: Compromissos Concluídos */}
        <div className="bg-white rounded-2xl border border-stone-200/90 p-4 sm:p-5 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
              Compromissos
            </span>
            <div className="w-8 h-8 rounded-lg bg-metanoia-green-50 text-metanoia-green-700 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-serif font-bold text-metanoia-green-700">
                {completedCommitmentsCount}
              </span>
              <span className="text-xs text-stone-500 font-mono">
                / {totalCommitmentsCount} concluídos
              </span>
            </div>
            <p className="text-[11px] text-stone-500 mt-1">
              {totalCommitmentsCount > 0
                ? `${Math.round((completedCommitmentsCount / totalCommitmentsCount) * 100)}% de taxa de conclusão`
                : 'Nenhum plano de ação registrado'}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
