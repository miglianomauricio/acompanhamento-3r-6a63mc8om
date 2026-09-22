import { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { AltaPotenciaSpeedometer } from '@/components/AltaPotenciaSpeedometer'
import { ParticipantAvatar } from '@/components/ParticipantAvatar'
import { ProgramBadge } from '@/components/ProgramName'
import pb from '@/lib/pocketbase/client'
import {
  Milestone,
  Users,
  Building2,
  ChevronRight,
  TrendingUp,
  ExternalLink,
  Info,
  Gauge,
  Sparkles,
  Zap,
  Gem,
  Flame,
  Award,
} from 'lucide-react'

export interface ProgramInfo {
  id: string
  name: string
  description?: string
}

export interface ParticipantInfo {
  id: string
  name: string
  company?: string
  program_id?: string
  avatar?: string
  role?: string
  status?: string
}

export interface ParticipantProgramLink {
  id: string
  participant_id: string
  program_id: string
  status?: string
}

export interface ConversationInfo {
  id: string
  participant_id: string
  self_perception_index?: number | null
  program_id?: string
  date?: string
  expand?: {
    participant_id?: {
      id: string
      name: string
      company?: string
    }
  }
}

interface EstradaDosProgramasProps {
  programs: ProgramInfo[]
  participants: ParticipantInfo[]
  participantPrograms: ParticipantProgramLink[]
  conversations: ConversationInfo[]
  loading?: boolean
}

// 5 checkpoints em sequência: Sing → Alta Potência → Riquezas → Devir → Maestria
// Cores alternadas Metanoia: Verdes (#004538 e variações) e Laranjas (#D76B00), com anéis grossos e cartões alternados
export interface CheckpointDefinition {
  key: string
  displayName: string
  matchKeywords: string[]
  level: number // 1 a 5
  subtitle: string
  badgeVariantClass: string
  side: 'above' | 'below'
  // Estética do anel / pino (Cores Metanoia alternadas)
  color: {
    primary: string // cor principal (anel, pino)
    lightBg: string // fundo suave interno
    border: string
    glow: string
    darkText: string
  }
  // Coordenadas na curva serpentina diagonal no viewBox 1400 x 620
  pt: {
    x: number
    y: number
    cardX: number
    cardY: number
  }
}

const CHECKPOINTS_CONFIG: CheckpointDefinition[] = [
  {
    key: 'sing',
    displayName: 'Sing',
    matchKeywords: ['sing'],
    level: 1,
    subtitle: 'O despertar da singularidade',
    badgeVariantClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    side: 'above',
    color: {
      primary: '#004538', // Verde escuro Metanoia
      lightBg: '#ecf6f2',
      border: '#a3d4c4',
      glow: 'rgba(0, 69, 56, 0.25)',
      darkText: '#003329',
    },
    pt: {
      x: 185,
      y: 442,
      cardX: 185,
      cardY: 155,
    },
  },
  {
    key: 'alta-potencia',
    displayName: 'Alta Potência',
    matchKeywords: ['alta potência', 'alta potencia'],
    level: 2,
    subtitle: 'Aceleração e performance',
    badgeVariantClass: 'bg-orange-50 text-orange-800 border-orange-200',
    side: 'below',
    color: {
      primary: '#D76B00', // Laranja Metanoia
      lightBg: '#fef5eb',
      border: '#f8c28a',
      glow: 'rgba(215, 107, 0, 0.25)',
      darkText: '#a34e00',
    },
    pt: {
      x: 435,
      y: 350,
      cardX: 435,
      cardY: 535,
    },
  },
  {
    key: 'riquezas',
    displayName: 'Riquezas',
    matchKeywords: ['riquezas'],
    level: 3,
    subtitle: 'Prosperidade e consistência',
    badgeVariantClass: 'bg-teal-50 text-teal-800 border-teal-200',
    side: 'above',
    color: {
      primary: '#096350', // Verde Metanoia intermediário
      lightBg: '#edf8f5',
      border: '#9ed6c7',
      glow: 'rgba(9, 99, 80, 0.25)',
      darkText: '#06493b',
    },
    pt: {
      x: 695,
      y: 288,
      cardX: 695,
      cardY: 110,
    },
  },
  {
    key: 'devir',
    displayName: 'Devir',
    matchKeywords: ['devir', 'já é'],
    level: 4,
    subtitle: 'Transformação contínua',
    badgeVariantClass: 'bg-amber-50 text-amber-800 border-amber-200',
    side: 'below',
    color: {
      primary: '#E57A08', // Laranja solar Metanoia
      lightBg: '#fff7ed',
      border: '#fed7aa',
      glow: 'rgba(229, 122, 8, 0.25)',
      darkText: '#9a3412',
    },
    pt: {
      x: 955,
      y: 220,
      cardX: 955,
      cardY: 465,
    },
  },
  {
    key: 'maestria',
    displayName: 'Maestria',
    matchKeywords: ['maestria'],
    level: 5,
    subtitle: 'Excelência e legado',
    badgeVariantClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    side: 'above',
    color: {
      primary: '#004538', // Verde nobre Metanoia
      lightBg: '#ecf6f2',
      border: '#a3d4c4',
      glow: 'rgba(0, 69, 56, 0.25)',
      darkText: '#003329',
    },
    pt: {
      x: 1195,
      y: 130,
      cardX: 1195,
      cardY: 55,
    },
  },
]

export function EstradaDosProgramas({
  programs,
  participants,
  participantPrograms,
  conversations,
  loading = false,
}: EstradaDosProgramasProps) {
  const [selectedCheckpoint, setSelectedCheckpoint] = useState<CheckpointDefinition | null>(null)

  // Mapear dados para cada um dos 5 checkpoints
  const { checkpointDataMap } = useMemo(() => {
    const partMap = new Map<string, ParticipantInfo>()
    participants.forEach((p) => partMap.set(p.id, p))

    const checkpointMap = new Map<
      string,
      {
        checkpoint: CheckpointDefinition
        programRecord?: ProgramInfo
        participantsList: ParticipantInfo[]
        hasData: boolean
        avgScore: number | null
        bestScore: number | null
        bestParticipant: string | null
        bestParticipantsAll: string[]
        worstScore: number | null
        worstParticipant: string | null
        worstParticipantsAll: string[]
        evaluatedCount: number
        isAltaPotencia: boolean
      }
    >()

    CHECKPOINTS_CONFIG.forEach((cp) => {
      // Encontrar programa correspondente
      const matchedProgram = programs.find((p) => {
        const lower = (p.name || '').toLowerCase()
        return cp.matchKeywords.some((k) => lower.includes(k))
      })

      const matchedProgramId = matchedProgram?.id
      const enrolledParticipantIds = new Set<string>()

      if (matchedProgramId) {
        // 1. participant_programs (multi-program)
        participantPrograms.forEach((pp) => {
          if (pp.program_id === matchedProgramId && pp.participant_id) {
            enrolledParticipantIds.add(pp.participant_id)
          }
        })

        // 2. legacy participants.program_id
        participants.forEach((p) => {
          if (p.program_id === matchedProgramId) {
            enrolledParticipantIds.add(p.id)
          }
        })
      } else {
        // Fallback por nome
        participants.forEach((p) => {
          const legacyProg = programs.find((prog) => prog.id === p.program_id)
          if (legacyProg) {
            const lower = legacyProg.name.toLowerCase()
            if (cp.matchKeywords.some((k) => lower.includes(k))) {
              enrolledParticipantIds.add(p.id)
            }
          }
        })
      }

      const enrolledList = Array.from(enrolledParticipantIds)
        .map((id) => partMap.get(id))
        .filter((p): p is ParticipantInfo => !!p)
        .sort((a, b) => a.name.localeCompare(b.name))

      // Conversas com índice de percepção do programa
      const validConversations = conversations.filter((c) => {
        const pId = c.participant_id || c.expand?.participant_id?.id
        const hasValidScore =
          typeof c.self_perception_index === 'number' &&
          !isNaN(c.self_perception_index) &&
          c.self_perception_index >= 0

        if (!hasValidScore) return false

        if (matchedProgramId && c.program_id === matchedProgramId) {
          return true
        }

        if (!c.program_id && pId && enrolledParticipantIds.has(pId)) {
          return true
        }

        return false
      })

      const isAltaPotencia = cp.matchKeywords.some((k) => k.includes('alta'))

      if (validConversations.length === 0) {
        checkpointMap.set(cp.key, {
          checkpoint: cp,
          programRecord: matchedProgram,
          participantsList: enrolledList,
          hasData: false,
          avgScore: null,
          bestScore: null,
          bestParticipant: null,
          bestParticipantsAll: [],
          worstScore: null,
          worstParticipant: null,
          worstParticipantsAll: [],
          evaluatedCount: 0,
          isAltaPotencia,
        })
        return
      }

      const scores = validConversations.map((c) => {
        const pId = c.participant_id || c.expand?.participant_id?.id || ''
        const participant = partMap.get(pId) || c.expand?.participant_id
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

      const bestNamesSet = new Set<string>()
      scores.filter((s) => s.score === maxScore).forEach((s) => bestNamesSet.add(s.name))
      const bestParticipants = Array.from(bestNamesSet)

      const worstNamesSet = new Set<string>()
      scores.filter((s) => s.score === minScore).forEach((s) => worstNamesSet.add(s.name))
      const worstParticipants = Array.from(worstNamesSet)

      const formatNames = (names: string[]) => {
        if (names.length === 0) return null
        if (names.length === 1) return names[0]
        if (names.length === 2) return `${names[0]} e ${names[1]}`
        return `${names[0]}, ${names[1]} (+${names.length - 2})`
      }

      checkpointMap.set(cp.key, {
        checkpoint: cp,
        programRecord: matchedProgram,
        participantsList: enrolledList,
        hasData: true,
        avgScore: avg,
        bestScore: maxScore,
        bestParticipant: formatNames(bestParticipants),
        bestParticipantsAll: bestParticipants,
        worstScore: minScore,
        worstParticipant: formatNames(worstParticipants),
        worstParticipantsAll: worstParticipants,
        evaluatedCount: scores.length,
        isAltaPotencia,
      })
    })

    return { checkpointDataMap: checkpointMap }
  }, [programs, participants, participantPrograms, conversations])

  const activeData = selectedCheckpoint ? checkpointDataMap.get(selectedCheckpoint.key) : null

  // Geometria da estrada serpenteante diagonal
  // ViewBox: 1400 x 620
  // Caminho central da estrada (começa fora da borda esquerda em x=-40, sobe diagonalmente com curvas em S,
  // passa pelos checkpoints e continua fora da borda direita em x=1440)
  const roadD =
    'M -40 460 ' +
    'C 60 460, 100 442, 185 442 ' + // curva suave até CP1 (Sing)
    'C 280 442, 330 350, 435 350 ' + // curva até CP2 (Alta Potência)
    'C 540 350, 590 288, 695 288 ' + // curva até CP3 (Riquezas)
    'C 800 288, 850 220, 955 220 ' + // curva até CP4 (Devir)
    'C 1060 220, 1100 130, 1195 130 ' + // curva até CP5 (Maestria)
    'C 1270 130, 1340 90, 1440 80' // extensão além de Maestria, saindo da tela

  const renderIconForCheckpoint = (key: string) => {
    switch (key) {
      case 'sing':
        return <Sparkles className="w-6 h-6" />
      case 'alta-potencia':
        return <Zap className="w-6 h-6" />
      case 'riquezas':
        return <Gem className="w-6 h-6" />
      case 'devir':
        return <Flame className="w-6 h-6" />
      case 'maestria':
        return <Award className="w-6 h-6" />
      default:
        return <Milestone className="w-6 h-6" />
    }
  }

  return (
    <>
      <Card className="border-border/60 shadow-sm overflow-hidden bg-gradient-to-b from-stone-50/70 via-white to-stone-50/40">
        <CardHeader className="pb-3 border-b border-border/40">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <CardTitle className="text-xl font-serif font-bold text-primary flex items-center gap-2">
                <Milestone className="w-5 h-5 text-metanoia-orange-500" />
                Jornada
              </CardTitle>
              <p className="text-sm text-muted-foreground mt-0.5">
                Estrada serpenteante dos programas Metanoia. Clique em qualquer etapa para abrir os
                indicadores de percepção e participantes inscritos.
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="font-semibold text-stone-800">Sing</span>
              <span>→</span>
              <span className="font-semibold text-metanoia-orange-600">Alta Potência</span>
              <span>→</span>
              <span className="font-semibold text-stone-800">Riquezas</span>
              <span>→</span>
              <span className="font-semibold text-metanoia-orange-600">Devir</span>
              <span>→</span>
              <span className="font-bold text-primary">Maestria</span>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-3 sm:p-5">
          {loading ? (
            <div className="h-96 rounded-xl border border-stone-200 bg-stone-50/50 animate-pulse flex items-center justify-center">
              <span className="text-sm text-muted-foreground">Carregando a Jornada...</span>
            </div>
          ) : (
            <>
              {/* ============================================================== */}
              {/* VISÃO DESKTOP / TABLET: Estrada Serpenteante Diagonal Fiel     */}
              {/* Asfalto escuro (#00352b), faixas brancas duplas,               */}
              {/* marcadores de pino sobre o asfalto, cartões alternados         */}
              {/* acima/abaixo com anéis grossos coloridos e ponta triangular    */}
              {/* ============================================================== */}
              <div className="hidden md:block relative w-full rounded-2xl overflow-hidden border border-emerald-950/15 shadow-inner bg-gradient-to-tr from-[#f4f8f5] via-[#fafcfb] to-[#f7f9f8]">
                {/* Iluminação sutil de fundo */}
                <div className="absolute inset-0 pointer-events-none">
                  <div className="absolute -top-16 -right-16 w-96 h-96 bg-gradient-to-bl from-metanoia-orange-100/20 via-transparent to-transparent rounded-full blur-3xl" />
                  <div className="absolute -bottom-16 -left-16 w-96 h-96 bg-gradient-to-tr from-emerald-100/30 via-transparent to-transparent rounded-full blur-3xl" />
                </div>

                <div className="relative w-full py-4 select-none">
                  <svg
                    viewBox="0 0 1400 620"
                    className="w-full h-auto drop-shadow-sm"
                    style={{ maxHeight: '640px' }}
                  >
                    <defs>
                      {/* Sombra da estrada */}
                      <filter id="roadDropShadow" x="-10%" y="-10%" width="120%" height="130%">
                        <feDropShadow
                          dx="0"
                          dy="10"
                          stdDeviation="12"
                          floodColor="#001a14"
                          floodOpacity="0.28"
                        />
                      </filter>

                      {/* Sombra dos cartões */}
                      <filter id="cardShadow" x="-20%" y="-20%" width="140%" height="140%">
                        <feDropShadow
                          dx="0"
                          dy="6"
                          stdDeviation="8"
                          floodColor="#001a14"
                          floodOpacity="0.12"
                        />
                      </filter>

                      {/* Gradiente do asfalto escuro (#002820 -> #00352b) */}
                      <linearGradient id="asphaltGradient" x1="0%" y1="100%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#002b22" />
                        <stop offset="50%" stopColor="#00352b" />
                        <stop offset="100%" stopColor="#004034" />
                      </linearGradient>

                      {/* Gradiente da faixa central tracejada amarela/laranja */}
                      <linearGradient id="centerDashGradient" x1="0%" y1="100%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#eab308" />
                        <stop offset="100%" stopColor="#f59e0b" />
                      </linearGradient>
                    </defs>

                    {/* Linhas topográficas sutis de fundo */}
                    <path
                      d="M -50 520 C 300 550, 700 480, 1450 300"
                      fill="none"
                      stroke="#004538"
                      strokeWidth="1"
                      strokeOpacity="0.05"
                    />
                    <path
                      d="M -50 360 C 400 300, 800 240, 1450 140"
                      fill="none"
                      stroke="#004538"
                      strokeWidth="1"
                      strokeOpacity="0.05"
                    />
                    <path
                      d="M -50 200 C 350 170, 750 120, 1450 40"
                      fill="none"
                      stroke="#004538"
                      strokeWidth="1"
                      strokeOpacity="0.04"
                    />

                    {/* ============================================================== */}
                    {/* CAMADA 1: A ESTRADA SERPENTEANTE                               */}
                    {/* 1.1 Sombra / Corpo de Asfalto (Espessura uniforme ~78px)       */}
                    {/* 1.2 Faixas Brancas das Bordas (stroke duplo contínuo)          */}
                    {/* 1.3 Faixa Central Tracejada Metanoia                           */}
                    {/* ============================================================== */}
                    <g filter="url(#roadDropShadow)">
                      {/* Asfalto preto/verde muito escuro (#00352b) com espessura uniforme */}
                      <path
                        d={roadD}
                        fill="none"
                        stroke="url(#asphaltGradient)"
                        strokeWidth="78"
                        strokeLinecap="butt"
                        strokeLinejoin="round"
                      />

                      {/* Bordas externas brancas / faixa dupla (como na referência) */}
                      {/* Borda superior / esquerda da pista */}
                      <path
                        d={roadD}
                        fill="none"
                        stroke="#ffffff"
                        strokeWidth="3.5"
                        strokeOpacity="0.9"
                        strokeLinecap="butt"
                        strokeLinejoin="round"
                        transform="translate(0, -36)"
                      />
                      {/* Borda inferior / direita da pista */}
                      <path
                        d={roadD}
                        fill="none"
                        stroke="#ffffff"
                        strokeWidth="3.5"
                        strokeOpacity="0.9"
                        strokeLinecap="butt"
                        strokeLinejoin="round"
                        transform="translate(0, 36)"
                      />

                      {/* Faixa central tracejada branca/dourada suave */}
                      <path
                        d={roadD}
                        fill="none"
                        stroke="#ffffff"
                        strokeWidth="2.5"
                        strokeDasharray="14 14"
                        strokeOpacity="0.75"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </g>

                    {/* ============================================================== */}
                    {/* CAMADA 2: CONECTORES TRIANGULARES (PONTAS) DOS CARTÕES         */}
                    {/* Ligam a base do anel/cartão diretamente ao marcador da pista   */}
                    {/* ============================================================== */}
                    {CHECKPOINTS_CONFIG.map((cp) => {
                      const isAbove = cp.side === 'above'
                      // Coordenada do pino na pista: (cp.pt.x, cp.pt.y)
                      // O conector triangular desce ou sobe a partir do cartão
                      // Para 'above': a ponta vai em direção a (cp.pt.x, cp.pt.y - 12)
                      // Para 'below': a ponta vai em direção a (cp.pt.x, cp.pt.y + 12)
                      const targetY = isAbove ? cp.pt.y - 10 : cp.pt.y + 10
                      const originY = isAbove ? cp.pt.cardY + 84 : cp.pt.cardY - 84
                      const halfW = 16

                      const triPath = `M ${cp.pt.cardX - halfW} ${originY} L ${cp.pt.cardX + halfW} ${originY} L ${cp.pt.cardX} ${targetY} Z`

                      return (
                        <g key={`pin-triangle-${cp.key}`} className="transition-all">
                          {/* Sombra sutil da ponta */}
                          <path d={triPath} fill={cp.color.primary} opacity="0.95" />
                        </g>
                      )
                    })}

                    {/* ============================================================== */}
                    {/* CAMADA 3: MARCADORES CIRCULARES SOBRE O ASFALTO                */}
                    {/* Círculo com ponto interno (estilo pino como na referência)     */}
                    {/* ============================================================== */}
                    {CHECKPOINTS_CONFIG.map((cp) => {
                      const isSelected = selectedCheckpoint?.key === cp.key
                      return (
                        <g
                          key={`road-pin-${cp.key}`}
                          className="cursor-pointer group"
                          onClick={() => setSelectedCheckpoint(cp)}
                        >
                          {/* Halo de hover/seleção */}
                          <circle
                            cx={cp.pt.x}
                            cy={cp.pt.y}
                            r={isSelected ? 20 : 16}
                            fill={cp.color.primary}
                            opacity={isSelected ? 0.35 : 0.15}
                            className="transition-all group-hover:opacity-40"
                          />
                          {/* Anel externo branco grosso */}
                          <circle
                            cx={cp.pt.x}
                            cy={cp.pt.y}
                            r="11"
                            fill="#002820"
                            stroke="#ffffff"
                            strokeWidth="3"
                            className="drop-shadow-xs transition-transform group-hover:scale-110"
                          />
                          {/* Ponto interno colorido (como na referência: círculo com ponto interno) */}
                          <circle
                            cx={cp.pt.x}
                            cy={cp.pt.y}
                            r="4.5"
                            fill={cp.color.primary}
                            className="transition-transform group-hover:scale-125"
                          />
                        </g>
                      )
                    })}

                    {/* ============================================================== */}
                    {/* CAMADA 4: CARTÕES GRANDES ALTERNADOS (ACIMA E ABAIXO)          */}
                    {/* Com Anel Grosso Colorido, Ícone, Nome e Contagem               */}
                    {/* ============================================================== */}
                    {CHECKPOINTS_CONFIG.map((cp) => {
                      const data = checkpointDataMap.get(cp.key)
                      const count = data?.participantsList.length || 0
                      const avg = data?.avgScore
                      const isSelected = selectedCheckpoint?.key === cp.key
                      const isAbove = cp.side === 'above'

                      // Centro do anel: (cp.pt.cardX, cp.pt.cardY)
                      // Raio do anel: 54px (diâmetro ~108px)
                      // O texto do título fica acima do anel (se side='above') ou abaixo (se side='below')
                      const ringR = 48
                      const ringStroke = 12

                      return (
                        <g
                          key={`card-group-${cp.key}`}
                          className="cursor-pointer group transition-all duration-200"
                          onClick={() => setSelectedCheckpoint(cp)}
                          filter="url(#cardShadow)"
                        >
                          {/* Título textual estilo Referência: "Title 01", "You can customize..." */}
                          {/* Posicionado ACIMA do anel quando side=above, ou ABAIXO quando side=below */}
                          <g>
                            <text
                              x={cp.pt.cardX}
                              y={isAbove ? cp.pt.cardY - 76 : cp.pt.cardY + 84}
                              textAnchor="middle"
                              className="font-serif font-bold text-[15px] fill-stone-900 transition-colors group-hover:fill-primary"
                              style={{ fontFamily: 'Georgia, serif' }}
                            >
                              {cp.displayName}
                            </text>
                            <text
                              x={cp.pt.cardX}
                              y={isAbove ? cp.pt.cardY - 58 : cp.pt.cardY + 102}
                              textAnchor="middle"
                              className="text-[11px] font-medium fill-stone-500"
                            >
                              {count} {count === 1 ? 'participante' : 'participantes'}
                              {avg !== null ? ` • ${avg.toFixed(1)}/10` : ''}
                            </text>
                          </g>

                          {/* ANEL GROSSO COLORIDO (Estilo da referência, adaptado às cores Metanoia) */}
                          {/* Fundo do círculo claro */}
                          <circle
                            cx={cp.pt.cardX}
                            cy={cp.pt.cardY}
                            r={ringR}
                            fill="#ffffff"
                            className="transition-transform duration-200 group-hover:scale-105"
                          />
                          {/* Fundo interno suave com cor da etapa */}
                          <circle
                            cx={cp.pt.cardX}
                            cy={cp.pt.cardY}
                            r={ringR - ringStroke / 2}
                            fill={cp.color.lightBg}
                          />
                          {/* Anel grosso colorido */}
                          <circle
                            cx={cp.pt.cardX}
                            cy={cp.pt.cardY}
                            r={ringR - ringStroke / 2}
                            fill="none"
                            stroke={cp.color.primary}
                            strokeWidth={ringStroke}
                            className={`transition-all duration-200 ${
                              isSelected ? 'stroke-[15]' : 'group-hover:stroke-[14]'
                            }`}
                          />
                          {/* Borda fina externa para acabamento de alta fidelidade */}
                          <circle
                            cx={cp.pt.cardX}
                            cy={cp.pt.cardY}
                            r={ringR}
                            fill="none"
                            stroke="#ffffff"
                            strokeWidth="2"
                          />

                          {/* Ícone no centro do anel */}
                          <foreignObject
                            x={cp.pt.cardX - 24}
                            y={cp.pt.cardY - 24}
                            width="48"
                            height="48"
                            className="pointer-events-none"
                          >
                            <div
                              className="w-full h-full flex items-center justify-center transition-transform group-hover:scale-110"
                              style={{ color: cp.color.primary }}
                            >
                              {renderIconForCheckpoint(cp.key)}
                            </div>
                          </foreignObject>

                          {/* Badge numérica #1, #2... no topo do anel */}
                          <circle
                            cx={cp.pt.cardX + 34}
                            cy={cp.pt.cardY - 34}
                            r="12"
                            fill="#ffffff"
                            stroke={cp.color.primary}
                            strokeWidth="2"
                          />
                          <text
                            x={cp.pt.cardX + 34}
                            y={cp.pt.cardY - 30}
                            textAnchor="middle"
                            className="text-[10px] font-bold fill-stone-900"
                            style={{ fontFamily: 'system-ui, sans-serif' }}
                          >
                            {cp.level}
                          </text>
                        </g>
                      )
                    })}
                  </svg>
                </div>
              </div>

              {/* ============================================================== */}
              {/* VISÃO MOBILE / TELAS PEQUENAS: Lista Vertical Interativa       */}
              {/* ============================================================== */}
              <div className="block md:hidden space-y-3">
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground px-1 mb-1 flex items-center justify-between">
                  <span>Sequência da Jornada (5 Checkpoints)</span>
                  <span className="text-[11px] text-metanoia-orange-600 font-normal">
                    Sing → Maestria
                  </span>
                </div>

                {CHECKPOINTS_CONFIG.map((cp) => {
                  const data = checkpointDataMap.get(cp.key)
                  const count = data?.participantsList.length || 0
                  const avg = data?.avgScore

                  return (
                    <button
                      key={cp.key}
                      type="button"
                      onClick={() => setSelectedCheckpoint(cp)}
                      className="w-full text-left p-3.5 rounded-xl border border-stone-200 bg-white hover:border-primary/50 hover:bg-stone-50/50 shadow-2xs transition-all flex items-center justify-between gap-3 focus:outline-none focus:ring-2 focus:ring-primary"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {/* Anel indicador com o nível */}
                        <div
                          className="w-11 h-11 rounded-full flex items-center justify-center font-bold text-white text-sm shrink-0 shadow-sm border-2 border-white"
                          style={{
                            background: cp.color.primary,
                          }}
                        >
                          {cp.level}
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-base text-stone-900 truncate">
                              {cp.displayName}
                            </span>
                            <span className="text-[10px] px-1.5 py-0.2 rounded border bg-stone-50 text-stone-600 font-mono">
                              Checkpoint {cp.level}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                            <span className="flex items-center gap-1">
                              <Users className="w-3 h-3" />
                              {count} {count === 1 ? 'inscrito' : 'inscritos'}
                            </span>
                            {avg !== null && (
                              <>
                                <span>•</span>
                                <span className="font-semibold text-metanoia-green-600">
                                  Média: {avg.toFixed(1)}/10
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <ChevronRight className="w-5 h-5 text-stone-400 shrink-0" />
                    </button>
                  )
                })}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* ============================================================== */}
      {/* POPUP / DIALOG DO CHECKPOINT SELECIONADO                       */}
      {/* Com Índice de Percepção do Programa e Participantes Inscritos  */}
      {/* ============================================================== */}
      <Dialog
        open={!!selectedCheckpoint}
        onOpenChange={(open) => {
          if (!open) setSelectedCheckpoint(null)
        }}
      >
        <DialogContent className="max-w-2xl w-[95vw] p-0 overflow-hidden sm:rounded-2xl max-h-[92vh] flex flex-col">
          {activeData && (
            <>
              {/* Header com estilo Metanoia e Nome do Programa */}
              <DialogHeader
                className="p-5 sm:p-6 pb-4 text-white"
                style={{
                  background:
                    activeData.checkpoint.key === 'alta-potencia' ||
                    activeData.checkpoint.key === 'devir'
                      ? 'linear-gradient(135deg, #004538 0%, #D76B00 100%)'
                      : 'linear-gradient(135deg, #004538 0%, #12584a 100%)',
                }}
              >
                <div className="flex items-center justify-between gap-3 pr-6">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/20 text-white">
                        Checkpoint #{activeData.checkpoint.level}
                      </span>
                      <span className="text-xs text-white/80">
                        {activeData.checkpoint.subtitle}
                      </span>
                      {activeData.isAltaPotencia && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold bg-metanoia-orange-500 text-white rounded shadow-2xs">
                          <Gauge className="w-3 h-3" />
                          Velocímetro
                        </span>
                      )}
                    </div>
                    <DialogTitle className="text-2xl font-serif font-bold text-white tracking-tight flex items-center gap-2">
                      {activeData.programRecord?.name || activeData.checkpoint.displayName}
                    </DialogTitle>
                  </div>
                </div>
                <DialogDescription className="text-white/85 text-xs sm:text-sm mt-1">
                  Índice de percepção de progresso e participantes inscritos neste programa.
                </DialogDescription>
              </DialogHeader>

              <div className="p-5 sm:p-6 space-y-6 overflow-y-auto flex-1">
                {/* SEÇÃO 1: ÍNDICE DE PERCEPÇÃO DE PROGRESSO DO PROGRAMA */}
                <div className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 shadow-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 mb-4 border-b border-stone-100">
                    <div>
                      <div className="flex items-center gap-2">
                        <TrendingUp className="w-4.5 h-4.5 text-primary" />
                        <h4 className="text-sm font-bold uppercase tracking-wide text-stone-900">
                          Índice de Percepção de Progresso
                        </h4>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Comparativo de melhor percepção, média e menor percepção avaliadas nas
                        conversas (escala de 0 a 10)
                      </p>
                    </div>
                    {activeData.hasData && activeData.avgScore !== null && (
                      <span className="px-3 py-1 text-xs font-bold font-mono rounded-lg bg-metanoia-green-50 text-metanoia-green-800 border border-metanoia-green-200 shrink-0 self-start sm:self-auto">
                        Média: {activeData.avgScore.toFixed(1)}/10
                      </span>
                    )}
                  </div>

                  {/* Visualização de Percepção: 3 Velocímetros para Alta Potência ou Barras Horizontais para outros */}
                  {!activeData.hasData ||
                  activeData.bestScore === null ||
                  activeData.avgScore === null ||
                  activeData.worstScore === null ? (
                    <div className="py-8 flex flex-col items-center justify-center text-center text-muted-foreground border border-dashed rounded-xl bg-stone-50/60">
                      <Info className="w-6 h-6 mb-1.5 text-stone-400" />
                      <p className="text-xs font-semibold text-stone-700">Sem dados de percepção</p>
                      <p className="text-[11px] text-stone-400 mt-0.5 max-w-[280px]">
                        Nenhuma conversa com nota registrada para os participantes deste programa.
                      </p>
                    </div>
                  ) : activeData.isAltaPotencia ? (
                    /* METANOIA ALTA POTÊNCIA: 3 SPEEDOMETER GAUGES (Melhor, Média, Menor) */
                    <div className="py-2">
                      <div className="grid grid-cols-3 gap-2 sm:gap-3">
                        {/* 1. Melhor Percepção */}
                        <div className="flex flex-col items-center p-3 rounded-xl bg-stone-50/70 border border-metanoia-green-100 shadow-2xs">
                          <span className="text-[11px] font-bold text-metanoia-green-800 text-center uppercase tracking-tight mb-1">
                            Melhor
                          </span>
                          <AltaPotenciaSpeedometer
                            value={activeData.bestScore}
                            max={10}
                            size="responsive"
                            showNeedle
                            showValueText
                            className="w-full max-w-[100px]"
                          />
                          <div className="mt-1.5 text-center w-full">
                            <span className="text-xs sm:text-sm font-bold text-stone-800 font-mono">
                              {activeData.bestScore.toFixed(1).replace(/\.0$/, '')}
                              <span className="text-[10px] text-muted-foreground font-normal">
                                /10
                              </span>
                            </span>
                            {activeData.bestParticipant && (
                              <p
                                className="text-[10px] text-muted-foreground truncate w-full mt-0.5"
                                title={
                                  activeData.bestParticipantsAll.length > 1
                                    ? `Melhor percepção (${activeData.bestScore}): ${activeData.bestParticipantsAll.join(', ')}`
                                    : `Melhor percepção: ${activeData.bestParticipant}`
                                }
                              >
                                {activeData.bestParticipant}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* 2. Média */}
                        <div className="flex flex-col items-center p-3 rounded-xl bg-metanoia-green-50/60 border border-metanoia-green-200 shadow-2xs">
                          <span className="text-[11px] font-bold text-primary text-center uppercase tracking-tight mb-1">
                            Média
                          </span>
                          <AltaPotenciaSpeedometer
                            value={activeData.avgScore}
                            max={10}
                            size="responsive"
                            showNeedle
                            showValueText
                            className="w-full max-w-[100px]"
                          />
                          <div className="mt-1.5 text-center w-full">
                            <span className="text-xs sm:text-sm font-bold text-primary font-mono">
                              {activeData.avgScore.toFixed(1)}
                              <span className="text-[10px] text-muted-foreground font-normal">
                                /10
                              </span>
                            </span>
                            <p className="text-[10px] text-muted-foreground truncate w-full mt-0.5">
                              {activeData.evaluatedCount}{' '}
                              {activeData.evaluatedCount === 1 ? 'avaliação' : 'avaliações'}
                            </p>
                          </div>
                        </div>

                        {/* 3. Menor Percepção */}
                        <div className="flex flex-col items-center p-3 rounded-xl bg-stone-50/70 border border-metanoia-orange-100 shadow-2xs">
                          <span className="text-[11px] font-bold text-metanoia-orange-700 text-center uppercase tracking-tight mb-1">
                            Menor
                          </span>
                          <AltaPotenciaSpeedometer
                            value={activeData.worstScore}
                            max={10}
                            size="responsive"
                            showNeedle
                            showValueText
                            className="w-full max-w-[100px]"
                          />
                          <div className="mt-1.5 text-center w-full">
                            <span className="text-xs sm:text-sm font-bold text-stone-800 font-mono">
                              {activeData.worstScore.toFixed(1).replace(/\.0$/, '')}
                              <span className="text-[10px] text-muted-foreground font-normal">
                                /10
                              </span>
                            </span>
                            {activeData.worstParticipant && (
                              <p
                                className="text-[10px] text-muted-foreground truncate w-full mt-0.5"
                                title={
                                  activeData.worstParticipantsAll.length > 1
                                    ? `Menor percepção (${activeData.worstScore}): ${activeData.worstParticipantsAll.join(', ')}`
                                    : `Menor percepção: ${activeData.worstParticipant}`
                                }
                              >
                                {activeData.worstParticipant}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    /* DEMAIS PROGRAMAS: BARRAS HORIZONTAIS (Melhor, Média, Menor) */
                    <div className="space-y-3.5 py-1">
                      {/* 1. MELHOR PERCEPÇÃO */}
                      <PerceptionBarRow
                        label="Melhor percepção"
                        value={activeData.bestScore}
                        formattedValue={activeData.bestScore.toFixed(1).replace(/\.0$/, '')}
                        barColor="bg-metanoia-green-500"
                        trackColor="bg-metanoia-green-100/60"
                        textColor="text-metanoia-green-700 dark:text-metanoia-green-400"
                        participantName={activeData.bestParticipant}
                        participantList={activeData.bestParticipantsAll}
                        tooltipType="maior nota"
                      />

                      {/* 2. MÉDIA */}
                      <PerceptionBarRow
                        label="Média do programa"
                        value={activeData.avgScore}
                        formattedValue={activeData.avgScore.toFixed(1)}
                        barColor="bg-blue-500"
                        trackColor="bg-blue-100/60"
                        textColor="text-blue-700 dark:text-blue-400"
                        participantName={null}
                      />

                      {/* 3. MENOR PERCEPÇÃO */}
                      <PerceptionBarRow
                        label="Menor percepção"
                        value={activeData.worstScore}
                        formattedValue={activeData.worstScore.toFixed(1).replace(/\.0$/, '')}
                        barColor="bg-metanoia-orange-500"
                        trackColor="bg-metanoia-orange-100/60"
                        textColor="text-metanoia-orange-700 dark:text-metanoia-orange-300"
                        participantName={activeData.worstParticipant}
                        participantList={activeData.worstParticipantsAll}
                        tooltipType="menor nota"
                      />
                    </div>
                  )}

                  <div className="mt-3.5 pt-2.5 border-t border-stone-100 flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>
                      {activeData.evaluatedCount}{' '}
                      {activeData.evaluatedCount === 1
                        ? 'conversa avaliada'
                        : 'conversas avaliadas'}
                    </span>
                    <span className="font-medium text-stone-500">Escala de 0 a 10</span>
                  </div>
                </div>

                {/* SEÇÃO 2: LISTA DE PARTICIPANTES INSCRITOS */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-xs sm:text-sm font-bold uppercase tracking-wide text-stone-800 flex items-center gap-2">
                      <Users className="w-4 h-4 text-primary" />
                      Participantes Inscritos ({activeData.participantsList.length})
                    </h4>
                    {activeData.programRecord && (
                      <Link
                        to={`/participants?program=${activeData.programRecord.id}`}
                        className="text-xs text-primary hover:underline font-medium inline-flex items-center gap-1"
                        onClick={() => setSelectedCheckpoint(null)}
                      >
                        Filtrar na listagem
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    )}
                  </div>

                  {activeData.participantsList.length === 0 ? (
                    <div className="py-8 text-center rounded-xl border border-dashed border-stone-300 bg-stone-50/50">
                      <Users className="w-8 h-8 text-stone-400 mx-auto mb-2 opacity-50" />
                      <p className="text-sm font-medium text-stone-700">
                        Nenhum participante inscrito neste programa.
                      </p>
                      <p className="text-xs text-stone-400 mt-0.5">
                        Vincule clientes a este programa no cadastro de participantes.
                      </p>
                    </div>
                  ) : (
                    <ScrollArea className="max-h-64 sm:max-h-72 pr-2">
                      <div className="divide-y divide-stone-100 border border-stone-200/80 rounded-xl overflow-hidden bg-white">
                        {activeData.participantsList.map((participant) => {
                          const avatarUrl = participant.avatar
                            ? pb.files.getUrl(participant, participant.avatar)
                            : null

                          return (
                            <Link
                              key={participant.id}
                              to={`/participants/${participant.id}`}
                              onClick={() => setSelectedCheckpoint(null)}
                              className="p-3 sm:p-3.5 flex items-center justify-between gap-3 hover:bg-stone-50/80 transition-colors group block"
                              title={`Abrir cadastro de ${participant.name}`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <ParticipantAvatar
                                  name={participant.name}
                                  avatarUrl={avatarUrl}
                                  size="sm"
                                />
                                <div className="min-w-0">
                                  <p className="font-semibold text-sm text-stone-900 group-hover:text-primary transition-colors truncate">
                                    {participant.name}
                                  </p>
                                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-0.5 truncate">
                                    <Building2 className="w-3 h-3 shrink-0 text-stone-400" />
                                    <span className="truncate">
                                      {participant.company || 'Obra não informada'}
                                    </span>
                                    {participant.role && (
                                      <>
                                        <span>•</span>
                                        <span className="truncate">{participant.role}</span>
                                      </>
                                    )}
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <ProgramBadge
                                  name={activeData.checkpoint.displayName}
                                  size="sm"
                                  className="text-[11px]"
                                />
                                <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-primary transition-colors" />
                              </div>
                            </Link>
                          )
                        })}
                      </div>
                    </ScrollArea>
                  )}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

interface PerceptionBarRowProps {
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

function PerceptionBarRow({
  label,
  value,
  formattedValue,
  barColor,
  trackColor,
  textColor,
  participantName,
  participantList,
  tooltipType,
}: PerceptionBarRowProps) {
  const percentage = Math.min(100, Math.max(0, (value / 10) * 100))

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-stone-700 dark:text-stone-300">{label}</span>
        <span className={`font-bold tabular-nums ${textColor}`}>
          {formattedValue}
          <span className="text-[10px] text-muted-foreground font-normal ml-0.5">/10</span>
        </span>
      </div>

      <div className={`h-2.5 w-full rounded-full ${trackColor} overflow-hidden`}>
        <div
          className={`h-full rounded-full ${barColor} transition-all duration-500 ease-out`}
          style={{ width: `${percentage}%` }}
        />
      </div>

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
