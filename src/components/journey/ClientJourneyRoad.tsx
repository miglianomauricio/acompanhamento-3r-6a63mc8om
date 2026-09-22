import { useState, useMemo } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Milestone,
  Calendar,
  Clock,
  Sparkles,
  Zap,
  Gem,
  Flame,
  Award,
  MessageSquare,
  CheckCircle2,
  TrendingUp,
  Lightbulb,
  Wrench,
  Target,
  User,
  Compass,
  X,
} from 'lucide-react'
import { format } from 'date-fns'

export interface ClientRoadConversation {
  id: string
  date?: string
  duration?: number
  format?: string
  synthesis?: string
  consciencia?: string
  escolha?: string
  realizacao?: string
  impacto?: string
  realizacoes?: string
  resultados?: string
  regiao_de_lucro?: string
  continuidade?: string
  self_perception_index?: number | null
  status?: string
}

interface ClientJourneyRoadProps {
  currentProgramName?: string
  conversations?: ClientRoadConversation[]
  educatorName?: string
  className?: string
}

interface CheckpointConfig {
  key: string
  displayName: string
  matchKeywords: string[]
  level: number
  subtitle: string
  side: 'above' | 'below'
  // Metanoia alternating color palette
  color: {
    primary: string
    lightBg: string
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
  // Intervalo t (0 a 1) aproximado do trecho da estrada correspondente ao checkpoint
  tSegment: {
    start: number
    end: number
  }
}

const CHECKPOINTS_CONFIG: CheckpointConfig[] = [
  {
    key: 'sing',
    displayName: 'Sing',
    matchKeywords: ['sing'],
    level: 1,
    subtitle: 'O despertar da singularidade',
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
    tSegment: { start: 0.08, end: 0.22 },
  },
  {
    key: 'alta-potencia',
    displayName: 'Alta Potência',
    matchKeywords: ['alta potência', 'alta potencia'],
    level: 2,
    subtitle: 'Aceleração e performance',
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
    tSegment: { start: 0.26, end: 0.42 },
  },
  {
    key: 'riquezas',
    displayName: 'Riquezas',
    matchKeywords: ['riquezas'],
    level: 3,
    subtitle: 'Prosperidade e consistência',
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
    tSegment: { start: 0.46, end: 0.62 },
  },
  {
    key: 'devir',
    displayName: 'Devir',
    matchKeywords: ['devir', 'já é'],
    level: 4,
    subtitle: 'Transformação contínua',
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
    tSegment: { start: 0.66, end: 0.8 },
  },
  {
    key: 'maestria',
    displayName: 'Maestria',
    matchKeywords: ['maestria'],
    level: 5,
    subtitle: 'Excelência e legado',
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
    tSegment: { start: 0.83, end: 0.95 },
  },
]

// Os 6 segmentos cúbicos que formam roadD:
// M -40 460
// C 60 460, 100 442, 185 442
// C 280 442, 330 350, 435 350
// C 540 350, 590 288, 695 288
// C 800 288, 850 220, 955 220
// C 1060 220, 1100 130, 1195 130
// C 1270 130, 1340 90, 1440 80
interface BezierSegment {
  p0: { x: number; y: number }
  p1: { x: number; y: number }
  p2: { x: number; y: number }
  p3: { x: number; y: number }
}

const ROAD_BEZIERS: BezierSegment[] = [
  { p0: { x: -40, y: 460 }, p1: { x: 60, y: 460 }, p2: { x: 100, y: 442 }, p3: { x: 185, y: 442 } },
  {
    p0: { x: 185, y: 442 },
    p1: { x: 280, y: 442 },
    p2: { x: 330, y: 350 },
    p3: { x: 435, y: 350 },
  },
  {
    p0: { x: 435, y: 350 },
    p1: { x: 540, y: 350 },
    p2: { x: 590, y: 288 },
    p3: { x: 695, y: 288 },
  },
  {
    p0: { x: 695, y: 288 },
    p1: { x: 800, y: 288 },
    p2: { x: 850, y: 220 },
    p3: { x: 955, y: 220 },
  },
  {
    p0: { x: 955, y: 220 },
    p1: { x: 1060, y: 220 },
    p2: { x: 1100, y: 130 },
    p3: { x: 1195, y: 130 },
  },
  {
    p0: { x: 1195, y: 130 },
    p1: { x: 1270, y: 130 },
    p2: { x: 1340, y: 90 },
    p3: { x: 1440, y: 80 },
  },
]

function getPointOnBezier(b: BezierSegment, t: number): { x: number; y: number } {
  const mt = 1 - t
  const mt2 = mt * mt
  const mt3 = mt2 * mt
  const t2 = t * t
  const t3 = t2 * t

  const x = mt3 * b.p0.x + 3 * mt2 * t * b.p1.x + 3 * mt * t2 * b.p2.x + t3 * b.p3.x
  const y = mt3 * b.p0.y + 3 * mt2 * t * b.p1.y + 3 * mt * t2 * b.p2.y + t3 * b.p3.y
  return { x, y }
}

function getPointOnRoad(globalT: number): { x: number; y: number } {
  const clamped = Math.max(0, Math.min(1, globalT))
  const numSegs = ROAD_BEZIERS.length
  const scaled = clamped * numSegs
  let segIdx = Math.floor(scaled)
  if (segIdx >= numSegs) segIdx = numSegs - 1
  const localT = scaled - segIdx
  return getPointOnBezier(ROAD_BEZIERS[segIdx], localT)
}

export function ClientJourneyRoad({
  currentProgramName,
  conversations = [],
  educatorName = 'Educador Metanoia',
  className = '',
}: ClientJourneyRoadProps) {
  const [selectedConversation, setSelectedConversation] = useState<ClientRoadConversation | null>(
    null,
  )

  // Identificar qual checkpoint corresponde ao programa atual do participante
  const activeCheckpointKey = useMemo(() => {
    if (!currentProgramName) return null
    const lower = currentProgramName.toLowerCase()
    const found = CHECKPOINTS_CONFIG.find((cp) => cp.matchKeywords.some((kw) => lower.includes(kw)))
    return found ? found.key : null
  }, [currentProgramName])

  const activeCheckpoint = useMemo(
    () => CHECKPOINTS_CONFIG.find((cp) => cp.key === activeCheckpointKey) || null,
    [activeCheckpointKey],
  )

  // Conversas ordenadas por data (cronológica ascendente: da mais antiga para a mais recente)
  const sortedConversations = useMemo(() => {
    return [...conversations].sort((a, b) => {
      const dateA = a.date ? new Date(a.date).getTime() : 0
      const dateB = b.date ? new Date(b.date).getTime() : 0
      return dateA - dateB
    })
  }, [conversations])

  // Distribuir os pinos das conversas sobre o asfalto ao longo do trecho da etapa atual
  const conversationPins = useMemo(() => {
    if (!activeCheckpoint || sortedConversations.length === 0) return []

    const { start, end } = activeCheckpoint.tSegment
    const count = sortedConversations.length

    return sortedConversations.map((conv, idx) => {
      let tVal: number
      if (count === 1) {
        tVal = (start + end) / 2
      } else {
        tVal = start + (idx / (count - 1)) * (end - start)
      }
      const pt = getPointOnRoad(tVal)
      // Leve alternância vertical para não sobrepor a linha central pontilhada
      const yOffset = (idx % 2 === 0 ? -1 : 1) * 6
      return {
        conversation: conv,
        index: idx + 1,
        x: pt.x,
        y: pt.y + yOffset,
      }
    })
  }, [activeCheckpoint, sortedConversations])

  // Determina a cor e o tipo descritivo da conversa (ex: Encontro vs Acompanhamento)
  // Laranja Metanoia (#D76B00) e Verde Metanoia (#004538)
  const getConversationVisualMeta = (conv: ClientRoadConversation) => {
    // Se format for 'presencial' ou 'telefone' ou se a síntese contiver menção a encontro, ou intercalado por formato:
    // Distinção natural no modelo de dados de conversations:
    // format === 'presencial' | 'video' | 'telefone'
    // Presencial/vídeo presencial ou tipo encontro = Laranja #D76B00, Acompanhamento contínuo = Verde #004538
    const isEncontro =
      conv.format === 'presencial' ||
      (conv.synthesis && /encontro|reuni[aã]o|imers[aã]o/i.test(conv.synthesis))
    const color = isEncontro ? '#D76B00' : '#004538'
    const label = isEncontro ? 'Encontro' : 'Acompanhamento'
    return { isEncontro, color, label }
  }

  const roadD =
    'M -40 460 ' +
    'C 60 460, 100 442, 185 442 ' +
    'C 280 442, 330 350, 435 350 ' +
    'C 540 350, 590 288, 695 288 ' +
    'C 800 288, 850 220, 955 220 ' +
    'C 1060 220, 1100 130, 1195 130 ' +
    'C 1270 130, 1340 90, 1440 80'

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
    <Card
      className={`border-stone-200/90 shadow-sm overflow-hidden bg-gradient-to-b from-stone-50/70 via-white to-stone-50/40 ${className}`}
    >
      <CardHeader className="pb-3 border-b border-stone-200/80">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-metanoia-orange-700">
                Mapa da Minha Jornada
              </span>
              {activeCheckpoint ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-metanoia-green-50 text-metanoia-green-800 border border-metanoia-green-300">
                  <span className="w-2 h-2 rounded-full bg-metanoia-green-600 animate-pulse" />
                  Sua etapa: {activeCheckpoint.displayName}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-stone-100 text-stone-600">
                  Sem etapa ativa
                </span>
              )}
            </div>
            <CardTitle className="text-xl sm:text-2xl font-serif font-bold text-stone-900 flex items-center gap-2">
              <Milestone className="w-5 h-5 text-metanoia-orange-500" />
              Minha Jornada Metanoia
            </CardTitle>
            <p className="text-xs sm:text-sm text-stone-600 max-w-2xl">
              Sua trajetória através dos 5 programas Metanoia. A etapa em que você está inscrito
              está em destaque, com cada conversa realizada marcada sobre a estrada.
            </p>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-muted-foreground self-start sm:self-auto flex-wrap">
            {CHECKPOINTS_CONFIG.map((cp, idx) => {
              const isActive = cp.key === activeCheckpointKey
              return (
                <span key={cp.key} className="flex items-center gap-1.5">
                  <span
                    className={
                      isActive
                        ? 'font-bold text-metanoia-green-800 bg-metanoia-green-50 px-2 py-0.5 rounded border border-metanoia-green-300'
                        : 'text-stone-400 font-medium'
                    }
                  >
                    {cp.displayName}
                  </span>
                  {idx < CHECKPOINTS_CONFIG.length - 1 && <span className="text-stone-300">→</span>}
                </span>
              )
            })}
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-3 sm:p-5">
        {/* BANNER INFORMATIVO SE CLIENTE SEM ETAPA DEFINIDA */}
        {!activeCheckpoint && (
          <div className="mb-4 p-4 rounded-xl border border-dashed border-stone-300 bg-stone-50/70 text-center space-y-1.5">
            <Compass className="w-8 h-8 text-stone-400 mx-auto" />
            <p className="font-serif font-bold text-stone-800 text-base">
              Pronto para iniciar sua Jornada?
            </p>
            <p className="text-xs text-stone-500 max-w-md mx-auto">
              Sua conta ainda não está associada a uma etapa de programa. Converse com seu educador
              Metanoia para ativar sua inscrição e começar sua trajetória.
            </p>
          </div>
        )}

