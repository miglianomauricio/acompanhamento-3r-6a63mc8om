import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { CheckCircle2, Briefcase, DollarSign, MessageSquare, Sparkles, Loader2 } from 'lucide-react'
import type { Monthly3RSummary } from '@/services/history-3r'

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

function hasRealItem(text?: string | null): boolean {
  if (!text) return false
  const clean = text.trim()
  return (
    clean.length > 0 && clean !== 'Não identificado neste período.' && clean !== 'Não informado'
  )
}

interface Monthly3RSectionProps {
  months: Monthly3RSummary[]
  loading?: boolean
}

export function Monthly3RSection({ months, loading }: Monthly3RSectionProps) {
  // Filtrar apenas meses que possuam ao menos 1 dos 3Rs com conteúdo real
  const validMonths = (months || []).filter((m) => {
    const hasRz = (m.realizacoes || []).some(hasRealItem)
    const hasRes = (m.resultados || []).some(hasRealItem)
    const hasRl = (m.regiao_de_lucro || []).some(hasRealItem)
    return hasRz || hasRes || hasRl
  })

  if (loading) {
    return (
      <div className="bg-white rounded-3xl border border-stone-200/90 shadow-2xs p-8 text-center space-y-3">
        <Loader2 className="w-6 h-6 animate-spin text-primary mx-auto" />
        <p className="text-xs text-stone-500 font-medium">
          Consolidando 3Rs mensais (Realizações, Resultados e Região de Lucro)...
        </p>
      </div>
    )
  }

  // Se nenhum mês possuir dados 3R, não renderizar a seção
  if (validMonths.length === 0) {
    return null
  }

  return (
    <section className="bg-white rounded-3xl border border-stone-200/90 shadow-2xs p-6 sm:p-8 space-y-8">
      {/* Header da Seção */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-100 pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#004538]" />
            <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#004538]">
              METODOLOGIA 3R • CONSOLIDAÇÃO MENSAL
            </span>
          </div>
          <h2 className="text-2xl font-serif font-bold text-stone-900 tracking-tight">
            3Rs consolidados por mês
          </h2>
          <p className="text-xs sm:text-sm text-stone-600">
            Síntese estruturada de Realizações, Resultados e Região de Lucro em bullets evolutivos.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-stone-500 bg-stone-50 px-3 py-1.5 rounded-full border border-stone-200/80 self-start sm:self-auto shadow-2xs">
          <Sparkles className="w-3.5 h-3.5 text-[#D76B00]" />
          <span>
            {validMonths.length}{' '}
            {validMonths.length === 1 ? 'mês com registro' : 'meses com registros'}
          </span>
        </div>
      </div>

      {/* Linha do Tempo Mensal Vertical */}
      <div className="relative pt-2">
        {/* Linha vertical contínua conectando os meses (#3 visual: ordem cronológica mais antigo -> mais recente) */}
        <div
          className="absolute left-[39px] sm:left-[43px] top-6 bottom-6 w-0.5 bg-stone-300 pointer-events-none hidden md:block"
          aria-hidden="true"
        />

        <div className="space-y-10 sm:space-y-12">
          {validMonths.map((m, index) => {
            const { month, year } = formatMonthBadge(m.key)
            // #3 Visual: badge/círculo do mês alternando verde escuro (#004538) e laranja (#D76B00)
            const isEven = index % 2 === 0
            const badgeBg = isEven ? 'bg-[#004538]' : 'bg-[#D76B00]'

            const filteredRz = (m.realizacoes || []).filter(hasRealItem)
            const filteredRes = (m.resultados || []).filter(hasRealItem)
            const filteredRl = (m.regiao_de_lucro || []).filter(hasRealItem)

            const hasRz = filteredRz.length > 0
            const hasRes = filteredRes.length > 0
            const hasRl = filteredRl.length > 0

            // Contar quantos cards existem para ajustar a grade de colunas
            const cardsCount = (hasRz ? 1 : 0) + (hasRes ? 1 : 0) + (hasRl ? 1 : 0)
            const gridColsClass =
              cardsCount === 3
                ? 'grid grid-cols-1 md:grid-cols-3 gap-3.5'
                : cardsCount === 2
                  ? 'grid grid-cols-1 md:grid-cols-2 gap-3.5'
                  : 'grid grid-cols-1 gap-3.5'

            return (
              <div
                key={m.key}
                className="relative flex flex-col md:flex-row items-start gap-5 sm:gap-8"
              >
                {/* Badge do Mês na Linha do Tempo */}
                <div className="shrink-0 flex md:flex-col items-center gap-2 self-start z-10 w-full md:w-24">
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

                  {m.conversations_count > 0 && (
                    <div className="flex items-center gap-1 text-[11px] font-semibold text-stone-600 bg-white px-2.5 py-0.5 rounded-full border border-stone-200/80 shadow-2xs">
                      <MessageSquare className="w-3 h-3 text-stone-400" />
                      <span>
                        {m.conversations_count}{' '}
                        {m.conversations_count === 1 ? 'conversa' : 'conversas'}
                      </span>
                    </div>
                  )}
                </div>

                {/* Bloco de Cards dos 3Rs: APENAS Realizações, Resultados e Região de Lucro */}
                <div className="flex-1 w-full bg-stone-50/50 rounded-2xl border border-stone-200/80 p-4 sm:p-5 shadow-2xs space-y-3">
                  <div className={gridColsClass}>
                    {/* Card 1: Realizações (3R) */}
                    {hasRz && (
                      <div className="bg-white rounded-xl p-4 border border-stone-200/90 shadow-2xs space-y-2.5 flex flex-col justify-start">
                        <div className="flex items-center gap-1.5 text-stone-900 font-bold text-xs pb-1 border-b border-stone-100">
                          <CheckCircle2 className="w-4 h-4 text-[#004538] shrink-0" />
                          <span className="tracking-tight">Realizações (3R)</span>
                        </div>
                        <ul className="space-y-1.5 text-xs text-stone-700 leading-relaxed">
                          {filteredRz.map((bullet, bIdx) => (
                            <li key={bIdx} className="flex items-start gap-2">
                              <span className="text-[#004538] font-bold text-sm leading-none mt-0.5">
                                •
                              </span>
                              <span className="leading-snug">{bullet}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Card 2: Resultados (3R) */}
                    {hasRes && (
                      <div className="bg-white rounded-xl p-4 border border-stone-200/90 shadow-2xs space-y-2.5 flex flex-col justify-start">
                        <div className="flex items-center gap-1.5 text-stone-900 font-bold text-xs pb-1 border-b border-stone-100">
                          <Briefcase className="w-4 h-4 text-[#004538] shrink-0" />
                          <span className="tracking-tight">Resultados (3R)</span>
                        </div>
                        <ul className="space-y-1.5 text-xs text-stone-700 leading-relaxed">
                          {filteredRes.map((bullet, bIdx) => (
                            <li key={bIdx} className="flex items-start gap-2">
                              <span className="text-[#004538] font-bold text-sm leading-none mt-0.5">
                                •
                              </span>
                              <span className="leading-snug">{bullet}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Card 3: Região de Lucro (3R) */}
                    {hasRl && (
                      <div className="bg-white rounded-xl p-4 border border-stone-200/90 shadow-2xs space-y-2.5 flex flex-col justify-start">
                        <div className="flex items-center gap-1.5 text-stone-900 font-bold text-xs pb-1 border-b border-stone-100">
                          <DollarSign className="w-4 h-4 text-[#D76B00] shrink-0" />
                          <span className="tracking-tight">Região de Lucro (3R)</span>
                        </div>
                        <ul className="space-y-1.5 text-xs text-stone-700 leading-relaxed">
                          {filteredRl.map((bullet, bIdx) => (
                            <li key={bIdx} className="flex items-start gap-2">
                              <span className="text-[#D76B00] font-bold text-sm leading-none mt-0.5">
                                •
                              </span>
                              <span className="leading-snug">{bullet}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
