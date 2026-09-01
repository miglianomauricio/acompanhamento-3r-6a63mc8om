import { Link } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ProgramName } from '@/components/ProgramName'
import { isMetanoiaProgram, isAltaPotenciaProgram } from '@/lib/program-utils'
import { AltaPotenciaSpeedometer } from '@/components/AltaPotenciaSpeedometer'
import { ArrowUpRight, TrendingUp, Users, Info, Gauge } from 'lucide-react'

export interface ProgramData {
  id: string
  name: string
  description?: string
}

export interface ParticipantData {
  id: string
  name: string
  company?: string
  program_id?: string
}

export interface ConversationData {
  id: string
  participant_id: string
  self_perception_index?: number | null
  date?: string
  expand?: {
    participant_id?: {
      id: string
      name: string
      company?: string
    }
  }
}

interface ProgramPerceptionBarsProps {
  programs: ProgramData[]
  participants: ParticipantData[]
  conversations: ConversationData[]
  loading?: boolean
}

interface ParticipantScore {
  id: string
  name: string
  score: number
  date?: string
}

interface ProgramStats {
  program: ProgramData
  participantCount: number
  hasData: boolean
  best: number | null
  bestParticipant: string | null
  bestParticipantsAll: string[]
  average: number | null
  worst: number | null
  worstParticipant: string | null
  worstParticipantsAll: string[]
  totalEvaluatedConversations: number
}