        {/* ============================================================== */}
        {/* VISÃO DESKTOP: Estrada Serpenteante com Pontos das Conversas   */}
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
                <filter id="clientRoadDropShadow" x="-10%" y="-10%" width="120%" height="130%">
                  <feDropShadow
                    dx="0"
                    dy="10"
                    stdDeviation="12"
                    floodColor="#001a14"
                    floodOpacity="0.25"
                  />
                </filter>

                {/* Sombra dos cartões */}
                <filter id="clientCardShadow" x="-20%" y="-20%" width="140%" height="140%">
                  <feDropShadow
                    dx="0"
                    dy="6"
                    stdDeviation="8"
                    floodColor="#001a14"
                    floodOpacity="0.12"
                  />
                </filter>

                {/* Sombra do pino de conversa */}
                <filter id="convPinShadow" x="-30%" y="-30%" width="160%" height="160%">
                  <feDropShadow
                    dx="0"
                    dy="2"
                    stdDeviation="3"
                    floodColor="#000000"
                    floodOpacity="0.35"
                  />
                </filter>

                {/* Gradiente do asfalto escuro */}
                <linearGradient id="clientAsphaltGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#002b22" />
                  <stop offset="50%" stopColor="#00352b" />
                  <stop offset="100%" stopColor="#004034" />
                </linearGradient>
              </defs>

