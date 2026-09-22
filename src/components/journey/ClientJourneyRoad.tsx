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
  CheckCircle2,
  TrendingUp,
  Lightbulb,
  Wrench,
  Target,
  User,
  Compass,
  ArrowRight,
  Flag,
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

export interface ProgramStepConfig {
  key: string
  displayName: string
  matchKeywords: string[]
  level: number
  subtitle: string
  color: string
  accentColor: string
}

export const ALL_PROGRAMS: ProgramStepConfig[] = [
  {
    key: 'sing',
    displayName: 'Sing',
    matchKeywords: ['sing'],
    level: 1,
    subtitle: 'O despertar da singularidade',
    color: '#004538',
    accentColor: '#10b981',
  },
  {
    key: 'alta-potencia',
    displayName: 'Alta Potência',
    matchKeywords: ['alta potência', 'alta potencia'],
    level: 2,
    subtitle: 'Aceleração e performance',
    color: '#D76B00',
    accentColor: '#f97316',
  },
  {
    key: 'riquezas',
    displayName: 'Riquezas',
    matchKeywords: ['riquezas'],
    level: 3,
    subtitle: 'Prosperidade e consistência',
    color: '#096350',
    accentColor: '#14b8a6',
  },
  {
    key: 'devir',
    displayName: 'Devir',
    matchKeywords: ['devir', 'já é'],
    level: 4,
    subtitle: 'Transformação contínua',
    color: '#E57A08',
    accentColor: '#f59e0b',
  },
  {
    key: 'maestria',
    displayName: 'Maestria',
    matchKeywords: ['maestria'],
    level: 5,
    subtitle: 'Excelência e legado',
    color: '#004538',
    accentColor: '#10b981',
  },
]

// Identifica se um registro de conversa é um "Encontro" (#D76B00 laranja)
// ou "Acompanhamento" (#004538 verde)
export function classifyConversation(conv: ClientRoadConversation): {
  isEncontro: boolean
  typeLabel: string
  color: string
} {
  const isEncontro =
    conv.format === 'presencial' ||
    Boolean(conv.synthesis && /encontro|reuni[aã]o|imers[aã]o/i.test(conv.synthesis))

  if (isEncontro) {
    return {
      isEncontro: true,
      typeLabel: 'Data de encontro',
      color: '#D76B00',
    }
  }

  return {
    isEncontro: false,
    typeLabel: 'Data de acompanhamento',
    color: '#004538',
  }
}