export function ProgramPerceptionBars({
  programs,
  participants,
  conversations,
  loading = false,
}: ProgramPerceptionBarsProps) {
  // Filter metanoia programs (consistent with existing app patterns)
  const targetPrograms = programs.filter((p) => isMetanoiaProgram(p.name))

  // Map participant id to participant object
  const participantMap = new Map<string, ParticipantData>()
  participants.forEach((p) => participantMap.set(p.id, p))

  // Calculate statistics per program
  const statsList: ProgramStats[] = targetPrograms.map((prog) => {
    const progParticipants = participants.filter((p) => p.program_id === prog.id)
    const progParticipantIds = new Set(progParticipants.map((p) => p.id))

    // Valid conversations with perception index for this program
    const progConversations = conversations.filter((c) => {
      const pId = c.participant_id || c.expand?.participant_id?.id
      return (
        pId &&
        progParticipantIds.has(pId) &&
        typeof c.self_perception_index === 'number' &&
        !isNaN(c.self_perception_index) &&
        c.self_perception_index >= 0
      )
    })

    if (progConversations.length === 0) {
      return {
        program: prog,
        participantCount: progParticipants.length,
        hasData: false,
        best: null,
        bestParticipant: null,
        bestParticipantsAll: [],
        average: null,
        worst: null,
        worstParticipant: null,
        worstParticipantsAll: [],
        totalEvaluatedConversations: 0,
      }
    }

    // Collect all scores with participant names
    const scores: ParticipantScore[] = progConversations.map((c) => {
      const pId = c.participant_id || c.expand?.participant_id?.id || ''
      const participant = participantMap.get(pId) || c.expand?.participant_id
      const pName = participant?.name || 'Participante'
      return {
        id: pId,
        name: pName,
        score: c.self_perception_index as number,
        date: c.date,
      }
    })

    let maxScore = -Infinity
    let minScore = Infinity
    let totalScore = 0

    scores.forEach((s) => {
      if (s.score > maxScore) maxScore = s.score
      if (s.score < minScore) minScore = s.score
      totalScore += s.score
    })

    const avg = totalScore / scores.length

    // Distinct participant names with highest score
    const bestNamesSet = new Set<string>()
    scores.filter((s) => s.score === maxScore).forEach((s) => bestNamesSet.add(s.name))
    const bestParticipants = Array.from(bestNamesSet)

    // Distinct participant names with lowest score
    const worstNamesSet = new Set<string>()
    scores.filter((s) => s.score === minScore).forEach((s) => worstNamesSet.add(s.name))
    const worstParticipants = Array.from(worstNamesSet)

    const formatNames = (names: string[]) => {
      if (names.length === 0) return null
      if (names.length === 1) return names[0]
      if (names.length === 2) return `${names[0]} e ${names[1]}`
      return `${names[0]}, ${names[1]} (+${names.length - 2})`
    }

    return {
      program: prog,
      participantCount: progParticipants.length,
      hasData: true,
      best: maxScore,
      bestParticipant: formatNames(bestParticipants),
      bestParticipantsAll: bestParticipants,
      average: avg,
      worst: minScore,
      worstParticipant: formatNames(worstParticipants),
      worstParticipantsAll: worstParticipants,
      totalEvaluatedConversations: scores.length,
    }
  })

  return (
    <Card className="border-border/60 shadow-sm">
      <CardHeader className="pb-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <CardTitle className="text-xl font-serif font-bold text-primary flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-primary" />
              Índice de Percepção de Progresso por Programa
            </CardTitle>
            <p className="text-sm text-muted-foreground mt-0.5">
              Comparativo de melhor percepção, média e menor percepção avaliadas nas conversas
              (escala de 0 a 10)
            </p>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-48 rounded-xl border border-stone-200 bg-stone-50/50 animate-pulse"
              />
            ))}
          </div>
        ) : statsList.length === 0 ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            Nenhum programa cadastrado.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {statsList.map((stat) => (
              <ProgramPerceptionCard key={stat.program.id} stat={stat} />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function ProgramPerceptionCard({ stat }: { stat: ProgramStats }) {
  const {
    program,
    participantCount,
    hasData,
    best,
    bestParticipant,
    bestParticipantsAll,
    average,
    worst,
    worstParticipant,
    worstParticipantsAll,
    totalEvaluatedConversations,
  } = stat

  const isAltaPotencia = isAltaPotenciaProgram(program.name)

  return (
    <div
      className={`rounded-xl border bg-card p-4 flex flex-col justify-between transition-all duration-200 ${
        isAltaPotencia
          ? 'border-metanoia-green-500/40 bg-gradient-to-b from-metanoia-green-50/30 via-white to-stone-50/30 shadow-sm ring-1 ring-metanoia-green-500/20'
          : 'border-border/70 hover:border-primary/40 hover:shadow-sm'
      }`}
    >
      {/* Card Header: Program name with visual identity and participant count */}
      <div className="flex items-start justify-between gap-2 mb-3 pb-2.5 border-b border-border/40">
        <div className="min-w-0 flex-1">
          <div className="text-base font-semibold leading-snug flex items-center gap-1.5 flex-wrap">
            <ProgramName name={program.name} />
            {isAltaPotencia && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold bg-metanoia-green-100 text-metanoia-green-800 rounded border border-metanoia-green-300">
                <Gauge className="w-3 h-3 text-metanoia-green-600" />
                Velocímetro
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-1">
            <Users className="w-3.5 h-3.5 shrink-0" />
            <span>
              {participantCount} {participantCount === 1 ? 'participante' : 'participantes'}
            </span>
            {hasData && (
              <>
                <span>•</span>
                <span>
                  {totalEvaluatedConversations}{' '}
                  {totalEvaluatedConversations === 1 ? 'conversa' : 'conversas'}
                </span>
              </>
            )}
          </div>
        </div>
        <Link
          to={`/participants?program=${program.id}`}
          className="text-muted-foreground hover:text-primary transition-colors p-1 -mr-1 -mt-1 rounded hover:bg-stone-100"
          title="Ver participantes deste programa"
          aria-label={`Ver participantes do programa ${program.name}`}
        >
          <ArrowUpRight className="w-4 h-4" />
        </Link>
      </div>

      {/* Content: Gauge display for Alta Potência OR Bars for other programs */}
      {!hasData || best === null || average === null || worst === null ? (
        <div className="py-7 flex flex-col items-center justify-center text-center text-muted-foreground border border-dashed rounded-lg bg-stone-50/50 my-auto">
          <Info className="w-6 h-6 mb-1.5 text-stone-400" />
          <p className="text-xs font-medium text-stone-600">Sem dados de percepção</p>
          <p className="text-[11px] text-stone-400 mt-0.5 max-w-[200px]">
            Nenhuma conversa com nota registrada para este programa.
          </p>
        </div>
      ) : isAltaPotencia ? (
        /* METANOIA ALTA POTÊNCIA: 3 SPEEDOMETER GAUGES (Melhor, Média, Menor) */
        <div className="my-auto py-1">
          <div className="grid grid-cols-3 gap-2">
            {/* 1. Melhor Percepção */}
            <div className="flex flex-col items-center p-2 rounded-lg bg-white/80 border border-metanoia-green-100 shadow-2xs">
              <span className="text-[11px] font-semibold text-metanoia-green-800 text-center uppercase tracking-tight mb-0.5">
                Melhor
              </span>
              <AltaPotenciaSpeedometer
                value={best}
                max={10}
                size="responsive"
                showNeedle
                showValueText
                className="w-full max-w-[90px]"
              />
              <div className="mt-1 text-center w-full">
                <span className="text-xs font-bold text-stone-800 font-mono">
                  {best.toFixed(1).replace(/\.0$/, '')}
                  <span className="text-[9px] text-muted-foreground font-normal">/10</span>
                </span>
                {bestParticipant && (
                  <p
                    className="text-[10px] text-muted-foreground truncate w-full mt-0.5"
                    title={
                      bestParticipantsAll.length > 1
                        ? `Melhor perception (${best}): ${bestParticipantsAll.join(', ')}`
                        : `Melhor percepção: ${bestParticipant}`
                    }
                  >
                    {bestParticipant}
                  </p>
                )}
              </div>
            </div>

            {/* 2. Média */}
            <div className="flex flex-col items-center p-2 rounded-lg bg-metanoia-green-50/50 border border-metanoia-green-200/80 shadow-2xs">
              <span className="text-[11px] font-semibold text-primary text-center uppercase tracking-tight mb-0.5">
                Média
              </span>
              <AltaPotenciaSpeedometer
                value={average}
                max={10}
                size="responsive"
                showNeedle
                showValueText
                className="w-full max-w-[90px]"
              />
              <div className="mt-1 text-center w-full">
                <span className="text-xs font-bold text-primary font-mono">
                  {average.toFixed(1)}
                  <span className="text-[9px] text-muted-foreground font-normal">/10</span>
                </span>
                <p className="text-[10px] text-muted-foreground truncate w-full mt-0.5">Geral</p>
              </div>
            </div>

            {/* 3. Menor Percepção */}
            <div className="flex flex-col items-center p-2 rounded-lg bg-white/80 border border-metanoia-orange-100 shadow-2xs">
              <span className="text-[11px] font-semibold text-metanoia-orange-700 text-center uppercase tracking-tight mb-0.5">
                Menor
              </span>
              <AltaPotenciaSpeedometer
                value={worst}
                max={10}
                size="responsive"
                showNeedle
                showValueText
                className="w-full max-w-[90px]"
              />
              <div className="mt-1 text-center w-full">
                <span className="text-xs font-bold text-stone-800 font-mono">
                  {worst.toFixed(1).replace(/\.0$/, '')}
                  <span className="text-[9px] text-muted-foreground font-normal">/10</span>
                </span>
                {worstParticipant && (
                  <p
                    className="text-[10px] text-muted-foreground truncate w-full mt-0.5"
                    title={
                      worstParticipantsAll.length > 1
                        ? `Menor percepção (${worst}): ${worstParticipantsAll.join(', ')}`
                        : `Menor percepção: ${worstParticipant}`
                    }
                  >
                    {worstParticipant}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* STANDARD HORIZONTAL BARS FOR OTHER PROGRAMS */
        <div className="space-y-3.5 my-auto">
          {/* 1. MELHOR PERCEPÇÃO (MAIOR NOTA) */}
          <BarRow
            label="Melhor percepção"
            value={best}
            formattedValue={best.toFixed(1).replace(/\.0$/, '')}
            barColor="bg-metanoia-green-500"
            trackColor="bg-metanoia-green-100/60"
            textColor="text-metanoia-green-500 dark:text-metanoia-green-300"
            participantName={bestParticipant}
            participantList={bestParticipantsAll}
            tooltipType="maior nota"
          />

          {/* 2. MÉDIA */}
          <BarRow
            label="Média do programa"
            value={average}
            formattedValue={average.toFixed(1)}
            barColor="bg-blue-500"
            trackColor="bg-blue-100/60"
            textColor="text-blue-700 dark:text-blue-400"
            participantName={null}
          />

          {/* 3. MENOR PERCEPÇÃO (MENOR NOTA) */}
          <BarRow
            label="Menor percepção"
            value={worst}
            formattedValue={worst.toFixed(1).replace(/\.0$/, '')}
            barColor="bg-metanoia-orange-500"
            trackColor="bg-metanoia-orange-100/60"
            textColor="text-metanoia-orange-700 dark:text-metanoia-orange-300"
            participantName={worstParticipant}
            participantList={worstParticipantsAll}
            tooltipType="menor nota"
          />
        </div>
      )}

      {/* Footer link to filter */}
      <div className="mt-4 pt-2.5 border-t border-border/30 flex items-center justify-between text-xs">
        <span className="text-muted-foreground text-[11px]">Escala 0 a 10</span>
        <Link
          to={`/participants?program=${program.id}`}
          className="text-primary hover:underline font-medium text-[11px] inline-flex items-center gap-0.5"
        >
          Explorar programa →
        </Link>
      </div>
    </div>
  )
}

interface BarRowProps {
  label: string
  value: number
  formattedValue: string
  barColor: string
  trackColor: string
  textColor: string
  participantName: string | null
  participantList?: string[]
  tooltipType?: string
}

function BarRow({
  label,
  value,
  formattedValue,
  barColor,
  trackColor,
  textColor,
  participantName,
  participantList,
  tooltipType,
}: BarRowProps) {
  // Normalize percentage on a 0-10 scale
  const percentage = Math.min(100, Math.max(0, (value / 10) * 100))

  return (
    <div className="space-y-1">
      {/* Header with label and value */}
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-stone-700 dark:text-stone-300">{label}</span>
        <span className={`font-bold tabular-nums ${textColor}`}>
          {formattedValue}
          <span className="text-[10px] text-muted-foreground font-normal ml-0.5">/10</span>
        </span>
      </div>

      {/* Bar container */}
      <div className={`h-2.5 w-full rounded-full ${trackColor} overflow-hidden`}>
        <div
          className={`h-full rounded-full ${barColor} transition-all duration-500 ease-out`}
          style={{ width: `${percentage}%` }}
        />
      </div>

      {/* Participant name below bar (for best / worst) */}
      {participantName && (
        <p
          className="text-[11px] text-muted-foreground truncate leading-tight pt-0.5"
          title={
            participantList && participantList.length > 1
              ? `${participantList.length} participantes com ${tooltipType}: ${participantList.join(', ')}`
              : `${tooltipType ? tooltipType + ': ' : ''}${participantName}`
          }
        >
          <span className="text-stone-500 font-medium">Nota de: </span>
          <span className="text-stone-700 dark:text-stone-300 font-normal">{participantName}</span>
        </p>
      )}
    </div>
  )
}