              {/* Linhas topográficas sutis */}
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

              {/* CAMADA 1: A ESTRADA SERPENTEANTE */}
              <g filter="url(#clientRoadDropShadow)">
                <path
                  d={roadD}
                  fill="none"
                  stroke="url(#clientAsphaltGrad)"
                  strokeWidth="78"
                  strokeLinecap="butt"
                  strokeLinejoin="round"
                />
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

              {/* CAMADA 2: CONECTORES TRIANGULARES (PONTAS) */}
              {CHECKPOINTS_CONFIG.map((cp) => {
                const isActive = cp.key === activeCheckpointKey
                const isAbove = cp.side === 'above'
                const targetY = isAbove ? cp.pt.y - 10 : cp.pt.y + 10
                const originY = isAbove ? cp.pt.cardY + 84 : cp.pt.cardY - 84
                const halfW = 16

                const triPath = `M ${cp.pt.cardX - halfW} ${originY} L ${cp.pt.cardX + halfW} ${originY} L ${cp.pt.cardX} ${targetY} Z`

                return (
                  <g
                    key={`pin-triangle-${cp.key}`}
                    className="transition-all"
                    opacity={isActive ? 1 : 0.3}
                  >
                    <path
                      d={triPath}
                      fill={isActive ? cp.color.primary : '#94a3b8'}
                      opacity={isActive ? 0.95 : 0.4}
                    />
                  </g>
                )
              })}

