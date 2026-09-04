import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { CheckCircle2, Briefcase, DollarSign, MessageSquare, Sparkles, Loader2 } from 'lucide-react'
import type { Participant3RMonthly, Monthly3RSummary } from '@/services/history-3r'
import { ParticipantAvatar } from '@/components/ParticipantAvatar'
import pb from '@/lib/pocketbase/client'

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

function filterValidMonths(months?: Monthly3RSummary[]): Monthly3RSummary[] {
  if (!months || !Array.isArray(months)) return []
  return months.filter((m) => {
    const hasRz = (m.realizacoes || []).some(hasRealItem)
    const hasRes = (m.resultados || []).some(hasRealItem)
    const hasRl = (m.regiao_de_lucro || []).some(hasRealItem)
    return hasRz || hasRes || hasRl
  })
}

interface Monthly3RStationProps {
  month: Monthly3RSummary
  index: number
}

function Monthly3RStation({ month, index }: Monthly3RStationProps) {
  const { month: monthLabel, year } = formatMonthBadge(month.key)
  // Alternar verde escuro (#004538) e laranja (#D76B00) exatamente como na referência
  const isEven = index % 2 === 0
  const badgeBg = isEven ? 'bg-[#004538]' : 'bg-[#D76B00]'

  const filteredRz = (month.realizacoes || []).filter(hasRealItem)
  const filteredRes = (month.resultados || []).filter(hasRealItem)
  const filteredRl = (month.regiao_de_lucro || []).filter(hasRealItem)

  const hasRz = filteredRz.length > 0
  const hasRes = filteredRes.length > 0
  const hasRl = filteredRl.length > 0

  // Se nenhum eixo existir, não gera estação
  if (!hasRz && !hasRes && !hasRl) return null

  return (
    <div className="relative flex flex-col md:flex-row items-start gap-4 sm:gap-6">
      {/* Coluna da Linha do tempo à esquerda: círculo grande + pill de conversa */}
      <div className="shrink-0 flex md:flex-col items-center gap-2 self-start z-10 w-full md:w-28">
        <div
          className={`w-[84px] h-[84px] sm:w-[92px] sm:h-[92px] rounded-full ${badgeBg} text-white flex flex-col items-center justify-center shadow-sm select-none shrink-0`}
        >
          <span className="font-serif font-bold text-base sm:text-lg tracking-wider uppercase leading-none">
            {monthLabel}
          </span>
          {year && (
            <span className="text-[11px] font-normal text-white/90 tracking-wider leading-none mt-1.5">
              {year}
            </span>
          )}
        </div>

        {month.conversations_count > 0 && (
          <div className="flex items-center gap-1.5 text-[11px] text-stone-600 bg-white px-2.5 py-1 rounded-full border border-stone-200/90 shadow-2xs shrink-0 mt-1">
            <MessageSquare className="w-3.5 h-3.5 text-stone-400 shrink-0" />
            <span className="whitespace-nowrap font-medium">
              {month.conversations_count}{' '}
              {month.conversations_count === 1 ? 'conversa' : 'conversas'}
            </span>
          </div>
        )}
      </div>

      {/* Card claro grande à direita contendo as 3 caixas empilhadas verticalmente */}
      <div className="flex-1 w-full bg-white rounded-2xl border border-stone-200/80 p-4 sm:p-5 shadow-2xs space-y-3.5">
        {/* Caixa 1 (Acima): REALIZAÇÕES (3R) */}
        {hasRz && (
          <div className="bg-white rounded-xl p-4 sm:p-5 border border-stone-200/80 shadow-2xs space-y-2.5">
            <div className="flex items-center gap-2 text-[#004538] font-bold text-xs uppercase tracking-wider">
              <span className="w-2 h-2 rounded-full bg-[#004538] shrink-0" />
              <CheckCircle2 className="w-4 h-4 text-[#004538] shrink-0" />
              <span className="text-[12px] font-bold tracking-tight">REALIZAÇÕES (3R)</span>
            </div>
            <ul className="space-y-1.5 text-xs sm:text-[13px] text-stone-700 leading-relaxed">
              {filteredRz.map((bullet, bIdx) => (
                <li key={bIdx} className="flex items-start gap-2">
                  <span className="text-stone-400 text-sm leading-none mt-0.5 select-none">•</span>
                  <span className="leading-snug">{bullet}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Caixa 2 (No Meio): RESULTADOS (3R) */}
        {hasRes && (
          <div className="bg-white rounded-xl p-4 sm:p-5 border border-stone-200/80 shadow-2xs space-y-2.5">
            <div className="flex items-center gap-2 text-[#004538] font-bold text-xs uppercase tracking-wider">
              <span className="w-2 h-2 rounded-full bg-[#004538] shrink-0" />
              <Briefcase className="w-4 h-4 text-[#004538] shrink-0" />
              <span className="text-[12px] font-bold tracking-tight">RESULTADOS (3R)</span>
            </div>
            <ul className="space-y-1.5 text-xs sm:text-[13px] text-stone-700 leading-relaxed">
              {filteredRes.map((bullet, bIdx) => (
                <li key={bIdx} className="flex items-start gap-2">
                  <span className="text-stone-400 text-sm leading-none mt-0.5 select-none">•</span>
                  <span className="leading-snug">{bullet}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Caixa 3 (Abaixo): REGIÃO DE LUCRO (3R) */}
        {hasRl && (
          <div className="bg-white rounded-xl p-4 sm:p-5 border border-stone-200/80 shadow-2xs space-y-2.5">
            <div className="flex items-center gap-2 text-[#D76B00] font-bold text-xs uppercase tracking-wider">
              <span className="w-2 h-2 rounded-full bg-[#D76B00] shrink-0" />
              <DollarSign className="w-4 h-4 text-[#D76B00] shrink-0" />
              <span className="text-[12px] font-bold tracking-tight">REGIÃO DE LUCRO (3R)</span>
            </div>
            <ul className="space-y-1.5 text-xs sm:text-[13px] text-stone-700 leading-relaxed">
              {filteredRl.map((bullet, bIdx) => (
                <li key={bIdx} className="flex items-start gap-2">
                  <span className="text-stone-400 text-sm leading-none mt-0.5 select-none">•</span>
                  <span className="leading-snug">{bullet}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  )
}

interface Monthly3RSectionProps {
  participants?: Participant3RMonthly[]
  months?: Monthly3RSummary[]
  loading?: boolean
}

export function Monthly3RSection({ participants, months, loading }: Monthly3RSectionProps) {
  if (loading) {
    return (
      <div className="bg-white rounded-3xl border border-stone-200/90 shadow-2xs p-8 text-center space-y-3">
        <Loader2 className="w-6 h-6 animate-spin text-primary mx-auto" />
        <p className="text-xs text-stone-500 font-medium">
          Consolidando 3Rs mensais por participante (Realizações, Resultados e Região de Lucro)...
        </p>
      </div>
    )
  }

  // Montar lista de participantes com meses válidos
  let validParticipants: Participant3RMonthly[] = []

  if (participants && participants.length > 0) {
    validParticipants = participants
      .map((p) => ({
        ...p,
        months: filterValidMonths(p.months),
      }))
      .filter((p) => p.months.length > 0)
  } else if (months && months.length > 0) {
    // Fallback se vier apenas a lista flat de meses
    const valid = filterValidMonths(months)
    if (valid.length > 0) {
      validParticipants = [
        {
          id: 'consolidado',
          name: 'Consolidação do Programa',
          months: valid,
        },
      ]
    }
  }

  // Se nenhum participante possuir meses válidos com dados 3R reais, não renderizar a seção
  if (validParticipants.length === 0) {
    return null
  }

  const totalStations = validParticipants.reduce((acc, p) => acc + p.months.length, 0)

  return (
    <section className="bg-white rounded-3xl border border-stone-200/90 shadow-2xs p-6 sm:p-8 space-y-8">
      {/* Header da Seção */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-100 pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#004538]" />
            <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#004538]">
              METODOLOGIA 3R • CONSOLIDAÇÃO POR PARTICIPANTE
            </span>
          </div>
          <h2 className="text-2xl font-serif font-bold text-stone-900 tracking-tight">
            3Rs consolidados por mês
          </h2>
          <p className="text-xs sm:text-sm text-stone-600">
            Linha do tempo mensal com 3 caixas empilhadas (Realizações, Resultados e Região de
            Lucro) por participante.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-stone-600 bg-stone-50 px-3.5 py-1.5 rounded-full border border-stone-200/80 self-start sm:self-auto shadow-2xs">
          <Sparkles className="w-3.5 h-3.5 text-[#D76B00]" />
          <span>
            {validParticipants.length}{' '}
            {validParticipants.length === 1 ? 'participante' : 'participantes'} • {totalStations}{' '}
            {totalStations === 1 ? 'mês com registro' : 'meses com registros'}
          </span>
        </div>
      </div>{' '}
      {/* Linhas do Tempo por Participante */}
      <div className="space-y-12">
        {validParticipants.map((p, pIdx) => {
          const avatarUrl = p.avatar ? pb.files.getUrl(p, p.avatar) : null

          return (
            <div
              key={p.id}
              className={`space-y-6 ${
                pIdx > 0 ? 'pt-10 border-t border-dashed border-stone-300' : ''
              }`}
            >
              {/* Cabeçalho do participante em card claro: avatar circular, nome em negrito grande, cargo • empresa, badge pill à direita */}
              <div className="flex items-center justify-between gap-4 bg-[#fbfbfb] p-4 sm:p-5 rounded-2xl border border-stone-200/80 shadow-2xs">
                <div className="flex items-center gap-3.5 min-w-0">
                  <ParticipantAvatar
                    name={p.name}
                    avatarUrl={avatarUrl}
                    size="md"
                    className="w-12 h-12 text-base font-bold shadow-2xs"
                  />
                  <div className="min-w-0 space-y-0.5">
                    <h3 className="font-sans font-bold text-lg sm:text-xl text-stone-900 truncate tracking-tight">
                      {p.name}
                    </h3>
                    {(p.role || p.company) && (
                      <p className="text-xs sm:text-sm text-stone-500 truncate">
                        {p.role}
                        {p.role && p.company && ' • '}
                        {p.company}
                      </p>
                    )}
                  </div>
                </div>

                {/* Badge pill com bolinha verde + contagem de meses */}
                <div className="shrink-0 flex items-center gap-2 text-xs text-stone-700 font-medium bg-white px-3.5 py-1.5 rounded-full border border-stone-200/90 shadow-2xs">
                  <span className="w-2 h-2 rounded-full bg-[#004538]" />
                  <span>
                    {p.months.length} {p.months.length === 1 ? 'mês' : 'meses'}
                  </span>
                </div>
              </div>

              {/* Linha do Tempo Mensal Vertical do Participante */}
              <div className="relative pt-2">
                {/* Linha vertical cinza conectando as estações */}
                {p.months.length > 1 && (
                  <div
                    className="absolute left-[41px] sm:left-[45px] top-12 bottom-12 w-[2px] bg-stone-200 pointer-events-none hidden md:block"
                    aria-hidden="true"
                  />
                )}

                <div className="space-y-10 sm:space-y-12">
                  {p.months.map((month, mIndex) => (
                    <Monthly3RStation key={month.key} month={month} index={mIndex} />
                  ))}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