// Interpolação cúbica de Bézier para coordenadas (x, y) e vetor tangente/normal
function getBezierPointAndNormal(
  p0: { x: number; y: number },
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  p3: { x: number; y: number },
  t: number,
) {
  const clampedT = Math.max(0, Math.min(1, t))
  const mt = 1 - clampedT
  const mt2 = mt * mt
  const mt3 = mt2 * mt
  const t2 = clampedT * clampedT
  const t3 = t2 * clampedT

  const x = mt3 * p0.x + 3 * mt2 * clampedT * p1.x + 3 * mt * t2 * p2.x + t3 * p3.x
  const y = mt3 * p0.y + 3 * mt2 * clampedT * p1.y + 3 * mt * t2 * p2.y + t3 * p3.y

  // Derivada primeira (tangente)
  const dx = 3 * mt2 * (p1.x - p0.x) + 6 * mt * clampedT * (p2.x - p1.x) + 3 * t2 * (p3.x - p2.x)
  const dy = 3 * mt2 * (p1.y - p0.y) + 6 * mt * clampedT * (p2.y - p1.y) + 3 * t2 * (p3.y - p2.y)

  const len = Math.hypot(dx, dy) || 1
  // Normal perpendicular unitária (-dy, dx)
  const nx = -dy / len
  const ny = dx / len

  return { x, y, nx, ny }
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

  // Encontrar o índice do programa atual do participante
  const currentProgramIndex = useMemo(() => {
    if (!currentProgramName) return -1
    const lower = currentProgramName.toLowerCase()
    return ALL_PROGRAMS.findIndex((p) => p.matchKeywords.some((kw) => lower.includes(kw)))
  }, [currentProgramName])

  const currentProgram = currentProgramIndex >= 0 ? ALL_PROGRAMS[currentProgramIndex] : null

  // Determinar o ponto final do trecho:
  // Se for Maestria (último programa), o trecho vivido é Maestria até Fechamento/Legado
  // Se for qualquer outro programa (ex: Sing, Alta Potência, Riquezas, Devir),
  // o ponto final é o programa seguinte (Sing → Alta Potência, Alta Potência → Riquezas, etc)
  const endPointConfig = useMemo(() => {
    if (currentProgramIndex < 0) return null
    if (currentProgramIndex === ALL_PROGRAMS.length - 1) {
      // Maestria: ponto final é o Fechamento / Legado
      return {
        key: 'legado',
        displayName: 'Legado & Maestria',
        subtitle: 'Consolidação e fechamento da jornada',
        color: '#004538',
        accentColor: '#10b981',
        isClosure: true,
      }
    }
    const next = ALL_PROGRAMS[currentProgramIndex + 1]
    return {
      key: next.key,
      displayName: next.displayName,
      subtitle: next.subtitle,
      color: next.color,
      accentColor: next.accentColor,
      isClosure: false,
    }
  }, [currentProgramIndex])

  // Conversas ordenadas cronologicamente (da mais antiga para a mais recente)
  const sortedConversations = useMemo(() => {
    return [...conversations].sort((a, b) => {
      const dateA = a.date ? new Date(a.date).getTime() : 0
      const dateB = b.date ? new Date(b.date).getTime() : 0
      return dateA - dateB
    })
  }, [conversations])

  // Separação em duas séries de dados:
  // 1. Encontros (laranja #D76B00) - ficam SOBRE o asfalto da estrada
  // 2. Acompanhamentos (verde #004538) - ficam AO LADO da estrada como marcos paralelos
  const { encontros, acompanhamentos } = useMemo(() => {
    const encList: ClientRoadConversation[] = []
    const acpList: ClientRoadConversation[] = []

    sortedConversations.forEach((conv) => {
      const meta = classifyConversation(conv)
      if (meta.isEncontro) {
        encList.push(conv)
      } else {
        acpList.push(conv)
      }
    })

    return { encontros: encList, acompanhamentos: acpList }
  }, [sortedConversations])

  // Geometria da curva serpentina do trecho:
  // ViewBox 1200 x 480
  // Início em (140, 370) no círculo do programa atual
  // Ponto final em (1060, 110) no círculo seguinte
  // Control points criando uma curva em S suave, diagonal e elegante
  const curvePoints = {
    p0: { x: 140, y: 370 },
    p1: { x: 420, y: 440 },
    p2: { x: 780, y: 50 },
    p3: { x: 1060, y: 110 },
  }

  const roadD = `M ${curvePoints.p0.x} ${curvePoints.p0.y} C ${curvePoints.p1.x} ${curvePoints.p1.y}, ${curvePoints.p2.x} ${curvePoints.p2.y}, ${curvePoints.p3.x} ${curvePoints.p3.y}`

  // Mapear posições para Encontros SOBRE o asfalto (t de 0.18 a 0.82)
  const encontroMarkers = useMemo(() => {
    if (encontros.length === 0) return []
    const startT = 0.2
    const endT = 0.8
    const count = encontros.length

    return encontros.map((conv, idx) => {
      const t = count === 1 ? 0.5 : startT + (idx / (count - 1)) * (endT - startT)
      const pt = getBezierPointAndNormal(
        curvePoints.p0,
        curvePoints.p1,
        curvePoints.p2,
        curvePoints.p3,
        t,
      )
      // Alternância de rótulo acima/abaixo para legibilidade impecável
      const isAbove = idx % 2 === 0
      return {
        conversation: conv,
        index: idx + 1,
        x: pt.x,
        y: pt.y,
        isAbove,
        dateFormatted: conv.date ? format(new Date(conv.date), 'dd/MM') : `#${idx + 1}`,
      }
    })
  }, [encontros, curvePoints])

  // Mapear posições para Acompanhamentos AO LADO da estrada (offset paralelo via normal da curva)
  const acompanhamentoMarkers = useMemo(() => {
    if (acompanhamentos.length === 0) return []
    const startT = 0.16
    const endT = 0.84
    const count = acompanhamentos.length

    return acompanhamentos.map((conv, idx) => {
      const t = count === 1 ? 0.5 : startT + (idx / (count - 1)) * (endT - startT)
      const pt = getBezierPointAndNormal(
        curvePoints.p0,
        curvePoints.p1,
        curvePoints.p2,
        curvePoints.p3,
        t,
      )
      // Distância ao lado da estrada:
      // O asfalto tem raio ~36 (largura 72).
      // Colocamos o marco a 56px ao lado da linha central (fora da margem do asfalto)
      // Alternamos lado superior/inferior para distribuir harmoniosamente ao longo da viagem
      const side = idx % 2 === 0 ? 1 : -1
      const offsetDist = 58 * side
      const markerX = pt.x + pt.nx * offsetDist
      const markerY = pt.y + pt.ny * offsetDist

      // Ponto de conexão na borda do asfalto
      const roadEdgeX = pt.x + pt.nx * (36 * side)
      const roadEdgeY = pt.y + pt.ny * (36 * side)

      const isLabelAbove = side > 0

      return {
        conversation: conv,
        index: idx + 1,
        x: markerX,
        y: markerY,
        edgeX: roadEdgeX,
        edgeY: roadEdgeY,
        isLabelAbove,
        dateFormatted: conv.date ? format(new Date(conv.date), 'dd/MM') : `#${idx + 1}`,
      }
    })
  }, [acompanhamentos, curvePoints])

  const renderIconForProgram = (key?: string) => {
    switch (key) {
      case 'sing':
        return <Sparkles className="w-7 h-7 text-white" />
      case 'alta-potencia':
        return <Zap className="w-7 h-7 text-white" />
      case 'riquezas':
        return <Gem className="w-7 h-7 text-white" />
      case 'devir':
        return <Flame className="w-7 h-7 text-white" />
      case 'maestria':
        return <Award className="w-7 h-7 text-white" />
      case 'legado':
        return <Flag className="w-7 h-7 text-white" />
      default:
        return <Milestone className="w-7 h-7 text-white" />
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
                Minha Jornada Metanoia
              </span>
              {currentProgram ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-metanoia-orange-50 text-metanoia-orange-900 border border-metanoia-orange-200">
                  <span className="w-2 h-2 rounded-full bg-metanoia-orange-600 animate-pulse" />
                  Sua etapa: {currentProgram.displayName}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-stone-100 text-stone-600">
                  Sem programa definido
                </span>
              )}
            </div>
            <CardTitle className="text-xl sm:text-2xl font-serif font-bold text-stone-900 flex items-center gap-2">
              <Milestone className="w-5 h-5 text-metanoia-orange-500" />
              Trecho da Sua Jornada
            </CardTitle>
            <p className="text-xs sm:text-sm text-stone-600 max-w-2xl">
              Zoom exclusivo no trecho do programa em que você está inscrito. Acompanhe os marcos
              vividos e veja para onde sua trajetória aponta.
            </p>
          </div>

          {/* Rótulo de navegação do trecho: Etapa Atual → Próxima Etapa */}
          {currentProgram && endPointConfig && (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-stone-200 shadow-2xs text-xs self-start sm:self-auto">
              <span className="font-bold text-metanoia-orange-700">
                {currentProgram.displayName}
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-stone-400" />
              <span className="font-medium text-stone-600">{endPointConfig.displayName}</span>
            </div>
          )}
        </div>
      </CardHeader>

      <CardContent className="p-3 sm:p-5">
        {/* ============================================================== */}
        {/* ESTADO VAZIO: CLIENTE SEM PROGRAMA DEFINIDO                    */}
        {/* ============================================================== */}
        {!currentProgram ? (
          <div className="p-8 sm:p-12 rounded-2xl border border-dashed border-stone-300 bg-stone-50/70 text-center space-y-3">
            <div className="w-14 h-14 rounded-full bg-stone-100 flex items-center justify-center mx-auto text-stone-400">
              <Compass className="w-7 h-7" />
            </div>
            <h3 className="font-serif font-bold text-stone-800 text-lg sm:text-xl">
              Pronto para iniciar sua Jornada?
            </h3>
            <p className="text-xs sm:text-sm text-stone-500 max-w-md mx-auto leading-relaxed">
              Sua conta ainda não está vinculada a um programa ativo da Metanoia. Converse com seu
              educador para definir sua etapa inicial e visualizar sua estrada de desenvolvimento.
            </p>
          </div>
        ) : (
          <>
            {/* ============================================================== */}
            {/* VISÃO DESKTOP: TRECHO VIVIDO EM DIAGONAL COM ZOOM EXCLUSIVO    */}
            {/* ============================================================== */}
            <div className="hidden md:block relative w-full rounded-2xl overflow-hidden border border-emerald-950/15 shadow-inner bg-gradient-to-tr from-[#f4f8f5] via-[#fafcfb] to-[#f7f9f8]">
              {/* Iluminação suave de fundo */}
              <div className="absolute inset-0 pointer-events-none">
                <div className="absolute -top-16 -right-16 w-96 h-96 bg-gradient-to-bl from-metanoia-orange-100/25 via-transparent to-transparent rounded-full blur-3xl" />
                <div className="absolute -bottom-16 -left-16 w-96 h-96 bg-gradient-to-tr from-emerald-100/35 via-transparent to-transparent rounded-full blur-3xl" />
              </div>

              <div className="relative w-full py-4 select-none">
                <svg
                  viewBox="0 0 1200 480"
                  className="w-full h-auto drop-shadow-sm"
                  style={{ maxHeight: '560px' }}
                >
                  <defs>
                    {/* Sombra da estrada */}
                    <filter id="roadSegmentShadow" x="-10%" y="-10%" width="120%" height="130%">
                      <feDropShadow
                        dx="0"
                        dy="8"
                        stdDeviation="10"
                        floodColor="#001a14"
                        floodOpacity="0.28"
                      />
                    </filter>

                    {/* Sombra dos círculos de etapa */}
                    <filter id="endpointCircleShadow" x="-30%" y="-30%" width="160%" height="160%">
                      <feDropShadow
                        dx="0"
                        dy="6"
                        stdDeviation="8"
                        floodColor="#001a14"
                        floodOpacity="0.2"
                      />
                    </filter>

                    {/* Sombra dos pontos/bolinhas */}
                    <filter id="pointDropShadow" x="-40%" y="-40%" width="180%" height="180%">
                      <feDropShadow
                        dx="0"
                        dy="2"
                        stdDeviation="3"
                        floodColor="#000000"
                        floodOpacity="0.35"
                      />
                    </filter>

                    {/* Gradiente do asfalto escuro Metanoia */}
                    <linearGradient id="roadSegmentAsphalt" x1="0%" y1="100%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#002b22" />
                      <stop offset="50%" stopColor="#00352b" />
                      <stop offset="100%" stopColor="#004034" />
                    </linearGradient>

                    {/* Gradiente do selo SUA ETAPA */}
                    <linearGradient id="badgeSuaEtapaGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#D76B00" />
                      <stop offset="100%" stopColor="#ff8a1e" />
                    </linearGradient>
                  </defs>

                  {/* Linhas topográficas sutis de fundo */}
                  <path
                    d="M 50 430 C 400 460, 800 280, 1150 180"
                    fill="none"
                    stroke="#004538"
                    strokeWidth="1"
                    strokeOpacity="0.05"
                  />
                  <path
                    d="M 50 300 C 450 330, 750 140, 1150 60"
                    fill="none"
                    stroke="#004538"
                    strokeWidth="1"
                    strokeOpacity="0.04"
                  />

                  {/* ============================================================== */}
                  {/* CAMADA 1: A ESTRADA SERPENTEANTE DO TRECHO                     */}
                  {/* Visual Metanoia: asfalto escuro, bordas brancas, faixa central */}
                  {/* ============================================================== */}
                  <g filter="url(#roadSegmentShadow)">
                    {/* Asfalto escuro (largura 72) */}
                    <path
                      d={roadD}
                      fill="none"
                      stroke="url(#roadSegmentAsphalt)"
                      strokeWidth="72"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {/* Faixa branca da borda superior */}
                    <path
                      d={roadD}
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth="3"
                      strokeOpacity="0.9"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      transform="translate(0, -32)"
                    />
                    {/* Faixa branca da borda inferior */}
                    <path
                      d={roadD}
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth="3"
                      strokeOpacity="0.9"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      transform="translate(0, 32)"
                    />
                    {/* Faixa central tracejada (linhas brancas pontilhadas da estrada) */}
                    <path
                      d={roadD}
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth="2.5"
                      strokeDasharray="12 12"
                      strokeOpacity="0.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </g>

                  {/* ============================================================== */}
                  {/* CAMADA 2: ACOMPANHAMENTOS / CONVERSAS (AO LADO DA ESTRADA)     */}
                  {/* Cor verde #004538, marcos paralelos que 'ajudam a mantê-lo     */}
                  {/* na estrada', com data visível ao lado e guia pontilhada        */}
                  {/* ============================================================== */}
                  {acompanhamentoMarkers.map((marker) => {
                    const labelYOffset = marker.isLabelAbove ? -14 : 16

                    return (
                      <g
                        key={`acp-marker-${marker.conversation.id}`}
                        className="cursor-pointer group"
                        onClick={() => setSelectedConversation(marker.conversation)}
                        filter="url(#pointDropShadow)"
                      >
                        {/* Linha-guia conectando o ponto ao lado com a borda da estrada */}
                        <line
                          x1={marker.x}
                          y1={marker.y}
                          x2={marker.edgeX}
                          y2={marker.edgeY}
                          stroke="#004538"
                          strokeWidth="1.5"
                          strokeDasharray="3 3"
                          opacity="0.55"
                        />

                        {/* Halo ao passar o mouse */}
                        <circle
                          cx={marker.x}
                          cy={marker.y}
                          r="16"
                          fill="#004538"
                          opacity="0.15"
                          className="transition-all group-hover:opacity-35 group-hover:scale-125"
                        />

                        {/* Ponto pequeno verde ao lado da estrada */}
                        <circle
                          cx={marker.x}
                          cy={marker.y}
                          r="7"
                          fill="#004538"
                          stroke="#ffffff"
                          strokeWidth="2.5"
                          className="transition-transform group-hover:scale-125"
                        />
                        <circle
                          cx={marker.x}
                          cy={marker.y}
                          r="2"
                          fill="#ffffff"
                          className="pointer-events-none"
                        />

                        {/* Rótulo da data visível ao lado do ponto */}
                        <g
                          transform={`translate(${marker.x}, ${marker.y + labelYOffset})`}
                          className="transition-all duration-200 group-hover:scale-110"
                        >
                          <rect
                            x="-25"
                            y={marker.isLabelAbove ? -15 : 0}
                            width="50"
                            height="16"
                            rx="8"
                            fill="#ffffff"
                            stroke="#004538"
                            strokeWidth="1.5"
                            className="drop-shadow-xs"
                          />
                          <text
                            x="0"
                            y={marker.isLabelAbove ? -3.5 : 11.5}
                            textAnchor="middle"
                            fill="#004538"
                            fontSize="9"
                            fontWeight="700"
                            fontFamily="monospace, system-ui, sans-serif"
                          >
                            {marker.dateFormatted}
                          </text>
                        </g>
                      </g>
                    )
                  })}

                  {/* ============================================================== */}
                  {/* CAMADA 3: ENCONTROS (BOLINHAS PEQUENAS SOBRE O ASFALTO)       */}
                  {/* Cor laranja #D76B00, ordenadas por data, rótulo visível ao lado*/}
                  {/* ============================================================== */}
                  {encontroMarkers.map((marker) => {
                    const labelYOffset = marker.isAbove ? -20 : 20
                    const pointerLineY = marker.isAbove ? -10 : 10

                    return (
                      <g
                        key={`enc-marker-${marker.conversation.id}`}
                        className="cursor-pointer group"
                        onClick={() => setSelectedConversation(marker.conversation)}
                        filter="url(#pointDropShadow)"
                      >
                        {/* Haste sutil para afastar a caixinha da data */}
                        <line
                          x1={marker.x}
                          y1={marker.y}
                          x2={marker.x}
                          y2={marker.y + pointerLineY}
                          stroke="#D76B00"
                          strokeWidth="1.5"
                          strokeDasharray="2 2"
                          opacity="0.7"
                        />

                        {/* Halo ao passar o mouse */}
                        <circle
                          cx={marker.x}
                          cy={marker.y}
                          r="16"
                          fill="#D76B00"
                          opacity="0.2"
                          className="transition-all group-hover:opacity-40 group-hover:scale-125"
                        />

                        {/* Bolinha pequena laranja sobre o asfalto */}
                        <circle
                          cx={marker.x}
                          cy={marker.y}
                          r="7.5"
                          fill="#D76B00"
                          stroke="#ffffff"
                          strokeWidth="2.5"
                          className="transition-transform group-hover:scale-125"
                        />
                        <circle
                          cx={marker.x}
                          cy={marker.y}
                          r="2.5"
                          fill="#ffffff"
                          className="pointer-events-none"
                        />

                        {/* Rótulo da data visível ao lado da bolinha */}
                        <g
                          transform={`translate(${marker.x}, ${marker.y + labelYOffset})`}
                          className="transition-all duration-200 group-hover:scale-110"
                        >
                          <rect
                            x="-26"
                            y={marker.isAbove ? -15 : 0}
                            width="52"
                            height="16"
                            rx="8"
                            fill="#ffffff"
                            stroke="#D76B00"
                            strokeWidth="1.5"
                            className="drop-shadow-xs"
                          />
                          <text
                            x="0"
                            y={marker.isAbove ? -3.5 : 11.5}
                            textAnchor="middle"
                            fill="#D76B00"
                            fontSize="9.5"
                            fontWeight="700"
                            fontFamily="monospace, system-ui, sans-serif"
                          >
                            {marker.dateFormatted}
                          </text>
                        </g>
                      </g>
                    )
                  })}

                  {/* ============================================================== */}
                  {/* CAMADA 4: CÍRCULO INICIAL DO TRECHO (PROGRAMA ATUAL)           */}
                  {/* Selo 'SUA ETAPA' em destaque sobre o círculo                   */}
                  {/* ============================================================== */}
                  <g
                    transform={`translate(${curvePoints.p0.x}, ${curvePoints.p0.y})`}
                    filter="url(#endpointCircleShadow)"
                  >
                    {/* Pulso / Halo suave */}
                    <circle
                      cx="0"
                      cy="0"
                      r="54"
                      fill={currentProgram.color}
                      opacity="0.18"
                      className="animate-pulse"
                    />

                    {/* Fundo do círculo inicial */}
                    <circle
                      cx="0"
                      cy="0"
                      r="42"
                      fill="#ffffff"
                      stroke={currentProgram.color}
                      strokeWidth="6"
                    />
                    <circle cx="0" cy="0" r="36" fill={currentProgram.color} />

                    {/* Ícone no centro do círculo inicial */}
                    <g transform="translate(-14, -14)">
                      {renderIconForProgram(currentProgram.key)}
                    </g>

                    {/* SELO 'SUA ETAPA' NO CÍRCULO INICIAL */}
                    <g transform="translate(-46, -64)">
                      <rect
                        width="92"
                        height="22"
                        rx="11"
                        fill="url(#badgeSuaEtapaGrad)"
                        stroke="#ffffff"
                        strokeWidth="2"
                        className="drop-shadow-sm"
                      />
                      <text
                        x="46"
                        y="14.5"
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize="10"
                        fontWeight="800"
                        letterSpacing="0.06em"
                      >
                        SUA ETAPA
                      </text>
                    </g>

                    {/* Rótulo de texto abaixo do círculo */}
                    <g transform="translate(0, 62)">
                      <text
                        x="0"
                        y="0"
                        textAnchor="middle"
                        className="font-serif font-bold text-[15px] fill-stone-900"
                        style={{ fontFamily: 'Georgia, serif' }}
                      >
                        {currentProgram.displayName}
                      </text>
                      <text
                        x="0"
                        y="16"
                        textAnchor="middle"
                        className="text-[11px] font-medium fill-stone-500"
                      >
                        Ponto de partida atual
                      </text>
                    </g>
                  </g>

                  {/* ============================================================== */}
                  {/* CAMADA 5: CÍRCULO FINAL DO TRECHO (PROGRAMA SEGUINTE)          */}
                  {/* Mostra o que o cliente pode viver pela frente                 */}
                  {/* ============================================================== */}
                  {endPointConfig && (
                    <g
                      transform={`translate(${curvePoints.p3.x}, ${curvePoints.p3.y})`}
                      filter="url(#endpointCircleShadow)"
                    >
                      {/* Círculo do ponto final */}
                      <circle
                        cx="0"
                        cy="0"
                        r="38"
                        fill="#ffffff"
                        stroke={endPointConfig.color}
                        strokeWidth="5"
                        strokeDasharray={endPointConfig.isClosure ? 'none' : '6 3'}
                      />
                      <circle cx="0" cy="0" r="32" fill={endPointConfig.color} />

                      {/* Ícone no centro */}
                      <g transform="translate(-14, -14)">
                        {renderIconForProgram(endPointConfig.key)}
                      </g>

                      {/* Selo 'O QUE VEM PELA FRENTE' ou 'FECHAMENTO' */}
                      <g transform="translate(-62, -56)">
                        <rect
                          width="124"
                          height="20"
                          rx="10"
                          fill="#004538"
                          stroke="#ffffff"
                          strokeWidth="1.5"
                          className="drop-shadow-xs"
                        />
                        <text
                          x="62"
                          y="13.5"
                          textAnchor="middle"
                          fill="#ffffff"
                          fontSize="9"
                          fontWeight="700"
                          letterSpacing="0.04em"
                        >
                          {endPointConfig.isClosure ? 'FECHAMENTO' : 'O QUE VEM PELA FRENTE'}
                        </text>
                      </g>

                      {/* Rótulo de texto abaixo do círculo */}
                      <g transform="translate(0, 56)">
                        <text
                          x="0"
                          y="0"
                          textAnchor="middle"
                          className="font-serif font-bold text-[15px] fill-stone-900"
                          style={{ fontFamily: 'Georgia, serif' }}
                        >
                          {endPointConfig.displayName}
                        </text>
                        <text
                          x="0"
                          y="16"
                          textAnchor="middle"
                          className="text-[11px] font-medium fill-stone-500"
                        >
                          {endPointConfig.subtitle}
                        </text>
                      </g>
                    </g>
                  )}
                </svg>
              </div>
            </div>

            {/* ============================================================== */}
            {/* VISÃO MOBILE: FALLBACK EM LISTA DO TRECHO ATUAL                */}
            {/* ============================================================== */}
            <div className="block md:hidden space-y-4">
              {/* Card do Programa Atual (Início do trecho) */}
              <div className="p-4 rounded-xl border-2 border-metanoia-orange-500 bg-white shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-12 h-12 rounded-full flex items-center justify-center font-bold text-white shadow-xs"
                      style={{ backgroundColor: currentProgram.color }}
                    >
                      {renderIconForProgram(currentProgram.key)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-base text-stone-900">
                          {currentProgram.displayName}
                        </span>
                        <Badge className="bg-metanoia-orange-500 text-white text-[10px] px-2 py-0">
                          SUA ETAPA
                        </Badge>
                      </div>
                      <p className="text-xs text-stone-500">{currentProgram.subtitle}</p>
                    </div>
                  </div>
                </div>

                {/* Lista das conversas do trecho no mobile */}
                <div className="pt-3 border-t border-stone-100 space-y-2">
                  <div className="flex items-center justify-between text-xs text-stone-600 font-semibold">
                    <span>Marcos registrados nesta etapa ({sortedConversations.length}):</span>
                  </div>

                  {sortedConversations.length === 0 ? (
                    <p className="text-xs text-stone-400 italic py-2 text-center">
                      Nenhuma conversa registrada ainda.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {sortedConversations.map((conv, idx) => {
                        const meta = classifyConversation(conv)
                        return (
                          <button
                            key={conv.id}
                            type="button"
                            onClick={() => setSelectedConversation(conv)}
                            className="w-full text-left p-3 rounded-lg border border-stone-200 bg-stone-50/70 hover:bg-stone-100/70 transition-colors flex items-center justify-between text-xs"
                          >
                            <div className="flex items-center gap-2.5">
                              <span
                                className="w-5 h-5 rounded-full text-white flex items-center justify-center text-[10px] font-mono font-bold shrink-0"
                                style={{ backgroundColor: meta.color }}
                              >
                                {idx + 1}
                              </span>
                              <div>
                                <span className="font-semibold text-stone-900 block">
                                  {conv.date
                                    ? format(new Date(conv.date), 'dd/MM/yyyy')
                                    : 'Conversa registrada'}
                                </span>
                                <span
                                  className="text-[10px] font-medium"
                                  style={{ color: meta.color }}
                                >
                                  {meta.typeLabel}
                                </span>
                              </div>
                            </div>
                            <span className="text-[11px] text-metanoia-green-700 font-medium">
                              Ver detalhes →
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Indicador de continuidade para o programa seguinte */}
              {endPointConfig && (
                <div className="p-3.5 rounded-xl border border-dashed border-stone-300 bg-stone-50/70 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-9 h-9 rounded-full flex items-center justify-center font-bold text-white shrink-0"
                      style={{ backgroundColor: endPointConfig.color }}
                    >
                      {renderIconForProgram(endPointConfig.key)}
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-stone-500 block">
                        {endPointConfig.isClosure ? 'Fechamento' : 'O que vem pela frente'}
                      </span>
                      <span className="font-serif font-bold text-stone-800 text-sm">
                        {endPointConfig.displayName}
                      </span>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-stone-400" />
                </div>
              )}
            </div>

            {/* ============================================================== */}
            {/* LEGENDA NO RODAPÉ: AS DUAS SÉRIES DE DADOS                     */}
            {/* 'Data de encontro' / 'Data de acompanhamento'                  */}
            {/* ============================================================== */}
            <div className="mt-4 pt-3 border-t border-stone-200/70 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-stone-600">
              <div className="flex items-center gap-4 flex-wrap">
                <span className="font-bold text-stone-800">Legenda da estrada:</span>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-[#D76B00] border-2 border-white shadow-xs" />
                  <span className="font-medium text-stone-700">Data de encontro</span>
                  <span className="text-[11px] text-stone-400">(sobre o asfalto)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-[#004538] border-2 border-white shadow-xs" />
                  <span className="font-medium text-stone-700">Data de acompanhamento</span>
                  <span className="text-[11px] text-stone-400">(ao lado da estrada)</span>
                </div>
              </div>

              <div>
                {sortedConversations.length === 0 ? (
                  <span className="italic text-stone-400">Nenhuma conversa registrada ainda.</span>
                ) : (
                  <span className="font-medium text-stone-600">
                    {sortedConversations.length}{' '}
                    {sortedConversations.length === 1
                      ? 'conversa registrada'
                      : 'conversas registradas'}
                  </span>
                )}
              </div>
            </div>
          </>
        )}
      </CardContent>

      {/* ============================================================== */}
      {/* POPUP COM O REGISTRO COMPLETO DA CONVERSA (100% DADOS REAIS)   */}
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
                  background:
                    classifyConversation(selectedConversation).color === '#D76B00'
                      ? 'linear-gradient(135deg, #a34e00 0%, #D76B00 100%)'
                      : 'linear-gradient(135deg, #004538 0%, #12584a 100%)',
                }}
              >
                <div className="flex items-center justify-between gap-3 pr-6">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/20 text-white">
                        {classifyConversation(selectedConversation).typeLabel}
                      </span>
                      {selectedConversation.format && (
                        <span className="text-xs text-white/85 capitalize">
                          • {selectedConversation.format}
                        </span>
                      )}
                      {selectedConversation.duration && (
                        <span className="text-xs text-white/85 flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {selectedConversation.duration} min
                        </span>
                      )}
                    </div>
                    <DialogTitle className="text-2xl font-serif font-bold text-white tracking-tight flex items-center gap-2">
                      <Calendar className="w-5 h-5 text-white/90" />
                      {selectedConversation.date
                        ? format(new Date(selectedConversation.date), 'dd/MM/yyyy')
                        : 'Registro de Conversa'}
                    </DialogTitle>
                  </div>
                </div>
                <DialogDescription className="text-white/85 text-xs sm:text-sm mt-1 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5" />
                  Acompanhamento com {educatorName}
                </DialogDescription>
              </DialogHeader>

              {/* Corpo com todos os campos da conversa */}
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

                {/* Autoavaliação / Índice de Percepção */}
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