              {/* CAMADA 3: PINOS DOS CHECKPOINTS PRINCIPAIS SOBRE O ASFALTO */}
              {CHECKPOINTS_CONFIG.map((cp) => {
                const isActive = cp.key === activeCheckpointKey

                return (
                  <g
                    key={`road-pin-${cp.key}`}
                    opacity={isActive ? 1 : 0.35}
                    style={{ pointerEvents: 'none' }}
                  >
                    {/* Halo de destaque apenas para etapa ativa */}
                    {isActive && (
                      <circle
                        cx={cp.pt.x}
                        cy={cp.pt.y}
                        r="24"
                        fill={cp.color.primary}
                        opacity="0.35"
                        className="animate-pulse"
                      />
                    )}
                    <circle
                      cx={cp.pt.x}
                      cy={cp.pt.y}
                      r={isActive ? '13' : '10'}
                      fill={isActive ? '#002820' : '#475569'}
                      stroke={isActive ? '#ffffff' : '#cbd5e1'}
                      strokeWidth={isActive ? '3.5' : '2'}
                      className="drop-shadow-xs"
                    />
                    <circle
                      cx={cp.pt.x}
                      cy={cp.pt.y}
                      r={isActive ? '5.5' : '3.5'}
                      fill={isActive ? cp.color.primary : '#94a3b8'}
                    />
                  </g>
                )
              })}

