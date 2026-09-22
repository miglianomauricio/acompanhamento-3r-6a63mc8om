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
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { ProgramGauge } from '@/components/ProgramGauge'
import { ParticipantAvatar } from '@/components/ParticipantAvatar'
import { ProgramBadge } from '@/components/ProgramName'
import pb from '@/lib/pocketbase/client'
import {
  Milestone,
  Users,
  Building2,
  ChevronRight,
  TrendingUp,
  MapPin,
  ExternalLink,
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
}

interface EstradaDosProgramasProps {
  programs: ProgramInfo[]
  participants: ParticipantInfo[]
  participantPrograms: ParticipantProgramLink[]
  conversations: ConversationInfo[]
  loading?: boolean
}

// 5 checkpoints em sequência: do mais próximo (embaixo) ao mais distante (topo):
// 1. Sing
// 2. Alta Potência
// 3. Riquezas
// 4. Devir
// 5. Maestria
interface CheckpointDefinition {
  key: string
  displayName: string
  matchKeywords: string[]
  level: number // 1 (próximo / base) a 5 (distante / topo)
  subtitle: string
  badgeVariantClass: string
}

const CHECKPOINTS_CONFIG: CheckpointDefinition[] = [
  {
    key: 'sing',
    displayName: 'Sing',
    matchKeywords: ['sing'],
    level: 1,
    subtitle: 'O despertar da singularidade',
    badgeVariantClass: 'bg-purple-50 text-purple-800 border-purple-200',
  },
  {
    key: 'alta-potencia',
    displayName: 'Alta Potência',
    matchKeywords: ['alta potência', 'alta potencia'],
    level: 2,
    subtitle: 'Aceleração e performance',
    badgeVariantClass: 'bg-metanoia-green-50 text-metanoia-green-800 border-metanoia-green-200',
  },
  {
    key: 'riquezas',
    displayName: 'Riquezas',
    matchKeywords: ['riquezas'],
    level: 3,
    subtitle: 'Prosperidade e consistência',
    badgeVariantClass: 'bg-metanoia-orange-50 text-metanoia-orange-700 border-metanoia-orange-200',
  },
  {
    key: 'devir',
    displayName: 'Devir',
    matchKeywords: ['devir', 'já é'],
    level: 4,
    subtitle: 'Transformação contínua',
    badgeVariantClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  {
    key: 'maestria',
    displayName: 'Maestria',
    matchKeywords: ['maestria'],
    level: 5,
    subtitle: 'Excelência e legado',
    badgeVariantClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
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

  // Map participant programs and legacy links
  const { checkpointDataMap } = useMemo(() => {
    // Map participant ID to ParticipantInfo
    const partMap = new Map<string, ParticipantInfo>()
    participants.forEach((p) => partMap.set(p.id, p))

    // Build data for each of the 5 checkpoints
    const checkpointMap = new Map<
      string,
      {
        checkpoint: CheckpointDefinition
        programRecord?: ProgramInfo
        participantsList: ParticipantInfo[]
        avgScore: number | null
        evaluatedCount: number
        isAltaPotencia: boolean
      }
    >()

    CHECKPOINTS_CONFIG.forEach((cp) => {
      // Find matching program in programs collection
      const matchedProgram = programs.find((p) => {
        const lower = (p.name || '').toLowerCase()
        return cp.matchKeywords.some((k) => lower.includes(k))
      })

      const matchedProgramId = matchedProgram?.id

      // Find participants belonging to this checkpoint
      const enrolledParticipantIds = new Set<string>()

      if (matchedProgramId) {
        // 1. Through participant_programs relation
        participantPrograms.forEach((pp) => {
          if (pp.program_id === matchedProgramId && pp.participant_id) {
            enrolledParticipantIds.add(pp.participant_id)
          }
        })

        // 2. Through legacy participants.program_id
        participants.forEach((p) => {
          if (p.program_id === matchedProgramId) {
            enrolledParticipantIds.add(p.id)
          }
        })
      } else {
        // Fallback matching by participant's program name if program id isn't bound yet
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

      // Compute perception progress gauge:
      // Filter conversations belonging to these enrolled participants
      const validConversations = conversations.filter((c) => {
        const pId = c.participant_id
        const isParticipantMatch = pId && enrolledParticipantIds.has(pId)
        const isProgramMatch = matchedProgramId ? c.program_id === matchedProgramId : true
        const hasValidScore =
          typeof c.self_perception_index === 'number' &&
          !isNaN(c.self_perception_index) &&
          c.self_perception_index >= 0

        // If conversation has explicit program_id, prefer it when matching program,
        // otherwise match on participant membership
        return isParticipantMatch && hasValidScore && isProgramMatch
      })

      let avgScore: number | null = null
      if (validConversations.length > 0) {
        const total = validConversations.reduce(
          (sum, c) => sum + (c.self_perception_index as number),
          0,
        )
        avgScore = total / validConversations.length
      }

      const isAltaPotencia = cp.matchKeywords.some((k) => k.includes('alta'))

      checkpointMap.set(cp.key, {
        checkpoint: cp,
        programRecord: matchedProgram,
        participantsList: enrolledList,
        avgScore,
        evaluatedCount: validConversations.length,
        isAltaPotencia,
      })
    })

    return { checkpointDataMap: checkpointMap }
  }, [programs, participants, participantPrograms, conversations])

  // Selected checkpoint details for dialog
  const activeData = selectedCheckpoint ? checkpointDataMap.get(selectedCheckpoint.key) : null

  // Coordenadas calculadas no SVG com perspectiva de profundidade
  // ViewBox: 0 0 900 680
  // Topo (distante): y menor, escala menor, estrada afunila
  // Embaixo (próximo): y maior, escala maior, estrada alarga
  //
  // Sequência do mais próximo (embaixo) ao mais distante (topo):
  // 1. Sing (baixo): x = 330, y = 570
  // 2. Alta Potência (médio-baixo): x = 580, y = 445
  // 3. Riquezas (centro): x = 320, y = 320
  // 4. Devir (médio-alto): x = 540, y = 205
  // 5. Maestria (topo / horizonte): x = 450, y = 95
  const svgCheckpoints = [
    { key: 'sing', x: 330, y: 570, scale: 1.05, labelPos: 'right' as const },
    { key: 'alta-potencia', x: 580, y: 445, scale: 0.98, labelPos: 'left' as const },
    { key: 'riquezas', x: 320, y: 320, scale: 0.9, labelPos: 'right' as const },
    { key: 'devir', x: 540, y: 205, scale: 0.82, labelPos: 'left' as const },
    { key: 'maestria', x: 450, y: 95, scale: 0.76, labelPos: 'center' as const },
  ]

  return (
    <>
      <Card className="border-border/60 shadow-sm overflow-hidden bg-gradient-to-b from-stone-50/70 via-white to-stone-50/40">
        <CardHeader className="pb-3 border-b border-border/40">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <CardTitle className="text-xl font-serif font-bold text-primary flex items-center gap-2">
                <Milestone className="w-5 h-5 text-metanoia-orange-500" />
                Estrada dos Programas
              </CardTitle>
              <p className="text-sm text-muted-foreground mt-0.5">
                Trajetória integrada dos 5 checkpoints Metanoia. Clique em um programa para ver os
                participantes inscritos e a percepção média.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-stone-200 text-stone-600 shadow-2xs">
                <span className="w-2 h-2 rounded-full bg-metanoia-green-500" /> Início: Próximo
              </span>
              <span className="text-stone-300">→</span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-stone-200 text-stone-600 shadow-2xs">
                <span className="w-2 h-2 rounded-full bg-metanoia-orange-500" /> Horizonte: Distante
              </span>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-4 sm:p-6">
          {loading ? (
            <div className="h-96 rounded-xl border border-stone-200 bg-stone-50/50 animate-pulse flex items-center justify-center">
              <span className="text-sm text-muted-foreground">
                Carregando a Estrada dos Programas...
              </span>
            </div>
          ) : (
            <>
              {/* VISÃO DESKTOP / TABLET: Estrada Sinuosa com Perspectiva de Profundidade */}
              <div className="hidden md:block relative w-full rounded-2xl overflow-hidden border border-emerald-900/10 shadow-inner bg-gradient-to-b from-[#eaf2ef] via-[#f4f7f5] to-[#f9fbf9]">
                {/* Efeito de Horizonte / Sol poente e montanhas sutis no topo */}
                <div className="absolute inset-0 pointer-events-none">
                  {/* Gradiente celestial distante */}
                  <div className="absolute top-0 inset-x-0 h-44 bg-gradient-to-b from-[#d8e6e1] via-[#e5ede9]/60 to-transparent opacity-80" />
                  {/* Céu sutil e luz do amanhecer/progresso */}
                  <div className="absolute top-6 left-1/2 -translate-x-1/2 w-80 h-24 bg-gradient-to-b from-white/70 via-metanoia-orange-100/30 to-transparent rounded-full blur-2xl" />
                </div>

                {/* SVG da Estrada com Perspectiva e Curvas Sinuosas */}
                <div className="relative w-full max-w-4xl mx-auto py-4">
                  <svg
                    viewBox="0 0 900 680"
                    className="w-full h-auto drop-shadow-sm select-none"
                    style={{ maxHeight: '640px' }}
                  >
                    <defs>
                      {/* Gradiente da Estrada: estreita e sutil no horizonte, forte e detalhada na base */}
                      <linearGradient id="roadBodyGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#415e57" stopOpacity="0.85" />
                        <stop offset="35%" stopColor="#1f5448" stopOpacity="0.92" />
                        <stop offset="70%" stopColor="#0a4639" stopOpacity="0.97" />
                        <stop offset="100%" stopColor="#004538" stopOpacity="1" />
                      </linearGradient>

                      {/* Gradiente da Linha Central da Estrada: Metanoia Orange */}
                      <linearGradient id="roadStripeGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#ffd8ad" stopOpacity="0.7" />
                        <stop offset="40%" stopColor="#f59e0b" stopOpacity="0.9" />
                        <stop offset="100%" stopColor="#D76B00" stopOpacity="1" />
                      </linearGradient>

                      {/* Brilho suave nos checkpoints */}
                      <filter id="softGlow" x="-30%" y="-30%" width="160%" height="160%">
                        <feDropShadow
                          dx="0"
                          dy="4"
                          stdDeviation="5"
                          floodColor="#004538"
                          floodOpacity="0.25"
                        />
                      </filter>
                    </defs>

                    {/* Linhas de terreno decorativas / perspectiva natural */}
                    <path
                      d="M 50 160 Q 250 130, 450 150 T 850 140"
                      fill="none"
                      stroke="#004538"
                      strokeWidth="1"
                      strokeOpacity="0.08"
                    />
                    <path
                      d="M 0 280 Q 300 250, 520 270 T 900 260"
                      fill="none"
                      stroke="#004538"
                      strokeWidth="1.5"
                      strokeOpacity="0.06"
                    />
                    <path
                      d="M 0 460 Q 380 430, 600 450 T 900 440"
                      fill="none"
                      stroke="#004538"
                      strokeWidth="2"
                      strokeOpacity="0.05"
                    />

                    {/* CORPO DA ESTRADA SINUOSA (com perspectiva cônica: estreita no topo, larga embaixo)
                        Curvas Bezier harmônicas formando as duas bordas da pista */}
                    {/* Borda Esquerda da pista descendo: do topo (x=435, y=70) até a base (x=240, y=680)
                        Borda Direita da pista subindo: da base (x=420, y=680) até o topo (x=465, y=70) */}
                    <path
                      d="
                        M 435 70
                        C 455 120, 530 165, 520 215
                        C 505 270, 310 270, 305 330
                        C 300 395, 565 400, 560 460
                        C 555 525, 310 520, 240 680
                        L 420 680
                        C 485 530, 625 510, 610 435
                        C 595 365, 345 355, 345 310
                        C 345 250, 565 240, 545 195
                        C 530 155, 475 110, 465 70
                        Z
                      "
                      fill="url(#roadBodyGradient)"
                      stroke="#00352b"
                      strokeWidth="2"
                    />

                    {/* Guias / Bordas claras com traçado Metanoia */}
                    {/* Guia esquerda */}
                    <path
                      d="
                        M 435 70
                        C 455 120, 530 165, 520 215
                        C 505 270, 310 270, 305 330
                        C 300 395, 565 400, 560 460
                        C 555 525, 310 520, 240 680
                      "
                      fill="none"
                      stroke="#a8c5bc"
                      strokeWidth="2.5"
                      strokeOpacity="0.75"
                    />
                    {/* Guia direita */}
                    <path
                      d="
                        M 465 70
                        C 475 110, 530 155, 545 195
                        C 565 240, 345 250, 345 310
                        C 345 355, 595 365, 610 435
                        C 625 510, 485 530, 420 680
                      "
                      fill="none"
                      stroke="#a8c5bc"
                      strokeWidth="3.5"
                      strokeOpacity="0.75"
                    />

                    {/* Faixa Central Tracejada Laranja Metanoia (#D76B00)
                        Espessura e espaçamento crescem em direção à base (perspectiva) */}
                    <path
                      d="
                        M 450 72
                        C 465 115, 538 160, 533 205
                        C 525 258, 328 262, 325 320
                        C 322 380, 582 382, 585 448
                        C 587 518, 395 525, 330 680
                      "
                      fill="none"
                      stroke="url(#roadStripeGradient)"
                      strokeWidth="4"
                      strokeDasharray="10 14"
                      strokeLinecap="round"
                    />

                    {/* Indicador no horizonte (Topo da montanha / Ponto de chegada) */}
                    <g transform="translate(450, 52)">
                      <circle
                        cx="0"
                        cy="0"
                        r="14"
                        fill="#ffffff"
                        stroke="#D76B00"
                        strokeWidth="3"
                      />
                      <circle cx="0" cy="0" r="5" fill="#D76B00" />
                      <text
                        x="0"
                        y="-18"
                        textAnchor="middle"
                        fill="#004538"
                        fontSize="11"
                        fontWeight="700"
                        letterSpacing="0.08em"
                      >
                        DESTINO &amp; HORIZONTE
                      </text>
                    </g>

                    {/* Indicador de entrada no rodapé da estrada */}
                    <g transform="translate(330, 665)">
                      <rect
                        x="-70"
                        y="-12"
                        width="140"
                        height="24"
                        rx="12"
                        fill="#004538"
                        stroke="#ffffff"
                        strokeWidth="1.5"
                      />
                      <text
                        x="0"
                        y="4"
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize="10"
                        fontWeight="700"
                        letterSpacing="0.06em"
                      >
                        PONTO DE PARTIDA
                      </text>
                    </g>
                  </svg>

                  {/* ELEMENTOS HTML INTERATIVOS SOBREPOSTOS NO SVG (Checkpoints posicionados com precisão) */}
                  {svgCheckpoints.map((pt) => {
                    const data = checkpointDataMap.get(pt.key)
                    if (!data) return null
                    const { checkpoint, participantsList, avgScore } = data
                    const isSelected = selectedCheckpoint?.key === checkpoint.key

                    // Converter coordenadas SVG (900x680) em porcentagem CSS
                    const leftPct = (pt.x / 900) * 100
                    const topPct = (pt.y / 680) * 100

                    return (
                      <div
                        key={checkpoint.key}
                        className="absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-300 z-10"
                        style={{
                          left: `${leftPct}%`,
                          top: `${topPct}%`,
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedCheckpoint(checkpoint)}
                          aria-haspopup="dialog"
                          aria-label={`Checkpoint ${checkpoint.displayName}: ${participantsList.length} participantes inscritos`}
                          className={`group relative flex items-center gap-3 p-1.5 sm:p-2 rounded-2xl transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-metanoia-orange-500 cursor-pointer ${
                            isSelected
                              ? 'scale-105 ring-2 ring-metanoia-orange-500 shadow-xl'
                              : 'hover:scale-105'
                          }`}
                        >
                          {/* Pin / Botão Marcador da Estrada */}
                          <div className="relative flex items-center justify-center">
                            {/* Halo animado com as cores Metanoia */}
                            <span
                              className={`absolute -inset-1.5 rounded-full blur-xs opacity-75 group-hover:opacity-100 transition-opacity ${
                                checkpoint.key === 'alta-potencia' || checkpoint.key === 'maestria'
                                  ? 'bg-metanoia-green-400/50'
                                  : 'bg-metanoia-orange-400/50'
                              }`}
                            />
                            {/* Corpo principal do botão circular */}
                            <div
                              className="relative w-12 h-12 sm:w-14 sm:h-14 rounded-full flex flex-col items-center justify-center text-white shadow-lg border-2 border-white transition-transform group-hover:rotate-6"
                              style={{
                                background:
                                  checkpoint.key === 'alta-potencia'
                                    ? 'linear-gradient(135deg, #004538 0%, #1b6656 100%)'
                                    : checkpoint.key === 'riquezas'
                                      ? 'linear-gradient(135deg, #D76B00 0%, #ea8925 100%)'
                                      : checkpoint.key === 'sing'
                                        ? 'linear-gradient(135deg, #5b21b6 0%, #7c3aed 100%)'
                                        : checkpoint.key === 'devir'
                                          ? 'linear-gradient(135deg, #b45309 0%, #d97706 100%)'
                                          : 'linear-gradient(135deg, #047857 0%, #059669 100%)',
                              }}
                            >
                              <span className="text-[10px] font-bold uppercase tracking-wider opacity-90">
                                #{checkpoint.level}
                              </span>
                              <MapPin className="w-4 h-4 sm:w-5 sm:h-5 -mt-0.5" />
                            </div>

                            {/* Badge flutuante com a contagem de participantes */}
                            <span
                              className="absolute -top-1 -right-1 px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-white text-stone-900 shadow-md border border-stone-200"
                              title={`${participantsList.length} participantes`}
                            >
                              {participantsList.length}
                            </span>
                          </div>

                          {/* Card de Nome / Informações anexado ao Checkpoint */}
                          <div
                            className={`hidden lg:flex flex-col text-left px-3 py-1.5 rounded-xl bg-white/95 backdrop-blur-md shadow-md border border-stone-200/90 group-hover:border-primary/50 group-hover:shadow-lg transition-all min-w-[170px] ${
                              pt.labelPos === 'left'
                                ? 'order-first text-right items-end'
                                : 'items-start'
                            }`}
                          >
                            <span className="text-[10px] uppercase font-bold tracking-wider text-metanoia-orange-500">
                              Etapa {checkpoint.level}
                            </span>
                            <span className="text-sm font-bold text-stone-900 group-hover:text-primary leading-tight">
                              {checkpoint.displayName}
                            </span>
                            <div className="flex items-center gap-1.5 text-[11px] text-stone-500 mt-0.5">
                              <Users className="w-3 h-3 text-stone-400" />
                              <span>
                                {participantsList.length}{' '}
                                {participantsList.length === 1 ? 'inscrito' : 'inscritos'}
                              </span>
                              {avgScore !== null && (
                                <>
                                  <span>•</span>
                                  <span className="font-semibold text-metanoia-green-600">
                                    {avgScore.toFixed(1)}/10
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </button>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* VISÃO MOBILE / TELAS PEQUENAS: Lista Vertical Interativa em Sequência */}
              <div className="block md:hidden space-y-3">
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground px-1 mb-1 flex items-center justify-between">
                  <span>Sequência da Estrada (5 Checkpoints)</span>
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
                        {/* Indicador do Nível */}
                        <div
                          className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-white text-sm shrink-0 shadow-2xs"
                          style={{
                            background:
                              cp.key === 'alta-potencia'
                                ? '#004538'
                                : cp.key === 'riquezas'
                                  ? '#D76B00'
                                  : cp.key === 'sing'
                                    ? '#6b21a8'
                                    : cp.key === 'devir'
                                      ? '#b45309'
                                      : '#047857',
                          }}
                        >
                          #{cp.level}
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

      {/* POPUP / DIALOG DO CHECKPOINT SELECIONADO */}
      <Dialog
        open={!!selectedCheckpoint}
        onOpenChange={(open) => {
          if (!open) setSelectedCheckpoint(null)
        }}
      >
        <DialogContent className="max-w-xl w-[95vw] p-0 overflow-hidden sm:rounded-2xl max-h-[90vh] flex flex-col">
          {activeData && (
            <>
              {/* Header com estilo Metanoia e Nome Exato do Programa */}
              <DialogHeader className="p-5 sm:p-6 pb-4 bg-gradient-to-r from-[#004538] to-[#12584a] text-white">
                <div className="flex items-center justify-between gap-3 pr-6">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/20 text-white">
                        Checkpoint #{activeData.checkpoint.level}
                      </span>
                      <span className="text-xs text-white/80">
                        {activeData.checkpoint.subtitle}
                      </span>
                    </div>
                    <DialogTitle className="text-2xl font-serif font-bold text-white tracking-tight flex items-center gap-2">
                      {activeData.checkpoint.displayName}
                    </DialogTitle>
                  </div>
                </div>
                <DialogDescription className="text-white/80 text-xs sm:text-sm mt-1">
                  Participantes inscritos neste programa e medidor de percepção de progresso.
                </DialogDescription>
              </DialogHeader>

              <div className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1">
                {/* BLOCO DO MEDIDOR DE PERCEPÇÃO DE PROGRESSO DO SISTEMA */}
                <div className="p-4 rounded-xl border border-stone-200/80 bg-stone-50/70">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-metanoia-green-600" />
                      <h4 className="text-xs sm:text-sm font-bold uppercase tracking-wide text-stone-800">
                        Medidor de Percepção de Progresso
                      </h4>
                    </div>
                    {activeData.avgScore !== null && (
                      <Badge
                        variant="secondary"
                        className="bg-metanoia-green-50 text-metanoia-green-800 border-metanoia-green-200 font-mono text-xs"
                      >
                        Média: {activeData.avgScore.toFixed(1)} / 10
                      </Badge>
                    )}
                  </div>

                  {activeData.avgScore !== null ? (
                    <div className="py-2 flex flex-col items-center">
                      <ProgramGauge
                        value={activeData.avgScore}
                        max={10}
                        label={`Percepção Média (${activeData.checkpoint.displayName})`}
                        participantCount={activeData.participantsList.length}
                        isAltaPotencia={activeData.isAltaPotencia}
                      />
                      <p className="text-[11px] text-muted-foreground text-center mt-1 max-w-sm">
                        Calculado a partir de {activeData.evaluatedCount}{' '}
                        {activeData.evaluatedCount === 1
                          ? 'conversa avaliada'
                          : 'conversas avaliadas'}{' '}
                        dos participantes inscritos neste programa.
                      </p>
                    </div>
                  ) : (
                    <div className="py-4 text-center">
                      <p className="text-xs font-medium text-stone-600">
                        Ainda não há conversas com nota de percepção registradas para os
                        participantes deste programa.
                      </p>
                      <p className="text-[11px] text-stone-400 mt-0.5">
                        As notas de auto-percepção (0 a 10) surgirão conforme as conversas forem
                        sendo concluídas.
                      </p>
                    </div>
                  )}
                </div>

                {/* BLOCO DA LISTA DE PARTICIPANTES INSCRITOS */}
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