              {/* CAMADA 4: CARTÕES GRANDES (ANÉIS ALTERNADOS ACIMA/ABAIXO) */}
              {CHECKPOINTS_CONFIG.map((cp) => {
                const isActive = cp.key === activeCheckpointKey
                const isAbove = cp.side === 'above'
                const ringR = 48
                const ringStroke = 12

                return (
                  <g
                    key={`card-group-${cp.key}`}
                    className="transition-all duration-300"
                    opacity={isActive ? 1 : 0.3}
                    filter={isActive ? 'url(#clientCardShadow)' : undefined}
                    style={{ pointerEvents: 'none' }}
                  >
                    {/* Título textual */}
                    <g>
                      <text
                        x={cp.pt.cardX}
                        y={isAbove ? cp.pt.cardY - 76 : cp.pt.cardY + 84}
                        textAnchor="middle"
                        className={`font-serif text-[15px] ${
                          isActive ? 'font-bold fill-stone-900' : 'font-medium fill-stone-400'
                        }`}
                        style={{ fontFamily: 'Georgia, serif' }}
                      >
                        {cp.displayName}
                      </text>
                      <text
                        x={cp.pt.cardX}
                        y={isAbove ? cp.pt.cardY - 58 : cp.pt.cardY + 102}
                        textAnchor="middle"
                        className={`text-[11px] font-medium ${
                          isActive ? 'fill-metanoia-green-800 font-semibold' : 'fill-stone-400'
                        }`}
                      >
                        {isActive
                          ? `${sortedConversations.length} ${
                              sortedConversations.length === 1
                                ? 'conversa registrada'
                                : 'conversas registradas'
                            }`
                          : cp.subtitle}
                      </text>
                    </g>

                    {/* Fundo do anel */}
                    <circle
                      cx={cp.pt.cardX}
                      cy={cp.pt.cardY}
                      r={ringR}
                      fill="#ffffff"
                      opacity={isActive ? 1 : 0.7}
                    />
                    {/* Fundo interno suave */}
                    <circle
                      cx={cp.pt.cardX}
                      cy={cp.pt.cardY}
                      r={ringR - ringStroke / 2}
                      fill={isActive ? cp.color.lightBg : '#f1f5f9'}
                    />
                    {/* Anel grosso colorido */}
                    <circle
                      cx={cp.pt.cardX}
                      cy={cp.pt.cardY}
                      r={ringR - ringStroke / 2}
                      fill="none"
                      stroke={isActive ? cp.color.primary : '#cbd5e1'}
                      strokeWidth={isActive ? ringStroke + 2 : ringStroke}
                    />
                    {/* Borda fina externa */}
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
                        className="w-full h-full flex items-center justify-center"
                        style={{ color: isActive ? cp.color.primary : '#94a3b8' }}
                      >
                        {renderIconForCheckpoint(cp.key)}
                      </div>
                    </foreignObject>

                    {/* Badge numérica #1, #2... */}
                    <circle
                      cx={cp.pt.cardX + 34}
                      cy={cp.pt.cardY - 34}
                      r="12"
                      fill="#ffffff"
                      stroke={isActive ? cp.color.primary : '#cbd5e1'}
                      strokeWidth="2"
                    />
                    <text
                      x={cp.pt.cardX + 34}
                      y={cp.pt.cardY - 30}
                      textAnchor="middle"
                      className={`text-[10px] font-bold ${
                        isActive ? 'fill-stone-900' : 'fill-stone-400'
                      }`}
                      style={{ fontFamily: 'system-ui, sans-serif' }}
                    >
                      {cp.level}
                    </text>

                    {/* Tag "SUA ETAPA" flutuante para a etapa ativa */}
                    {isActive && (
                      <g
                        transform={`translate(${cp.pt.cardX - 42}, ${isAbove ? cp.pt.cardY - 110 : cp.pt.cardY + 115})`}
                      >
                        <rect
                          width="84"
                          height="20"
                          rx="10"
                          fill="#D76B00"
                          className="drop-shadow-xs"
                        />
                        <text
                          x="42"
                          y="13.5"
                          textAnchor="middle"
                          fill="#ffffff"
                          fontSize="9.5"
                          fontWeight="bold"
                          letterSpacing="0.05em"
                        >
                          SUA ETAPA
                        </text>
                      </g>
                    )}
                  </g>
                )
              })}

              {/* ============================================================== */}
              {/* CAMADA 5: CHECKPOINTS DAS CONVERSAS REGISTRADAS DO CLIENTE     */}
              {/* Bolinhas pequenas diretamente sobre o asfalto, com rótulo      */}
              {/* da data visível ao lado e distinção de cores Metanoia          */}
              {/* (#D76B00 Laranja para Encontro / #004538 Verde para Acompanh.) */}
              {/* ============================================================== */}
              {conversationPins.map((pin) => {
                const dateText = pin.conversation.date
                  ? format(new Date(pin.conversation.date), 'dd/MM')
                  : `#${pin.index}`
                const { isEncontro, color, label } = getConversationVisualMeta(pin.conversation)
                // Alternância do rótulo da data para legibilidade impecável (acima/abaixo da bolinha)
                const isLabelAbove = pin.index % 2 === 1
                const labelYOffset = isLabelAbove ? -18 : 18
                const pointerLineY = isLabelAbove ? -10 : 10

                return (
                  <g
                    key={`conv-pin-${pin.conversation.id}`}
                    className="cursor-pointer group"
                    onClick={() => setSelectedConversation(pin.conversation)}
                    filter="url(#convPinShadow)"
                  >
                    {/* Linha/haste indicadora sutil apontando para a data */}
                    <line
                      x1={pin.x}
                      y1={pin.y}
                      x2={pin.x}
                      y2={pin.y + pointerLineY}
                      stroke={color}
                      strokeWidth="1.5"
                      strokeDasharray="2 2"
                      opacity="0.6"
                    />

                    {/* Halo de hover/clique */}
                    <circle
                      cx={pin.x}
                      cy={pin.y}
                      r="15"
                      fill={color}
                      opacity="0.15"
                      className="transition-all group-hover:opacity-40 group-hover:scale-125"
                    />

                    {/* Bolinha pequena sobre o asfalto (conforme esboço do usuário) */}
                    {/* Borda branca nítida de contraste com o asfalto */}
                    <circle
                      cx={pin.x}
                      cy={pin.y}
                      r="7.5"
                      fill={color}
                      stroke="#ffffff"
                      strokeWidth="2.5"
                      className="transition-transform group-hover:scale-125 drop-shadow-sm"
                    />

                    {/* Núcleo interno com tom complementar para acabamento refinado */}
                    <circle
                      cx={pin.x}
                      cy={pin.y}
                      r="2.5"
                      fill="#ffffff"
                      className="pointer-events-none"
                    />

                    {/* RÓTULO DA DATA VISÍVEL AO LADO / EM CIMA DA BOLINHA */}
                    <g
                      transform={`translate(${pin.x}, ${pin.y + labelYOffset})`}
                      className="transition-all duration-200 group-hover:scale-110"
                    >
                      {/* Caixa de fundo do rótulo com cantos arredondados */}
                      <rect
                        x="-26"
                        y={isLabelAbove ? -15 : 0}
                        width="52"
                        height="16"
                        rx="8"
                        fill="#ffffff"
                        stroke={color}
                        strokeWidth="1.5"
                        className="drop-shadow-xs"
                      />
                      <text
                        x="0"
                        y={isLabelAbove ? -4 : 11}
                        textAnchor="middle"
                        fill={color}
                        fontSize="9.5"
                        fontWeight="700"
                        fontFamily="monospace, system-ui, sans-serif"
                      >
                        {dateText}
                      </text>
                    </g>
                  </g>
                )
              })}
            </svg>
          </div>
        </div>

        {/* ============================================================== */}
        {/* VISÃO MOBILE: Lista Vertical Interativa dos 5 Checkpoints      */}
        {/* ============================================================== */}
        <div className="block md:hidden space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground px-1 flex items-center justify-between">
            <span>Sequência dos Programas (5 Etapas)</span>
            {activeCheckpoint && (
              <span className="text-[11px] font-bold text-metanoia-green-800">
                Inscrito em: {activeCheckpoint.displayName}
              </span>
            )}
          </div>

          {CHECKPOINTS_CONFIG.map((cp) => {
            const isActive = cp.key === activeCheckpointKey

            return (
              <div
                key={cp.key}
                className={`w-full p-4 rounded-xl border transition-all ${
                  isActive
                    ? 'border-metanoia-green-500 bg-white shadow-sm ring-2 ring-metanoia-green-100'
                    : 'border-stone-200 bg-stone-50/50 opacity-40'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-11 h-11 rounded-full flex items-center justify-center font-bold text-sm shrink-0 border-2 ${
                        isActive
                          ? 'text-white border-white shadow-sm'
                          : 'text-stone-400 bg-stone-200 border-stone-300'
                      }`}
                      style={{
                        background: isActive ? cp.color.primary : undefined,
                      }}
                    >
                      {cp.level}
                    </div>

                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`font-bold text-base ${
                            isActive ? 'text-stone-900' : 'text-stone-500'
                          }`}
                        >
                          {cp.displayName}
                        </span>
                        {isActive && (
                          <Badge className="bg-metanoia-orange-500 text-white text-[10px] px-2 py-0">
                            Sua Etapa
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-stone-500 mt-0.5">{cp.subtitle}</p>
                    </div>
                  </div>
                </div>

                {/* Se for a etapa ativa e houver conversas, listar no mobile */}
                {isActive && (
                  <div className="mt-4 pt-3 border-t border-stone-100 space-y-2">
                    <span className="text-[11px] font-semibold text-stone-700 block">
                      Conversas nesta etapa ({sortedConversations.length}):
                    </span>

                    {sortedConversations.length === 0 ? (
                      <p className="text-xs text-stone-400 italic py-2">
                        Nenhuma conversa registrada ainda.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 gap-2">
                        {sortedConversations.map((conv, idx) => {
                          const { isEncontro, color, label } = getConversationVisualMeta(conv)
                          return (
                            <button
                              key={conv.id}
                              type="button"
                              onClick={() => setSelectedConversation(conv)}
                              className="w-full text-left p-2.5 rounded-lg border border-stone-200 bg-stone-50/70 hover:bg-stone-100/70 transition-colors flex items-center justify-between text-xs"
                            >
                              <span className="font-semibold text-stone-900 flex items-center gap-2">
                                <span
                                  className="w-5 h-5 rounded-full text-white flex items-center justify-center text-[10px] font-mono font-bold"
                                  style={{ backgroundColor: color }}
                                >
                                  {idx + 1}
                                </span>
                                <span>
                                  {conv.date
                                    ? format(new Date(conv.date), 'dd/MM/yyyy')
                                    : 'Conversa registrada'}
                                </span>
                                <Badge
                                  variant="outline"
                                  className="text-[9.5px] px-1.5 py-0 font-medium"
                                  style={{ color, borderColor: color }}
                                >
                                  {label}
                                </Badge>
                              </span>
                              <span className="text-[11px] text-metanoia-green-700 font-medium">
                                Ver detalhes →
                              </span>
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {/* Legenda e Rodapé explicativo */}
        <div className="mt-4 pt-3 border-t border-stone-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-muted-foreground">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="font-semibold text-stone-700">Legenda dos registros:</span>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#D76B00] border border-white shadow-2xs" />
              <span className="text-stone-600">Encontro</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#004538] border border-white shadow-2xs" />
              <span className="text-stone-600">Acompanhamento</span>
            </div>
            <span className="hidden sm:inline text-stone-300">•</span>
            <span className="text-stone-500">Pontos sobre o asfalto com data visível ao lado</span>
          </div>
          {activeCheckpoint && (
            <span className="font-medium text-stone-600">
              {sortedConversations.length === 0
                ? 'Nenhuma conversa registrada ainda.'
                : `${sortedConversations.length} conversa(s) registrada(s) na etapa ${activeCheckpoint.displayName}`}
            </span>
          )}
        </div>
      </CardContent>

      {/* ============================================================== */}
      {/* POPUP (DIALOG) COM O REGISTRO COMPLETO DA CONVERSA             */}
      {/* ============================================================== */}
      <Dialog
        open={!!selectedConversation}
        onOpenChange={(open) => {
          if (!open) setSelectedConversation(null)
        }}
      >
        <DialogContent className="max-w-2xl w-[95vw] p-0 overflow-hidden sm:rounded-2xl max-h-[92vh] flex flex-col">
          {selectedConversation && (
            <>
              {/* Header com estilo Metanoia */}
              <DialogHeader
                className="p-5 sm:p-6 pb-4 text-white"
                style={{
                  background: 'linear-gradient(135deg, #004538 0%, #12584a 100%)',
                }}
              >
                <div className="flex items-center justify-between gap-3 pr-6">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/20 text-white">
                        {getConversationVisualMeta(selectedConversation).label}
                      </span>
                      {selectedConversation.format && (
                        <span className="text-xs text-white/80 capitalize">
                          • {selectedConversation.format}
                        </span>
                      )}
                      {selectedConversation.duration && (
                        <span className="text-xs text-white/80 flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {selectedConversation.duration} min
                        </span>
                      )}
                    </div>
                    <DialogTitle className="text-2xl font-serif font-bold text-white tracking-tight flex items-center gap-2">
                      <Calendar className="w-5 h-5 text-metanoia-orange-400" />
                      {selectedConversation.date
                        ? format(new Date(selectedConversation.date), 'dd/MM/yyyy')
                        : 'Conversa Registrada'}
                    </DialogTitle>
                  </div>
                </div>
                <DialogDescription className="text-white/85 text-xs sm:text-sm mt-1 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5" />
                  Acompanhamento com {educatorName}
                </DialogDescription>
              </DialogHeader>

              {/* Corpo com todos os campos da conversa (mesmo do Diário) */}
              <div className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1">
                {/* Síntese da Conversa */}
                {selectedConversation.synthesis && (
                  <div className="p-4 bg-metanoia-orange-50/70 rounded-xl text-stone-800 border-l-4 border-metanoia-orange-400 shadow-2xs">
                    <span className="text-xs font-bold uppercase tracking-wider text-metanoia-orange-800 block mb-1">
                      Síntese da Conversa
                    </span>
                    <p className="italic text-sm sm:text-base leading-relaxed">
                      "{selectedConversation.synthesis}"
                    </p>
                  </div>
                )}

                {/* Grid dos Blocos de Conteúdo */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {/* Revelação / Consciência */}
                  {selectedConversation.consciencia && (
                    <div className="p-4 rounded-xl bg-stone-50/80 border border-stone-200/80 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-primary font-semibold text-xs uppercase tracking-wide">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Revelação (Consciência)</span>
                      </div>
                      <p className="text-xs sm:text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                        {selectedConversation.consciencia}
                      </p>
                    </div>
                  )}

                  {/* Significado / Escolha */}
                  {selectedConversation.escolha && (
                    <div className="p-4 rounded-xl bg-stone-50/80 border border-stone-200/80 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-primary font-semibold text-xs uppercase tracking-wide">
                        <Lightbulb className="w-3.5 h-3.5" />
                        <span>Significação & Escolha</span>
                      </div>
                      <p className="text-xs sm:text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                        {selectedConversation.escolha}
                      </p>
                    </div>
                  )}

                  {/* Experimentação Prática */}
                  {selectedConversation.realizacao && (
                    <div className="p-4 rounded-xl bg-stone-50/80 border border-stone-200/80 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-metanoia-orange-700 font-semibold text-xs uppercase tracking-wide">
                        <Wrench className="w-3.5 h-3.5" />
                        <span>Experimentação Prática</span>
                      </div>
                      <p className="text-xs sm:text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                        {selectedConversation.realizacao}
                      </p>
                    </div>
                  )}

                  {/* Incorporação & Impacto */}
                  {selectedConversation.impacto && (
                    <div className="p-4 rounded-xl bg-stone-50/80 border border-stone-200/80 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-metanoia-orange-700 font-semibold text-xs uppercase tracking-wide">
                        <Target className="w-3.5 h-3.5" />
                        <span>Incorporação & Impacto</span>
                      </div>
                      <p className="text-xs sm:text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                        {selectedConversation.impacto}
                      </p>
                    </div>
                  )}

                  {/* Realizações Percebidas (3R) */}
                  {selectedConversation.realizacoes && (
                    <div className="p-4 rounded-xl bg-metanoia-green-50/50 border border-metanoia-green-200/70 space-y-1.5 md:col-span-2">
                      <div className="flex items-center gap-1.5 text-metanoia-green-800 font-semibold text-xs uppercase tracking-wide">
                        <CheckCircle2 className="w-3.5 h-3.5 text-metanoia-green-600" />
                        <span>Realizações Percebidas</span>
                      </div>
                      <p className="text-xs sm:text-sm text-stone-800 whitespace-pre-wrap leading-relaxed">
                        {selectedConversation.realizacoes}
                      </p>
                    </div>
                  )}

                  {/* Resultados Concretos (3R) */}
                  {selectedConversation.resultados && (
                    <div className="p-4 rounded-xl bg-metanoia-green-50/50 border border-metanoia-green-200/70 space-y-1.5 md:col-span-2">
                      <div className="flex items-center gap-1.5 text-metanoia-green-800 font-semibold text-xs uppercase tracking-wide">
                        <TrendingUp className="w-3.5 h-3.5 text-metanoia-green-600" />
                        <span>Resultados Concretos</span>
                      </div>
                      <p className="text-xs sm:text-sm text-stone-800 whitespace-pre-wrap leading-relaxed">
                        {selectedConversation.resultados}
                      </p>
                    </div>
                  )}
                </div>

                {/* Continuidade & Próximos Passos */}
                {selectedConversation.continuidade && (
                  <div className="p-4 bg-stone-100/70 rounded-xl text-stone-800 border border-stone-200/70 space-y-1">
                    <span className="text-xs font-bold uppercase tracking-wider text-stone-700 block">
                      Continuidade & Próximos Passos
                    </span>
                    <p className="text-xs sm:text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                      {selectedConversation.continuidade}
                    </p>
                  </div>
                )}

                {/* Autoavaliação / Índice de Percepção se houver */}
                {selectedConversation.self_perception_index != null && (
                  <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 flex items-center justify-between text-xs">
                    <span className="font-semibold text-stone-700">
                      Índice de percepção nesta conversa:
                    </span>
                    <span className="font-bold font-mono text-primary text-sm">
                      {selectedConversation.self_perception_index}/10
                    </span>
                  </div>
                )}
              </div>

              {/* Botão Fechar no rodapé do diálogo */}
              <div className="p-4 border-t border-stone-100 bg-stone-50/60 flex justify-end">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedConversation(null)}
                  className="text-xs"
                >
                  Fechar
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  )
}
